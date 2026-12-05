// v0.43.0 (spec ordens-bancarias, etapas 2 a 4): Ordens Bancárias (OB) do SIAFI nos processos do SEI. Botão
// "Ordens Bancárias" na barra da extensão (só na CEF, D2): a pessoa põe os PDFs na janela, a extensão lê cada um,
// abre o processo de cada OB pela pesquisa rápida, confere a árvore (D7 a D11) e, com o clique em "Incluir", põe o
// PDF no documento em branco da mesma NF ou num documento novo (D12). O estado (com os PDFs) fica no navegador
// para a janela continuar depois de a página recarregar; × e Cancelar apagam tudo.
(async function () {
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { ordemBancaria: regras, configuracoes, barra, janela, seiPedidos, menuDocumento, sei, sicaf, pdfTexto } = ExtensaoIFTO
  const navegador = globalThis.browser || globalThis.chrome
  const { criar } = janela
  const CHAVE = 'ordensBancarias'
  const TITULO = 'Ordens Bancárias'
  const ESTILO = `
    .janela:focus-visible { outline-offset: 0; }
    .parada { display: grid; gap: 4px; }
    .parada h2 { margin: 0; font-size: 15px; }
    .parada label { margin: 3px 0; }
    /* v0.43.2: navegação nas pontas, com a ação da OB sempre no meio. */
    .janela:has(.parada) .botoes:not(:empty) { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) minmax(0, 1fr); }
    .janela:has(.parada) .botoes button { min-width: 0; padding-inline: 4px; overflow-wrap: anywhere; }
    .janela:has(.parada) .botoes button:last-child { grid-column: 3; }
    .resumo-itens { list-style: none; padding: 0; }
    .resumo-itens li { padding: 2px 0; }
    .resumo-itens li + li { border-top: 1px solid var(--linha); }
    .resumo-itens .incluida { color: var(--ok); }
    .resumo-itens .erro { color: var(--erro); }
  `
  const campoUnidade = document.getElementById('lnkInfraUnidade')
  if (!campoUnidade || !barra || !regras) return
  const unidade = campoUnidade.textContent.trim()
  const opcoes = await configuracoes.lerConfiguracoes()
  if (!sei.funcaoLigada(opcoes, 'ordensBancarias', unidade)) return

  const log = ExtensaoIFTO.registro.criar('Ordens Bancárias') // v0.44.0 (spec mensagens-console): também guarda a linha
  const avisoLog = (...partes) => console.warn('Extensão IFTO: Ordens Bancárias:', ...partes)
  const { esperar } = globalThis.ExtensaoIFTO.sei // v0.43.2 (refactor): ajuda comum (comum/sei.js)

  // ---------- Estado guardado (D13: a janela continua depois de a página recarregar) ----------
  // { fase: 'lista' | 'conferir' | 'resumo', itens: [{ arquivo, base64, dados, nome, nota, erro, estado, resultado, idDocumento }], posicao, abrindo }
  let estado = null
  let aberta = null
  // Revisão: a lista é de uma aba só (a marca fica na aba e sobrevive ao recarregar); outra aba do SEI não a retoma.
  const ABA = sessionStorage.getItem('extensaoIftoAbaOb') || String(Date.now()) + Math.random().toString(36).slice(2)
  sessionStorage.setItem('extensaoIftoAbaOb', ABA)
  // Conferência da parada da vez (não é guardada: é refeita ao abrir o processo).
  let conferencia = null
  // Revisão: enquanto a árvore recarrega depois de incluir, os botões ficam desligados (a árvore velha ainda mostraria
  // o documento vazio que acabou de receber o arquivo).
  let ocupado = false
  let consultandoArvore = false
  async function lerEstado () {
    const { [CHAVE]: gravado } = await navegador.storage.local.get(CHAVE)
    estado = gravado && Array.isArray(gravado.itens) ? gravado : null
  }
  async function gravar () {
    try {
      if (estado) await navegador.storage.local.set({ [CHAVE]: estado })
    } catch (erro) {
      avisoLog('não consegui guardar a lista no navegador:', erro && erro.message)
      throw new Error('Não consegui guardar os PDFs no navegador (pode ser espaço). Use menos arquivos por vez.')
    }
  }
  async function apagar () {
    estado = null
    conferencia = null
    await navegador.storage.local.remove(CHAVE)
    log('lista apagada (janela fechada).')
    mostrarBotao()
  }

  // ---------- Janela ----------
  function abrirJanela () {
    if (aberta) return aberta
    const observacao = new AbortController()
    aberta = janela.abrir({
      titulo: TITULO,
      estilo: ESTILO,
      // Regra da extensão: fechar a janela para o fluxo e apaga o que ele guardou.
      aoCancelar: () => { apagar().catch(erro => avisoLog('não consegui apagar a lista:', erro.message)) },
      aoFechar: () => { observacao.abort(); aberta = null }
    })
    vigiarQuadros(observacao.signal)
    return aberta
  }
  const seguro = acao => async () => {
    try { await acao() } catch (erro) {
      avisoLog('falhou:', erro && erro.message, erro)
      mostrarErro(erro && erro.message ? erro.message : String(erro))
    }
  }
  function mostrarErro (texto) {
    if (!aberta) return
    aberta.corpo.prepend(criar('p', { className: 'aviso vermelho', textContent: texto }))
  }
  function desenhar () {
    if (!estado) return
    abrirJanela()
    if (estado.fase === 'lista') desenharLista()
    else if (estado.fase === 'conferir' && !conferencia && itemDaVez().estado !== 'incluida') conferirParada().catch(erro => mostrarErro(erro.message))
    else if (estado.fase === 'conferir') desenharParada()
    else desenharResumo()
  }

  // ---------- Fase 1: escolher e ler os PDFs (D1, D3 a D6) ----------
  const seletor = criar('input', { type: 'file', accept: 'application/pdf,.pdf', multiple: true })
  seletor.addEventListener('change', () => { const arquivos = [...seletor.files]; seletor.value = ''; adicionar(arquivos).catch(erro => mostrarErro(erro.message)) })

  async function lerArquivo (arquivo) {
    const item = { arquivo: arquivo.name, base64: '', dados: null, nome: '', nota: '', erro: '', estado: 'pendente', resultado: '', idDocumento: '' }
    if (!/\.pdf$/i.test(arquivo.name) && arquivo.type !== 'application/pdf') {
      item.erro = 'Este arquivo não é PDF.'
      return item
    }
    // v0.43.1: no Firefox, arquivo.arrayBuffer() devolve bytes presos à página do SEI e a extensão parava em
    // "Permission denied to access property constructor" (nenhuma OB era lida); o Response da extensão faz a cópia.
    const bytes = new Uint8Array(await new Response(arquivo).arrayBuffer())
    let texto = ''
    try {
      texto = await pdfTexto.textoDoPdf(bytes)
    } catch (erro) {
      avisoLog(`não consegui ler o PDF "${arquivo.name}":`, erro && erro.message)
    }
    const dados = regras.lerOrdemBancaria(texto)
    log(`arquivo lido: "${arquivo.name}"`, JSON.stringify({ letras: texto.length, ordemBancaria: Boolean(dados), processo: dados && dados.processo, ob: dados && dados.ob, nf: dados && dados.nf, parcela: dados && dados.parcela }))
    if (!texto.trim()) item.erro = 'Não consegui ler este PDF (parece escaneado ou sem texto).'
    else if (!dados) item.erro = 'Este PDF não é uma Ordem Bancária do SIAFI.'
    else if (!dados.processo) item.erro = 'Não encontrei o número do processo no PDF.'
    item.dados = dados
    if (dados) item.nome = regras.nomeNaArvore(dados)
    if (!item.erro) item.base64 = sicaf.paraBase64(bytes)
    return item
  }
  // Revisão: uma leitura por vez (dois arrastos seguidos não se misturam); fechada a janela no meio, para.
  let leitura = Promise.resolve()
  function adicionar (arquivos) {
    const vez = leitura.then(() => adicionarAgora(arquivos))
    leitura = vez.catch(() => {})
    return vez
  }
  async function adicionarAgora (arquivos) {
    if (!arquivos.length || !aberta) return
    if (!estado) estado = { fase: 'lista', itens: [], posicao: 0, abrindo: '', aba: ABA }
    const lista = estado
    const andamento = criar('p', { textContent: 'Lendo…' })
    aberta.trocarConteudo([andamento])
    const lidos = []
    for (const arquivo of arquivos) {
      andamento.textContent = `Lendo ${lidos.length + 1} de ${arquivos.length}…`
      lidos.push(await lerArquivo(arquivo))
      if (estado !== lista || !aberta) return
    }
    const antes = estado.itens
    estado.itens = regras.semRepetidas([...antes, ...lidos])
    try {
      await gravar()
    } catch (erro) {
      estado.itens = antes
      desenharLista()
      throw erro
    }
    if (estado === lista && aberta) desenharLista()
  }

  function linhaDaLista (item) {
    const dados = item.dados || {}
    const titulo = dados.ob ? `OB ${regras.obCurta(dados.ob)} · ${dados.processo || 'sem processo'}` : item.arquivo
    // v0.43.1: cada OB lida tem a caixa (marcada = vai em "Começar"); a repetida começa desmarcada e a pessoa decide.
    let cabecalho = criar('h2', { textContent: titulo })
    if (!item.erro && dados.processo) {
      const caixa = criar('input', { type: 'checkbox', className: 'marcar', checked: !item.fora })
      caixa.addEventListener('change', () => {
        item.fora = !caixa.checked
        log(`OB ${regras.obCurta(dados.ob)} ${caixa.checked ? 'marcada' : 'desmarcada'} na lista ("${item.arquivo}").`)
        gravar().then(desenharLista).catch(erro => mostrarErro(erro.message))
      })
      cabecalho = criar('h2', {}, [criar('label', { className: 'escolha' }, [caixa, titulo])])
    }
    const filhos = [cabecalho]
    if (dados.ob) filhos.push(criar('p', { className: 'detalhe', textContent: [regras.nomeDaEmpresa(dados.favorecido), dados.nf ? 'NF ' + dados.nf : '', dados.valor].filter(Boolean).join(' · ') }))
    // Normalização: na lista o nome é só texto (lista simples); ele pode ser mudado em cada parada.
    if (!item.erro) filhos.push(criar('p', { className: 'detalhe', textContent: `Nome na árvore: ${item.nome}` }))
    if (item.erro) filhos.push(criar('p', { className: 'aviso vermelho', textContent: item.erro }))
    if (item.nota) filhos.push(criar('p', { className: 'aviso amarelo', textContent: item.nota }))
    return criar('div', { className: 'cartao compacto lista' }, filhos)
  }
  function desenharLista () {
    const itens = (estado && estado.itens) || []
    // Normalização: área de soltar visível (caixa da janela, verde enquanto o arquivo está em cima); erros no fim da lista.
    const soltar = criar('div', { className: 'cartao' }, [
      criar('p', { className: 'apoio', textContent: 'Arraste para cá os PDFs das Ordens Bancárias impressas do SIAFI, ou:' }),
      criar('p', {}, [criar('button', { className: 'pequeno', type: 'button', textContent: 'Escolher arquivos', onclick: () => seletor.click() })])
    ])
    soltar.dataset.soltar = '1'
    const conteudo = [
      soltar,
      ...itens.filter(item => !item.erro).map(linhaDaLista),
      ...itens.filter(item => item.erro).map(linhaDaLista)
    ]
    if (itens.length) conteudo.splice(1, 0, criar('p', { className: 'apoio', textContent: 'Pode juntar mais arquivos antes de começar.' }))
    aberta.trocarConteudo(conteudo)
    const validas = itens.filter(regras.ehParada).length
    aberta.trocarBotoes([
      { texto: 'Cancelar', aoClicar: () => aberta.cancelar() },
      { texto: validas ? `Começar (${validas})` : 'Começar', tipo: 'principal', aoClicar: seguro(comecar) }
    ])
    aberta.botoes[1].disabled = !validas
  }
  function soltarArquivos (corpo) {
    if (corpo.dataset.extensaoIftoOb) return
    corpo.dataset.extensaoIftoOb = '1'
    const area = () => corpo.querySelector('[data-soltar]')
    const marcar = ligada => {
      const caixa = area()
      if (!caixa) return
      caixa.classList.toggle('aviso', ligada)
      caixa.classList.toggle('verde', ligada)
    }
    corpo.addEventListener('dragover', evento => { if (estado && estado.fase !== 'lista') return; evento.preventDefault(); marcar(true) })
    corpo.addEventListener('dragleave', evento => { if (!corpo.contains(evento.relatedTarget)) marcar(false) })
    corpo.addEventListener('drop', evento => {
      if (estado && estado.fase !== 'lista') return
      evento.preventDefault()
      marcar(false)
      adicionar([...evento.dataTransfer.files]).catch(erro => mostrarErro(erro.message))
    })
  }

  // ---------- Fase 2: uma parada por OB (D13) ----------
  async function comecar () {
    const primeira = regras.primeiraParada(estado.itens)
    if (primeira < 0) return
    estado.fase = 'conferir'
    await irPara(primeira)
  }
  const itemDaVez = () => estado.itens[estado.posicao]
  // Abre o processo da parada pela pesquisa rápida (a página recarrega e a janela volta sozinha).
  async function irPara (posicao) {
    estado.posicao = posicao
    conferencia = null
    const item = itemDaVez()
    const lida = seiPedidos.arvoreAberta()
    if (lida && lida.numero === item.dados.processo) {
      estado.abrindo = ''
      await gravar()
      return conferirParada()
    }
    estado.abrindo = item.dados.processo
    await gravar()
    if (!estado) return
    log('abrindo o processo pela pesquisa rápida:', item.dados.processo)
    if (!sei.pesquisaRapida(item.dados.processo)) {
      estado.abrindo = ''
      await gravar()
      desenharParada()
      mostrarErro('Não encontrei a caixa de pesquisa do SEI nesta página. Abra a tela inicial do SEI e tente de novo.')
    }
  }
  // Espera a árvore do processo pedido (até 20 s, a página acabou de abrir).
  async function arvoreDoProcesso (processo, continua) {
    const fim = Date.now() + 20000
    while (Date.now() < fim && continua()) {
      const lida = seiPedidos.arvoreAberta()
      if (lida && lida.numero === processo) return lida
      await esperar(500)
    }
    return null
  }

  // D7 a D11: o que fazer com a OB da vez (só leitura).
  async function conferirParada (arvoreAtual = null) {
    const lista = estado
    const item = itemDaVez()
    if (item.estado === 'incluida') { conferencia = null; desenharParada(); return }
    const leituraAtual = conferencia = { carregando: true }
    const continua = () => estado === lista && itemDaVez() === item && conferencia === leituraAtual && aberta
    desenharParada()
    const lida = arvoreAtual || await arvoreDoProcesso(item.dados.processo, continua)
    if (!continua()) return
    if (!lida) {
      log('processo não abriu:', item.dados.processo)
      conferencia = { lida: null, decisao: { acao: 'naoEnviar', motivo: `Não encontrei o processo ${item.dados.processo} no SEI (ou ele não abriu a tempo).`, avisos: [] } }
      return desenharParada()
    }
    if (estado.abrindo) { estado.abrindo = ''; await gravar() }
    if (!continua()) return
    let completa = lida
    if (lida.processoAberto) {
      try { completa = await menuDocumento.arvoreCompleta(lida) } catch (erro) { avisoLog('não consegui abrir as pastas fechadas:', erro.message) }
    }
    if (!continua()) return
    const candidatos = regras.candidatos(completa, item.dados)
    const usados = new Set(estado.itens.filter(outro => outro.estado === 'incluida' && outro.idDocumento).map(outro => outro.idDocumento))
    const vazios = []
    for (const doc of candidatos.vazios.filter(doc => candidatos.aberto && !usados.has(doc.id))) {
      if (!continua()) return
      let daUnidade = null
      try {
        daUnidade = regras.criadoPorEstaUnidade((await seiPedidos.pedir(doc.linkAlterar)).html, location.href)
      } catch (erro) {
        avisoLog(`não consegui abrir o documento vazio ${doc.rotulo} para ver a unidade que o criou:`, erro && erro.message)
      }
      vazios.push({ doc, daUnidade })
    }
    const decisao = regras.decidir({ aberto: candidatos.aberto, vazios, comArquivo: candidatos.comArquivo }, item.dados)
    log('conferência:', JSON.stringify({ processo: item.dados.processo, ob: item.dados.ob, nf: item.dados.nf, aberto: candidatos.aberto, documentos: completa.documentos.length, vazios: vazios.map(v => ({ documento: numeroSei(v.doc), daUnidade: v.daUnidade })), comArquivo: candidatos.comArquivo.map(numeroSei), acao: decisao.acao }))
    if (!continua()) return
    conferencia = { lida, decisao }
    desenharParada()
  }

  // v0.43.2: o SEI pode reabrir pela área da direita sem renovar o quadro da árvore.
  function vigiarQuadros (signal) {
    const vistos = new WeakSet()
    function vigiar (quadro, visualizacao = false) {
      if (!quadro || vistos.has(quadro)) return
      vistos.add(quadro)
      quadro.addEventListener('load', () => {
        if (visualizacao) vigiarDentro(quadro)
        acompanharProcesso(visualizacao).catch(erro => avisoLog('não consegui atualizar a situação do processo:', erro.message))
      }, { signal })
    }
    function vigiarDentro (quadro) {
      vigiar(quadro.contentDocument?.getElementById('ifrVisualizacao'), true)
    }
    const visualizacao = document.getElementById('ifrConteudoVisualizacao')
    vigiar(document.getElementById('ifrArvore'))
    vigiar(document.getElementById('ifrVisualizacao'), true)
    vigiar(visualizacao, true)
    if (visualizacao) vigiarDentro(visualizacao)
  }

  async function acompanharProcesso (visualizacao) {
    if (ocupado || consultandoArvore || estado?.fase !== 'conferir' || conferencia?.decisao?.acao !== 'naoEnviar') return
    const anterior = conferencia
    const lida = seiPedidos.arvoreAberta()
    if (!lida || lida.numero !== itemDaVez().dados.processo) return
    consultandoArvore = true
    try {
      const atual = visualizacao && !lida.processoAberto ? await seiPedidos.lerArvoreAtual(lida) : lida
      if (conferencia !== anterior || !aberta || ocupado) return
      if (atual?.processoAberto || (atual && !anterior.lida)) await conferirParada(atual)
    } finally {
      consultandoArvore = false
    }
  }

  function situacaoParaConcluir (item, simulando = false) {
    const paradas = estado.itens.filter(regras.ehParada).map(ob => ({
      ...ob.dados, estado: simulando && ob === item ? 'incluida' : ob.estado
    }))
    return regras.podeConcluir(paradas, item.dados.processo)
  }

  async function alterarSituacao (lida, acao) {
    const link = acao === 'procedimento_concluir' ? lida.linkConcluir : lida.linkReabrir
    if (!link) throw new Error('O SEI não mostrou o botão para esta ação.')
    const endereco = new URL(link, location.href)
    if (endereco.origin !== location.origin || endereco.pathname !== '/sei/controlador.php' ||
        endereco.searchParams.get('acao') !== acao || endereco.searchParams.get('id_procedimento') !== lida.idProcesso) {
      throw new Error('O SEI não mostrou a ação esperada para este processo.')
    }
    log('solicitando ao SEI:', acao, lida.numero)
    const resposta = await seiPedidos.pedir(endereco.href)
    log('o SEI respondeu à ação:', acao, lida.numero)
    const atual = await seiPedidos.lerArvoreAtual(lida)
    log('situação depois da ação:', lida.numero, atual?.processoAberto)
    if (!atual || atual.processoAberto !== (acao === 'procedimento_reabrir')) {
      const texto = seiPedidos.lerHtml(resposta.html).querySelector('.infraExcecao, .infraErro')?.textContent.trim()
      throw new Error(texto || 'Não consegui confirmar a situação do processo. Confira no SEI.')
    }
    return atual
  }

  function linkReabrirNaBarra (idProcesso) {
    const visualizacao = document.getElementById('ifrConteudoVisualizacao')?.contentDocument
    const interna = visualizacao?.getElementById('ifrVisualizacao')?.contentDocument
    for (const pagina of [interna, visualizacao]) {
      for (const link of pagina?.querySelectorAll('a[href*="acao=procedimento_reabrir"]') || []) {
        const endereco = new URL(link.href)
        if (endereco.searchParams.get('id_procedimento') === idProcesso) return endereco.href
      }
    }
    return ''
  }

  async function reabrir () {
    const lista = estado
    const item = itemDaVez()
    const lida = seiPedidos.arvoreAberta()
    if (ocupado) return
    if (!lida || lida.numero !== item.dados.processo) return irPara(estado.posicao)
    ocupado = true
    desenharParada()
    try {
      const atual = await seiPedidos.lerArvoreAtual(lida)
      if (estado !== lista || !aberta) return
      if (!atual) throw new Error('Não consegui conferir a situação do processo. Tente de novo.')
      if (atual.processoAberto) return await conferirParada(atual)
      atual.linkReabrir ||= linkReabrirNaBarra(atual.idProcesso)
      if (!atual.linkReabrir) {
        log('o SEI não mostrou a ação Reabrir Processo:', lida.numero)
        document.getElementById('ifrArvore')?.contentDocument?.getElementById('anchor' + lida.idProcesso)?.click()
        conferencia.ajuda = 'Se “Reabrir Processo” aparecer na barra do SEI, use esse botão ou clique em “Reabrir processo” aqui novamente.'
        return
      }
      if (!window.confirm(`Reabrir o processo ${lida.numero} nesta unidade?`)) return
      const reaberta = await alterarSituacao(atual, 'procedimento_reabrir')
      if (estado !== lista || !aberta) return
      seiPedidos.recarregarArvore()
      await conferirParada(reaberta)
    } finally {
      ocupado = false
      if (estado === lista && aberta) desenharParada()
    }
  }

  async function concluir (item, lista) {
    if (estado !== lista || !aberta || !situacaoParaConcluir(item).pode) return
    if (lista.concluidos?.includes(item.dados.processo)) return
    const lida = seiPedidos.arvoreAberta()
    try {
      if (!lida || lida.numero !== item.dados.processo) throw new Error('Abra o processo desta Ordem Bancária no SEI.')
      const atual = await seiPedidos.lerArvoreAtual(lida)
      if (estado !== lista || !aberta) return
      if (!atual) throw new Error('Não consegui conferir se o processo está aberto nesta unidade.')
      if (atual.processoAberto) await alterarSituacao(atual, 'procedimento_concluir')
      else log('o processo já estava fechado nesta unidade:', lida.numero)
      if (estado !== lista || !aberta) return
      lista.concluidos ||= []
      lista.concluidos.push(item.dados.processo)
      delete item.erroConclusao
      await gravar()
      seiPedidos.recarregarArvore()
    } catch (erro) {
      if (estado !== lista || !aberta) return
      avisoLog('não consegui concluir o processo:', item.dados.processo, erro.message)
      item.erroConclusao = erro.message
      await gravar()
    }
  }

  async function concluirPeloBotao () {
    const lista = estado
    const item = itemDaVez()
    if (ocupado || !window.confirm(`Concluir o processo ${item.dados.processo} nesta unidade?`)) return
    ocupado = true
    desenharParada()
    try { await concluir(item, lista) } finally {
      ocupado = false
      if (estado === lista && aberta) desenharParada()
    }
  }

  const numeroSei = regras.numeroSei
  function textoDaDecisao (decisao) {
    if (decisao.acao === 'naoEnviar') return criar('p', { className: 'aviso vermelho', textContent: decisao.motivo })
    // Normalização: antes do clique, o que vai ser feito é texto comum; verde fica para o que já foi feito.
    if (decisao.acao === 'anexar') return criar('p', { textContent: `Vou pôr o PDF no documento vazio ${numeroSei(decisao.doc)} (${decisao.doc.rotulo.replace(/\s*\(\d+\)\s*$/, '')}); o nome e a data dele ficam como estão.` })
    return criar('p', { textContent: 'Não há documento vazio desta OB: vou criar um documento externo "Ordem Bancária" com a data de hoje.' })
  }
  function desenharParada () {
    const item = itemDaVez()
    const dados = item.dados
    const paradas = estado.itens.filter(regras.ehParada)
    const numero = paradas.indexOf(item) + 1
    const conteudo = [
      criar('p', { className: 'apoio', textContent: `OB ${numero} de ${paradas.length} · processo ${dados.processo}` }),
      criar('h2', { textContent: regras.nomeDaEmpresa(dados.favorecido) || dados.favorecido }),
      criar('p', { className: 'detalhe', textContent: [`OB ${dados.ob}`, dados.nf ? 'NF ' + dados.nf : '', dados.valor].filter(Boolean).join(' · ') })
    ]
    const botoes = [
      { texto: 'Anterior', aoClicar: seguro(() => irPara(regras.outraParada(estado.itens, estado.posicao, -1))) }
    ]
    const proxima = regras.outraParada(estado.itens, estado.posicao, 1)
    if (item.estado === 'incluida') {
      conteudo.push(criar('p', { className: 'aviso verde', textContent: `Pronto: ${item.resultado}.` }))
      if (estado.concluidos?.includes(dados.processo)) {
        conteudo.push(criar('p', { className: 'apoio', textContent: 'Processo concluído nesta unidade.' }))
      } else if (situacaoParaConcluir(item).pode) {
        if (item.erroConclusao) conteudo.push(criar('p', { className: 'aviso vermelho', textContent: `O PDF foi incluído. Conclusão: ${item.erroConclusao}` }))
        botoes.push({ texto: 'Concluir processo', tipo: 'principal', aoClicar: seguro(concluirPeloBotao) })
      }
    } else if (!conferencia || conferencia.carregando) {
      conteudo.push(criar('p', { textContent: estado.abrindo ? 'Abrindo o processo…' : 'Conferindo a árvore do processo…' }))
    } else {
      const { decisao } = conferencia
      if (decisao.acao !== 'naoEnviar') {
        const campo = criar('input', { type: 'text', value: decisao.acao === 'anexar' ? decisao.doc.rotulo.replace(/^Ordem Bancária\s*/i, '').replace(/\s*\(\d+\)\s*$/, '') : item.nome, maxLength: 50, disabled: decisao.acao === 'anexar' })
        campo.addEventListener('change', seguro(async () => { item.nome = sei.nomeNaArvore(campo.value) || regras.nomeNaArvore(dados); campo.value = item.nome; await gravar() }))
        conteudo.push(criar('label', {}, ['Nome na árvore', campo]))
      }
      conteudo.push(textoDaDecisao(decisao))
      for (const aviso of decisao.avisos) conteudo.push(criar('p', { className: 'aviso amarelo', textContent: aviso }))
      if (decisao.perguntar) conteudo.push(criar('p', { className: 'aviso amarelo', textContent: decisao.perguntar.replace(/ Incluir mesmo assim\?$/, '') }))
      if (item.estado === 'erro') conteudo.push(criar('p', { className: 'aviso vermelho', textContent: `Da última vez: ${item.resultado}` }))
      if (decisao.acao === 'naoEnviar') {
        if (conferencia.lida) botoes.push({ texto: 'Reabrir processo', tipo: 'principal', aoClicar: seguro(reabrir) })
        if (conferencia.ajuda) conteudo.push(criar('p', { className: 'apoio', textContent: conferencia.ajuda }))
      } else {
        const situacao = situacaoParaConcluir(item, true)
        const junto = opcoes.ordensBancariasConcluir && situacao.pode
        if (opcoes.ordensBancariasConcluir && !junto) conteudo.push(criar('p', { className: 'apoio', textContent: regras.textoFalta(situacao.faltam) }))
        botoes.push({ texto: junto ? 'Incluir e concluir processo' : 'Incluir', tipo: 'principal', aoClicar: seguro(() => incluir(junto)) })
      }
    }
    botoes.push({ texto: proxima < 0 ? 'Ver o resumo' : 'Próximo', aoClicar: seguro(() => avancar(proxima)) })
    if (item.nota) conteudo.push(criar('p', { className: 'aviso amarelo', textContent: item.nota }))
    if (ocupado) conteudo.push(criar('p', { className: 'apoio', textContent: 'Aguardando o SEI…' }))
    aberta.trocarConteudo([criar('section', { className: 'parada' }, conteudo)])
    aberta.trocarBotoes(botoes)
    aberta.botoes[0].disabled = regras.outraParada(estado.itens, estado.posicao, -1) < 0
    if (ocupado) for (const botao of aberta.botoes) botao.disabled = true
  }
  async function avancar (proxima) {
    const item = itemDaVez()
    const decisao = conferencia?.decisao
    if (item.estado !== 'incluida' && decisao?.acao === 'naoEnviar') {
      item.estado = 'naoEnviada'
      item.resultado = decisao.motivo
    } else if (item.estado !== 'incluida') {
      item.estado = 'pulada'
      log('pulada:', item.dados.ob)
    }
    if (proxima < 0) return mostrarResumo()
    return irPara(proxima)
  }

  // ---------- Fase 3: incluir (D11, D12) ----------
  async function incluir (junto) {
    if (ocupado) return
    const lista = estado
    const item = itemDaVez()
    ocupado = true
    try { await incluirAgora(item, lista, junto) } finally {
      ocupado = false
      if (estado === lista && aberta) desenharParada()
    }
  }

  async function incluirAgora (item, lista, junto) {
    const { lida, decisao } = conferencia || {}
    if (!lida || !decisao || decisao.acao === 'naoEnviar') return
    if (decisao.perguntar && !window.confirm(decisao.perguntar)) return
    const atual = seiPedidos.arvoreAberta()
    if (!atual || atual.idProcesso !== lida.idProcesso) throw new Error('Abra o processo desta Ordem Bancária no SEI antes de incluir.')
    aberta.trocarConteudo([criar('p', { className: 'parada', textContent: `Incluindo a OB ${regras.obCurta(item.dados.ob)}… Fechar a janela agora não desfaz o que já foi enviado ao SEI.` })])
    for (const botao of aberta.botoes) botao.disabled = true
    const anexar = decisao.acao === 'anexar'
    const documento = {
      tipo: regras.TIPO,
      // D12: no documento vazio só entra o arquivo (nome, data e campos dele ficam).
      nomeArvore: anexar ? '' : item.nome,
      arquivo: { bytes: sicaf.deBase64(item.base64), nome: item.arquivo },
      emBranco: anexar ? { id: decisao.doc.id, sei: numeroSei(decisao.doc), linkAlterar: decisao.doc.linkAlterar } : null
    }
    const salvos = []
    try {
      log('incluindo:', JSON.stringify({ processo: item.dados.processo, ob: item.dados.ob, acao: decisao.acao, documento: anexar ? numeroSei(decisao.doc) : '' }))
      await seiPedidos.incluirExternos(lida, [documento], { salvos })
    } catch (erro) {
      avisoLog('o SEI não aceitou:', erro && erro.message)
      if (estado !== lista || !aberta) return
      item.estado = 'erro'
      item.resultado = erro && erro.message ? erro.message : 'erro no SEI'
      await gravar()
      if (estado && aberta) desenharParada()
      return
    }
    if (estado !== lista || !aberta) { log('janela fechada durante a inclusão; o SEI já recebeu a OB', item.dados.ob); return }
    item.estado = 'incluida'
    item.idDocumento = String((salvos[0] && salvos[0].id) || '')
    item.resultado = anexar ? `incluída no documento vazio ${numeroSei(decisao.doc)}` : 'criada'
    await gravar()
    log('incluída:', JSON.stringify({ ob: item.dados.ob, documento: item.idDocumento, resultado: item.resultado }))
    if (estado !== lista || !aberta) return
    desenharParada()
    // Fica no processo mostrando o documento (D13).
    try {
      if (anexar) await seiPedidos.abrirDepoisDeAnexar(decisao.doc.id)
      else await seiPedidos.abrirIncluido(lida, salvos)
    } catch (erro) { avisoLog('não consegui abrir o documento incluído:', erro && erro.message) }
    if (estado !== lista || !aberta) return
    if (!anexar && item.idDocumento) {
      const doc = ((seiPedidos.arvoreAberta() || {}).documentos || []).find(outro => outro.id === item.idDocumento)
      if (doc && numeroSei(doc)) { item.resultado = `criada (${numeroSei(doc)})`; await gravar() }
    }
    if (junto) await concluir(item, lista)
  }

  // ---------- Resumo (D16) ----------
  async function mostrarResumo () {
    estado.fase = 'resumo'
    estado.abrindo = ''
    await gravar()
    if (estado && aberta) desenharResumo()
  }
  function desenharResumo () {
    const porProcesso = new Map()
    for (const item of estado.itens) {
      const processo = (item.dados && item.dados.processo) || ''
      if (!porProcesso.has(processo)) porProcesso.set(processo, [])
      porProcesso.get(processo).push(item)
    }
    const incluidas = estado.itens.filter(item => item.estado === 'incluida').length
    const total = estado.itens.length
    const conteudo = [criar('p', { className: 'apoio', textContent: `${incluidas} de ${total} incluídas · ${total - incluidas} sem inclusão` })]
    for (const [processo, itens] of porProcesso) {
      const titulo = processo
        ? criar('a', { href: '#', textContent: processo, onclick: evento => { evento.preventDefault(); sei.pesquisaRapida(processo) } })
        : criar('span', { textContent: 'Sem processo' })
      const linhas = itens.map(item => {
        const { quem, situacao, nota } = regras.detalheDoResumo(item)
        const classe = item.estado === 'incluida' ? 'incluida' : 'erro'
        return criar('li', {}, [
          criar('strong', { textContent: quem }), ' · ',
          criar('span', { className: classe, textContent: situacao }),
          nota ? criar('p', { className: 'apoio', textContent: nota }) : null
        ])
      })
      const concluido = estado.concluidos?.includes(processo)
      const falha = itens.find(item => item.erroConclusao)
      const status = concluido ? criar('p', { className: 'apoio', textContent: 'Processo concluído nesta unidade.' }) : null
      const aviso = !concluido && falha ? criar('p', { className: 'aviso vermelho', textContent: `Conclusão: ${falha.erroConclusao}` }) : null
      conteudo.push(criar('section', { className: 'cartao compacto' }, [criar('h2', {}, [titulo]), status, aviso, criar('ul', { className: 'resumo-itens' }, linhas)]))
    }
    log('resumo:', { total, incluidas, processosConcluidos: estado.concluidos?.length || 0 })
    aberta.trocarConteudo(conteudo)
    aberta.trocarBotoes([
      { texto: 'Voltar', aoClicar: seguro(async () => { estado.fase = 'conferir'; await irPara(estado.posicao) }) },
      { texto: 'Fechar', tipo: 'principal', aoClicar: () => aberta.cancelar() }
    ])
  }

  // ---------- Início ----------
  function abrirPeloBotao () {
    // Aberta pelo botão nesta aba, a lista passa a ser desta aba.
    if (estado) estado.aba = ABA
    abrirJanela()
    soltarArquivos(aberta.corpo)
    if (estado) desenhar()
    else desenharLista()
  }
  // Revisão: com a janela aberta, o botão não relê a lista (trocaria os itens no meio de uma conferência).
  function clicarNoBotao () {
    if (aberta) return
    if (estado) return abrirPeloBotao()
    lerEstado().then(abrirPeloBotao).catch(erro => avisoLog('falhou ao abrir:', erro))
  }
  barra.botao('ordensBancarias', { texto: 'Ordens Bancárias', titulo: 'Incluir os PDFs das Ordens Bancárias nos processos', ordem: 45, aoClicar: clicarNoBotao })
  // v0.43.2 (usuário, 04/12/2026): o botão só aparece no Controle de Processos e no processo aberto nesta unidade (na
  // Pesquisa e no processo fechado atrapalhava); com uma lista em andamento, em qualquer página, para ela não parar.
  function mostrarBotao () {
    const emAndamento = Boolean(estado && estado.itens && estado.itens.length)
    const controle = sei.ehControleDeProcessos(location.href)
    const aberto = sei.processoAbertoNaPagina(document)
    const visivel = emAndamento || controle || aberto
    log('botão', visivel ? 'mostrado' : 'escondido', JSON.stringify({ emAndamento, controleDeProcessos: controle, processoAbertoNaUnidade: aberto }))
    barra.mostrar('ordensBancarias', visivel)
  }
  const quadroDaArvore = document.getElementById('ifrArvore')
  if (quadroDaArvore) quadroDaArvore.addEventListener('load', () => setTimeout(mostrarBotao, 300))

  // Página nova com a lista em andamento: a janela volta e a conferência continua.
  await lerEstado()
  if (estado && estado.aba && estado.aba !== ABA) { log('a lista em andamento é de outra aba do SEI; esta não a retoma.'); estado = null }
  mostrarBotao()
  if (estado && estado.fase !== 'lista') {
    abrirJanela()
    soltarArquivos(aberta.corpo)
    if (estado.fase === 'conferir') {
      const item = itemDaVez()
      if (!regras.ehParada(item)) { estado.fase = 'lista'; desenharLista() } else conferirParada().catch(erro => { avisoLog('falhou na conferência:', erro); mostrarErro(erro.message) })
    } else desenharResumo()
  }
})()
