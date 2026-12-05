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
  const { sicaf: regras, simplesNacional, configuracoes, barra, seiPedidos, pdfTexto, janela, instrumentoCobranca: regrasIc } = ExtensaoIFTO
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
  // v0.40.0 (spec instrumento-cobranca, etapa 2): a busca do Instrumento de Cobrança no Contratos.gov.br espera
  // o resultado aqui; comIc = função ligada nas configurações (conta e busca a nota sem o PDF do Instrumento).
  let esperaIc = null
  // v0.41.0: aba da busca que ficou aberta para virar a tela de cadastro (nota sem Instrumento de Cobrança).
  let abaLivreIc = null
  const comIc = () => Boolean(opcoes.instrumentoCobranca && regrasIc)

  // ---------- CNPJ escolhido (seleção, menu do botão direito ou campo da janela) ----------
  navegador.runtime.onMessage.addListener((recado, remetente, responder) => {
    if (!recado) return
    // v0.45.0 (F15): a pessoa confirmou no site o contrato do tipo Empenho da nota de material: esta aba (com o
    // processo aberto e a nota à espera) prepara os dados e abre o cadastro na aba da lista. Não salva o contrato.
    if (recado.tipo === 'icContratoEmpenho') {
      const nota = esperandoEmpenho.get(chaveDoEmpenho(recado.processo, recado.empenho))
      if (!nota) { responder({ recebido: false }); return }
      responder({ recebido: true })
      esperandoEmpenho.delete(chaveDoEmpenho(recado.processo, recado.empenho))
      cadastrarNoEmpenho(nota, recado.contrato, recado.aba)
      return
    }
    if (recado.tipo === 'icPronto') {
      responder({ recebido: true })
      abaLivreIc = recado.abaLivre == null ? null : recado.abaLivre
      if (esperaIc) esperaIc(recado.resultados || {})
      esperaIc = null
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

  // ---------- Instrumento de Cobrança já cadastrado (v0.40.0, spec instrumento-cobranca, etapa 2) ----------
  // Para cada nota sem o PDF do Instrumento no Anexo: procura no Contratos.gov.br, nos contratos salvos para o
  // processo (D24), pelo número da nota (D12, D26). Achou: nota.ic (PDF da página "Visualizar"); não: nota.icErro.
  // soEstes: só estes contratos (botão "Instrumento de Cobrança", contrato já escolhido).
  async function buscarIcs (fornecedores, processo, soEstes = null, { cadastrar = true } = {}) {
    // v0.41.0 (usuário, 02/12/2026): empresa com 2 ou mais contratos no processo: a pessoa diz antes de qual contrato é
    // cada nota (ou "Não sei", que procura em todos, como antes). Não fica guardado: cada nota tem um número diferente.
    const escolhidos = soEstes ? new Map() : await escolherContratos(fornecedores, processo)
    if (!escolhidos) return
    const porContrato = new Map()
    for (const fornecedor of fornecedores) {
      for (const nota of fornecedor.notas || []) {
        // v0.41.2 (usuário, 03/12/2026): Sicaf, Consulta e Instrumento entram juntos no SEI, depois do cadastro; a
        // Consulta ainda não está na árvore quando o cadastro abre: o cadastro usa o PDF que a busca acabou de trazer.
        if (fornecedor.simplesBytes) nota.consultaDaBusca = fornecedor.simplesBytes
        if (nota.anexoFeito || nota.ic) continue
        delete nota.icSemContrato // v0.41.1: de uma busca anterior, antes de o contrato ser salvo
        const contratos = soEstes || escolhidos.get(nota.id) || regrasIc.contratosDaNota(opcoes.contratosIc, processo, fornecedor.cnpj)
        // v0.40.0 (D45): sem contrato salvo, o aviso ganha o botão "Abrir Contratos.gov.br" (linhasDoIc), que procura o CNPJ lá.
        if (!contratos.length) {
          // v0.45.0 (F15): nota de material = procura no site o contrato do tipo Empenho pelo empenho do ateste.
          // v0.43.0 (usuário, 03/12/2026): ateste de material sem empenho: procura na nota; nota de material (DANFE) também
          // sem empenho = a janela pede para a pessoa digitar (só nesse caso; nas outras segue pelo CNPJ, como antes).
          // v0.43.0 (usuário, 04/12/2026): com empenho no ateste, a nota fiscal também é lida, para conferir.
          // v0.43.2 (usuário, 04/12/2026): no processo "Gestão de Contrato: Processo de Pagamento" a nota de material é de
          // um contrato: procura pelo CNPJ (escolher o contrato), como as de serviço.
          const tipoProcesso = (seiPedidos.arvoreAberta() || {}).tipoProcesso || ''
          const deContrato = regras.processoDeContrato(tipoProcesso)
          if (nota.ateste && nota.ateste.material) console.log('Extensão IFTO: Instrumento de Cobrança: nota de material', nota.numeroIc || nota.numero, '· tipo do processo:', tipoProcesso || '(não li)', deContrato ? '→ é de contrato: procuro pelo CNPJ, não pelo empenho' : '→ procuro pelo empenho')
          const material = Boolean(nota.ateste && nota.ateste.material) && !deContrato
          const doAteste = material ? regras.empenhoDaNota(nota.ateste, nota) : ''
          let conferencia = { empenho: '', origem: '', conferido: false, naNota: [] }
          let pedirEmpenho = false
          if (material) {
            const texto = nota.link ? await textoDoDocumento(nota).catch(() => '') : ''
            const modelo = regrasIc.modeloDaNota(texto)
            conferencia = regras.conferirEmpenho(doAteste, modelo === 'nfe' ? regras.empenhosDoTexto(texto) : [])
            pedirEmpenho = !conferencia.empenho && modelo === 'nfe'
            console.log('Extensão IFTO: Instrumento de Cobrança: nota', nota.numeroIc || nota.numero, '· empenho no ateste:', doAteste || 'nenhum', '· modelo da nota:', modelo || (nota.link ? 'não reconhecido' : 'nota fora da árvore lida'), '· empenhos na nota:', conferencia.naNota.join(', ') || 'nenhum', '· conferido:', conferencia.conferido ? 'sim' : conferencia.outro ? 'NÃO, a nota traz outro' : 'não', pedirEmpenho ? '· vou pedir o empenho na janela' : '')
          }
          const empenho = conferencia.empenho
          nota.icErro = empenho || pedirEmpenho ? 'O contrato do tipo Empenho desta nota ainda não foi escolhido.' : 'Este processo ainda não tem contrato ligado a ele.'
          // v0.43.0 (usuário, 04/12/2026): nome da empresa da nota, para o aviso "empenho de outra empresa" na lista do site.
          const empresa = fornecedor.nomeNoSicaf || fornecedor.nomeNoSimples || fornecedor.nome || nota.fornecedor || ''
          nota.icSemContrato = { processo, cnpj: fornecedor.cnpj, empresa, empenho, conferencia, pedirEmpenho }
          continue
        }
        if (!nota.numeroIc) { nota.icErro = 'Não consegui ler o número da nota no nome dela na árvore.'; continue }
        nota.icContratos = contratos
        const ateste = nota.ateste
        const valor = ateste && ateste.valores && ateste.valores.length === 1 && (ateste.notas || []).length <= 1 ? ateste.valores[0] : null
        for (const contrato of contratos) {
          if (!porContrato.has(contrato.id)) porContrato.set(contrato.id, [])
          porContrato.get(contrato.id).push({ notaId: nota.id, numero: nota.numeroIc, valor })
        }
      }
    }
    if (!porContrato.size) return
    const todas = fornecedores.flatMap(fornecedor => fornecedor.notas || []).filter(nota => [...porContrato.values()].flat().some(pedido => pedido.notaId === nota.id))
    const alerta = criar('p', { className: 'aviso amarelo', hidden: true, textContent: 'O Contratos.gov.br não responde há mais de 45 segundos. Se você está entrando com o gov.br, termine a entrada; se não, clique em "Pular o Contratos.gov.br".' })
    const aberta = janela.abrir({
      titulo: 'Procurando no Contratos.gov.br',
      conteudo: [
        criar('p', { textContent: `Procurando no Contratos.gov.br o Instrumento de Cobrança ${todas.length === 1 ? 'da nota ' + (todas[0].numeroIc || '') : 'de ' + todas.length + ' notas'}…` }),
        criar('p', { className: 'apoio', textContent: 'O site abre numa nova aba. Se pedir, entre com o gov.br. O resto é automático e, no fim, você volta para cá. Para parar, clique no × no canto da janela.' }),
        alerta
      ],
      aoCancelar: () => pedirAoFundo({ tipo: 'icCancelar' }),
      botoes: [{ texto: 'Pular o Contratos.gov.br', aoClicar: j => { j.botoes[0].disabled = true; pedirAoFundo({ tipo: 'icPular' }) } }]
    })
    const chegou = new Promise(resolve => { esperaIc = resolve })
    const resposta = await pedirAoFundo({ tipo: 'icBuscar', pedidos: [...porContrato].map(([id, notas]) => ({ id, notas })) })
    let resultados = {}
    if (!resposta || resposta.erro || resposta.semPermissao || !resposta.faltam) {
      esperaIc = null
      const motivo = resposta && resposta.semPermissao
        ? 'A extensão não tem permissão para abrir o Contratos.gov.br. Nas configurações, desligue e ligue de novo "Instrumento de Cobrança" e aceite o pedido do navegador.'
        : 'Não consegui abrir o Contratos.gov.br.'
      for (const nota of todas) resultados[nota.id] = { erro: motivo }
    } else {
      const relogio = setInterval(async () => {
        const andamento = await pedirAoFundo({ tipo: 'icAndamento' })
        alerta.hidden = !(andamento && andamento.semResposta)
      }, 3000)
      resultados = await chegou
      clearInterval(relogio)
    }
    if (aberta.cancelada) return 'cancelado' // v0.42.1: × na janela da busca = para o fluxo todo
    aberta.fechar()
    for (const nota of todas) {
      const achado = resultados[nota.id] || { erro: 'O Contratos.gov.br não respondeu.' }
      if (achado.arquivo) nota.ic = { bytes: regras.deBase64(achado.arquivo), nomeDoArquivo: achado.nomeDoArquivo, numero: achado.numero, situacao: achado.situacao, valor: achado.valor }
      else if (achado.nenhum) nota.icNenhum = true
      if (achado.nenhum) nota.icErro = 'Esta nota ainda não tem Instrumento de Cobrança no Contratos.gov.br' + (achado.filtrada ? ' (a lista do site estava com filtros: tire os filtros no site e tente de novo)' : '') + '.'
      else nota.icErro = achado.erro || 'O Contratos.gov.br não respondeu.'
    }
    if (cadastrar) await cadastrarFaltantes(todas)
    else if (abaLivreIc != null) { pedirAoFundo({ tipo: 'icFecharAba', aba: abaLivreIc }); abaLivreIc = null }
  }
  // Janela "De qual contrato é cada nota?": só as notas com 2 ou mais contratos possíveis. Devolve Map nota → [contrato]
  // (só as escolhidas; "Não sei" fica de fora e procura em todos) ou null se a pessoa cancelar.
  function escolherContratos (fornecedores, processo) {
    const perguntas = []
    for (const fornecedor of fornecedores) {
      for (const nota of fornecedor.notas || []) {
        if (nota.anexoFeito || nota.ic || !nota.numeroIc) continue
        const contratos = regrasIc.contratosDaNota(opcoes.contratosIc, processo, fornecedor.cnpj)
        if (contratos.length < 2) continue
        const lista = criar('select', {}, [
          criar('option', { value: '', textContent: 'Escolha o contrato…' }),
          ...contratos.map((contrato, posicao) => criar('option', { value: String(posicao), textContent: regrasIc.nomeParaEscolha(contrato) })),
          criar('option', { value: 'todos', textContent: 'Não sei: procurar em todos' })
        ])
        perguntas.push({ nota, contratos, lista })
      }
    }
    if (!perguntas.length) return Promise.resolve(new Map())
    const aviso = criar('p', { className: 'aviso amarelo', hidden: true, textContent: 'Escolha o contrato de cada nota (ou "Não sei: procurar em todos").' })
    return new Promise(resolve => {
      let respondeu = false
      const responder = valor => { if (!respondeu) { respondeu = true; resolve(valor) } }
      janela.abrir({
        titulo: 'De qual contrato é cada nota?',
        conteudo: [
          criar('p', { textContent: 'A empresa tem mais de um contrato neste processo. Escolha o contrato de cada nota: a extensão procura o Instrumento de Cobrança só nele.' }),
          // Uma nota por bloco: número em cima, nome no SEI embaixo (menor) e a lista na largura toda (02/12/2026:
          // lado a lado, o nome ficava espremido, uma letra por linha).
          ...perguntas.map(({ nota, lista }) => criar('label', { className: 'nota-contrato' }, [
            criar('strong', { textContent: `Nota ${nota.numeroIc}` }),
            nota.rotulo ? criar('span', { className: 'apoio', textContent: nota.rotulo }) : null,
            lista
          ])),
          aviso
        ],
        aoFechar: () => responder(null),
        botoes: [
          { texto: 'Cancelar', aoClicar: j => { responder(null); j.fechar() } },
          {
            texto: 'Procurar',
            tipo: 'principal',
            aoClicar: j => {
              if (perguntas.some(({ lista }) => !lista.value)) { aviso.hidden = false; return }
              const escolhidos = new Map()
              for (const { nota, contratos, lista } of perguntas) if (lista.value !== 'todos') escolhidos.set(nota.id, [contratos[Number(lista.value)]])
              responder(escolhidos)
              j.fechar()
            }
          }
        ]
      })
    })
  }
  // v0.40.0 (etapa 3): o botão "Instrumento de Cobrança" (sites/sei/instrumento-cobranca.js) usa a mesma leitura
  // das notas, a mesma conferência com o ateste e a mesma busca no site.
  ExtensaoIFTO.notasDoProcesso = { abrirCadastroIc: (...args) => abrirCadastroIc(...args), pacoteDoCadastro: (...args) => pacoteDoCadastro(...args), lerDadosDaNota: (...args) => lerDadosDaNota(...args), analisar: (...args) => analisar(...args), conferir: (...args) => conferir(...args), buscarIcs, linkDoPdf: (...args) => linkDoPdf(...args), icNaJanelaAberta: (numeroIc, ic) => Boolean(janelaDoResultado && janelaDoResultado.receberIc && janelaDoResultado.receberIc(numeroIc, ic)), arvoreDoTrecho: (...args) => arvoreDoTrecho(...args) }
  // Linhas do cartão do fornecedor: Instrumento achado (com o PDF) ou o motivo de não ter achado.
  function linhasDoIc (fornecedor) {
    // v0.40.0 (spec documentos-do-cnpj): nota escolhida que já tem o Instrumento de Cobrança no processo.
    const jaFeitas = (fornecedor.notas || []).filter(nota => nota.daSelecao && nota.anexoFeito)
      .map(nota => criar('p', { className: 'aviso verde', textContent: `Nota ${nota.numeroIc || nota.numero || '?'}: o Instrumento de Cobrança já está no processo.` }))
    return jaFeitas.concat((fornecedor.notas || []).filter(nota => nota.ic || nota.icErro).map(nota => nota.ic
      ? criar('p', {}, [`Instrumento de Cobrança da nota ${nota.numeroIc}: nº ${nota.ic.numero}${nota.ic.situacao ? ', ' + nota.ic.situacao : ''}${nota.ic.valor ? ', ' + nota.ic.valor : ''}. `, linkDoPdf(nota.ic.bytes)])
      : nota.icSemContrato ? avisoSemContrato(nota)
      : nota.icCadastroAberto ? avisoCadastroAberto(nota)
      : nota.icNenhum && (nota.icContratos || []).length ? avisoCadastrar(nota)
      : criar('p', { className: 'aviso amarelo', textContent: `Nota ${nota.numeroIc || nota.numero || '?'}: ${nota.icErro}` })))
  }
  function avisoCadastroAberto (nota) {
    const botao = criar('button', { type: 'button', className: 'acao', textContent: 'Abrir o cadastro de novo' })
    botao.addEventListener('click', async () => { botao.disabled = true; await abrirCadastroIc(nota.icContratos[0], nota, await arvoreDoTrecho()); botao.disabled = false })
    const texto = nota.icCadastroSemDados
      ? `Nota ${nota.numeroIc || nota.numero || '?'}: ainda não tinha Instrumento de Cobrança. Abri o cadastro no Contratos.gov.br, mas não consegui ler a nota: preencha lá e salve. `
      : `Nota ${nota.numeroIc || nota.numero || '?'}: ainda não tinha Instrumento de Cobrança. Abri o cadastro no Contratos.gov.br, já preenchido: confira lá e salve. `
    return criar('p', { className: 'aviso amarelo' }, [texto, botao])
  }
  // v0.41.0 (correção, 02/12/2026): a nota ainda não tem Instrumento de Cobrança: um clique abre o cadastro dele no
  // site, que se preenche sozinho (antes só aparecia o aviso). Um botão por contrato salvo para o processo.
  function avisoCadastrar (nota) {
    const botoes = nota.icContratos.map(contrato => {
      const botao = criar('button', { type: 'button', className: 'acao', textContent: nota.icContratos.length === 1 ? 'Cadastrar no Contratos.gov.br' : `Cadastrar no contrato ${contrato.contrato || contrato.id}` })
      botao.addEventListener('click', async () => {
        botao.disabled = true
        await abrirCadastroIc(contrato, nota, await arvoreDoTrecho())
        botao.disabled = false
      })
      return botao
    })
    return criar('p', { className: 'aviso amarelo' }, [`Nota ${nota.numeroIc || nota.numero || '?'}: ${nota.icErro} `, ...botoes])
  }
  async function guardarPacote (pacote) {
    const { icPreencher } = await navegador.storage.local.get('icPreencher')
    await navegador.storage.local.set({ icPreencher: regrasIc.juntarPacote(icPreencher, pacote) })
  }
  // v0.41.0 (usuário, 02/12/2026): nota sem Instrumento de Cobrança no site = a extensão já abre o cadastro dele,
  // preenchido, numa aba nova (o site recusa duas vezes a mesma nota). A aba é aberta pelo fundo, que não esbarra no
  // bloqueio de janelas. Com mais de um contrato possível, fica o botão para a pessoa escolher.
  async function cadastrarFaltantes (notas) {
    const faltam = notas.filter(nota => nota.icNenhum && (nota.icContratos || []).length === 1)
    if (!faltam.length) { if (abaLivreIc != null) pedirAoFundo({ tipo: 'icFecharAba', aba: abaLivreIc }); abaLivreIc = null; return }
    const lida = await arvoreDoTrecho()
    let primeira = true
    for (const nota of faltam) {
      try {
        const contrato = nota.icContratos[0]
        let pacote = null
        let motivo = lida ? '' : 'não consegui ler a árvore do processo'
        if (lida) { try { pacote = await pacoteDoCadastro(nota, lida, contrato) } catch (erro) { motivo = (erro && erro.message) || 'erro desconhecido'; console.warn('Extensão IFTO: não consegui preparar os dados da nota para o cadastro -', motivo) } }
        if (pacote) await guardarPacote(pacote)
        await avisarAbertura(contrato.id, pacote ? '' : motivo)
        const resposta = await pedirAoFundo({ tipo: 'icAbrirCadastro', id: contrato.id, ativa: primeira, aba: primeira ? abaLivreIc : null })
        if (resposta && resposta.ok) { nota.icCadastroAberto = true; nota.icCadastroSemDados = !pacote; primeira = false; abaLivreIc = null }
      } catch (erro) {
        console.warn('Extensão IFTO: não consegui abrir o cadastro do Instrumento de Cobrança da nota', nota.numeroIc, '-', erro && erro.message)
      }
    }
  }
  // Abre o cadastro do Instrumento de Cobrança do contrato. A aba abre já no clique (aberta depois de esperar a
  // leitura da nota, o navegador a bloquearia como janela indesejada); com a nota, os dados dela ficam guardados
  // 2 horas para a tela do site se preencher (F1); sem nota, apaga o que sobrou para nada ser preenchido por engano.
  async function abrirCadastroIc (contrato, nota = null, lida = null) {
    const aba = window.open('about:blank', '_blank')
    let pacote = null
    let motivo = nota ? '' : 'sem nota escolhida'
    if (nota && lida) {
      try { pacote = await pacoteDoCadastro(nota, lida, contrato) } catch (erro) { motivo = (erro && erro.message) || 'erro desconhecido'; console.warn('Extensão IFTO: não consegui preparar os dados da nota para o cadastro -', motivo) }
    }
    if (pacote) await guardarPacote(pacote)
    await avisarAbertura(contrato.id, pacote ? '' : motivo)
    const endereco = regrasIc.enderecoCadastro(contrato.id)
    if (aba) aba.location.href = endereco
    else window.open(endereco, '_blank')
  }
  // v0.40.0 (D45): sem contrato salvo para o processo, um clique abre a lista de contratos do site; lá a extensão
  // procura o CNPJ da empresa (sites/contratos/lista-contratos.js) e a pessoa escolhe o contrato.
  // v0.45.0 (F15): notas de material à espera do contrato do tipo Empenho escolhido no site (chave: processo + empenho).
  const esperandoEmpenho = new Map()
  const chaveDoEmpenho = (processo, empenho) => String(processo || '').replace(/\D/g, '') + '|' + regrasIc.normalizarEmpenho(empenho)
  function avisoSemContrato (nota) {
    const { processo, cnpj, empresa, conferencia = {}, pedirEmpenho } = nota.icSemContrato
    let { empenho } = nota.icSemContrato
    const botao = criar('button', { type: 'button', className: 'acao', textContent: 'Abrir Contratos.gov.br' })
    // v0.43.0: campo do empenho, só quando o ateste e a nota (de material) não trazem nenhum.
    const campoEmpenho = pedirEmpenho ? criar('input', { type: 'text', placeholder: 'Empenho (ex.: 2026NE167)', size: 22 }) : null
    const erroEmpenho = criar('span', { textContent: '' })
    erroEmpenho.style.color = '#9B1C1C'
    botao.addEventListener('click', async () => {
      if (campoEmpenho) {
        empenho = regrasIc.normalizarEmpenho(campoEmpenho.value)
        erroEmpenho.textContent = empenho ? '' : ' Digite o empenho no formato 2026NE167.'
        console.log('Extensão IFTO: Instrumento de Cobrança: empenho digitado para a nota', nota.numeroIc || nota.numero, '→', empenho || 'formato não reconhecido')
        if (!empenho) return
        nota.icSemContrato.empenho = empenho
      }
      // v0.41.1 (usuário, 02/12/2026): a janela não se redesenha; se o contrato foi salvo depois que ela abriu, o
      // clique faz o mesmo que "Cadastrar": procura a nota no contrato e abre o cadastro preenchido (antes procurava
      // o CNPJ de novo).
      const salvos = regrasIc.contratosDaNota(opcoes.contratosIc, processo, cnpj)
      if (salvos.length) {
        botao.disabled = true
        delete nota.icErro
        // v0.41.1 (correção, usuário 02/12/2026): janela sem nada mais para incluir fica inútil (a busca abre a dela
        // e o cadastro segue no site): fecha. Com SICAF ou Simples para incluir, fica aberta e só troca o aviso.
        const daJanela = janelaDoResultado && janelaDoResultado.corpo.contains(paragrafo) ? janelaDoResultado : null
        if (daJanela && !daJanela.temItens) daJanela.fechar()
        await buscarIcs([{ cnpj, notas: [nota] }], processo)
        if (paragrafo.isConnected) paragrafo.replaceWith(...linhasDoIc({ notas: [nota] }))
        return
      }
      if (empenho) esperandoEmpenho.set(chaveDoEmpenho(processo, empenho), nota)
      await navegador.storage.local.set({ icProcessoPendente: { processo, cnpj, empresa: empresa || '', empenho: empenho || '', quando: Date.now() } })
      console.log('Extensão IFTO: Instrumento de Cobrança: abrindo a lista de contratos para procurar', empenho ? 'o empenho ' + empenho + ' (nota de material)' : 'o CNPJ')
      // O fundo abre a aba e cuida da entrada no site (como no SICAF); sem resposta dele, abre a lista simples.
      const resposta = await pedirAoFundo({ tipo: 'icAbrirLista' })
      if (!resposta || resposta.semPermissao) window.open(regrasIc.ENDERECO_LISTA_CONTRATOS, '_blank')
    })
    // v0.43.0 (usuário, 04/12/2026): uma informação por linha, com o que importa em negrito.
    const negrito = valor => criar('strong', { textContent: valor })
    const numeroNota = String(nota.numeroIc || nota.numero || '?')
    const linhas = [['Nota fiscal ', negrito(numeroNota), pedirEmpenho || empenho ? ' (material)' : '']]
    if (pedirEmpenho) {
      linhas.push([negrito('Nem o ateste nem a nota fiscal trazem o empenho.')])
      linhas.push(['Digite o empenho (confira o número: a extensão não tem como conferir) e clique para abrir o Contratos.gov.br; a extensão procura o contrato do tipo Empenho e você confirma. '])
    } else if (empenho) {
      linhas.push(['Empenho ', negrito(empenho), ', tirado ', negrito(conferencia.origem === 'nota' ? 'da nota fiscal' : 'do ateste')])
      if (conferencia.conferido) linhas.push([negrito('Conferido'), ': a nota fiscal traz o mesmo empenho.'])
      else if (conferencia.outro) linhas.push([negrito('Atenção'), ': a nota fiscal traz outro empenho: ', negrito(conferencia.naNota.join(', ')), '. Confira qual é o certo antes de seguir.'])
      else linhas.push([negrito('Não conferido'), conferencia.origem === 'nota' ? ': o ateste não traz o empenho.' : ': a nota fiscal não traz o empenho.'])
      linhas.push(['A extensão procura este empenho no Contratos.gov.br e você confirma. '])
    } else {
      linhas.push(['Este processo ainda não tem contrato ligado.'])
      linhas.push(['A extensão procura a empresa no Contratos.gov.br e você escolhe o contrato. '])
    }
    const texto = linhas.flatMap((linha, posicao) => posicao ? [criar('br'), ...linha] : linha)
    const paragrafo = criar('p', { className: 'aviso amarelo' }, [...texto, ...(campoEmpenho ? [campoEmpenho, ' '] : []), botao, erroEmpenho])
    // v0.41.1 (correção, usuário 02/12/2026): contrato salvo no site com esta janela aberta = o aviso muda na hora
    // (antes continuava pedindo para abrir o Contratos.gov.br).
    const aoMudar = (mudancas, area) => {
      if (!paragrafo.isConnected && paragrafo.dataset.mostrado) { navegador.storage.onChanged.removeListener(aoMudar); return }
      if (area !== 'local' || !mudancas.configuracoes) return
      const contratos = regrasIc.contratosDaNota((mudancas.configuracoes.newValue || {}).contratosIc, processo, cnpj)
      if (!contratos.length || botao.disabled) return
      texto.textContent = `Nota ${nota.numeroIc || nota.numero || '?'}: contrato salvo. Clique para procurar a nota nele e abrir o cadastro do Instrumento de Cobrança. `
      botao.textContent = 'Procurar a nota no contrato'
    }
    navegador.storage.onChanged.addListener(aoMudar)
    requestAnimationFrame(() => { paragrafo.dataset.mostrado = '1' })
    return paragrafo
  }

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
    if (!jaBuscado && pedido && pedido.oQue && pedido.oQue.anexo && comIc() && lida && await buscarIcs(fornecedores, lida.numero) === 'cancelado') return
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
        ...linhasDoIc(fornecedor),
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
  const botao = barra.botao(ID, { texto: 'Notas sem SICAF', titulo: '', ordem: 15, aoClicar: () => clicou() })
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
  const lerAteste = doc => lerUmaVez('ateste' + doc.id, () => seiPedidos.pedir(doc.link).then(pagina => regras.lerAteste(regras.textoDoHtml(pagina.html)))).catch(() => [])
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

  // ---------- Clique: ler as notas e conferir com o ateste (v0.12.0, decisões D8 e D9) ----------
  let ocupado = false
  async function clicou () {
    if (ocupado) return
    ocupado = true
    try {
      const resultado = await analisar()
      const pendentes = resultado ? resultado.situacao.pendentes : []
      if (!pendentes.length) { window.alert(`Este processo não tem notas sem SICAF ou Simples${comIc() ? ' (ou sem Instrumento de Cobrança)' : ''} depois da última Folha de Encaminhamento.`); return }
      const conferidas = []
      for (let posicao = 0; posicao < pendentes.length; posicao++) {
        escreverNoBotao(`Lendo notas (${posicao + 1}/${pendentes.length})…`)
        conferidas.push(await conferir(pendentes[posicao]))
      }
      janelaDasNotas(conferidas, resultado)
    } catch (erro) {
      window.alert('Não consegui ler as notas do processo: ' + erro.message)
    } finally {
      ocupado = false
      atualizarDepois()
    }
  }

  // Texto do PDF da nota (vazio se for imagem) conferido com o ateste.
  // v0.17.3: nota que não abriu tem aviso próprio (antes aparecia como "imagem"); o motivo vai para o console.
  async function conferir (nota) {
    let texto = ''
    let naoLeu = false
    try {
      texto = await textoDoDocumento(nota)
    } catch (erro) {
      naoLeu = true
      console.warn('Extensão IFTO: não consegui ler a nota', nota.sei || nota.id, '-', erro && erro.message)
    }
    const resultado = regras.conferirNota(texto, nota.ateste, { naoLeu })
    return { ...nota, ...resultado, cnpjEscolhido: resultado.cnpj }
  }

  // v0.41.0 (etapa 4a, spec instrumento-cobranca-preencher): dados da nota para o cadastro do Instrumento de Cobrança
  // e se a empresa é optante (Consulta Simples Nacional do processo; sem ela, o texto da nota). Só leitura.
  // v0.43.0 (usuário, 04/12/2026): com várias notas no ateste, só o valor desta (antes iam todos e nenhum servia).
  function valoresDoAteste (nota) {
    if (!nota.ateste) return []
    const desta = regras.valorDaNota(nota.ateste, nota)
    return desta ? [desta] : nota.ateste.valores
  }
  async function lerDadosDaNota (nota, lida) {
    const { texto, itens } = await leituraDoDocumento(nota)
    // v0.43.0 (usuário, 04/12/2026, notas 2195 e 2190 "Microsoft: Print To PDF"): PDF só com imagem não tem texto.
    if (!String(texto || '').trim()) console.warn('Extensão IFTO: Instrumento de Cobrança, nota', nota.numeroIc || nota.numero || '?', '- o PDF da nota foi baixado, mas é só imagem (sem texto): não dá para ler data, mês nem produtos', { sei: nota.sei, rotulo: nota.rotulo })
    const dados = regrasIc.lerNotaParaIc(texto, itens)
    // v0.47.0 (spec ic-valor-bruto): qual valor foi lido, por qual rótulo, o maior valor do texto e o líquido (sem dados pessoais).
    console.info('Extensão IFTO: Instrumento de Cobrança: valor da nota', nota.numeroIc || nota.numero || '?', '- rótulo:', dados.rotuloDoValor || '?', ', valor lido:', dados.valor || '?', ', maior valor do texto:', dados.maiorValor || '?', ', valor líquido:', (dados.valoresLiquidos || []).join(' / ') || '?', ', número:', dados.numero || '?')
    const raiz = regras.raizDoCnpj(nota.cnpjEscolhido || nota.cnpj || regras.cnpjsDaNota(texto)[0] || '')
    // v0.41.2 (usuário, 03/12/2026): primeiro a Consulta do Simples Nacional desta busca (ainda não incluída no SEI).
    let textoConsulta = nota.consultaDaBusca ? await pdfTexto.textoDoPdf(nota.consultaDaBusca).catch(() => '') : ''
    if (regrasIc.optanteDaConsulta(textoConsulta)) {
      return { motivoConsulta: '', ...regrasIc.resumoDaNota(dados, regrasIc.optanteDoPagamento(textoConsulta, texto), { numeroDaArvore: nota.numeroIc || '', valoresDoAteste: valoresDoAteste(nota) }) }
    }
    textoConsulta = ''
    // v0.41.0 (correção, 02/12/2026): a Consulta que a extensão inclui fica logo depois da nota e do ateste; procura
    // depois da própria nota (o CNPJ confirma a empresa). A árvore lida antes da inclusão não a tem: sem nenhuma,
    // lê a árvore de novo no SEI. Diz por que a Consulta não serviu (antes só "não encontrei na Consulta").
    // Correção (02/12/2026): nota sem id na árvore ou Consulta fora do trecho: tenta as outras Consultas (regras.consultasDaNota).
    let achadas = regras.consultasDaNota(lida.documentos, nota)
    if (!achadas.depois.length) achadas = regras.consultasDaNota(await arvoreDoSei(lida).catch(() => lida.documentos), nota)
    // v0.42.1 (correção, usuário 03/12/2026, processo 23236.023830/2025-11): nota e Consulta numa pasta fechada (a
    // aberta só tinha a Consulta de outra empresa): abre as pastas de antes (até 2), como o CNPJ selecionado já faz.
    if (!achadas.depois.length) {
      const completa = await comPastasAnteriores(lida)
      if (completa.documentos.length > lida.documentos.length) {
        console.info('Extensão IFTO: Consulta do Simples Nacional da nota', nota.numeroIc || nota.numero || '?', '- a nota não está na pasta aberta: procurando nas pastas de antes')
        achadas = regras.consultasDaNota(completa.documentos, nota)
      }
    }
    const consultas = [...achadas.depois, ...achadas.outras].slice(0, 6)
    let motivoConsulta = consultas.length ? '' : 'não há documento "Consulta" com PDF na árvore'
    if (!raiz) motivoConsulta = 'não li o CNPJ da nota para achar a Consulta dela'
    for (const doc of raiz ? consultas : []) {
      const cnpjs = await cnpjsDoDocumento(doc)
      if (cnpjs && cnpjs.some(cnpj => regras.raizDoCnpj(cnpj) === raiz)) {
        textoConsulta = await textoDoDocumento(doc).catch(() => '')
        motivoConsulta = regrasIc.optanteDaConsulta(textoConsulta) ? '' : `não encontrei "Situação no Simples Nacional" no texto de "${doc.rotulo}"`
        break
      }
      motivoConsulta = cnpjs === null ? `não consegui ler o PDF de "${doc.rotulo}"`
        : !cnpjs.length ? `não encontrei CNPJ no texto de "${doc.rotulo}" (PDF só com imagem?)`
          : `o CNPJ de "${doc.rotulo}" é diferente do da nota`
    }
    if (motivoConsulta) console.warn('Extensão IFTO: Consulta do Simples Nacional da nota', nota.numeroIc || nota.numero || '?', '-', motivoConsulta, { nota: nota.id, sei: nota.sei, depoisDaNota: achadas.depois.map(doc => doc.rotulo), outras: achadas.outras.map(doc => doc.rotulo) })
    return { motivoConsulta, ...regrasIc.resumoDaNota(dados, regrasIc.optanteDoPagamento(textoConsulta, texto), { numeroDaArvore: nota.numeroIc || '', valoresDoAteste: valoresDoAteste(nota) }) }
  }

  // Documentos da árvore lidos agora no SEI (a da tela pode ser de antes da inclusão de documentos). Só a árvore
  // como o SEI a abre (a última pasta), nunca todas as pastas: há processos com quase 100 volumes (usuário, 02/12/2026).
  async function arvoreDoSei (lida) {
    const quadro = document.getElementById('ifrArvore')
    const endereco = quadro && quadro.getAttribute('src')
    if (!endereco) return lida.documentos
    const nova = ExtensaoIFTO.sei.lerArvore((await seiPedidos.pedir(endereco)).html)
    return nova.idProcesso === lida.idProcesso ? nova.documentos : lida.documentos
  }

  // v0.41.0 (etapas 4b e 4c): tudo o que o cadastro do Instrumento de Cobrança precisa, com o PDF da nota (F1, F5–F8).
  // Dt. Recebimento = dia em que o ateste foi assinado (decidido em 02/12/2026). null = nota de modelo desconhecido.
  // Cada passo tem o seu motivo de erro (aparece na tela do site e no console); o que não der para ler fica de fora
  // e a tela marca o campo para a pessoa preencher. Sem o texto da nota, usa o nome dela no SEI e o ateste.
  async function pacoteDoCadastro (nota, lida, contrato) {
    const avisos = []
    const passo = async (nome, fazer) => {
      try { return await fazer() } catch (erro) {
        console.warn(`Extensão IFTO: Instrumento de Cobrança, passo "${nome}" da nota ${nota.numeroIc || nota.numero || '?'}:`, erro)
        avisos.push(`${nome}: ${(erro && erro.message) || erro}`)
        return null
      }
    }
    // v0.43.0 (correção, 04/12/2026): nota achada logo antes do ateste porque o nome dela no SEI tem outro número.
    if (nota.nomeComOutroNumero) avisos.push(`achar a nota pelo número do ateste (${nota.numeroIc}): usei "${nota.nomeComOutroNumero}", logo antes do ateste. O número da nota no nome dela no SEI não é o do ateste: devolva o processo ao setor de origem para corrigir o Ateste`)
    let lido = await passo('ler o texto da nota', () => lerDadosDaNota(nota, lida))
    if (lido && lido.motivoConsulta) avisos.push(`usar a Consulta do Simples Nacional (${lido.motivoConsulta})`)
    if (!lido || !lido.nota.modelo) {
      // v0.43.0 (usuário, 04/12/2026): PDF só com imagem tem aviso próprio; o optante lido na Consulta não se perde.
      const semTexto = lido && !String(await textoDoDocumento(nota).catch(() => '') || '').trim()
      if (lido) avisos.push(semTexto ? 'ler o texto da nota: o PDF da nota é só imagem (sem texto); data de emissão, mês e produtos vão à mão' : 'ler o texto da nota: não reconheci o modelo (NFS-e, NF-e/DANFE ou Fatura)')
      lido = regrasIc.resumoDaNota(regrasIc.notaPeloSei(nota), lido && lido.optante ? lido.optante : { valor: 'Não', origem: 'nenhuma' }, { numeroDaArvore: nota.numeroIc || '', valoresDoAteste: valoresDoAteste(nota) })
    }
    const texto = await passo('procurar o empenho na nota', () => textoDoDocumento(nota)) || ''
    const empenho = regras.empenhoDaNota(nota.ateste, nota) || regras.empenhosDoTexto(texto)[0] || ''
    const base64 = await passo('baixar o PDF da nota', async () => regras.paraBase64(new Uint8Array(await seiPedidos.baixarPdf((await comEndereco(nota)).link))))
    // v0.47.0 (spec ic-produtos-da-nota, etapa 2, D1–D2): nota de material: produtos do DANFE (mesma leitura do PDF,
    // já guardada) para uma linha do item por produto; contrato do tipo Empenho fica como antes.
    const material = Boolean(nota.ateste && nota.ateste.material)
    const tipoEmpenho = material && regrasIc.contratoTipoEmpenho(contrato)
    let produtos = null
    if (material) {
      const leitura = await passo('ler os produtos da nota', () => leituraDoDocumento(nota))
      produtos = leitura ? regrasIc.produtosDaNota(leitura.itens) : []
      console.log(`Extensão IFTO: Instrumento de Cobrança, nota de material ${nota.numeroIc || nota.numero || '?'}: ${produtos.length} produto(s) lido(s) do DANFE${produtos.length ? ' – ' + produtos.map(produto => `${produto.quantidade} × ${produto.unitario} = ${produto.total}${produto.desconto && produto.desconto !== '0,00' ? ' (desconto ' + produto.desconto + ')' : ''}`).join('; ') : ''}; contrato ${tipoEmpenho ? 'do tipo Empenho (uma linha, como antes)' : 'comum (uma linha por produto)'}`)
    }
    const pacote = regrasIc.montarPacote({
      material,
      tipoEmpenho,
      produtos,
      processo: lida.numero,
      contratoId: contrato.id,
      nota: lido.nota,
      optante: lido.optante,
      empenho,
      recebimento: nota.ateste ? nota.ateste.data : '',
      tipoLista: contrato.tipoLista,
      arquivo: base64 ? { base64, nome: `Nota_${lido.nota.numero || 'fiscal'}.pdf` } : null
    })
    if (!pacote) throw new Error(`faltou o número do processo (${lida.numero || 'vazio'}) ou o ID do contrato`)
    pacote.avisos = avisos
    return pacote
  }
  // v0.41.0: recado para a tela de cadastro que vai abrir: quando os dados da nota não puderam ser preparados, ela
  // mostra o motivo em vez de ficar em branco sem dizer nada.
  async function cadastrarNoEmpenho (nota, contrato, aba) {
    console.log('Extensão IFTO: Instrumento de Cobrança: nota', nota.numeroIc, 'no contrato do tipo Empenho', contrato.contrato, '(ID', contrato.id + ')')
    let pacote = null
    let motivo = ''
    try {
      const lida = await arvoreDoTrecho()
      if (!lida) throw new Error('não consegui ler a árvore do processo')
      pacote = await pacoteDoCadastro(nota, lida, { ...contrato, viaEmpenho: true })
    } catch (erro) { motivo = (erro && erro.message) || 'erro desconhecido'; console.warn('Extensão IFTO: não consegui preparar os dados da nota de material:', motivo) }
    if (pacote) await guardarPacote(pacote)
    await avisarAbertura(contrato.id, motivo)
    const resposta = await pedirAoFundo({ tipo: 'icAbrirCadastro', id: contrato.id, aba })
    console.log('Extensão IFTO: Instrumento de Cobrança: cadastro do contrato do tipo Empenho', resposta && resposta.ok ? 'aberto' : 'não abriu', resposta || '')
  }
  async function avisarAbertura (contratoId, motivo) {
    await navegador.storage.local.set({ icAbrindo: { id: String(contratoId), quando: Date.now(), motivo: motivo || '' } })
  }

  // Janela com cada nota: CNPJ (ou escolha), avisos vermelhos e amarelos. Vermelho pede um segundo clique.
  // v0.18.5 (pedido de 18/11/2026): com mais de uma nota, cada uma tem "Consultar esta nota", todas marcadas;
  // a nota desmarcada (ex.: cancelada) não ganha Sicaf, Consulta nem Anexo. A escolha não fica guardada.
  function janelaDasNotas (notas, resultado) {
    // v0.29.3 (T160, T173): a caixa de marcar aparece sempre, até com uma nota só, para ficar claro que dá
    // para tirar uma nota da busca.
    for (const nota of notas) if (nota.marcada === undefined) nota.marcada = true
    const marcadas = () => notas.filter(nota => nota.marcada)
    const alerta = criar('p', { className: 'aviso vermelho', hidden: true, textContent: 'Há diferenças em vermelho. Confira a nota e o ateste antes de continuar.' })
    // v0.40.0 (D15): CNPJ ou valor diferente pede duas confirmações; os outros vermelhos, uma.
    let confirmouVermelho = 0
    let aberta = null
    // v0.38.0 (usuário, 27/11/2026): o que incluir. SICAF, Simples e Instrumento de Cobrança vêm marcados
    // (servem a quase todo processo); a escolha fica ao voltar para esta janela.
    // v0.40.0 (D44): cada caixa começa marcada só quando falta o documento em alguma nota; marcar uma que começou
    // desmarcada busca e inclui de novo (forcarSicaf, forcarSimples).
    // D43: caixas guardadas para o processo (as outras começam desmarcadas).
    const processo = resultado.lida ? resultado.lida.numero : ''
    const salvas = regras.caixasDoProcesso(opcoes.caixasPorProcesso, processo)
    if (!notas.escolhas) {
      const temTcu = Boolean(resultado.lida) && regras.trechoPendente(resultado.lida.documentos).some(doc => regras.tipoNaArvore(doc.rotulo) === 'tcu')
      notas.escolhas = regras.caixasIniciais(notas, { salvas, temTcu, comIc: comIc() })
      notas.inicio = { ...notas.escolhas }
      notas.tocadas = []
    }
    const escolhas = notas.escolhas
    const oQueMarcado = () => ({ ...escolhas, icNoSite: comIc(), forcarSicaf: escolhas.sicaf && !notas.inicio.sicaf, forcarSimples: escolhas.simples && !notas.inicio.simples, forcarTcu: escolhas.tcu && !notas.inicio.tcu })
    // v0.40.0 (usuário, 01/12/2026): guarda sozinho a escolha deste processo no clique de buscar (sem caixa).
    const guardarAsCaixas = async () => {
      const guardar = regras.caixasParaGuardar(escolhas, notas.tocadas, salvas)
      if (!processo || (!guardar && !salvas)) return
      const atuais = await configuracoes.lerConfiguracoes()
      atuais.caixasPorProcesso = regras.guardarCaixas(atuais.caixasPorProcesso, processo, guardar)
      await configuracoes.gravarConfiguracoes(atuais)
    }
    const algumaEscolha = () => Object.values(escolhas).some(Boolean)
    const textoDoBotao = () => marcadas().length ? regras.textoDaBusca(marcadas(), oQueMarcado()) : BUSCAR.tudo
    const aoMarcar = () => {
      confirmouVermelho = 0
      alerta.hidden = true
      const botao = aberta && aberta.botoes[1]
      // v0.40.0 (usuário, 01/12/2026): as 4 caixas desmarcadas = botão de buscar cinza, com o que fazer.
      if (botao) { botao.textContent = algumaEscolha() ? textoDoBotao() : 'Ligue pelo menos um documento'; botao.className = algumaEscolha() ? 'acao principal' : 'acao'; botao.disabled = !marcadas().length || !algumaEscolha() }
    }
    // v0.41.1 (usuário, 02/12/2026): caixas de marcar iguais às da janela do CNPJ selecionado (antes, botões de ligar e
    // desligar, de 01/12/2026): as janelas da extensão ficam parecidas (docs/padrao-visual.md).
    const OPCOES = ['sicaf', 'simples', 'tcu', 'anexo'].map(chave => [chave, regras.NOMES_DOCUMENTOS_CNPJ[chave === 'anexo' ? 'ic' : chave]])
    // v0.40.0 (usuário, 01/12/2026): avisa quando os botões vieram da escolha guardada (some ao mudar um botão).
    const guardado = criar('p', { className: 'guardado', textContent: 'Guardado para este processo', hidden: !salvas || notas.tocadas.length > 0 })
    const caixas = criar('div', { className: 'caixas' }, [criar('p', { className: 'apoio', textContent: 'Incluir no processo:' }), ...OPCOES.map(([chave, nome]) => {
      const caixa = criar('input', { type: 'checkbox', checked: Boolean(escolhas[chave]) })
      caixa.addEventListener('change', () => {
        escolhas[chave] = caixa.checked
        if (!notas.tocadas.includes(chave)) notas.tocadas.push(chave)
        guardado.hidden = true
        aoMarcar()
      })
      return criar('label', { className: 'escolha' }, [caixa, ' ' + nome])
    })])
    const cartoes = notas.map(nota => cartaoDaNota(nota, resultado, aoMarcar))
    aberta = janela.abrir({
      titulo: regras.textoDoAviso(notas, { comIc: comIc() }),
      conteudo: [
        caixas,
        guardado,
        criar('p', { className: 'apoio', textContent: 'Notas depois da última Folha de Encaminhamento, conferidas com o ateste. Desmarque a nota que não deve entrar na busca (por exemplo, uma nota cancelada).' }),
        ...cartoes,
        alerta
      ],
      botoes: [
        { texto: 'Cancelar', aoClicar: j => j.fechar() },
        {
          texto: textoDoBotao(),
          tipo: 'principal',
          aoClicar: j => {
            const escolhidas = marcadas()
            if (!escolhidas.length || !algumaEscolha()) return
            const semCnpj = escolhidas.filter(nota => !regras.cnpjValido(nota.cnpjEscolhido))
            if (semCnpj.length) {
              alerta.hidden = false
              alerta.textContent = 'Escolha ou digite o CNPJ do fornecedor da nota ' + semCnpj.map(nota => nota.numero || '?').join(', ') + '.'
              return
            }
            const vermelhos = escolhidas.flatMap(nota => nota.avisos.filter(aviso => aviso.nivel === 'vermelho').map(aviso => `Nota ${nota.numero || '?'}: ${aviso.texto}`))
            if (confirmouVermelho < regras.confirmacoesNecessarias(escolhidas.flatMap(nota => nota.avisos))) {
              confirmouVermelho++
              alerta.hidden = false
              alerta.textContent = confirmouVermelho === 1
                ? 'Há diferenças em vermelho. Confira a nota e o ateste antes de continuar.'
                : 'Confirme de novo: CNPJ ou valor diferente pode registrar o pagamento errado. ' + vermelhos.join(' ')
              j.botoes[1].textContent = confirmouVermelho === 1 ? 'Continuar mesmo assim' : 'Sim, continuar mesmo assim'
              j.botoes[1].className = 'acao perigo'
              return
            }
            const grupos = regras.agruparPorFornecedor(escolhidas.map(nota => ({ ...nota, cnpj: nota.cnpjEscolhido })))
            guardarAsCaixas().catch(erro => console.warn('[extensão IFTO] Não consegui guardar as caixas:', erro.message))
            buscarFornecedores(grupos, resultado, j, () => janelaDasNotas(notas, resultado), oQueMarcado())
          }
        }
      ]
    })
    aoMarcar()
  }

  function cartaoDaNota (nota, { cnpjsComSicaf, raizesComConsulta }, aoMarcar) {
    // v0.29.3 (T160): título sem o número SEI (fica na dica do "Ver a nota") e o CNPJ numa linha só.
    const titulo = `Nota ${nota.numero || '?'} – ${nota.fornecedor || 'fornecedor'}`
    // v0.26.10 (pedido de 19/11/2026, T76): cartão compacto (caixa de marcar na linha do título) para caberem
    // umas 10 notas sem rolar; um clique em qualquer parte livre do cartão marca ou desmarca a nota.
    const cabeca = [criar('h2', { textContent: titulo }), botaoVerNota(nota)]
    const partes = [criar('div', { className: 'linha' }, cabeca)]
    // v0.41.1 (usuário, 02/12/2026): nota em lista simples, sem moldura, como as notas da janela do CNPJ selecionado.
    const cartao = criar('div', { className: 'cartao compacto lista' })
    if (aoMarcar) {
      const marca = criar('input', { type: 'checkbox', className: 'marcar', checked: nota.marcada, title: 'Marcada: entra na busca. Desmarcada: fica de fora.' })
      const mudar = () => { nota.marcada = marca.checked; cartao.classList.toggle('desmarcada', !marca.checked); aoMarcar() }
      marca.addEventListener('change', mudar)
      cartao.classList.toggle('desmarcada', !nota.marcada)
      cartao.classList.add('clicavel')
      cartao.addEventListener('click', evento => {
        if (evento.target.closest('input, button, label, a, select, textarea')) return
        marca.checked = !marca.checked
        mudar()
      })
      // v0.31.1 (T186): a linha do título já foi montada; a caixa entra nela (antes ia só para a lista e não aparecia).
      partes[0].prepend(marca)
    }
    if (nota.escolher) {
      const nome = 'cnpj-' + nota.id
      // v0.18.5: ao voltar à janela, o CNPJ digitado antes continua no campo.
      const digitado = nota.cnpjEscolhido && !nota.opcoes.includes(nota.cnpjEscolhido)
      const outro = criar('input', { type: 'text', placeholder: nota.opcoes.length ? 'outro CNPJ' : 'digite ou cole o CNPJ', value: digitado ? regras.formatarCnpj(nota.cnpjEscolhido) : '' })
      const opcoes = nota.opcoes.map(cnpj => {
        const marca = criar('input', { type: 'radio', name: nome, value: cnpj, checked: cnpj === nota.cnpjEscolhido })
        marca.addEventListener('change', () => { if (marca.checked) { nota.cnpjEscolhido = cnpj; outro.value = '' } })
        const origem = cnpj === (nota.ateste && nota.ateste.cnpj) && cnpj !== nota.cnpj ? 'do ateste' : 'da nota'
        return criar('label', { className: 'escolha' }, [marca, `${regras.formatarCnpj(cnpj)} (${origem})`])
      })
      outro.addEventListener('input', () => {
        outro.value = regras.mascaraCnpj(outro.value)
        const achado = regras.cnpjDaSelecao(outro.value)
        nota.cnpjEscolhido = achado && achado.valido ? achado.cnpj : null
        for (const marca of opcoes.map(rotulo => rotulo.firstChild)) marca.checked = false
      })
      partes.push(criar('div', { className: 'linha cnpj' }, ['CNPJ:', ...opcoes, outro]))
    } else {
      partes.push(criar('p', { className: 'detalhe', textContent: 'CNPJ: ' + regras.formatarCnpj(nota.cnpj) }))
    }
    for (const aviso of nota.avisos) partes.push(criar('p', { className: 'aviso ' + aviso.nivel, textContent: aviso.texto }))
    if (nota.cnpj && cnpjsComSicaf.has(nota.cnpj)) partes.push(criar('p', { className: 'aviso verde', textContent: 'Este fornecedor já tem Sicaf neste trecho do processo.' }))
    if (nota.cnpj && raizesComConsulta.has(regras.raizDoCnpj(nota.cnpj))) partes.push(criar('p', { className: 'aviso verde', textContent: 'Este fornecedor já tem a Consulta do Simples Nacional neste trecho do processo.' }))
    cartao.append(...partes)
    return cartao
  }

  // v0.17.3: "Ver a nota" abre a nota ao lado da árvore, como o clique na árvore (a janela não tampa mais o SEI).
  function botaoVerNota (nota) {
    const botao = criar('button', { type: 'button', className: 'pequeno', textContent: 'Ver a nota', title: nota.sei ? `Abrir a nota (SEI ${nota.sei})` : 'Abrir a nota' })
    botao.addEventListener('click', () => {
      let ancora = null
      try { ancora = quadroArvore.contentDocument.getElementById('anchor' + nota.id) } catch (erro) { /* árvore fechada */ }
      if (ancora) ancora.click()
      else window.open(nota.link, '_blank', 'noopener')
    })
    return botao
  }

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
