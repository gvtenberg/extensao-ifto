// v0.10.0: SICAF automático (spec sicaf-automatico). Na CGOC, com um processo aberto, lê a árvore (notas
// fiscais, atestes, Folha de Encaminhamento e Sicafs já incluídos) e avisa na barra da extensão
// "N notas sem SICAF – Buscar". Nada abre antes do clique (decisão D2).
// v0.11.0: CNPJ selecionado (botão ao lado da seleção ou menu do botão direito) abre a janela do SICAF com
// o CNPJ, em qualquer página principal do SEI; na janela também dá para colar ou digitar o CNPJ.
// v0.13.0 a v0.15.0: busca no SICAF, inclusão no SEI e botão "Incluir SICAF" (Sempre ligada).
// v0.18.0 (pedido de 13/11/2026): um botão só na CGOC ("Automática"): SICAF e Simples Nacional buscados
// juntos; Sicaf e Consulta com os PDFs e Anexo em branco. "Sempre ligada" (equipe de licitação): só o botão
// "Incluir SICAF", que inclui só o Sicaf. Pedido "quais": 'tudo' (CGOC), 'sicaf' ou 'simples'.
(async function () {
  // v0.28.0 (spec aviso-versao-sei): a pessoa desativou a extensão nesta versão do SEI.
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { sicaf: regras, simplesNacional, configuracoes, barra, seiPedidos, pdfTexto, janela, instrumentoCobranca: regrasIc, ajudas } = ExtensaoIFTO
  const campoUnidade = document.getElementById('lnkInfraUnidade')
  const quadroArvore = document.getElementById('ifrArvore')
  if (!barra || !campoUnidade) return
  const unidade = campoUnidade.textContent.trim()
  const navegador = globalThis.browser || globalThis.chrome
  const { criar } = janela

  let opcoes = await configuracoes.lerConfiguracoes()
  // v0.40.0 (spec documentos-do-cnpj, D4): quem atualizou e ainda não escolheu os documentos do CNPJ selecionado
  // fica com os mesmos de antes, gravados uma vez (aqui a unidade aberta é conhecida).
  if (!opcoes.documentosCnpj) {
    opcoes = { ...opcoes, documentosCnpj: regras.documentosEmTexto(regras.documentosDoCnpj(opcoes, unidade)) }
    await configuracoes.gravarConfiguracoes({ ...(await configuracoes.lerConfiguracoes()), documentosCnpj: opcoes.documentosCnpj })
  }
  // v0.13.0: busca em andamento (fornecedores pedidos e situação do processo) e a janela que espera o SICAF.
  let pedidoAtual = null
  let janelaDaBusca = null
  // comIc = função ligada nas configurações (conta e busca a nota sem o PDF do Instrumento de Cobrança).
  const comIc = () => Boolean(opcoes.instrumentoCobranca && regrasIc)
  // v0.44.0 (spec dividir-sicaf-sei, D2): partes do SICAF em outros arquivos (sicaf-notas.js…), preenchidas mais abaixo
  // e lidas só na hora da chamada (partes.notas.clicou()).
  const partes = {}

  // ---------- CNPJ escolhido (seleção, menu do botão direito ou campo da janela) ----------
  navegador.runtime.onMessage.addListener((recado, remetente, responder) => {
    if (!recado) return
    // v0.45.0 (F15): a pessoa confirmou no site o contrato do tipo Empenho da nota de material: esta aba (com o
    // processo aberto e a nota à espera) prepara os dados e abre o cadastro na aba da lista. Não salva o contrato.
    if (recado.tipo === 'icContratoEmpenho') {
      const nota = partes.ic.esperandoEmpenho.get(partes.ic.chaveDoEmpenho(recado.processo, recado.empenho))
      if (!nota) { responder({ recebido: false }); return }
      responder({ recebido: true })
      partes.ic.esperandoEmpenho.delete(partes.ic.chaveDoEmpenho(recado.processo, recado.empenho))
      partes.notas.cadastrarNoEmpenho(nota, recado.contrato, recado.aba)
      return
    }
    if (recado.tipo === 'icPronto') {
      responder({ recebido: true })
      partes.ic.icPronto(recado)
      return
    }
    if (recado.tipo === 'sicafPronto') {
      responder({ recebido: true })
      aoChegarDoSicaf(recado.resultados || [])
      return
    }
    if (recado.tipo !== 'sicafCnpj') return
    responder({ recebido: true })
    // v0.43.2 (usuário, 04/12/2026): sem processo aberto nesta unidade, nada a incluir (menu do botão direito).
    if (!ExtensaoIFTO.sei.processoAbertoNaPagina(document)) {
      console.log('Extensão IFTO: CNPJ escolhido, mas não há processo aberto nesta unidade nesta página; a janela não abre.')
      janela.mensagemRapida('Abra um processo aberto na sua unidade.')
      return
    }
    // v0.40.0 (spec documentos-do-cnpj, D2, D3): os documentos escolhidos nas configurações, em qualquer unidade
    // (antes: "Automática" só na CGOC). Nada marcado = nada a fazer.
    const documentos = regras.documentosDoCnpj(opcoes, unidade)
    if (!documentos.length) {
      janela.abrir({
        titulo: 'Incluir documentos do CNPJ',
        conteudo: [criar('p', { textContent: 'Nenhum documento está marcado para o CNPJ selecionado. Para usar, abra as configurações da extensão e, em "Ao selecionar um CNPJ no SEI, mostrar", marque os documentos que você quer incluir.' })],
        botoes: [
          { texto: 'Abrir configurações', aoClicar: j => { j.fechar(); pedirAoFundo({ tipo: 'abrirConfiguracoes' }) } },
          { texto: 'Fechar', tipo: 'principal', aoClicar: j => j.fechar() }
        ]
      })
      return
    }
    const contexto = { origem: recado.origem, endereco: recado.endereco || '', textoDoDocumento: recado.textoDoDocumento || '' }
    const cnpj = recado.cnpj && recado.valido ? recado.cnpj : null
    ;(async () => {
      // D1: botão da seleção com um documento só vai direto, sem a janela das caixas (o Instrumento de Cobrança
      // sem nota achada precisa da janela, para digitar o número SEI da nota).
      const direto = recado.origem === 'selecao' && cnpj && documentos.length === 1
      const aberta = direto ? janela.abrir({ titulo: regras.textoDoBotaoCnpj(documentos), conteudo: [criar('p', { textContent: 'Conferindo…' })], botoes: [] }) : null
      contexto.selecao = cnpj ? await lerSelecao(contexto, cnpj) : { tipo: 'outro', notas: [], nome: '' }
      if (aberta && aberta.cancelada) return // v0.42.1: × durante a leitura = não segue
      const jaTem = contexto.selecao.jaTem || {}
      if (direto && !jaTem[documentos[0]] && (documentos[0] !== 'ic' || contexto.selecao.notas.length)) {
        buscarCnpj(cnpj, aberta, oQueDos(documentos), { ...contexto, notas: contexto.selecao.notas })
        return
      }
      if (aberta) aberta.fechar()
      janelaDoCnpj(cnpj ? regras.formatarCnpj(cnpj) : recado.texto || '', documentos, contexto)
    })()
  })

  // v0.40.0 (spec documentos-do-cnpj, D8, D12): o documento onde o CNPJ foi selecionado (ateste ou nota), as notas
  // dele e o nome da empresa. Sem processo aberto ou outro documento: { tipo: 'outro', notas: [] }.
  // v0.41.1 (correção, usuário 02/12/2026, processo 23236.021969/2024-31): CNPJ selecionado no ateste = os dados da
  // nota vêm do próprio texto do ateste (número e número SEI), sem ler o ateste de novo no SEI e sem precisar dele na
  // árvore aberta. As pastas anteriores só são abertas quando a nota do ateste não está na árvore já lida.
  async function lerSelecao (contexto, cnpj) {
    try {
      const lida = await arvoreDoTrecho()
      if (!lida) return { tipo: 'outro', notas: [], nome: '' }
      const doc = regras.documentoDoEndereco(lida.documentos, contexto.endereco)
      const tipo = doc ? regras.tipoNaArvore(doc.rotulo) : null
      let itens = []
      if (tipo === 'ateste' || !doc) itens = regras.lerAteste(contexto.textoDoDocumento).filter(item => item.notas.length)
      if (tipo === 'ateste' && !itens.length) itens = await lerAteste(doc)
      let selecao = regras.notasDaSelecao(lida.documentos, doc, cnpj, itens)
      if (selecao.notas.some(nota => !nota.link)) {
        const completa = await comPastasAnteriores(lida)
        if (completa.documentos.length > lida.documentos.length) {
          const docCompleto = doc ? completa.documentos.find(outro => outro.id === doc.id) || doc : regras.documentoDoEndereco(completa.documentos, contexto.endereco)
          selecao = regras.notasDaSelecao(completa.documentos, docCompleto, cnpj, itens)
          return comJaTem(selecao, completa.documentos, 'com as pastas anteriores')
        }
      }
      // Etapa 3 (D13): Sicaf e Consultas já no trecho do ateste (ou da nota), pelo nome.
      return comJaTem(selecao, lida.documentos, 'só a árvore aberta')
    } catch (erro) {
      console.warn('[extensão IFTO] Não consegui ler o documento do CNPJ selecionado:', erro && erro.message)
      return { tipo: 'outro', notas: [], nome: '' }
    }
  }

  // v0.43.0: console com o que a extensão usou para achar o Sicaf e a Consulta já no processo (nome, documento, achados).
  function comJaTem (selecao, documentos, leitura) {
    const jaTem = regras.jaTemNoTrecho(documentos, selecao)
    const rotulo = doc => doc ? doc.rotulo : 'não encontrei'
    for (const nota of selecao.notas || []) if (nota.nomeComOutroNumero) console.warn(`Extensão IFTO: a nota ${nota.numeroIc} do ateste não está na árvore com esse número; usei a nota logo antes do ateste, "${nota.nomeComOutroNumero}" (o nome dela no SEI tem outro número).`)
    for (const nota of selecao.notas || []) if (!nota.link) console.warn(`Extensão IFTO: a nota ${nota.numeroIc || nota.numero} do ateste não está na árvore lida (sem o arquivo dela, o Instrumento de Cobrança não lê a nota).`)
    console.log('Extensão IFTO: CNPJ selecionado: documento', selecao.doc ? selecao.doc.rotulo : '(não está na árvore lida)', '· tipo', selecao.tipo, '· empresa', selecao.nome || '(sem nome)', '· árvore lida:', leitura, documentos.length, 'documentos · Sicaf:', rotulo(jaTem.sicaf), '· Consulta do Simples:', rotulo(jaTem.simples))
    // v0.43.2: a árvore lida vai junto, para a janela dizer para onde vai cada PDF (destinosNoProcesso).
    return { ...selecao, jaTem, documentosLidos: documentos }
  }

  // v0.18.0: textos de cada pedido. v0.40.0: "tudo" = mais de um documento.
  const TITULOS = { tudo: 'Incluir documentos', sicaf: 'Incluir SICAF', simples: 'Incluir Simples Nacional' }
  const BUSCAR = { tudo: 'Buscar SICAF e Simples', sicaf: 'Buscar no SICAF', simples: 'Buscar no Simples Nacional' }
  // v0.40.0 (spec documentos-do-cnpj): documentos escolhidos → caixas da busca (as mesmas da janela das notas).
  const oQueDos = documentos => ({ sicaf: documentos.includes('sicaf'), simples: documentos.includes('simples'), tcu: documentos.includes('tcu'), anexo: documentos.includes('ic') })
  const quaisDo = oQue => oQue.sicaf && !oQue.simples && !oQue.tcu && !oQue.anexo ? 'sicaf' : oQue.simples && !oQue.sicaf && !oQue.tcu && !oQue.anexo ? 'simples' : 'tudo'

  // Janela com o campo do CNPJ (já preenchido quando veio da seleção); confere os dígitos.
  // v0.40.0 (spec documentos-do-cnpj, D1, D6, D7): a mesma janela para a seleção, o menu do botão direito e o
  // botão "Incluir SICAF" da barra. Com mais de um documento nas configurações, uma caixa para cada um, todas
  // marcadas no início (desmarcar vale só desta vez).
  function janelaDoCnpj (textoInicial, documentos, contexto = {}) {
    const campo = criar('input', { type: 'text', value: textoInicial || '', placeholder: '00.000.000/0000-00' })
    const aviso = criar('p', { className: 'aviso', hidden: true })
    const conferirCampo = () => {
      const achado = regras.cnpjDaSelecao(campo.value)
      aviso.hidden = !campo.value.trim()
      if (!achado) { aviso.className = 'aviso vermelho'; aviso.textContent = 'Isso não é um CNPJ (14 números, com ou sem pontos).'; return null }
      if (!achado.valido) { aviso.className = 'aviso vermelho'; aviso.textContent = 'CNPJ com número errado: confira os dois últimos dígitos.'; return null }
      aviso.className = 'aviso verde'
      // v0.43.2 (usuário, 05/12/2026): texto curto; "conferido" só depois de comparar com o CNPJ da nota fiscal.
      aviso.textContent = 'CNPJ válido.'
      conferirComANota(achado.cnpj)
      return achado.cnpj
    }
    // v0.43.2 (usuário, 05/12/2026): o CNPJ comparado com o do PDF da nota fiscal (cnpjsDaNota) e, com o ateste, a mesma
    // conferência das notas (conferirNota: CNPJ, empresa, número, valor, empenho, tomador): o ateste é digitado por uma
    // pessoa e pode ter erro; a nota vale mais. Nota sem texto ou fora da árvore lida: fica "CNPJ válido.".
    const notasComPdf = ((contexto.selecao && contexto.selecao.notas) || []).filter(nota => nota.link)
    const avisosDaNota = criar('div', {})
    let vezDaNota = 0
    async function conferirComANota (cnpj) {
      avisosDaNota.replaceChildren()
      if (!notasComPdf.length) return
      const minhaVez = ++vezDaNota
      const textos = await Promise.all(notasComPdf.map(nota => textoDoDocumento(nota).catch(() => '')))
      if (minhaVez !== vezDaNota) return
      const daNota = [...new Set(textos.flatMap(texto => regras.notaSemTexto(texto) ? [] : regras.cnpjsDaNota(texto)))]
      console.log('Extensão IFTO: janela do CNPJ: CNPJ', regras.formatarCnpj(cnpj), '· CNPJs nas notas fiscais:', daNota.map(regras.formatarCnpj).join(', ') || 'nenhum lido')
      const avisos = notasComPdf.flatMap((nota, posicao) => {
        if (!nota.ateste || regras.notaSemTexto(textos[posicao])) return []
        const { avisos: daConferencia } = regras.conferirNota(textos[posicao], nota.ateste)
        console.log('Extensão IFTO: janela do CNPJ: nota', nota.numeroIc || nota.numero, '× ateste:', daConferencia.map(item => item.texto).join(' | ') || 'tudo igual')
        const prefixo = notasComPdf.length > 1 ? `Nota ${nota.numeroIc || nota.numero}: ` : ''
        return daConferencia.map(item => criar('p', { className: 'aviso ' + item.nivel, textContent: prefixo + item.texto }))
      })
      avisosDaNota.replaceChildren(...avisos)
      if (!daNota.length) return
      if (daNota.includes(cnpj)) { aviso.className = 'aviso verde'; aviso.textContent = 'CNPJ conferido com a nota fiscal.'; return }
      aviso.className = 'aviso vermelho'
      aviso.textContent = 'CNPJ diferente do da nota fiscal (' + regras.formatarCnpj(daNota[0]) + ').'
    }
    // v0.37.0 (T271): a extensão põe pontos, barra e hífen enquanto a pessoa digita.
    campo.addEventListener('input', () => { campo.value = regras.mascaraCnpj(campo.value); conferirCampo() })
    // v0.40.0 (etapa 3, D13, D14): o que já está no trecho do ateste começa desmarcado, com "já tem: <documento>".
    const jaTem = (contexto.selecao && contexto.selecao.jaTem) || {}
    const algumJaTem = documentos.some(documento => jaTem[documento])
    const caixas = documentos.length > 1 || algumJaTem ? documentos.map(documento => [documento, criar('input', { type: 'checkbox', checked: !jaTem[documento] })]) : []
    const avisoCaixas = criar('p', { className: 'aviso vermelho', hidden: true, textContent: 'Marque pelo menos um documento.' })
    const escolhidos = () => caixas.length ? caixas.filter(([, caixa]) => caixa.checked).map(([documento]) => documento) : documentos
    // v0.43.2 (usuário, 04/12/2026): cada caixa diz se o PDF vai para um documento vazio do processo ou para um novo.
    let destinos = null
    if (contexto.selecao && contexto.selecao.documentosLidos) {
      try {
        destinos = regras.destinosNoProcesso(contexto.selecao.documentosLidos, { cnpj: regras.soDigitos(textoInicial), nome: contexto.selecao.nome, notas: contexto.selecao.notas || [] }, documentos.filter(documento => !jaTem[documento]))
        console.log('Extensão IFTO: janela do CNPJ: para onde vai cada PDF:', JSON.stringify(destinos))
      } catch (erro) { console.warn('Extensão IFTO: janela do CNPJ: não consegui ver os documentos vazios do processo:', erro && erro.message) }
    }
    const textoDoDestino = destino => !destino ? '' : destino.vazio ? ` (documento vazio ${destino.vazio})` : destino.novo ? ' (novo documento externo)' : ''
    const destinoDoIc = () => {
      const lista = Object.values((destinos && destinos.ic) || {}).filter(destino => !destino.jaTem)
      if (!lista.length) return ''
      if (lista.every(destino => destino.vazio)) return ` (documento vazio ${lista.map(destino => destino.vazio).join(', ')})`
      return lista.every(destino => destino.novo) ? ' (novo documento externo)' : ' (veja cada nota abaixo)'
    }
    const rotuloDaCaixa = documento => {
      if (jaTem[documento]) return ' – já tem: ' + jaTem[documento].rotulo
      if (!destinos) return ''
      return documento === 'ic' ? destinoDoIc() : textoDoDestino(destinos[documento])
    }
    const conteudo = [criar('label', {}, ['CNPJ da empresa (digite ou cole)', campo]), aviso, avisosDaNota]
    // Etapa 3 (D12): nome da empresa, do ateste ou do nome da nota na árvore.
    if (contexto.selecao && contexto.selecao.nome) conteudo.push(criar('p', { className: 'apoio', textContent: 'Empresa: ' + contexto.selecao.nome }))
    if (caixas.length) {
      conteudo.push(
        criar('p', { className: 'apoio', textContent: 'Incluir no processo:' }),
        ...caixas.map(([documento, caixa]) => criar('label', { className: 'escolha' }, [caixa, ' ' + regras.NOMES_DOCUMENTOS_CNPJ[documento] + rotuloDaCaixa(documento)])),
        avisoCaixas
      )
    }
    // v0.40.0 (etapa 2, D8): notas do Instrumento de Cobrança. Do ateste (todas marcadas) ou a própria nota; nos
    // outros casos, o número SEI da nota digitado.
    const selecao = contexto.selecao || { tipo: 'outro', notas: [] }
    const caixasNotas = selecao.notas.map(nota => [nota, criar('input', { type: 'checkbox', checked: true })])
    const campoSei = criar('input', { type: 'text', placeholder: 'Ex.: 3384844' })
    const avisoNotas = criar('p', { className: 'aviso vermelho', hidden: true })
    const destinoDaNota = nota => {
      if (nota.anexoFeito) return ' – o Instrumento de Cobrança já está no processo'
      const destino = destinos && destinos.ic[nota.id]
      if (destino && destino.vazio) return ` – vai para o Anexo vazio ${destino.vazio}`
      if (nota.anexoSemPdf) return ` – vai para o Anexo vazio ${regras.numeroSei(nota.anexoSemPdf.rotulo) || ''}`
      return destino && destino.novo ? ' – novo documento externo' : ''
    }
    const textoDaNota = nota => `Nota ${nota.numeroIc || nota.numero || '?'}` + (nota.sei ? ` (${nota.sei})` : '') + destinoDaNota(nota)
    const blocoIc = criar('div', {}, caixasNotas.length
      ? [criar('p', { className: 'apoio', textContent: 'Instrumento de Cobrança destas notas:' }), ...caixasNotas.map(([nota, caixa]) => criar('label', { className: 'escolha' }, [caixa, ' ' + textoDaNota(nota)])), avisoNotas]
      : [criar('label', {}, ['Número SEI da nota ou fatura (para o Instrumento de Cobrança)', campoSei]), avisoNotas])
    const caixaIc = caixas.find(([documento]) => documento === 'ic')
    if (documentos.includes('ic')) {
      conteudo.push(blocoIc)
      if (caixaIc) caixaIc[1].addEventListener('change', () => { blocoIc.hidden = !caixaIc[1].checked })
    }
    // Notas escolhidas para o Instrumento de Cobrança, ou null (com o aviso na janela).
    const notasEscolhidas = async () => {
      const erro = texto => { avisoNotas.textContent = texto; avisoNotas.hidden = false; return null }
      avisoNotas.hidden = true
      if (caixasNotas.length) {
        const marcadas = caixasNotas.filter(([, caixa]) => caixa.checked).map(([nota]) => nota)
        return marcadas.length ? marcadas : erro('Marque pelo menos uma nota.')
      }
      if (!campoSei.value.trim()) return erro('Digite o número SEI da nota ou fatura.')
      const lida = await arvoreDoTrecho()
      if (!lida) return erro('Abra o processo da nota para incluir o Instrumento de Cobrança.')
      let nota = regras.notaPeloNumeroSei(lida.documentos, campoSei.value)
      // v0.41.1 (correção): nota numa pasta anterior.
      if (!nota) nota = regras.notaPeloNumeroSei((await comPastasAnteriores(lida)).documentos, campoSei.value)
      if (!nota) return erro('Não encontrei neste processo um documento com o número SEI ' + campoSei.value.trim() + '.')
      if (nota.naoENota) return erro('O documento ' + campoSei.value.trim() + ' não é uma nota fiscal nem uma fatura.')
      return [nota]
    }
    const aberta = janela.abrir({
      titulo: caixas.length ? 'Incluir documentos do CNPJ' : regras.textoDoBotaoCnpj(documentos),
      conteudo,
      botoes: [
        { texto: 'Cancelar', aoClicar: j => j.cancelar() },
        {
          texto: 'Incluir',
          tipo: 'principal',
          aoClicar: async j => {
            const lista = escolhidos()
            avisoCaixas.hidden = lista.length > 0
            const cnpj = conferirCampo()
            if (!cnpj || !lista.length) return
            const notas = lista.includes('ic') ? await notasEscolhidas() : []
            // D14: caixa "já tem" marcada de novo = inclui outra vez.
            const forcar = { sicaf: lista.includes('sicaf') && Boolean(jaTem.sicaf), simples: lista.includes('simples') && Boolean(jaTem.simples), tcu: lista.includes('tcu') && Boolean(jaTem.tcu) }
            if (notas && !j.cancelada) buscarCnpj(cnpj, j, oQueDos(lista), { ...contexto, documentos, notas, forcar })
          }
        }
      ]
    })
    campo.addEventListener('keydown', evento => { if (evento.key === 'Enter') aberta.botoes[1].click() })
    campoSei.addEventListener('keydown', evento => { if (evento.key === 'Enter') aberta.botoes[1].click() })
    conferirCampo()
    campo.focus()
    return aberta
  }

  // v0.13.0: CNPJ escolhido vai direto para o SICAF.
  // v0.18.2: com um processo aberto, confere antes o que já está nele (Sicaf e Consulta deste CNPJ).
  // v0.40.0 (spec documentos-do-cnpj): oQue = documentos escolhidos ({ sicaf, simples, tcu, anexo }), como nas caixas
  // da janela das notas; SICAF, Simples e TCU entram no fim do processo (D11).
  async function buscarCnpj (cnpj, aberta, oQue, contexto = {}) {
    const quais = quaisDo(oQue)
    // v0.40.0 (etapa 2, D8–D11): notas escolhidas na janela para o Instrumento de Cobrança (não lê as pendentes) e
    // confirmação antes de pôr o PDF num Anexo que já está no processo.
    if (oQue.anexo) oQue = { ...oQue, notasEscolhidas: true, confirmarAnexo: true }
    const selecao = contexto.selecao || {}
    const grupo = { cnpj, nome: selecao.nome || '', notas: oQue.anexo ? (contexto.notas || []) : [], precisaSicaf: oQue.sicaf, precisaSimples: oQue.simples }
    // Etapa 3 (D14): o que a pessoa marcou de novo mesmo com "já tem" é buscado e incluído outra vez.
    const forcar = contexto.forcar || {}
    oQue = { ...oQue, forcarSicaf: Boolean(forcar.sicaf), forcarSimples: Boolean(forcar.simples), forcarTcu: Boolean(forcar.tcu) }
    const lida = await arvoreDoTrecho()
    if (lida && ((oQue.sicaf && !forcar.sicaf) || (oQue.simples && !forcar.simples))) {
      aberta.trocarConteudo([criar('p', { textContent: 'Conferindo o que já está no processo…' })])
      const existentes = await jaNoProcesso(lida)
      if (aberta.cancelada) return // v0.42.1
      if (!forcar.sicaf && existentes.cnpjsComSicaf.has(cnpj)) grupo.precisaSicaf = false
      if (!forcar.simples && existentes.raizesComConsulta.has(regras.raizDoCnpj(cnpj))) grupo.precisaSimples = false
      if (!grupo.precisaSicaf && !grupo.precisaSimples && !oQue.tcu && !oQue.anexo) {
        const textos = { sicaf: 'O Sicaf deste CNPJ já está', simples: 'A Consulta do Simples Nacional deste CNPJ já está', tudo: 'O Sicaf e a Consulta do Simples Nacional deste CNPJ já estão' }
        aberta.trocarConteudo([criar('p', { className: 'aviso verde', textContent: textos[quais] + ' no processo, depois da última Folha de Encaminhamento. Nada a incluir.' })])
        aberta.trocarBotoes([{ texto: 'Fechar', tipo: 'principal', aoClicar: j => j.fechar() }])
        return
      }
    }
    const voltar = () => janelaDoCnpj(regras.formatarCnpj(cnpj), contexto.documentos || regras.documentosDoCnpj(opcoes, unidade), contexto)
    if (!grupo.precisaSicaf && !grupo.precisaSimples) {
      // Nada a buscar no SICAF nem no Simples: segue sem abrir os sites (TCU e Instrumento de Cobrança).
      aberta.fechar()
      mostrarResultadoDoSicaf([{ ...grupo, nomeNoSicaf: '', avisos: [], pediuSicaf: false, pediuSimples: false }], { grupos: [grupo], quais, oQue, voltar })
      return
    }
    // Textos da busca pelos sites abertos (SICAF, Simples ou os dois).
    const sites = grupo.precisaSicaf && grupo.precisaSimples ? 'tudo' : grupo.precisaSicaf ? 'sicaf' : 'simples'
    buscarNoSicaf([grupo], null, aberta, sites, voltar, oQue)
  }

  // ---------- Busca no SICAF (v0.13.0) ----------
  // Pede ao fundo da extensão: abre a aba do SICAF, pesquisa cada CNPJ e devolve os PDFs (sicafPronto).
  // v0.18.5 (pedido de 18/11/2026: com o SICAF fora do ar a busca travou): a janela mostra o site e o CNPJ da
  // vez, avisa quando o site fica sem responder e tem sempre "Pular" e "Cancelar"; "voltar" reabre a janela
  // anterior (notas ou CNPJ) com o que a pessoa escolheu.
  let vigia = null
  const pararVigia = () => { clearInterval(vigia); vigia = null }
  const pedirAoFundo = recado => navegador.runtime.sendMessage(recado).catch(() => null)

  // v0.36.2 (pedido do usuário, 25/11/2026): antes de abrir as abas, confere se os sites respondem. Devolve a
  // lista dos sites a pular ([] = buscar em todos) ou null (a pessoa cancelou ou fechou a janela).
  async function conferirSites (grupos, aberta, voltar) {
    const NOMES = { sicaf: 'SICAF', simples: 'Simples Nacional' }
    const sites = [grupos.some(grupo => grupo.precisaSicaf) && 'sicaf', grupos.some(grupo => grupo.precisaSimples) && 'simples'].filter(Boolean)
    const cancelar = { texto: voltar ? 'Cancelar e voltar' : 'Cancelar', aoClicar: j => { j.cancelar(); if (voltar) voltar() } }
    aberta.trocarConteudo([criar('p', { textContent: `Conferindo se ${sites.length > 1 ? 'os sites respondem' : 'o site responde'} (até ${regras.LIMITE_DA_RESPOSTA_MS / 1000} segundos)…` })])
    aberta.trocarBotoes([cancelar])
    const limite = new Promise(resolve => setTimeout(() => resolve(null), regras.LIMITE_DA_RESPOSTA_MS + 5000))
    const respostas = await Promise.race([pedirAoFundo({ tipo: 'sitesRespondem', sites }), limite])
    if (!aberta.corpo.isConnected) return null
    const fora = sites.filter(site => respostas && respostas[site] === false)
    if (!fora.length) return []
    const nomes = fora.map(site => 'o ' + NOMES[site]).join(' e ')
    const varios = fora.length > 1
    return new Promise(resolve => {
      aberta.aoCancelar = () => resolve(null) // v0.42.1: × também responde à pergunta, senão a busca ficava esperando
      aberta.trocarConteudo([
        criar('p', { className: 'aviso amarelo', textContent: `${nomes[0].toUpperCase() + nomes.slice(1)} não ${varios ? 'estão' : 'está'} respondendo agora. ${varios ? 'Os sites podem' : 'O site pode'} estar fora do ar, ou a internet caiu.` }),
        criar('p', { className: 'apoio', textContent: 'Você pode tentar assim mesmo, pular (o que faltar não será buscado) ou cancelar e tentar mais tarde.' })
      ])
      aberta.trocarBotoes([
        { ...cancelar, aoClicar: j => { resolve(null); cancelar.aoClicar(j) } },
        { texto: varios ? 'Pular os dois' : 'Pular o ' + NOMES[fora[0]], aoClicar: () => resolve(fora) },
        { texto: 'Tentar assim mesmo', tipo: 'principal', aoClicar: () => resolve([]) }
      ])
    })
  }

  // v0.40.0 (etapa 3, D15): extra = { matrizDe } na busca da matriz de uma filial sem SICAF.
  async function buscarNoSicaf (grupos, resultado, aberta, quais, voltar, oQue = null, extra = {}) {
    const permissao = await pedirAoFundo({ tipo: 'sicafPermissao' })
    if (!permissao || !permissao.permitido) {
      aberta.trocarConteudo([
        criar('p', { textContent: 'Para buscar no SICAF e no Simples Nacional, a extensão precisa de permissão para abrir esses sites e salvar os PDFs na pasta Downloads. O navegador pede uma vez só.' }),
        criar('p', { className: 'apoio', textContent: `Clique em "Abrir configurações" e depois em "Permitir acesso ao Compras.gov.br e ao Simples Nacional". Volte a esta aba e clique em "${BUSCAR[quais]}".` })
      ])
      aberta.trocarBotoes([
        { texto: 'Cancelar', aoClicar: j => j.cancelar() },
        { texto: 'Abrir configurações', aoClicar: () => pedirAoFundo({ tipo: 'abrirConfiguracoes' }) },
        { texto: BUSCAR[quais], tipo: 'principal', aoClicar: j => buscarNoSicaf(grupos, resultado, j, quais, voltar, oQue, extra) }
      ])
      return
    }
    const pular = await conferirSites(grupos, aberta, voltar)
    if (!pular || aberta.cancelada) return
    pedidoAtual = { grupos, resultado, quais, voltar, oQue, ...extra }
    janelaDaBusca = aberta
    const sites = { sicaf: 'O SICAF abre', simples: 'O Simples Nacional abre' }[quais] || 'O SICAF e o Simples Nacional abrem'
    const titulo = { sicaf: 'Buscando no SICAF:', simples: 'Consultando no Simples Nacional:' }[quais] || 'Buscando no SICAF e no Simples Nacional:'
    const daVez = criar('p', { className: 'apoio', textContent: 'Abrindo o site…' })
    const alerta = criar('p', { className: 'aviso amarelo', hidden: true })
    aberta.trocarConteudo([
      criar('p', { textContent: titulo }),
      criar('ul', {}, grupos.map(grupo => criar('li', { textContent: regras.formatarCnpj(grupo.cnpj) + (grupo.nome ? ' – ' + grupo.nome : '') }))),
      daVez,
      alerta,
      criar('p', { className: 'apoio', textContent: `${sites} numa nova aba. Se pedirem, entre com Gov.br ou resolva a verificação. O resto é automático e, no fim, você volta para cá. Para parar, clique no × no canto da janela.` })
    ])
    const esquecer = () => { pararVigia(); pedidoAtual = null; janelaDaBusca = null }
    // v0.42.1 (usuário, 03/12/2026): × ou Esc na janela da busca = cancelar: fecha a aba do site e apaga a tarefa do fundo.
    aberta.aoCancelar = () => { esquecer(); pedirAoFundo({ tipo: 'sicafCancelar' }) }
    const voltarOuFechar = voltar
      ? [{ texto: 'Voltar', tipo: 'principal', aoClicar: j => { j.fechar(); voltar() } }, { texto: 'Fechar', aoClicar: j => j.cancelar() }]
      : [{ texto: 'Fechar', tipo: 'principal', aoClicar: j => j.cancelar() }]
    const pararComAviso = texto => {
      esquecer()
      aberta.aoCancelar = null // a busca já parou: nada mais a cancelar
      aberta.trocarConteudo([criar('p', { className: 'aviso vermelho', textContent: texto })])
      aberta.trocarBotoes(voltarOuFechar)
    }
    aberta.trocarBotoes([
      { texto: voltar ? 'Cancelar e voltar' : 'Cancelar', aoClicar: j => { j.cancelar(); if (voltar) voltar() } },
      { texto: 'Pular este site', aoClicar: j => { alerta.hidden = true; j.botoes[1].disabled = true; pedirAoFundo({ tipo: 'sicafPular' }) } }
    ])
    // Acompanha a busca a cada 3 s (o fundo da extensão grava cada passo com a hora).
    let semBusca = 0
    let faseVista = null
    pararVigia()
    vigia = setInterval(async () => {
      const andamento = await pedirAoFundo({ tipo: 'sicafAndamento' })
      if (!pedidoAtual || janelaDaBusca !== aberta) return
      if (!andamento || !andamento.ativa) {
        // O resultado pode estar a caminho; sem ele depois de uns segundos, a busca parou.
        if (++semBusca >= 4) pararComAviso('A busca parou sem trazer o resultado. Tente de novo.')
        return
      }
      semBusca = 0
      const site = andamento.fase === 'sicaf' ? 'SICAF' : 'Simples Nacional'
      daVez.textContent = andamento.cnpj
        ? `Agora: ${site}, CNPJ ${regras.formatarCnpj(andamento.cnpj)} (${andamento.posicao + 1} de ${andamento.total}).`
        : `Agora: ${site}.`
      const pular = aberta.botoes[1]
      if (pular && faseVista !== andamento.fase) { faseVista = andamento.fase; pular.textContent = 'Pular o ' + site; pular.disabled = false }
      alerta.hidden = !andamento.semResposta
      alerta.textContent = `O ${site} não responde há mais de ${regras.SEM_RESPOSTA_MS / 1000} segundos e pode estar fora do ar. Se você está entrando com o Gov.br, termine a entrada. Se não, clique em "Pular o ${site}" (o que faltar dele não será incluído) ou em "Cancelar".`
    }, 3000)
    const resposta = await pedirAoFundo({
      tipo: 'sicafBuscar',
      cnpjs: grupos.filter(grupo => grupo.precisaSicaf).map(grupo => grupo.cnpj),
      cnpjsSimples: grupos.filter(grupo => grupo.precisaSimples).map(grupo => grupo.cnpj),
      pular
    })
    if (!resposta || resposta.erro) pararComAviso('Não consegui abrir a busca' + (resposta && resposta.erro ? ': ' + resposta.erro : '. Tente de novo.'))
  }

  // PDFs que voltaram do SICAF: confere o CNPJ dentro do PDF e mostra cada fornecedor.
  async function aoChegarDoSicaf (resultados) {
    const pedido = pedidoAtual
    pedidoAtual = null
    pararVigia()
    if (janelaDaBusca) janelaDaBusca.fechar()
    janelaDaBusca = null
    const fornecedores = []
    for (const item of resultados) {
      const grupo = (pedido && pedido.grupos.find(outro => outro.cnpj === item.cnpj)) || { cnpj: item.cnpj, nome: '', notas: [] }
      const fornecedor = { ...grupo, nomeNoSicaf: item.nome || '', erro: item.erro || null, bytes: null, nomeDoArquivo: item.nomeDoArquivo, avisos: [], pediuSicaf: !item.semSicaf, pediuSimples: Boolean(item.simples), salvo: Boolean(item.salvo), simplesSalvo: Boolean(item.simples && item.simples.salvo) }
      // v0.18.0: consulta do Simples Nacional (PDF da extensão, com texto) vai para a Consulta.
      if (item.simples && item.simples.arquivo) {
        fornecedor.simplesBytes = regras.deBase64(item.simples.arquivo)
        fornecedor.simplesArquivo = item.simples.nomeDoArquivo
        fornecedor.nomeConsulta = simplesNacional.nomeDaConsulta(item.simples.nome || fornecedor.nomeNoSicaf || grupo.nome)
        fornecedor.nomeNoSimples = item.simples.nome || ''
      } else if (item.simples) {
        fornecedor.simplesErro = item.simples.erro || 'A consulta do Simples Nacional não foi feita.'
      }
      if (item.arquivo) {
        fornecedor.bytes = regras.deBase64(item.arquivo)
        try {
          const lido = regras.lerPdfDoSicaf(await pdfTexto.textoDoPdf(fornecedor.bytes))
          if (lido.cnpj && lido.cnpj !== item.cnpj) fornecedor.avisos.push({ nivel: 'vermelho', texto: `O PDF do SICAF é de outro CNPJ (${regras.formatarCnpj(lido.cnpj)}).` })
          // v0.18.2: a razão social do próprio PDF vale mais que a lida na página do SICAF.
          if (lido.razaoSocial) fornecedor.nomeNoSicaf = lido.razaoSocial
        } catch (erro) {
          fornecedor.avisos.push({ nivel: 'amarelo', texto: 'Não consegui ler o PDF do SICAF para conferir o CNPJ.' })
        }
      }
      // v0.18.6: nome da Consulta sem PDF (Simples pulado ou com erro), para manter a ordem da árvore.
      if (!fornecedor.nomeConsulta) fornecedor.nomeConsulta = simplesNacional.nomeDaConsulta(fornecedor.nomeNoSicaf || grupo.nome)
      fornecedores.push(fornecedor)
    }
    // v0.40.0 (etapa 3, D15): SICAF da matriz de uma filial: entra no lugar do SICAF que faltou, na mesma janela.
    if (pedido && pedido.matrizDe) {
      const { fornecedor: filial, fornecedores: todos, pedido: original } = pedido.matrizDe
      const achado = fornecedores[0]
      filial.matrizBuscada = true
      if (achado && achado.bytes) {
        Object.assign(filial, { bytes: achado.bytes, nomeDoArquivo: achado.nomeDoArquivo, nomeNoSicaf: achado.nomeNoSicaf || filial.nomeNoSicaf, salvo: achado.salvo, erro: null })
        filial.avisos = [...filial.avisos, ...achado.avisos, { nivel: 'amarelo', texto: `SICAF da matriz ${regras.formatarCnpj(achado.cnpj)}: a filial não tem SICAF próprio.` }]
      } else {
        filial.avisos = [...filial.avisos, { nivel: 'vermelho', texto: `Matriz ${regras.formatarCnpj((achado && achado.cnpj) || '')}: ${(achado && achado.erro) || 'o SICAF não respondeu.'}` }]
      }
      mostrarResultadoDoSicaf(todos, { ...(original || {}), jaBuscado: true })
      return
    }
    // v0.38.0: com as caixas, a empresa que não precisou de SICAF nem Simples ainda pode ganhar TCU e Anexo.
    for (const grupo of (pedido && pedido.oQue && pedido.grupos) || []) {
      if (!fornecedores.some(outro => outro.cnpj === grupo.cnpj)) fornecedores.push({ ...grupo, nomeNoSicaf: '', avisos: [], pediuSicaf: false, pediuSimples: false })
    }
    mostrarResultadoDoSicaf(fornecedores, pedido)
  }

  function linkDoPdf (bytes) {
    const link = criar('a', { textContent: 'Ver o PDF', target: '_blank', rel: 'noopener' })
    link.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
    return link
  }

  // v0.44.0 (spec dividir-sicaf-sei, etapa 2): Instrumento de Cobrança já cadastrado e cadastro que falta em sicaf-ic.js.
  // textoDoDocumento é criado mais abaixo: vai embrulhado, lido só na hora da chamada.
  partes.ic = ExtensaoIFTO.sicafIc.criar({ regras, seiPedidos, janela, regrasIc, navegador, criar, opcoes: () => opcoes, partes, pedirAoFundo, linkDoPdf, janelaDoResultado: () => janelaDoResultado, textoDoDocumento: doc => textoDoDocumento(doc), arvoreDoTrecho })

  // v0.40.0 (etapa 3): o botão "Instrumento de Cobrança" (sites/sei/instrumento-cobranca.js) usa a mesma leitura
  // das notas, a mesma conferência com o ateste e a mesma busca no site.
  ExtensaoIFTO.notasDoProcesso = { abrirCadastroIc: (...args) => partes.ic.abrirCadastroIc(...args), pacoteDoCadastro: (...args) => partes.notas.pacoteDoCadastro(...args), lerDadosDaNota: (...args) => partes.notas.lerDadosDaNota(...args), analisar: (...args) => analisar(...args), conferir: (...args) => partes.notas.conferir(...args), buscarIcs: (...args) => partes.ic.buscarIcs(...args), linkDoPdf: (...args) => linkDoPdf(...args), icNaJanelaAberta: (numeroIc, ic) => Boolean(janelaDoResultado && janelaDoResultado.receberIc && janelaDoResultado.receberIc(numeroIc, ic)), arvoreDoTrecho: (...args) => arvoreDoTrecho(...args) }
  // v0.40.0 (etapa 2b, D43): Consulta Consolidada do TCU de cada fornecedor, pedida ao fundo da extensão (que
  // consulta o site do TCU sem abrir aba). Cadastro fora do ar: o PDF entra assim mesmo, com aviso amarelo.
  async function buscarTcu (fornecedores) {
    if (!fornecedores.length) return
    // v0.42.1 (usuário, 03/12/2026): × cancela a consulta (o fundo aborta os pedidos ao site) e o fluxo todo (devolve 'cancelado').
    const aberta = janela.abrir({ titulo: 'Consultando o TCU', aoCancelar: () => pedirAoFundo({ tipo: 'tcuCancelar' }), conteudo: [criar('p', { textContent: `Consultando a Consulta Consolidada do TCU de ${fornecedores.length === 1 ? '1 empresa' : fornecedores.length + ' empresas'} (de 3 a 10 segundos cada)…` }), criar('p', { className: 'apoio', textContent: 'Para parar, clique no × no canto da janela.' })], botoes: [] })
    const resposta = await pedirAoFundo({ tipo: 'tcuBuscar', cnpjs: fornecedores.map(fornecedor => fornecedor.cnpj) })
    if (aberta.cancelada) return 'cancelado'
    aberta.fechar()
    for (const fornecedor of fornecedores) {
      fornecedor.pediuTcu = true
      const achado = resposta && resposta.resultados ? resposta.resultados[fornecedor.cnpj] : null
      if (achado && achado.arquivo) {
        Object.assign(fornecedor, { temTcu: true, jaTemTcu: false, tcuBytes: regras.deBase64(achado.arquivo), tcuArquivo: achado.nomeDoArquivo, nomeNoTcu: achado.razaoSocial || '', tcuAvisos: achado.avisos || [] })
      } else {
        fornecedor.tcuErro = resposta && resposta.semPermissao
          ? 'A extensão não tem permissão para o site do TCU. Nas configurações, em "SICAF e Simples Nacional", clique em "Permitir acesso ao Compras.gov.br, ao Simples Nacional e ao TCU".'
          : (achado && achado.erro) || 'O site do TCU não respondeu.'
      }
    }
  }

  // ---------- Matriz de uma filial sem SICAF (v0.40.0, spec documentos-do-cnpj, D15) ----------
  // Em toda busca do SICAF (janela do CNPJ e janela das notas): a filial que o SICAF não achou ganha o botão
  // "Buscar a matriz"; o SICAF da matriz volta para a mesma janela, no lugar do que faltou.
  let janelaDoResultado = null
  function botaoDaMatriz (fornecedor, fornecedores, pedido) {
    const matriz = fornecedor.pediuSicaf && fornecedor.erro && !fornecedor.bytes && !fornecedor.matrizBuscada ? regras.matrizDaFilial(fornecedor.cnpj) : null
    if (!matriz) return null
    const botao = criar('button', { type: 'button', className: 'acao', textContent: 'Buscar a matriz ' + regras.formatarCnpj(matriz) })
    botao.addEventListener('click', () => {
      if (janelaDoResultado) janelaDoResultado.fechar()
      const aberta = janela.abrir({ titulo: 'Buscar a matriz', conteudo: [criar('p', { textContent: 'Conferindo a matriz da empresa…' })], botoes: [] })
      const grupo = { cnpj: matriz, nome: fornecedor.nomeNoSicaf || fornecedor.nome || '', notas: [], precisaSicaf: true, precisaSimples: false }
      const voltar = () => mostrarResultadoDoSicaf(fornecedores, { ...(pedido || {}), jaBuscado: true })
      buscarNoSicaf([grupo], null, aberta, 'sicaf', voltar, null, { matrizDe: { fornecedor, fornecedores, pedido } })
    })
    return criar('p', { className: 'apoio' }, ['A filial pode não ter SICAF próprio. ', botao])
  }

  // ---------- Confirmação e inclusão no SEI (v0.14.0) ----------
  // Na CGOC: por fornecedor Sicaf (com o PDF) e Consulta, por nota um Anexo; nas outras unidades, só o
  // Sicaf (etapa 6). Nada é escrito no SEI antes do clique em "Incluir no processo".
  async function mostrarResultadoDoSicaf (fornecedores, pedido) {
    const quais = (pedido && pedido.quais) || (regras.ehCgoc(unidade) ? 'tudo' : 'sicaf')
    const lida = await arvoreDoTrecho()
    // CNPJ escolhido: as notas pendentes desse fornecedor ganham o Anexo. v0.40.0 (spec documentos-do-cnpj): só
    // com "Instrumento de Cobrança" marcado; as notas são lidas antes da busca do Instrumento no site.
    const querAnexo = pedido && pedido.oQue ? pedido.oQue.anexo : quais === 'tudo'
    // v0.40.0 (etapa 3): de volta da busca da matriz, nada é buscado de novo (notas, Instrumento, TCU).
    const jaBuscado = Boolean(pedido && pedido.jaBuscado)
    if (querAnexo && !jaBuscado && lida && !(pedido && pedido.resultado) && !(pedido && pedido.oQue && pedido.oQue.notasEscolhidas)) {
      try {
        const analise = await analisar()
        for (const fornecedor of fornecedores) {
          if (!fornecedor.notas.length && analise) fornecedor.notas = analise.situacao.notas.filter(nota => nota.cnpj === fornecedor.cnpj && !nota.anexoFeito)
        }
      } catch (erro) {
        console.warn('[extensão IFTO] Não consegui ler as notas do processo:', erro.message)
      }
    }
    if (!jaBuscado && pedido && pedido.oQue && pedido.oQue.anexo && comIc() && lida && await partes.ic.buscarIcs(fornecedores, lida.numero) === 'cancelado') return
    // v0.18.2: última conferência, com a árvore de agora: Sicaf ou Consulta que já está no processo com o
    // CNPJ deste fornecedor não é incluído de novo.
    const existentes = lida ? await jaNoProcesso(lida) : null
    for (const fornecedor of fornecedores) {
      fornecedor.jaTemSicaf = Boolean(existentes && existentes.cnpjsComSicaf.has(fornecedor.cnpj))
      fornecedor.jaTemConsulta = Boolean(existentes && existentes.raizesComConsulta.has(regras.raizDoCnpj(fornecedor.cnpj)))
      // v0.37.0: Sicaf/Consulta cujo PDF não abriu, com o nome deste fornecedor na árvore, também conta.
      if (existentes && existentes.naoLidos.length) {
        const nomes = [fornecedor.nomeNoSicaf, fornecedor.nomeNoSimples, fornecedor.nome, ...(fornecedor.notas || []).map(nota => nota.fornecedor)].filter(Boolean)
        const doNome = docs => docs.filter(doc => nomes.some(nome => regras.nomesParecidos(nome, regras.nomeDoDocumento(doc.rotulo))))
        const sicafs = doNome(existentes.naoLidos.filter(doc => existentes.inicial.sicafs.includes(doc)))
        const consultas = doNome(existentes.naoLidos.filter(doc => existentes.inicial.consultas.includes(doc)))
        if (sicafs.length) fornecedor.jaTemSicaf = true
        if (consultas.length) fornecedor.jaTemConsulta = true
        for (const doc of [...sicafs, ...consultas]) existentes.peloNome.add(doc.id)
      }
      // v0.40.0 (D44): caixa que começou desmarcada (o documento já estava no processo) e a pessoa marcou: busca e
      // inclui de novo (ex.: processo parado muito tempo, certidões do SICAF vencidas).
      if (pedido && pedido.oQue && pedido.oQue.forcarSicaf) fornecedor.jaTemSicaf = false
      if (pedido && pedido.oQue && pedido.oQue.forcarSimples) fornecedor.jaTemConsulta = false
      fornecedor.temPdf = Boolean(fornecedor.bytes) && !fornecedor.jaTemSicaf
      fornecedor.temSimples = Boolean(fornecedor.simplesBytes) && !fornecedor.jaTemConsulta
      // v0.18.6 (spec sicaf-em-branco): Sicaf/Consulta sem PDF já no processo, deste fornecedor.
      fornecedor.sicafSemPdf = existentes ? regras.doFornecedor(existentes.nomeados, 'sicaf', fornecedor, existentes.cnpjsDosVizinhos) : null
      fornecedor.consultaSemPdf = existentes ? regras.doFornecedor(existentes.nomeados, 'consulta', fornecedor, existentes.cnpjsDosVizinhos) : null
      fornecedor.outraUnidade = [fornecedor.sicafSemPdf, fornecedor.consultaSemPdf].some(achado => achado && achado.outraUnidade)
      // v0.38.0: Consulta Consolidada TCU deste fornecedor já no trecho do processo (pelo nome na árvore).
      const nomesDele = [fornecedor.nomeNoSicaf, fornecedor.nomeNoSimples, fornecedor.nome, ...(fornecedor.notas || []).map(nota => nota.fornecedor)].filter(Boolean)
      fornecedor.jaTemTcu = Boolean(lida) && regras.trechoPendente(lida.documentos).some(doc => regras.tipoNaArvore(doc.rotulo) === 'tcu' && nomesDele.some(nome => regras.nomesParecidos(nome, regras.nomeDoDocumento(doc.rotulo))))
    }
    // v0.40.0 (etapa 2b do Instrumento de Cobrança, D43): Consulta Consolidada do TCU buscada no site (sem aba).
    if (!jaBuscado && pedido && pedido.oQue && pedido.oQue.tcu && await buscarTcu(fornecedores.filter(fornecedor => !fornecedor.outraUnidade && (!fornecedor.jaTemTcu || pedido.oQue.forcarTcu))) === 'cancelado') return
    const naoLidos = existentes ? existentes.naoLidos : []
    // v0.16.0: Sicaf, Consulta e Anexo em branco depois da última Folha são preenchidos em vez de criar outros.
    // v0.38.0: janela das notas: o que a pessoa marcou nas caixas.
    const oQue = (pedido && pedido.oQue) ? { ...pedido.oQue, ordem: true } : { sicaf: quais !== 'simples', simples: quais !== 'sicaf', anexo: quais === 'tudo' }
    const paraIncluir = regras.documentosParaIncluir(fornecedores, oQue)
    for (const item of paraIncluir) {
      const fornecedor = fornecedores.find(outro => outro.cnpj === item.cnpj)
      item.semPdfDoProcesso = null
      if (item.tipo === 'Sicaf') item.semPdfDoProcesso = fornecedor.sicafSemPdf
      if (item.tipo === 'Consulta') item.semPdfDoProcesso = fornecedor.consultaSemPdf
    }
    const itens = regras.aproveitarEmBranco(paraIncluir, lida ? lida.documentos : [])
    for (const item of itens) {
      const fornecedor = fornecedores.find(outro => outro.cnpj === item.cnpj)
      if (item.semPdf) continue
      if (item.tipo === 'Sicaf') item.arquivo = { bytes: fornecedor.bytes, nome: fornecedor.nomeDoArquivo || regras.nomeDoArquivo(fornecedor.cnpj) }
      if (item.tipo === 'Consulta' && !item.tcu) item.arquivo = { bytes: fornecedor.simplesBytes, nome: fornecedor.simplesArquivo }
      if (item.tcu && fornecedor.tcuBytes) item.arquivo = { bytes: fornecedor.tcuBytes, nome: fornecedor.tcuArquivo }
      // v0.40.0 (etapa 2): PDF do Instrumento de Cobrança já cadastrado no Contratos.gov.br.
      const nota = item.tipo === 'Anexo' ? (fornecedor.notas || []).find(outra => outra.id === item.notaId) : null
      if (nota && nota.ic) item.arquivo = { bytes: nota.ic.bytes, nome: nota.ic.nomeDoArquivo }
    }
    const { nomeDoItem } = regras
    const linhaDaBusca = (site, erro, salvo, bytes) => {
      if (erro) return criar('p', { className: 'aviso vermelho', textContent: `${site}: ${erro}` })
      return criar('p', {}, [`PDF do ${site} obtido agora` + (salvo ? ' (cópia na pasta Downloads). ' : '. '), linkDoPdf(bytes)])
    }
    const doEmBranco = item => {
      if (!item.emBranco) return ''
      if (item.anexoDoProcesso) return ` – no documento que já está no processo (${item.emBranco.sei})`
      return item.nomeArvore || item.arquivo ? ` – no ${item.tipo} em branco ${item.emBranco.sei}` : ` – já existe em branco (${item.emBranco.sei})`
    }
    const textoDoItem = item => nomeDoItem(item) + (item.arquivo ? ' (com o PDF)' : '') +
      (item.tcu && item.semPdf ? ' – em branco (a consulta do TCU não veio)' : item.semPdf ? ' – sem PDF (complete depois, para manter a ordem)' : '') + doEmBranco(item)
    const linhasDosItens = new Map()
    const cartoes = fornecedores.map(fornecedor => {
      const doFornecedor = itens.filter(item => item.cnpj === fornecedor.cnpj)
      return criar('div', { className: 'cartao' }, [
        criar('h2', { textContent: regras.formatarCnpj(fornecedor.cnpj) + (fornecedor.nomeNoSicaf ? ' – ' + fornecedor.nomeNoSicaf : '') }),
        fornecedor.pediuSicaf ? linhaDaBusca('SICAF', fornecedor.erro, fornecedor.salvo, fornecedor.bytes) : null,
        botaoDaMatriz(fornecedor, fornecedores, pedido),
        fornecedor.pediuSimples ? linhaDaBusca('Simples Nacional', fornecedor.simplesErro, fornecedor.simplesSalvo, fornecedor.simplesBytes) : null,
        fornecedor.pediuTcu ? linhaDaBusca('TCU', fornecedor.tcuErro, false, fornecedor.tcuBytes) : null,
        ...(fornecedor.tcuAvisos || []).map(aviso => criar('p', { className: 'aviso ' + aviso.nivel }, [aviso.texto + ' ', ...(aviso.link ? [criar('a', { href: aviso.link, target: '_blank', rel: 'noopener', textContent: 'Consultar à mão' })] : [])])),
        fornecedor.jaTemSicaf ? criar('p', { className: 'aviso verde', textContent: 'O Sicaf deste fornecedor já está no processo: não será incluído de novo.' }) : null,
        fornecedor.jaTemConsulta ? criar('p', { className: 'aviso verde', textContent: 'A Consulta do Simples Nacional deste fornecedor já está no processo: não será incluída de novo.' }) : null,
        fornecedor.outraUnidade ? criar('p', { className: 'aviso vermelho', textContent: `O ${fornecedor.sicafSemPdf && fornecedor.sicafSemPdf.outraUnidade ? 'Sicaf' : 'Consulta do Simples Nacional'} sem PDF desta empresa foi criado por outra unidade; só ela pode anexar o PDF. Nada será incluído para esta empresa.` }) : null,
        ...fornecedor.avisos.map(aviso => criar('p', { className: 'aviso ' + aviso.nivel, textContent: aviso.texto })),
        ...partes.ic.linhasDoIc(fornecedor),
        doFornecedor.length ? criar('p', { className: 'apoio', textContent: 'Será incluído:' }) : null,
        doFornecedor.length ? criar('ul', {}, doFornecedor.map(item => { const li = criar('li', { textContent: textoDoItem(item) }); linhasDosItens.set(item, li); return li })) : null
      ])
    })
    // Sicaf ou Consulta do processo que não abriu: não dá para saber de quem é; a pessoa confere.
    // v0.37.0: o que foi contado pelo nome ganha um aviso próprio.
    const contados = naoLidos.filter(doc => existentes.peloNome.has(doc.id))
    const semDono = naoLidos.filter(doc => !existentes.peloNome.has(doc.id))
    if (contados.length) cartoes.push(criar('p', { className: 'aviso amarelo', textContent: 'Não consegui abrir ' + contados.map(doc => doc.rotulo).join(', ') + '. Pelo nome na árvore, contei como já incluído para este fornecedor. Confira na árvore.' }))
    if (semDono.length) cartoes.push(criar('p', { className: 'aviso amarelo', textContent: 'Não consegui abrir ' + semDono.map(doc => doc.rotulo).join(', ') + ' para ver de qual fornecedor é. Confira na árvore antes de incluir.' }))
    const botoesDeFechar = [{ texto: 'Fechar', tipo: 'principal', aoClicar: j => j.cancelar() }]
    // v0.41.2 (usuário, 03/12/2026): fechar a janela (×, Esc, Fechar ou Cancelar) para o Instrumento de Cobrança que ela abriu.
    const aoCancelar = () => pedirAoFundo({ tipo: 'icCancelar' })
    if (!lida) {
      janelaDoResultado = janela.abrir({ titulo: TITULOS[quais], conteudo: [...cartoes, criar('p', { className: 'apoio', textContent: 'Para incluir no SEI, abra o processo e clique de novo.' })], botoes: botoesDeFechar, aoCancelar })
      return
    }
    if (!itens.length) {
      janelaDoResultado = janela.abrir({ titulo: TITULOS[quais], conteudo: cartoes, botoes: botoesDeFechar, aoCancelar })
      return
    }
    const temVermelho = fornecedores.some(fornecedor => fornecedor.temPdf && fornecedor.avisos.some(aviso => aviso.nivel === 'vermelho'))
    const alerta = criar('p', { className: 'aviso vermelho', hidden: true, textContent: 'Há avisos em vermelho. Confira antes de incluir.' })
    let confirmouVermelho = false
    const anexosExistentes = itens.filter(item => item.anexoDoProcesso)
    const precisaConfirmarAnexo = Boolean(pedido && pedido.oQue && pedido.oQue.confirmarAnexo && anexosExistentes.length)
    const perguntaAnexo = criar('p', { className: 'aviso amarelo', hidden: true, textContent: anexosExistentes.map(item => `Colocar o PDF no ${String(item.anexoDoProcesso.rotulo || 'Anexo').trim()}?`).join(' ') })
    let confirmouAnexo = false
    janelaDoResultado = janela.abrir({
      titulo: 'Incluir no processo ' + (lida.numero || ''),
      conteudo: [...cartoes, alerta, perguntaAnexo],
      aoCancelar,
      botoes: [
        { texto: 'Cancelar', aoClicar: j => j.cancelar() },
        // v0.18.5: volta à janela das notas (ou do CNPJ) com as escolhas feitas.
        ...(pedido && pedido.voltar ? [{ texto: 'Voltar', aoClicar: j => { j.fechar(); pedido.voltar() } }] : []),
        {
          texto: `Incluir no processo (${itens.length})`,
          tipo: 'principal',
          aoClicar: j => {
            if (temVermelho && !confirmouVermelho) {
              confirmouVermelho = true
              alerta.hidden = false
              const incluir = j.botoes[j.botoes.length - 1]
              incluir.textContent = 'Incluir mesmo assim'
              incluir.className = 'acao perigo'
              return
            }
            // v0.40.0 (spec documentos-do-cnpj, D11): PDF num Anexo que já está no processo pergunta antes.
            if (precisaConfirmarAnexo && !confirmouAnexo) {
              confirmouAnexo = true
              perguntaAnexo.hidden = false
              j.botoes[j.botoes.length - 1].textContent = 'Sim, incluir'
              return
            }
            j.incluindo = true
            seiPedidos.incluirNaJanela(itens, j, nomeDoItem)
          }
        }
      ]
    })
    // v0.41.1: tem documentos para incluir (o botão "Abrir Contratos.gov.br" não fecha esta janela).
    janelaDoResultado.temItens = true
    // v0.41.2 (usuário, 03/12/2026, processo 23236.003685/2025-44): Instrumento de Cobrança salvo no site com esta
    // janela ainda esperando o clique: o PDF entra no Anexo da nota aqui. Antes abria outra janela, e cada uma
    // criava o seu Anexo (um vazio e outro com o PDF).
    const estaJanela = janelaDoResultado
    estaJanela.receberIc = (numeroIc, ic) => {
      if (estaJanela.incluindo || !estaJanela.corpo.isConnected) return false
      const daNota = item => fornecedores.flatMap(fornecedor => fornecedor.notas || []).find(nota => nota.id === item.notaId)
      const item = itens.find(item => item.tipo === 'Anexo' && !item.arquivo && daNota(item) && daNota(item).numeroIc === numeroIc)
      if (!item) return false
      daNota(item).ic = ic
      item.arquivo = { bytes: ic.bytes, nome: ic.nomeDoArquivo }
      const linha = linhasDosItens.get(item)
      if (linha) linha.textContent = textoDoItem(item)
      estaJanela.corpo.insertBefore(criar('p', { className: 'aviso verde' }, [`Nota ${numeroIc}: Instrumento de Cobrança nº ${ic.numero || '?'} salvo no Contratos.gov.br; o PDF vai para o Anexo desta nota. `, linkDoPdf(ic.bytes)]), alerta)
      return true
    }
  }

  if (!quadroArvore) return
  // v0.15.0: "Sempre ligada": botão "Incluir SICAF" em qualquer unidade, com um processo aberto (digitar ou
  // colar o CNPJ). Fora da CGOC inclui só o Sicaf com o PDF; na CGOC, também Consulta e Anexo.
  const ID_INCLUIR = 'incluir-sicaf'
  barra.botao(ID_INCLUIR, { texto: 'Incluir SICAF', titulo: 'Buscar o SICAF de um CNPJ e incluir o PDF neste processo', ordem: 16, aoClicar: () => janelaDoCnpj('', documentosDaBarra()) })
  // v0.40.0 (D7): a mesma janela da seleção; nada marcado nas configurações = só o SICAF, como antes.
  const documentosDaBarra = () => { const lista = regras.documentosDoCnpj(opcoes, unidade); return lista.length ? lista : ['sicaf'] }
  // v0.43.2 (usuário, 04/12/2026): só com o processo aberto nesta unidade (antes aparecia em qualquer página, até na
  // Pesquisa; com o processo fechado o SEI não deixa incluir).
  const desenharIncluir = () => barra.mostrar(ID_INCLUIR, opcoes.incluirSicaf === 'sempre' && ExtensaoIFTO.sei.processoAbertoNaPagina(document))

  const ID = 'sicaf'
  const botao = barra.botao(ID, { texto: 'Notas sem SICAF', titulo: '', ordem: 15, aoClicar: () => partes.notas.clicou() })
  const escreverNoBotao = texto => { botao.lastChild.textContent = ' ' + texto }
  // v0.18.0: o botão das notas só na CGOC com "Automática"; com "Sempre ligada" fica só o "Incluir SICAF".
  // v0.41.1 (usuário, 02/12/2026): na CGOC, "Sempre ligada" também mostra o aviso das notas (além do "Incluir SICAF").
  const avisoLigado = () => regras.ehCgoc(unidade) && ['automatica', 'sempre'].includes(opcoes.incluirSicaf)

  // ---------- Leitura do processo ----------
  // O que já foi lido não é lido de novo (o documento não muda depois de assinado ou incluído).
  // v0.18.2: só fica guardada a leitura que deu certo; a que falhou (ou Sicaf em branco preenchido depois,
  // com o mesmo número) é lida de novo na próxima vez. Antes a falha ficava guardada até recarregar a página
  // e a nota continuava "sem SICAF".
  const lidos = new Map()
  function lerUmaVez (chave, ler) {
    if (!lidos.has(chave)) {
      const leitura = ler()
      lidos.set(chave, leitura)
      leitura.then(valor => { if (Array.isArray(valor) && !valor.length) lidos.delete(chave) }, () => lidos.delete(chave))
    }
    return lidos.get(chave)
  }
  const lerAteste = doc => lerUmaVez('ateste' + doc.id, () => seiPedidos.pedir(doc.link).then(pagina => regras.lerAteste(ajudas.textoDoHtml(pagina.html, { linhas: true })))).catch(() => [])
  // Texto do PDF (nota, Sicaf, Consulta); null quando não abriu.
  // v0.41.0: a leitura guarda também os pedaços com a posição (para as faturas do Instrumento de Cobrança).
  // v0.41.0 (correção, 02/12/2026): documento de pasta antiga pode estar na árvore sem o endereço do arquivo (nota 9583
  // do 23236.001586/2022-85, pasta 49): abre só a pasta dele no SEI (como o clique na pasta) e pega o endereço lá.
  async function comEndereco (doc) {
    if (doc.link) return doc
    const lida = seiPedidos.arvoreAberta()
    const pasta = Number(String(doc.pasta || '').replace('PASTA', '')) || null
    console.warn('Extensão IFTO: documento sem o endereço do arquivo na árvore; abrindo a pasta dele.', { documento: doc.rotulo, pasta: doc.pasta || 'nenhuma' })
    if (!lida) return doc
    const aberta = await ExtensaoIFTO.menuDocumento.arvoreCompleta(lida, pasta)
    const achado = aberta.documentos.find(outro => outro.id === doc.id && outro.link)
    if (achado) doc.link = achado.link
    return doc
  }
  const leituraDoDocumento = doc => lerUmaVez('leitura' + doc.id, () => comEndereco(doc).then(comLink => seiPedidos.baixarPdf(comLink.link)).then(bytes => pdfTexto.lerPdf(bytes)))
  const textoDoDocumento = doc => leituraDoDocumento(doc).then(leitura => leitura.texto)
  // CNPJs dentro do PDF do Sicaf ou da Consulta; null quando não abriu (aviso na janela).
  const cnpjsDoDocumento = doc => textoDoDocumento(doc).then(regras.acharCnpjs, erro => {
    console.warn('Extensão IFTO: não consegui ler', doc.rotulo, '-', erro && erro.message)
    return null
  })

  // v0.37.0: processo longo vem em pastas e só a última fica aberta; sem Folha à vista, o trecho pendente pode
  // começar numa pasta fechada (notas 9852 e 9853 do 23236.017252/2025-76 ficavam de fora). Lê então as pastas
  // fechadas de antes (até 2 desde a v0.41.0; antes eram todas), uma vez por árvore; se o SEI não responder, fica a aberta.
  let ultimaCompleta = null
  // Árvore com as pastas de antes abertas (até 2); se o SEI não abrir, a mesma árvore.
  const comPastasAnteriores = lida => ExtensaoIFTO.menuDocumento.arvoreCompleta(lida).catch(() => lida)
  async function arvoreDoTrecho () {
    const lida = quadroArvore ? seiPedidos.arvoreAberta() : null
    if (!lida || !lida.linkAbrirPastas || lida.documentos.some(doc => regras.tipoNaArvore(doc.rotulo) === 'folha')) return lida
    const chave = lida.idProcesso + ':' + lida.documentos.map(doc => doc.id).join(',')
    if (!ultimaCompleta || ultimaCompleta.chave !== chave) {
      ultimaCompleta = { chave, leitura: ExtensaoIFTO.menuDocumento.arvoreCompleta(lida).then(completa => completa.documentos) }
      ultimaCompleta.leitura.catch(erro => { console.warn('[extensão IFTO] Não consegui abrir as pastas da árvore:', erro && erro.message); ultimaCompleta = null })
    }
    try { return { ...lida, documentos: await ultimaCompleta.leitura } } catch (erro) { return lida }
  }

  // v0.18.2: Sicaf e Consulta com arquivo depois da última Folha, com os CNPJs de dentro de cada PDF.
  // Usado no aviso, no clique, no CNPJ selecionado e de novo logo antes de incluir.
  async function jaNoProcesso (lida) {
    const inicial = regras.situacaoDoProcesso(lida.documentos)
    const cnpjsDosSicafs = {}
    const cnpjsDasConsultas = {}
    const naoLidos = []
    for (const doc of inicial.sicafs) { const cnpjs = await cnpjsDoDocumento(doc); if (cnpjs) cnpjsDosSicafs[doc.id] = cnpjs; else naoLidos.push(doc) }
    for (const doc of inicial.consultas) { const cnpjs = await cnpjsDoDocumento(doc); if (cnpjs) cnpjsDasConsultas[doc.id] = cnpjs; else naoLidos.push(doc) }
    // v0.37.0 (decidido em 26/11/2026): PDF que não abriu conta pelo nome na árvore (nota, ateste ou texto da nota).
    const peloNome = new Set()
    if (naoLidos.length) {
      const atestes = {}
      for (const doc of inicial.atestes) atestes[doc.id] = await lerAteste(doc)
      const cnpjsDasNotas = {}
      const textosDasNotas = {}
      for (const nota of inicial.notas) {
        textosDasNotas[nota.id] = await textoDoDocumento(nota).catch(() => '')
        cnpjsDasNotas[nota.id] = regras.cnpjsDaNota(textosDasNotas[nota.id])
      }
      const { notas } = regras.situacaoDoProcesso(lida.documentos, { atestes })
      for (const doc of naoLidos) {
        const cnpjs = regras.cnpjsPeloNome(doc, notas, { cnpjsDasNotas, textosDasNotas })
        if (!cnpjs.length) continue
        peloNome.add(doc.id)
        if (inicial.sicafs.includes(doc)) cnpjsDosSicafs[doc.id] = cnpjs
        else cnpjsDasConsultas[doc.id] = cnpjs
      }
    }
    // v0.18.6: Sicaf/Consulta sem PDF e com nome, em toda a árvore, com os CNPJs do vizinho que tem PDF.
    const nomeados = regras.semPdfNomeados(lida.documentos)
    const cnpjsDosVizinhos = { ...cnpjsDosSicafs, ...cnpjsDasConsultas }
    for (const { vizinho } of nomeados) if (vizinho && !cnpjsDosVizinhos[vizinho.id]) cnpjsDosVizinhos[vizinho.id] = (await cnpjsDoDocumento(vizinho)) || []
    return {
      nomeados,
      cnpjsDosVizinhos,
      inicial,
      cnpjsDosSicafs,
      cnpjsDasConsultas,
      naoLidos,
      peloNome,
      cnpjsComSicaf: new Set(Object.values(cnpjsDosSicafs).flat()),
      raizesComConsulta: new Set(Object.values(cnpjsDasConsultas).flat().map(regras.raizDoCnpj))
    }
  }

  // Situação do processo aberto: notas pendentes e o que já existe depois da última Folha.
  async function analisar () {
    const lida = await arvoreDoTrecho()
    if (!lida) return null
    const existentes = await jaNoProcesso(lida)
    const { inicial, cnpjsDosSicafs, cnpjsDasConsultas, cnpjsComSicaf, raizesComConsulta, naoLidos, nomeados } = existentes
    if (!inicial.notas.length) return { lida, situacao: inicial, cnpjsComSicaf, raizesComConsulta, naoLidos, nomeados }
    const atestes = {}
    for (const doc of inicial.atestes) atestes[doc.id] = await lerAteste(doc)
    // v0.18.2: CNPJ do emitente lido na própria nota (o mesmo que a busca usa).
    const cnpjsDasNotas = {}
    for (const nota of inicial.notas) cnpjsDasNotas[nota.id] = await textoDoDocumento(nota).then(regras.cnpjsDaNota, () => [])
    const situacao = regras.situacaoDoProcesso(lida.documentos, { atestes, cnpjsDosSicafs, cnpjsDasConsultas, cnpjsDasNotas, comIc: comIc() })
    return { lida, situacao, cnpjsComSicaf, raizesComConsulta, naoLidos, nomeados }
  }

  // ---------- Aviso na barra ----------
  let vez = 0
  async function atualizar () {
    if (!avisoLigado() || !ExtensaoIFTO.sei.processoAbertoNaPagina(document)) { barra.mostrar(ID, false); avisarSemPdf([]); return }
    const minhaVez = ++vez
    let resultado = null
    try { resultado = await analisar() } catch (erro) { resultado = null }
    if (minhaVez !== vez) return
    avisarSemPdf(resultado ? resultado.nomeados.filter(achado => achado.antesDaFolha) : [])
    const pendentes = resultado ? resultado.situacao.pendentes : []
    if (!pendentes.length) { barra.mostrar(ID, false); return }
    escreverNoBotao(regras.textoDoAviso(pendentes, { comIc: comIc() }) + ' – Buscar')
    botao.title = `Notas fiscais depois da última Folha de Encaminhamento sem SICAF ou Simples Nacional${comIc() ? ' ou sem o PDF do Instrumento de Cobrança' : ''}:\n` +
      pendentes.map(nota => `Nota ${nota.numero || '?'} – ${nota.fornecedor || 'fornecedor não identificado'}`).join('\n')
    barra.mostrar(ID, true)
  }

  // v0.18.6 (R7, usuário 18/11/2026: só aviso): Sicaf ou Consulta sem PDF antes da última Folha (processo
  // indo para o financeiro). Só avisa; o PDF é anexado à mão no SEI.
  const ID_SEM_PDF = 'sicaf-sem-pdf'
  const botaoSemPdf = barra.botao(ID_SEM_PDF, { texto: '', ordem: 14, aoClicar: () => window.alert(botaoSemPdf.title) })
  botaoSemPdf.style.color = '#9B1C1C'
  botaoSemPdf.style.fontWeight = 'bold'
  function avisarSemPdf (achados) {
    if (!achados.length) { barra.mostrar(ID_SEM_PDF, false); return }
    const nomes = achados.map(achado => (achado.tipo === 'sicaf' ? 'Sicaf' : 'Consulta') + ' sem PDF: ' + (achado.nome || achado.doc.rotulo))
    botaoSemPdf.lastChild.textContent = ' ' + (nomes.length === 1 ? nomes[0] : `${nomes.length} documentos sem PDF`)
    botaoSemPdf.title = 'Antes da última Folha de Encaminhamento há documento sem o PDF:\n' + nomes.join('\n') +
      '\nAnexe o PDF no SEI: clique no documento e em "Alterar Documento Externo".'
    barra.mostrar(ID_SEM_PDF, true)
  }

  // A árvore recarrega sozinha (documento incluído, processo trocado): lê de novo.
  let espera = null
  const atualizarDepois = () => { clearTimeout(espera); espera = setTimeout(() => { desenharIncluir(); atualizar() }, 400) }
  quadroArvore.addEventListener('load', atualizarDepois)

  // v0.44.0 (spec dividir-sicaf-sei, etapa 1): notas sem SICAF e preparo do Instrumento de Cobrança em sicaf-notas.js.
  partes.notas = ExtensaoIFTO.sicafNotas.criar({ ExtensaoIFTO, regras, configuracoes, seiPedidos, pdfTexto, janela, regrasIc, quadroArvore, navegador, criar, BUSCAR, opcoes: () => opcoes, comIc, guardarPacote: (...args) => partes.ic.guardarPacote(...args), escreverNoBotao, comEndereco, leituraDoDocumento, textoDoDocumento, cnpjsDoDocumento, comPastasAnteriores, arvoreDoTrecho, analisar, atualizarDepois, buscarFornecedores, pedirAoFundo })

  // v0.13.0: fornecedores conferidos vão para o SICAF (os que já têm Sicaf neste trecho ficam de fora).
  // v0.18.0: e para o Simples Nacional (os que já têm a Consulta com o PDF ficam de fora).
  // v0.38.0: oQue = caixas marcadas na janela das notas ({ sicaf, simples, tcu, anexo }).
  function buscarFornecedores (grupos, resultado, aberta, voltar, oQue) {
    const marcados = grupos.map(grupo => ({
      ...grupo,
      precisaSicaf: oQue.sicaf && (oQue.forcarSicaf || !resultado.cnpjsComSicaf.has(grupo.cnpj)),
      precisaSimples: oQue.simples && (oQue.forcarSimples || !resultado.raizesComConsulta.has(regras.raizDoCnpj(grupo.cnpj)))
    }))
    const faltam = marcados.filter(grupo => grupo.precisaSicaf || grupo.precisaSimples)
    const quais = oQue.sicaf && oQue.simples ? 'tudo' : oQue.sicaf ? 'sicaf' : 'simples'
    if (faltam.length) { buscarNoSicaf(marcados, resultado, aberta, quais, voltar, oQue); return }
    // Nada a buscar nos sites: segue direto para a lista do que incluir (TCU e Instrumento de Cobrança).
    if (oQue.tcu || oQue.anexo) {
      aberta.fechar()
      mostrarResultadoDoSicaf(marcados.map(grupo => ({ ...grupo, nomeNoSicaf: '', avisos: [], pediuSicaf: false, pediuSimples: false })), { grupos: marcados, resultado, quais: 'tudo', voltar, oQue })
      return
    }
    aberta.trocarConteudo([criar('p', { textContent: 'Todos esses fornecedores já têm Sicaf e Consulta do Simples Nacional neste trecho do processo.' })])
    aberta.trocarBotoes([{ texto: 'Voltar', aoClicar: j => { j.fechar(); voltar() } }, { texto: 'Fechar', tipo: 'principal', aoClicar: j => j.fechar() }])
  }

  navegador.storage.onChanged.addListener(async (mudancas, area) => {
    if (area !== 'local' || !mudancas.configuracoes) return
    opcoes = await configuracoes.lerConfiguracoes()
    desenharIncluir()
    atualizarDepois()
  })

  desenharIncluir()
  atualizarDepois()
})()
