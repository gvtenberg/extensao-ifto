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
  const campoUnidade = document.getElementById('lnkInfraUnidade')
  if (!campoUnidade || !barra || !regras) return
  const unidade = campoUnidade.textContent.trim()
  const opcoes = await configuracoes.lerConfiguracoes()
  if (!sei.ligadaNaUnidade(opcoes.ordensBancarias, unidade, sei.UNIDADE_CEF)) return

  const log = (...partes) => console.log('Extensão IFTO: Ordens Bancárias:', ...partes)
  const avisoLog = (...partes) => console.warn('Extensão IFTO: Ordens Bancárias:', ...partes)
  const esperar = ms => new Promise(resolve => setTimeout(resolve, ms))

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
  }

  // ---------- Janela ----------
  function abrirJanela () {
    if (aberta) return aberta
    aberta = janela.abrir({
      titulo: TITULO,
      // Regra da extensão: fechar a janela para o fluxo e apaga o que ele guardou.
      aoCancelar: () => { apagar().catch(() => {}) },
      aoFechar: () => { aberta = null }
    })
    return aberta
  }
  function fechar () {
    apagar().catch(() => {})
    if (aberta) aberta.fechar()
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
      const caixa = criar('input', { type: 'checkbox', checked: !item.fora })
      caixa.addEventListener('change', () => {
        item.fora = !caixa.checked
        log(`OB ${regras.obCurta(dados.ob)} ${caixa.checked ? 'marcada' : 'desmarcada'} na lista ("${item.arquivo}").`)
        gravar().then(desenharLista).catch(erro => mostrarErro(erro.message))
      })
      cabecalho = criar('h2', {}, [criar('label', {}, [caixa, ' ' + titulo])])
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
  async function arvoreDoProcesso (processo) {
    const fim = Date.now() + 20000
    while (Date.now() < fim) {
      const lida = seiPedidos.arvoreAberta()
      if (lida && lida.numero === processo) return lida
      await esperar(500)
    }
    return null
  }

  // D7 a D11: o que fazer com a OB da vez (só leitura).
  async function conferirParada () {
    const item = itemDaVez()
    if (item.estado === 'incluida') { conferencia = null; desenharParada(); return }
    conferencia = { carregando: true }
    desenharParada()
    const lida = await arvoreDoProcesso(item.dados.processo)
    if (!estado || itemDaVez() !== item) return
    if (!lida) {
      log('processo não abriu:', item.dados.processo)
      conferencia = { lida: null, decisao: { acao: 'naoEnviar', motivo: `Não encontrei o processo ${item.dados.processo} no SEI (ou ele não abriu a tempo).`, avisos: [] } }
      return desenharParada()
    }
    if (estado.abrindo) { estado.abrindo = ''; await gravar() }
    let completa = lida
    try { completa = await menuDocumento.arvoreCompleta(lida) } catch (erro) { avisoLog('não consegui abrir as pastas fechadas:', erro && erro.message) }
    const candidatos = regras.candidatos(completa, item.dados)
    const usados = new Set(estado.itens.filter(outro => outro.estado === 'incluida' && outro.idDocumento).map(outro => outro.idDocumento))
    const vazios = []
    for (const doc of candidatos.vazios.filter(doc => !usados.has(doc.id))) {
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
    if (!estado || itemDaVez() !== item) return
    conferencia = { lida, decisao }
    desenharParada()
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
    const avancar = seguro(() => proxima < 0 ? mostrarResumo() : irPara(proxima))
    if (item.estado === 'incluida') {
      conteudo.push(criar('p', { className: 'aviso verde', textContent: `Pronto: ${item.resultado}.` }))
      botoes.push({ texto: proxima < 0 ? 'Ver o resumo' : 'Próximo', tipo: 'principal', aoClicar: avancar })
    } else if (!conferencia || conferencia.carregando) {
      conteudo.push(criar('p', { textContent: estado.abrindo ? 'Abrindo o processo…' : 'Conferindo a árvore do processo…' }))
      botoes.push({ texto: 'Pular', aoClicar: seguro(pular) })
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
      botoes.push({ texto: 'Pular', aoClicar: seguro(pular) })
      if (decisao.acao === 'naoEnviar') botoes.push({ texto: proxima < 0 ? 'Ver o resumo' : 'Próximo', tipo: 'principal', aoClicar: seguro(async () => { item.estado = 'naoEnviada'; item.resultado = decisao.motivo; await gravar(); await avancar() }) })
      else botoes.push({ texto: 'Incluir', tipo: 'principal', aoClicar: seguro(incluir) })
    }
    if (item.nota) conteudo.push(criar('p', { className: 'aviso amarelo', textContent: item.nota }))
    if (ocupado) conteudo.push(criar('p', { className: 'apoio', textContent: 'Abrindo o documento na árvore…' }))
    aberta.trocarConteudo(conteudo)
    aberta.trocarBotoes(botoes)
    aberta.botoes[0].disabled = regras.outraParada(estado.itens, estado.posicao, -1) < 0
    if (ocupado) for (const botao of aberta.botoes) botao.disabled = true
  }
  async function pular () {
    const item = itemDaVez()
    if (item.estado !== 'incluida') item.estado = 'pulada'
    log('pulada:', item.dados.ob)
    const proxima = regras.outraParada(estado.itens, estado.posicao, 1)
    if (proxima < 0) return mostrarResumo()
    return irPara(proxima)
  }

  // ---------- Fase 3: incluir (D11, D12) ----------
  async function incluir () {
    const item = itemDaVez()
    const { lida, decisao } = conferencia || {}
    if (!lida || !decisao || decisao.acao === 'naoEnviar') return
    if (decisao.perguntar && !window.confirm(decisao.perguntar)) return
    aberta.trocarConteudo([criar('p', { textContent: `Incluindo a OB ${regras.obCurta(item.dados.ob)}… Fechar a janela agora não desfaz o que já foi enviado ao SEI.` })])
    aberta.trocarBotoes([])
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
      item.estado = 'erro'
      item.resultado = erro && erro.message ? erro.message : 'erro no SEI'
      await gravar()
      if (estado && aberta) desenharParada()
      return
    }
    if (!estado) { log('janela fechada durante a inclusão; o SEI já recebeu a OB', item.dados.ob); return }
    item.estado = 'incluida'
    item.idDocumento = String((salvos[0] && salvos[0].id) || '')
    item.resultado = anexar ? `incluída no documento vazio ${numeroSei(decisao.doc)}` : 'criada'
    await gravar()
    log('incluída:', JSON.stringify({ ob: item.dados.ob, documento: item.idDocumento, resultado: item.resultado }))
    ocupado = true
    if (aberta) desenharParada()
    // Fica no processo mostrando o documento (D13).
    try {
      if (anexar) await seiPedidos.abrirDepoisDeAnexar(decisao.doc.id)
      else await seiPedidos.abrirIncluido(lida, salvos)
    } catch (erro) { avisoLog('não consegui abrir o documento incluído:', erro && erro.message) }
    ocupado = false
    if (!estado || !aberta) return
    if (itemDaVez() === item) desenharParada()
    if (!anexar && item.idDocumento) {
      const doc = ((seiPedidos.arvoreAberta() || {}).documentos || []).find(outro => outro.id === item.idDocumento)
      if (doc && numeroSei(doc)) { item.resultado = `criada (${numeroSei(doc)})`; await gravar(); if (estado && itemDaVez() === item) desenharParada() }
    }
  }

  // ---------- Resumo (D16) ----------
  async function mostrarResumo () {
    estado.fase = 'resumo'
    estado.abrindo = ''
    await gravar()
    desenharResumo()
  }
  function desenharResumo () {
    const porProcesso = new Map()
    for (const item of estado.itens) {
      const processo = (item.dados && item.dados.processo) || ''
      if (!porProcesso.has(processo)) porProcesso.set(processo, [])
      porProcesso.get(processo).push(item)
    }
    const conteudo = [criar('p', { className: 'apoio', textContent: 'Resumo. Clique no número do processo para abri-lo.' })]
    for (const [processo, itens] of porProcesso) {
      const titulo = processo
        ? criar('a', { href: '#', textContent: processo, onclick: evento => { evento.preventDefault(); sei.pesquisaRapida(processo) } })
        : criar('span', { textContent: 'Sem processo' })
      conteudo.push(criar('div', { className: 'cartao lista' }, [criar('h2', {}, [titulo]), criar('ul', {}, itens.map(item => criar('li', { textContent: regras.linhaDoResumo(item) })))]))
    }
    log('resumo:', JSON.stringify(estado.itens.map(regras.linhaDoResumo)))
    aberta.trocarConteudo(conteudo)
    aberta.trocarBotoes([
      { texto: 'Voltar', aoClicar: seguro(async () => { estado.fase = 'conferir'; await irPara(estado.posicao) }) },
      { texto: 'Fechar', tipo: 'principal', aoClicar: () => fechar() }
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
  barra.mostrar('ordensBancarias', true)

  // Página nova com a lista em andamento: a janela volta e a conferência continua.
  await lerEstado()
  if (estado && estado.aba && estado.aba !== ABA) { log('a lista em andamento é de outra aba do SEI; esta não a retoma.'); estado = null }
  if (estado && estado.fase !== 'lista') {
    abrirJanela()
    soltarArquivos(aberta.corpo)
    if (estado.fase === 'conferir') {
      const item = itemDaVez()
      if (!regras.ehParada(item)) { estado.fase = 'lista'; desenharLista() } else conferirParada().catch(erro => { avisoLog('falhou na conferência:', erro); mostrarErro(erro.message) })
    } else desenharResumo()
  }
})()
