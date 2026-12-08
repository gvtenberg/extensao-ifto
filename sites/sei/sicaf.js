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
  const log = globalThis.ExtensaoIFTO.registro.criar('SICAF no SEI') // v0.49.0 (spec mensagens-console)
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
  // comIc = função ligada nas configurações (conta e busca a nota sem o PDF do Instrumento de Cobrança).
  const comIc = () => Boolean(opcoes.instrumentoCobranca && regrasIc)
  // v0.44.0 (spec dividir-sicaf-sei, D2): partes do SICAF em outros arquivos (sicaf-notas.js…), preenchidas mais abaixo
  // e lidas só na hora da chamada (partes.notas.clicou()).
  const partes = {}

  // v0.18.0: textos de cada pedido. v0.40.0: "tudo" = mais de um documento.
  const TITULOS = { tudo: 'Incluir documentos', sicaf: 'Incluir SICAF', simples: 'Incluir Simples Nacional' }
  const BUSCAR = { tudo: 'Buscar SICAF e Simples', sicaf: 'Buscar no SICAF', simples: 'Buscar no Simples Nacional' }
  // v0.40.0 (spec documentos-do-cnpj): documentos escolhidos → caixas da busca (as mesmas da janela das notas).
  const oQueDos = documentos => ({ sicaf: documentos.includes('sicaf'), simples: documentos.includes('simples'), tcu: documentos.includes('tcu'), anexo: documentos.includes('ic') })

  // ---------- CNPJ escolhido (seleção, menu do botão direito ou campo da janela) ----------
  navegador.runtime.onMessage.addListener((recado, remetente, responder) => {
    if (!recado) return
    // v0.45.0 (F15): a pessoa confirmou no site o contrato do tipo Empenho da nota de material: esta aba (com o
    // processo aberto e a nota à espera) prepara os dados e abre o cadastro na aba da lista. Não salva o contrato.
    if (recado.tipo === 'icContratoEmpenho') {
      const nota = partes.ic.esperandoEmpenho.get(partes.ic.chaveDoEmpenho(recado.processo, recado.empenho))
      if (!nota) { log('Instrumento de Cobrança: o contrato do tipo Empenho foi escolhido no site, mas esta aba do SEI não tem a nota à espera (processo', recado.processo, '· empenho', recado.empenho, '· notas à espera:', [...partes.ic.esperandoEmpenho.keys()].join(', ') || 'nenhuma', ')'); responder({ recebido: false }); return }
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
      partes.busca.aoChegarDoSicaf(recado.resultados || [])
      return
    }
    if (recado.tipo !== 'sicafCnpj') return
    responder({ recebido: true })
    // v0.43.2 (usuário, 04/12/2026): sem processo aberto nesta unidade, nada a incluir (menu do botão direito).
    if (!ExtensaoIFTO.sei.processoAbertoNaPagina(document)) {
      log('CNPJ escolhido, mas não há processo aberto nesta unidade nesta página; a janela não abre.')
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
      contexto.selecao = cnpj ? await partes.cnpj.lerSelecao(contexto, cnpj) : { tipo: 'outro', notas: [], nome: '' }
      if (aberta && aberta.cancelada) return // v0.42.1: × durante a leitura = não segue
      const jaTem = contexto.selecao.jaTem || {}
      if (direto && !jaTem[documentos[0]] && (documentos[0] !== 'ic' || contexto.selecao.notas.length)) {
        partes.cnpj.buscarCnpj(cnpj, aberta, oQueDos(documentos), { ...contexto, notas: contexto.selecao.notas })
        return
      }
      if (aberta) aberta.fechar()
      partes.cnpj.janelaDoCnpj(cnpj ? regras.formatarCnpj(cnpj) : recado.texto || '', documentos, contexto)
    })()
  })

  // v0.44.0 (spec dividir-sicaf-sei, etapa 5): leitura da seleção e janela do CNPJ em sicaf-cnpj.js. A leitura do
  // processo (lerAteste, textoDoDocumento, comPastasAnteriores) é criada mais abaixo: vai embrulhada.
  partes.cnpj = ExtensaoIFTO.sicafCnpj.criar({ regras, janela, unidade, criar, opcoes: () => opcoes, partes, oQueDos, lerAteste: doc => lerAteste(doc), textoDoDocumento: doc => textoDoDocumento(doc), comPastasAnteriores: lida => comPastasAnteriores(lida), arvoreDoTrecho, jaNoProcesso })

  // v0.49.0 (spec ateste-nao-confiavel, etapa 2): a nota de empenho (PDF) da nota fiscal, achada pelo nome na árvore.
  partes.empenhoRegras = ExtensaoIFTO.notaEmpenho // regras puras (comum/nota-empenho.js), lidas pelas outras partes
  partes.empenho = ExtensaoIFTO.notaEmpenhoArvore.criar({ notaEmpenho: ExtensaoIFTO.notaEmpenho, textoDoDocumento: doc => textoDoDocumento(doc), arvoreDoTrecho, comPastasAnteriores: lida => comPastasAnteriores(lida), criar })

  // v0.44.0 (spec juntar-pedir-ao-fundo): envio de comum/recado-fundo.js; a falha continua chegando como null.
  const pedirAoFundo = ExtensaoIFTO.recadoFundo.pedirOuNada

  // v0.44.0 (spec dividir-sicaf-sei, etapa 4): busca no SICAF, Simples e TCU em sicaf-busca.js.
  partes.busca = ExtensaoIFTO.sicafBusca.criar({ regras, simplesNacional, pdfTexto, janela, criar, partes, BUSCAR, pedirAoFundo })

  // v0.44.0 (spec dividir-sicaf-sei, etapa 2): Instrumento de Cobrança já cadastrado e cadastro que falta em sicaf-ic.js.
  // textoDoDocumento é criado mais abaixo: vai embrulhado, lido só na hora da chamada.
  partes.ic = ExtensaoIFTO.sicafIc.criar({ regras, seiPedidos, janela, regrasIc, navegador, criar, opcoes: () => opcoes, partes, pedirAoFundo, linkDoPdf: (...args) => partes.busca.linkDoPdf(...args), janelaDoResultado: () => partes.inclusao.janelaDoResultado(), textoDoDocumento: doc => textoDoDocumento(doc), arvoreDoTrecho })

  // v0.40.0 (etapa 3): o botão "Instrumento de Cobrança" (sites/sei/instrumento-cobranca.js) usa a mesma leitura
  // das notas, a mesma conferência com o ateste e a mesma busca no site.
  ExtensaoIFTO.notasDoProcesso = { abrirCadastroIc: (...args) => partes.ic.abrirCadastroIc(...args), pacoteDoCadastro: (...args) => partes.notas.pacoteDoCadastro(...args), lerDadosDaNota: (...args) => partes.notas.lerDadosDaNota(...args), analisar: (...args) => analisar(...args), conferir: (...args) => partes.notas.conferir(...args), reconferir: (...args) => partes.notas.reconferir(...args), blocoDoEmpenho: (...args) => partes.empenho.bloco(...args), buscarIcs: (...args) => partes.ic.buscarIcs(...args), abrirProximoIc: (...args) => partes.ic.abrirProximoIc(...args), linkDoPdf: (...args) => partes.busca.linkDoPdf(...args), icNaJanelaAberta: (numeroIc, ic) => { const aberta = partes.inclusao.janelaDoResultado(); return Boolean(aberta && aberta.receberIc && aberta.receberIc(numeroIc, ic)) }, arvoreDoTrecho: (...args) => arvoreDoTrecho(...args) }

  // v0.44.0 (spec dividir-sicaf-sei, etapa 3): janela do resultado, matriz da filial e inclusão no SEI em sicaf-inclusao.js.
  partes.inclusao = ExtensaoIFTO.sicafInclusao.criar({ regras, seiPedidos, janela, unidade, criar, comIc, partes, TITULOS, pedirAoFundo, buscarNoSicaf: (...args) => partes.busca.buscarNoSicaf(...args), linkDoPdf: (...args) => partes.busca.linkDoPdf(...args), buscarTcu: (...args) => partes.busca.buscarTcu(...args), arvoreDoTrecho, jaNoProcesso, analisar })

  if (!quadroArvore) return
  // v0.15.0: "Sempre ligada": botão "Incluir SICAF" em qualquer unidade, com um processo aberto (digitar ou
  // colar o CNPJ). Fora da CGOC inclui só o Sicaf com o PDF; na CGOC, também Consulta e Anexo.
  const ID_INCLUIR = 'incluir-sicaf'
  barra.botao(ID_INCLUIR, { texto: 'Incluir SICAF', titulo: 'Buscar o SICAF de um CNPJ e incluir o PDF neste processo', ordem: 16, aoClicar: () => partes.cnpj.janelaDoCnpj('', documentosDaBarra()) })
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
    log.erro('documento sem o endereço do arquivo na árvore; abrindo a pasta dele.', { documento: doc.rotulo, pasta: doc.pasta || 'nenhuma' })
    if (!lida) return doc
    const aberta = await ExtensaoIFTO.menuDocumento.arvoreCompleta(lida, pasta)
    const achado = aberta.documentos.find(outro => outro.id === doc.id && outro.link)
    if (achado) doc.link = achado.link
    return doc
  }
  // v0.54.0 (spec nota-imagem): PDF sem texto guarda os bytes, para a nota em imagem ter a chave lida (leituraDaNota).
  const leituraDoDocumento = doc => lerUmaVez('leitura' + doc.id, () => comEndereco(doc).then(comLink => seiPedidos.baixarPdf(comLink.link)).then(bytes => pdfTexto.lerPdf(bytes).then(leitura => leitura.texto.trim() ? leitura : { ...leitura, bytes })))
  const leituraDaNota = doc => lerUmaVez('leituraNota' + doc.id, () => leituraDoDocumento(doc).then(leitura => ExtensaoIFTO.notaImagem.completar(leitura, doc, { ocr: ExtensaoIFTO.sei.funcaoLigada(opcoes, 'lerNotaImagem', unidade) })))
  const textoDoDocumento = doc => leituraDoDocumento(doc).then(leitura => leitura.texto)
  // CNPJs dentro do PDF do Sicaf ou da Consulta; null quando não abriu (aviso na janela).
  const cnpjsDoDocumento = doc => textoDoDocumento(doc).then(regras.acharCnpjs, erro => {
    log.erro('não consegui ler', doc.rotulo, '-', erro && erro.message)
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
      ultimaCompleta.leitura.catch(erro => { log.erro('Não consegui abrir as pastas da árvore:', erro && erro.message); ultimaCompleta = null })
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
  // v0.53.0 (spec documentos-vazios-ic, R4): o aviso vermelho fica no fim da barra, depois de "Ordens Bancárias" (45).
  const botaoSemPdf = barra.botao(ID_SEM_PDF, { texto: '', ordem: 46, aoClicar: () => window.alert(botaoSemPdf.title) })
  botaoSemPdf.style.color = '#9B1C1C'
  botaoSemPdf.style.fontWeight = 'bold'
  function avisarSemPdf (achados) {
    if (!achados.length) { barra.mostrar(ID_SEM_PDF, false); return }
    const nomes = achados.map(achado => (achado.tipo === 'sicaf' ? 'Sicaf' : 'Consulta') + ' sem PDF: ' + (achado.nome || achado.doc.rotulo))
    const so = achados[0]
    botaoSemPdf.lastChild.textContent = ' ' + (nomes.length === 1 ? `Sem PDF: ${so.tipo === 'sicaf' ? 'Sicaf' : 'Consulta'} ${so.nome || so.doc.rotulo}` : `Sem PDF: ${nomes.length} documentos`)
    botaoSemPdf.title = 'Antes da última Folha de Encaminhamento há documento sem o PDF:\n' + nomes.join('\n') +
      '\nAnexe o PDF no SEI: clique no documento e em "Alterar Documento Externo".'
    barra.mostrar(ID_SEM_PDF, true)
  }

  // A árvore recarrega sozinha (documento incluído, processo trocado): lê de novo.
  let espera = null
  const atualizarDepois = () => { clearTimeout(espera); espera = setTimeout(() => { desenharIncluir(); atualizar() }, 400) }
  quadroArvore.addEventListener('load', atualizarDepois)

  // v0.44.0 (spec dividir-sicaf-sei, etapa 1): notas sem SICAF e preparo do Instrumento de Cobrança em sicaf-notas.js.
  partes.notas = ExtensaoIFTO.sicafNotas.criar({ ExtensaoIFTO, regras, configuracoes, seiPedidos, pdfTexto, janela, regrasIc, quadroArvore, navegador, criar, BUSCAR, partes, notaEmpenho: ExtensaoIFTO.notaEmpenho, opcoes: () => opcoes, comIc, guardarPacote: (...args) => partes.ic.guardarPacote(...args), escreverNoBotao, funcaoLigada: nome => ExtensaoIFTO.sei.funcaoLigada(opcoes, nome, unidade), comEndereco, leituraDoDocumento, leituraDaNota, textoDoDocumento, cnpjsDoDocumento, comPastasAnteriores, arvoreDoTrecho, analisar, atualizarDepois, buscarFornecedores: (...args) => partes.busca.buscarFornecedores(...args), pedirAoFundo })

  navegador.storage.onChanged.addListener(async (mudancas, area) => {
    if (area !== 'local' || !mudancas.configuracoes) return
    opcoes = await configuracoes.lerConfiguracoes()
    desenharIncluir()
    atualizarDepois()
  })

  desenharIncluir()
  atualizarDepois()
})()
