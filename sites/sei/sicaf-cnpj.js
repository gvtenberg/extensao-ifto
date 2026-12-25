// v0.44.0 (spec dividir-sicaf-sei, etapa 5): parte de sites/sei/sicaf.js, só movida (mesmo comportamento).
// CNPJ escolhido (seleção, menu do botão direito, campo da janela ou botão "Incluir SICAF"): leitura do documento
// selecionado, janela do CNPJ e início da busca. sicaf.js chama criar() com os nomes que esta parte usa; opcoes
// muda, por isso vem como função; partes.busca e partes.inclusao são lidas só na hora da chamada.
globalThis.ExtensaoIFTO.sicafCnpj = {
  criar ({ regras, janela, unidade, criar, opcoes, partes, oQueDos, lerAteste, lerTextoDaNota, lerTextoComNomes, comPastasAnteriores, arvoreDoTrecho, jaNoProcesso }) {
    const log = globalThis.ExtensaoIFTO.registro.criar('CNPJ selecionado') // v0.49.0 (spec mensagens-console)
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
        // v0.65.0 (S1): "já enviada" pede as Folhas: a que ficou fora não está enviada.
        const selecionar = async (documentos, doc) => {
          const pelaPosicao = regras.notasDaSelecao(documentos, doc, cnpj, itens)
          const enviadas = pelaPosicao.notas.filter(nota => nota.enviadaNaFolha).map(nota => nota.id)
          if (!enviadas.length) return pelaPosicao
          return regras.notasDaSelecao(documentos, doc, cnpj, itens, await globalThis.ExtensaoIFTO.leituras.folhasDepoisDe(documentos, enviadas))
        }
        let selecao = await selecionar(lida.documentos, doc)
        if (selecao.notas.some(nota => !nota.link)) {
          const completa = await comPastasAnteriores(lida)
          if (completa.documentos.length > lida.documentos.length) {
            const docCompleto = doc ? completa.documentos.find(outro => outro.id === doc.id) || doc : regras.documentoDoEndereco(completa.documentos, contexto.endereco)
            selecao = await selecionar(completa.documentos, docCompleto)
            return comJaTem(selecao, completa.documentos, 'com as pastas anteriores')
          }
        }
        // Etapa 3 (D13): Sicaf e Consultas já no trecho do ateste (ou da nota), pelo nome.
        return comJaTem(selecao, lida.documentos, 'só a árvore aberta')
      } catch (erro) {
        log.erro('Não consegui ler o documento do CNPJ selecionado:', erro && erro.message)
        return { tipo: 'outro', notas: [], nome: '' }
      }
    }

    // v0.43.0: console com o que a extensão usou para achar o Sicaf e a Consulta já no processo (nome, documento, achados).
    function comJaTem (selecao, documentos, leitura) {
      // v0.53.0 (spec documentos-vazios-ic, R1): só conta o documento com PDF; o vazio vai para "vai para o documento vazio".
      const jaTem = regras.jaTemNoTrecho(documentos, selecao, { soComPdf: true })
      const rotulo = doc => doc ? doc.rotulo : 'não encontrei'
      for (const nota of selecao.notas || []) if (nota.nomeComOutroNumero) log.erro(`a nota ${nota.numeroIc} do ateste não está na árvore com esse número; usei a nota logo antes do ateste, "${nota.nomeComOutroNumero}" (o nome dela no SEI tem outro número).`)
      for (const nota of selecao.notas || []) if (nota.enviadaNaFolha) log(`a nota ${nota.numeroIc || nota.numero} está antes da ${nota.enviadaNaFolha}: entra desmarcada.`)
      for (const nota of selecao.notas || []) if (!nota.link) log.erro(`a nota ${nota.numeroIc || nota.numero} do ateste não está na árvore lida (sem o arquivo dela, o Instrumento de Cobrança não lê a nota).`)
      log('documento', selecao.doc ? selecao.doc.rotulo : '(não está na árvore lida)', '· tipo', selecao.tipo, '· empresa', selecao.nome || '(sem nome)', '· árvore lida:', leitura, documentos.length, 'documentos · Sicaf:', rotulo(jaTem.sicaf), '· Consulta do Simples:', rotulo(jaTem.simples))
      // v0.43.2: a árvore lida vai junto, para a janela dizer para onde vai cada PDF (destinosNoProcesso).
      return { ...selecao, jaTem, documentosLidos: documentos }
    }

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
      const notasComPdf = ((contexto.selecao && contexto.selecao.notas) || []).filter(nota => nota.link && !nota.enviadaNaFolha)
      const avisosDaNota = criar('div', {})
      let vezDaNota = 0
      // v0.49.0 (spec ateste-nao-confiavel, etapa 2): procura a nota de empenho de cada nota uma vez só (a janela reconfere
      // o CNPJ a cada tecla); o aviso amarelo e o campo do número SEI ficam abaixo dos avisos da nota.
      const blocoDoEmpenho = criar('div', {})
      let empenhosLidos = null
      const empenhosDaJanela = textos => {
        if (!empenhosLidos) {
          empenhosLidos = Promise.all(notasComPdf.map(async (nota, posicao) => {
            if (regras.notaSemTexto(textos[posicao])) return null
            try { return await partes.empenho.procurar(nota, textos[posicao]) } catch (erro) { log.erro('janela do CNPJ: não procurei a nota de empenho:', erro && erro.message); return null }
          })).then(lista => {
            blocoDoEmpenho.replaceChildren(...lista.filter(Boolean).map(item => partes.empenho.bloco(item, conferirCampo)))
            return lista
          })
        }
        return empenhosLidos
      }
      async function conferirComANota (cnpj) {
        avisosDaNota.replaceChildren()
        if (!notasComPdf.length) return
        const minhaVez = ++vezDaNota
        const textos = await Promise.all(notasComPdf.map(nota => lerTextoDaNota(nota).catch(() => '')))
        if (minhaVez !== vezDaNota) return
        const daNota = [...new Set(textos.flatMap(texto => regras.notaSemTexto(texto) ? [] : regras.cnpjsDaNota(texto)))]
        log('janela do CNPJ: CNPJ', regras.formatarCnpj(cnpj), '· CNPJs nas notas fiscais:', daNota.map(regras.formatarCnpj).join(', ') || 'nenhum lido')
        const atestesAvisados = new Set() // v0.49.0 (ateste-valores, V1): o aviso do ateste sai uma vez
        // v0.49.0 (spec ateste-nao-confiavel, D2): a nota de empenho (PDF) vale mais que a nota fiscal e o ateste.
        const empenhosDasNotas = await empenhosDaJanela(textos)
        if (minhaVez !== vezDaNota) return
        // v0.64.0: os nomes de empresa que a conferência procura em cada nota (a guardada pode não ter a resposta).
        const comNomes = await Promise.all(notasComPdf.map((nota, posicao) => {
          const escolhido = empenhosDasNotas[posicao] && empenhosDasNotas[posicao].escolhido
          return lerTextoComNomes(nota, [nota.ateste && nota.ateste.empresa, escolhido && escolhido.empresa]).catch(() => textos[posicao])
        }))
        if (minhaVez !== vezDaNota) return
        const avisos = notasComPdf.flatMap((nota, posicao) => {
          if (!nota.ateste || regras.notaSemTexto(textos[posicao])) return []
          const { avisos: daConferencia } = partes.empenhoRegras.conferirNotaComEmpenho(comNomes[posicao], nota.ateste, empenhosDasNotas[posicao] && empenhosDasNotas[posicao].escolhido, { numeroNota: nota.numero || '', nota, lida: globalThis.ExtensaoIFTO.instrumentoCobranca.lerNotaParaIc(comNomes[posicao]) })
          log('janela do CNPJ: nota', nota.numeroIc || nota.numero, '× ateste:', daConferencia.map(item => item.texto).join(' | ') || 'tudo igual')
          const prefixo = notasComPdf.length > 1 ? `Nota ${nota.numeroIc || nota.numero}: ` : ''
          return daConferencia.filter(item => !item.texto.includes('um valor só') || !atestesAvisados.has(nota.ateste)).map(item => {
            if (item.texto.includes('um valor só')) atestesAvisados.add(nota.ateste)
            return criar('p', { className: 'aviso ' + item.nivel, textContent: prefixo + item.texto })
          })
        })
        // v0.64.0 (etapa 10): empenho, ateste, SUAP e as notas entre si; o que a janela já diz não se repete.
        const conferidas = notasComPdf.map((nota, posicao) => ({ ...nota, cnpj, empenhoDados: empenhosDasNotas[posicao], lida: globalThis.ExtensaoIFTO.instrumentoCobranca.lerNotaParaIc(comNomes[posicao]), avisos: [] })).filter(nota => !regras.notaSemTexto(textos[notasComPdf.findIndex(outra => outra.id === nota.id)]))
        await globalThis.ExtensaoIFTO.notasDoProcesso.conferirJuntas(conferidas, await arvoreDoTrecho())
        if (minhaVez !== vezDaNota) return
        const jaDitos = avisos.map(item => ({ texto: item.textContent }))
        const novos = conferidas.flatMap(nota => nota.avisos).filter(aviso => !jaDitos.some(dito => dito.texto.endsWith(aviso.texto)))
        avisosDaNota.replaceChildren(...avisos, ...novos.map(aviso => criar('p', { className: 'aviso ' + aviso.nivel, textContent: aviso.texto })))
        const doEmpenho = empenhosDasNotas.filter(Boolean)
        const cnpjsDoEmpenho = [...new Set(doEmpenho.map(dados => dados.escolhido && dados.escolhido.cnpj).filter(Boolean))]
        if (cnpjsDoEmpenho.length) {
          const confere = cnpjsDoEmpenho.includes(cnpj)
          log('janela do CNPJ: CNPJ', regras.formatarCnpj(cnpj), 'na nota de empenho:', cnpjsDoEmpenho.map(regras.formatarCnpj).join(', '), confere ? '- confere' : '- diferente')
          aviso.className = confere ? 'aviso verde' : 'aviso vermelho'
          aviso.textContent = confere ? 'CNPJ conferido com a nota de empenho.' : 'CNPJ diferente da nota de empenho (' + regras.formatarCnpj(cnpjsDoEmpenho[0]) + ').'
          return
        }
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
      // v0.55.4: só na CGOC com processo aberto (folha-encaminhamento.js). Marcada: no fim abre a janela da Folha, que a
      // pessoa confere e confirma. Só ela marcada: abre direto.
      const passoFolha = globalThis.ExtensaoIFTO.folhaEncaminhamentoPasso && globalThis.ExtensaoIFTO.seiPedidos.arvoreAberta() ? globalThis.ExtensaoIFTO.folhaEncaminhamentoPasso : null
      const caixaFolha = criar('input', { type: 'checkbox', checked: Boolean(contexto.folha) })
      const oferecidos = regras.documentosOferecidos(documentos, opcoes())
      const caixas = oferecidos.length > 1 || algumJaTem || passoFolha ? oferecidos.map(documento => [documento, criar('input', { type: 'checkbox', checked: documentos.includes(documento) && !jaTem[documento] })]) : []
      const avisoCaixas = criar('p', { className: 'aviso vermelho', hidden: true, textContent: 'Marque pelo menos um documento.' })
      const escolhidos = () => caixas.length ? caixas.filter(([, caixa]) => caixa.checked).map(([documento]) => documento) : documentos
      // v0.43.2 (usuário, 04/12/2026): cada caixa diz se o PDF vai para um documento vazio do processo ou para um novo.
      let destinos = null
      if (contexto.selecao && contexto.selecao.documentosLidos) {
        try {
          destinos = regras.destinosNoProcesso(contexto.selecao.documentosLidos, { cnpj: regras.soDigitos(textoInicial), nome: contexto.selecao.nome, notas: contexto.selecao.notas || [] }, oferecidos.filter(documento => !jaTem[documento]))
          log('janela do CNPJ: para onde vai cada PDF:', JSON.stringify(destinos))
        } catch (erro) { log.erro('janela do CNPJ: não consegui ver os documentos vazios do processo:', erro && erro.message) }
      }
      // v0.53.0 (spec documentos-vazios-ic, R2): "Criar documento novo" por documento (Sicaf, Simples, cada nota do Instrumento).
      // Desmarcado = o PDF vai para o documento vazio do processo; marcado = documento externo novo, o vazio fica como está.
      const novos = { sicaf: false, simples: false, tcu: false, ic: {}, ...(contexto.novos || {}) }
      const temVazio = destino => Boolean(destino) && destino.vazio !== undefined
      const textoDoDestino = (destino, novo) => !destino ? '' : destino.vazio !== undefined && !novo ? ` (documento vazio ${destino.vazio})` : destino.novo || novo ? ' (novo documento externo)' : ''
      const rotuloDaCaixa = documento => {
        if (jaTem[documento]) return ' – já tem: ' + jaTem[documento].rotulo
        if (!destinos || documento === 'ic') return ''
        return textoDoDestino(destinos[documento], novos[documento])
      }
      // Caixa "Criar documento novo" (recuada) sob um documento que iria para um vazio.
      const caixaDoNovo = (valor, aoMudar) => {
        const caixa = criar('input', { type: 'checkbox', checked: Boolean(valor) })
        caixa.addEventListener('change', () => aoMudar(caixa.checked))
        const linha = criar('label', { className: 'escolha' }, [caixa, ' Criar documento novo'])
        linha.style.marginLeft = '24px'
        return linha
      }
      const linhasDaCaixa = ([documento, caixa]) => {
        const texto = criar('span', {})
        const atualizar = () => { texto.textContent = ' ' + regras.NOMES_DOCUMENTOS_CNPJ[documento] + rotuloDaCaixa(documento) }
        atualizar()
        const linhas = [criar('label', { className: 'escolha' }, [caixa, texto])]
        if (documento !== 'ic' && !jaTem[documento] && destinos && temVazio(destinos[documento])) {
          linhas.push(caixaDoNovo(novos[documento], marcado => { novos[documento] = marcado; atualizar(); log('janela do CNPJ:', documento, marcado ? 'vai para um documento novo' : 'vai para o documento vazio ' + destinos[documento].vazio) }))
        }
        return linhas
      }
      const conteudo = [criar('label', {}, ['CNPJ da empresa (digite ou cole)', campo]), aviso, avisosDaNota, blocoDoEmpenho]
      // Etapa 3 (D12): nome da empresa, do ateste ou do nome da nota na árvore.
      if (contexto.selecao && contexto.selecao.nome) conteudo.push(criar('p', { className: 'apoio', textContent: 'Empresa: ' + contexto.selecao.nome }))
      if (caixas.length) {
        conteudo.push(
          criar('p', { className: 'apoio', textContent: 'Incluir no processo:' }),
          ...caixas.flatMap(linhasDaCaixa),
          passoFolha ? criar('label', { className: 'escolha' }, [caixaFolha, ' Folha de Encaminhamento']) : null,
          avisoCaixas
        )
      }
      // v0.40.0 (etapa 2, D8): notas do Instrumento de Cobrança. Do ateste (todas marcadas) ou a própria nota; nos
      // outros casos, o número SEI da nota digitado.
      const selecao = contexto.selecao || { tipo: 'outro', notas: [] }
      const caixasNotas = selecao.notas.map(nota => [nota, criar('input', { type: 'checkbox', checked: !nota.enviadaNaFolha })])
      const campoSei = criar('input', { type: 'text', placeholder: 'Ex.: 3384844' })
      const avisoNotas = criar('p', { className: 'aviso vermelho', hidden: true })
      // v0.53.0 (R3): texto da nota na janela (regra em comum/sicaf-inclusao.js, testada à parte).
      const vazioDaNota = nota => regras.anexoVazioDaNota(nota, destinos && destinos.ic[nota.id])
      const textoDaNota = nota => regras.textoDaNotaNoCnpj(nota, destinos && destinos.ic[nota.id], Boolean(novos.ic[nota.id]), Boolean(destinos))
      const linhasDaNota = ([nota, caixa]) => {
        const texto = criar('span', {})
        const atualizar = () => { texto.textContent = ' ' + textoDaNota(nota) }
        atualizar()
        const linhas = [criar('label', { className: 'escolha' }, [caixa, texto])]
        if (!nota.anexoFeito && vazioDaNota(nota)) linhas.push(caixaDoNovo(novos.ic[nota.id], marcado => { novos.ic[nota.id] = marcado; atualizar(); log('janela do CNPJ: nota', nota.numeroIc || nota.numero, marcado ? 'vai para um documento novo' : 'vai para o Anexo vazio ' + vazioDaNota(nota)) }))
        return linhas
      }
      const blocoIc = criar('div', {}, caixasNotas.length
        ? [criar('p', { className: 'apoio', textContent: 'PDF do Instrumento de Cobrança (Contratos.gov.br):' }), ...caixasNotas.flatMap(linhasDaNota), avisoNotas]
        : [criar('label', {}, ['Número SEI da nota ou fatura (para o Instrumento de Cobrança)', campoSei]), avisoNotas])
      const caixaIc = caixas.find(([documento]) => documento === 'ic')
      if (oferecidos.includes('ic')) {
        conteudo.push(blocoIc)
        if (caixaIc) {
          blocoIc.hidden = !caixaIc[1].checked
          caixaIc[1].addEventListener('change', () => { blocoIc.hidden = !caixaIc[1].checked })
        }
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
      // v0.64.0: a janela usa o que ficou guardado das notas.
      if (selecao.notas.length && selecao.documentosLidos) {
        conteudo.push(globalThis.ExtensaoIFTO.leituras.botaoLerNovamente(selecao.documentosLidos, async () => {
          const digitado = campo.value
          aberta.fechar()
          janelaDoCnpj(digitado, documentos, { ...contexto, selecao: await lerSelecao(contexto, regras.soDigitos(digitado)) })
        }))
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
              const folha = Boolean(passoFolha) && caixaFolha.checked
              if (folha && !lista.length) { log('janela do CNPJ: só a Folha de Encaminhamento'); j.fechar(); passoFolha.abrir(); return }
              avisoCaixas.hidden = lista.length > 0
              const cnpj = conferirCampo()
              if (!cnpj || !lista.length) return
              const notas = lista.includes('ic') ? await notasEscolhidas() : []
              // D14: caixa "já tem" marcada de novo = inclui outra vez.
              const forcar = { sicaf: lista.includes('sicaf') && Boolean(jaTem.sicaf), simples: lista.includes('simples') && Boolean(jaTem.simples), tcu: lista.includes('tcu') && Boolean(jaTem.tcu) }
              if (notas && !j.cancelada) buscarCnpj(cnpj, j, { ...oQueDos(lista), folha }, { ...contexto, folha, documentos, notas, forcar, novos: { sicaf: lista.includes('sicaf') && novos.sicaf, simples: lista.includes('simples') && novos.simples, tcu: lista.includes('tcu') && novos.tcu, ic: novos.ic } })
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
      // v0.53.0 (R2): documentos que a pessoa mandou para "novo" (o vazio do processo fica como está).
      const novos = contexto.novos || {}
      const grupo = { cnpj, nome: selecao.nome || '', notas: oQue.anexo ? regras.notasSemVazio(contexto.notas, novos) : [], precisaSicaf: oQue.sicaf, precisaSimples: oQue.simples }
      // Etapa 3 (D14): o que a pessoa marcou de novo mesmo com "já tem" é buscado e incluído outra vez.
      const forcar = contexto.forcar || {}
      if (novos.sicaf || novos.simples || novos.tcu || Object.values(novos.ic || {}).some(Boolean)) log('documentos novos escolhidos:', JSON.stringify(novos))
      oQue = { ...oQue, novos, forcarSicaf: Boolean(forcar.sicaf), forcarSimples: Boolean(forcar.simples), forcarTcu: Boolean(forcar.tcu) }
      const lida = await arvoreDoTrecho()
      if (lida && ((oQue.sicaf && !forcar.sicaf) || (oQue.simples && !forcar.simples))) {
        aberta.trocarConteudo([criar('p', { textContent: 'Conferindo o que já está no processo…' })])
        const existentes = await jaNoProcesso(lida)
        if (aberta.cancelada) return // v0.42.1
        if (!forcar.sicaf && existentes.cnpjsComSicaf.has(cnpj)) grupo.precisaSicaf = false
        if (!forcar.simples && existentes.raizesComConsulta.has(regras.raizDoCnpj(cnpj))) grupo.precisaSimples = false
        if (!grupo.precisaSicaf && !grupo.precisaSimples && !oQue.tcu && !oQue.anexo) {
          if (oQue.folha) { aberta.fechar(); globalThis.ExtensaoIFTO.folhaEncaminhamentoPasso.abrir(); return }
          const textos = { sicaf: 'O Sicaf deste CNPJ já está', simples: 'A Consulta do Simples Nacional deste CNPJ já está', tudo: 'O Sicaf e a Consulta do Simples Nacional deste CNPJ já estão' }
          aberta.mostrarAviso(textos[quais] + ' no processo, depois da última Folha de Encaminhamento. Nada a incluir.', 'verde')
          return
        }
      }
      const voltar = () => janelaDoCnpj(regras.formatarCnpj(cnpj), contexto.documentos || regras.documentosDoCnpj(opcoes(), unidade), contexto)
      if (!grupo.precisaSicaf && !grupo.precisaSimples) {
        // Nada a buscar no SICAF nem no Simples: segue sem abrir os sites (TCU e Instrumento de Cobrança).
        aberta.fechar()
        partes.inclusao.mostrarResultadoDoSicaf([{ ...grupo, nomeNoSicaf: '', avisos: [], pediuSicaf: false, pediuSimples: false }], { grupos: [grupo], quais, oQue, voltar })
        return
      }
      // Textos da busca pelos sites abertos (SICAF, Simples ou os dois).
      const sites = grupo.precisaSicaf && grupo.precisaSimples ? 'tudo' : grupo.precisaSicaf ? 'sicaf' : 'simples'
      partes.busca.buscarNoSicaf([grupo], null, aberta, sites, voltar, oQue)
    }

    return { lerSelecao, janelaDoCnpj, buscarCnpj }
  }
}
