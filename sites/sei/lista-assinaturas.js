// v0.2.0: lista de assinaturas no SEI (spec lista-assinaturas). Painel flutuante na página principal do SEI:
// colar a lista, abrir os itens um a um pela pesquisa rápida e mostrar "8/28". A lista fica no navegador
// (storage.local, chave listaAssinaturas) até o usuário limpar; nada vai para a internet.
(async function () {
  // v0.28.0 (spec aviso-versao-sei): a pessoa desativou a extensão nesta versão do SEI.
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const { listaAssinaturas: regras, configuracoes, barra: barraExtensao, sei, seiPedidos } = globalThis.ExtensaoIFTO
  const log = globalThis.ExtensaoIFTO.registro.criar('lista de assinaturas') // v0.49.0 (spec mensagens-console, etapa 3): só números de documento, sem senha
  const navegador = globalThis.browser || globalThis.chrome
  const CHAVE = 'listaAssinaturas'

  // Só nas páginas completas do SEI (com a unidade no alto); janelinhas e telas de entrada ficam de fora.
  const unidade = globalThis.ExtensaoIFTO.sei.unidadeDaPagina()
  if (!unidade) return

  let opcoes = await configuracoes.lerConfiguracoes()
  let estado = await lerEstado()
  // O que não é guardado: o modo do painel (com lista, sempre "navegar"), o rascunho e as linhas erradas.
  let modo = estado ? 'navegar' : 'fechado'
  let rascunho = ''
  let erros = []
  let aviso = ''
  let verLista = false

  async function lerEstado () {
    const { [CHAVE]: gravado } = await navegador.storage.local.get(CHAVE)
    if (!gravado || !Array.isArray(gravado.itens) || !gravado.itens.length) return null
    gravado.posicao = globalThis.ExtensaoIFTO.ajudas.limitarPosicao(gravado.posicao, gravado.itens.length)
    return gravado
  }
  async function gravarEstado () {
    if (estado) await navegador.storage.local.set({ [CHAVE]: estado })
    else await navegador.storage.local.remove(CHAVE)
  }

  // Painel isolado do estilo do SEI (shadow DOM).
  const hospedeiro = document.createElement('div')
  hospedeiro.dataset.extensaoIfto = 'lista-assinaturas'
  const raiz = hospedeiro.attachShadow({ mode: 'open' })
  const estilo = document.createElement('style')
  estilo.textContent = estiloDoPainel()
  const painel = document.createElement('div')
  painel.className = 'painel'
  raiz.append(estilo, painel)
  document.body.append(hospedeiro)

  // ---------- Posição: padrão à direita da barra de botões do processo; arrastável ----------
  function posicaoPadrao () {
    // v0.37.0 (T274): no canto de cima, à esquerda, da área do processo (não cobre os botões do SEI).
    const lugar = globalThis.ExtensaoIFTO.janela && globalThis.ExtensaoIFTO.janela.lugarDasJanelas()
    if (lugar) return lugar
    const quadro = document.getElementById('divIframeVisualizacao')
    const barraDoAlto = document.getElementById('navInfraBarraNavegacao')
    let topo = 8
    if (quadro && quadro.getBoundingClientRect().height > 0) topo = quadro.getBoundingClientRect().top + 4
    else if (barraDoAlto) topo = barraDoAlto.getBoundingClientRect().bottom + 8
    // v0.7.0: com botões na barra da extensão, o painel abre logo abaixo dela.
    const fimDaBarra = barraExtensao && barraExtensao.fundo()
    if (fimDaBarra) topo = fimDaBarra + 6
    return { top: Math.max(topo, 4), right: 12 }
  }
  function posicionar () {
    const guardada = estado && estado.painel
    if (guardada) {
      const largura = painel.offsetWidth || 300
      const altura = painel.offsetHeight || 40
      const left = Math.min(Math.max(guardada.left, 0), Math.max(window.innerWidth - largura, 0))
      const top = Math.min(Math.max(guardada.top, 0), Math.max(window.innerHeight - altura, 0))
      Object.assign(painel.style, { left: left + 'px', top: top + 'px', right: 'auto' })
    } else {
      const { top, right, left } = posicaoPadrao()
      if (left != null) Object.assign(painel.style, { top: top + 'px', left: left + 'px', right: 'auto' })
      else Object.assign(painel.style, { top: top + 'px', right: right + 'px', left: 'auto' })
    }
  }
  // v0.43.0 (spec quadro-unico-e-cores, etapa 4): arrasta pelo topo com comum/janela-movel.js (como toda janela da
  // extensão), no lugar do arrastar próprio; o lugar escolhido continua guardado (v0.2.0).
  let antesDeArrastar = null
  painel.addEventListener('pointerdown', () => { antesDeArrastar = painel.getBoundingClientRect() }, true)
  globalThis.ExtensaoIFTO.janelaMovel.tornarMovel(painel, alvo => Boolean(alvo.closest('.cabecalho')))
  // v0.43.0 (usuário, 04/12/2026): nunca sobre outra janela da extensão (comum/quadro.js).
  // v0.60.11: fica aberto o tempo todo; some enquanto outra janela está na tela.
  globalThis.ExtensaoIFTO.quadro.evitarSobreposicao(painel, { umaPorVez: true, soSozinha: true })
  // v0.43.0 (usuário, 04/12/2026): toda janela com "Cancelar" tem também o × no alto; Esc faz o mesmo que o ×.
  let aoFecharPainel = null
  const botaoFechar = (acao, titulo) => { aoFecharPainel = acao; return el('button', { type: 'button', class: 'icone', title: titulo, onclick: acao }, '×') }
  painel.addEventListener('keydown', evento => {
    if (evento.key !== 'Escape' || !aoFecharPainel) return
    evento.stopPropagation()
    aoFecharPainel()
  })
  painel.addEventListener('pointerup', () => {
    const caixa = antesDeArrastar
    antesDeArrastar = null
    if (!caixa || !estado) return
    const nova = painel.getBoundingClientRect()
    if (Math.abs(nova.left - caixa.left) > 2 || Math.abs(nova.top - caixa.top) > 2) {
      estado.painel = { left: Math.round(nova.left), top: Math.round(nova.top) }
      gravarEstado()
    }
  })
  window.addEventListener('resize', () => posicionar())

  // ---------- Abrir o item pela pesquisa rápida do SEI ----------
  function abrirItem () {
    const item = estado.itens[estado.posicao]
    if (sei.pesquisaRapida(regras.textoDaPesquisa(item))) return
    aviso = 'Não encontrei a caixa de pesquisa do SEI nesta página. Abra a tela inicial do SEI e tente de novo.'
    desenhar()
  }
  async function irPara (posicao) {
    estado.posicao = globalThis.ExtensaoIFTO.ajudas.limitarPosicao(posicao, estado.itens.length)
    log('abrindo o item', estado.posicao + 1, 'de', estado.itens.length)
    aviso = ''
    await gravarEstado()
    desenhar()
    abrirItem()
  }

  // ---------- v0.9.2: intervalo de documentos ("3383754 a 3383903") ----------
  // Com a árvore do processo aberta, troca o item pelos documentos do processo dentro do intervalo
  // (mesma leitura da árvore dos documentos do pagamento: comum/sei.js). Também lê os nomes à vista na
  // árvore, para pegar documentos de pastas abertas pelo usuário.
  function conferirIntervalo (pedidoPeloUsuario) {
    const item = estado && estado.itens[estado.posicao]
    if (!item || !item.ate || estado.pendente) return
    let arvore
    try { arvore = document.getElementById('ifrArvore').contentDocument } catch (erro) { arvore = null }
    const lida = arvore && arvore.body ? sei.lerArvore([...arvore.scripts].map(script => script.textContent).join('\n')) : null
    const rotulos = lida ? lida.documentos.map(doc => doc.rotulo).concat([...arvore.querySelectorAll('a')].map(link => link.textContent)) : []
    // A árvore precisa ser do processo do item (sem processo: a que tem o primeiro documento).
    const doItem = () => {
      if (!item.processo) return rotulos.some(rotulo => regras.numeroDoRotulo(rotulo) === item.documento)
      return lida.numero ? lida.numero === item.processo : arvore.body.textContent.includes(item.processo)
    }
    const certa = lida && doItem()
    if (!certa) {
      if (pedidoPeloUsuario) { aviso = 'Abra o processo deste item ("Abrir novamente") e espere a árvore aparecer.'; desenhar() }
      return
    }
    // v0.9.3: externos ficam de fora (ícone da árvore: só os feitos no SEI podem ser assinados).
    const externos = [...lida.documentos.filter(doc => !doc.feitoNoSei), ...lida.cancelados].map(doc => regras.numeroDoRotulo(doc.rotulo))
    const novos = regras.expandirIntervalo(item, rotulos, lida.numero, externos)
    if (!novos.length) {
      aviso = `Nenhum documento de ${item.documento} a ${item.ate} neste processo. Se houver pastas fechadas na árvore, abra-as e clique em "Conferir de novo".`
      desenhar()
      return
    }
    estado.itens.splice(estado.posicao, 1, ...novos)
    irPara(estado.posicao)
    conferirProcessosDoIntervalo(novos, lida.documentos)
  }

  // v0.26.4 (spec conferir-documento, D2): depois de separar os documentos do intervalo, lê cada um e mostra
  // numa janela só os que estão com o número do processo errado (v0.26.9: ou a data errada). "Assinar mesmo assim": não pergunta de novo
  // por eles hoje. "Não": a janela de cada documento aparece de novo ao assinar. Documento que não deu para
  // ler (SEI lento) fica de fora: nunca trava a lista.
  async function conferirProcessosDoIntervalo (novos, documentos) {
    const { conferirDocumento: conferir, janelaAssinar } = globalThis.ExtensaoIFTO
    if (!conferir || !conferir.confereAoAssinar(opcoes) || !janelaAssinar || !seiPedidos) return
    const numeros = new Set(novos.map(novo => novo.documento))
    const errados = []
    for (const doc of documentos) {
      const numero = regras.numeroDoRotulo(doc.rotulo)
      if (!doc.link || !numeros.has(numero)) continue
      const lido = await janelaAssinar.lerParaAssinar(doc.link, opcoes, unidade)
      if (lido && lido.problemas.length) errados.push({ numero, rotulo: doc.rotulo, problemas: lido.problemas })
    }
    if (!errados.length) return
    const linhas = errados.map(e => `${e.rotulo}: ${e.problemas.join(' ')}`)
    const resposta = await janelaAssinar.perguntarDivergencias('da lista', linhas)
    if (resposta !== 'assinar') return
    const navegador = globalThis.browser || globalThis.chrome
    const { assinarAceitos } = await navegador.storage.local.get('assinarAceitos')
    await navegador.storage.local.set({ assinarAceitos: conferir.aceitar(assinarAceitos, errados.map(e => e.numero), new Date()) })
  }

  // ---------- Desenho ----------
  function el (tag, atributos = {}, ...filhos) {
    const elemento = document.createElement(tag)
    for (const [chave, valor] of Object.entries(atributos)) {
      if (chave.startsWith('on')) elemento.addEventListener(chave.slice(2), valor)
      else if (valor !== false && valor != null) elemento.setAttribute(chave, valor === true ? '' : valor)
    }
    elemento.append(...filhos.flat().filter(filho => filho != null && filho !== false))
    return elemento
  }

  function cabecalho (titulo, ...botoes) {
    const topo = el('div', { class: 'cabecalho', title: 'Arraste para mover' },
      el('span', { class: 'marca', title: 'Extensão IFTO Palmas' }, 'IFTO'),
      el('strong', {}, titulo),
      el('span', { class: 'espaco' }),
      ...botoes)
    return topo
  }

  // v0.7.0: sem lista, o botão "Lista de assinaturas" fica na barra da extensão (sites/sei/barra-extensao.js).
  function desenharFechado () {
    painel.className = 'painel fechado'
    painel.replaceChildren()
  }
  if (barraExtensao) {
    barraExtensao.botao('lista-assinaturas', {
      texto: 'Lista de assinaturas',
      titulo: 'Colar uma lista de processos e documentos para assinar',
      ordem: 10,
      aoClicar: () => { modo = 'colar'; desenhar() }
    })
  }

  function cancelarColar () { modo = estado ? 'navegar' : 'fechado'; erros = []; desenhar() }
  function desenharColar () {
    painel.className = 'painel'
    const caixa = el('textarea', {
      rows: 8,
      placeholder: 'Uma linha por item. Exemplos:\n23236.021417/2026-95 - 3383423 dar ciência\n23236.022730/2026-41 - 3383754 a 3383903\n23236.011766/2026-07\n3383812',
      oninput: () => { rascunho = caixa.value }
    })
    caixa.value = rascunho
    const corpo = [
      el('p', { class: 'apoio' }, 'Cole o número do processo e, se houver, o número SEI do documento e um comentário. A lista fica guardada só neste navegador.'),
      caixa
    ]
    if (erros.length) {
      const boas = regras.lerLista(rascunho).itens.length
      corpo.push(el('div', { class: 'erros' },
        el('strong', {}, `${erros.length} ${erros.length === 1 ? 'linha não reconhecida' : 'linhas não reconhecidas'}:`),
        el('ul', {}, erros.map(erro => el('li', {}, `Linha ${erro.numero}: ${erro.texto}`))),
        el('span', {}, 'Corrija acima e clique em "Conferir e começar", ou comece só com as reconhecidas.')))
      if (boas) corpo.push(el('button', { type: 'button', class: 'botao', onclick: () => comecar(true) }, `Começar só com as ${boas} reconhecidas`))
    }
    corpo.push(el('div', { class: 'acoes' },
      el('button', { type: 'button', class: 'botao', onclick: cancelarColar }, 'Cancelar'),
      el('button', { type: 'button', class: 'botao principal', onclick: () => comecar(false) }, 'Conferir e começar')))
    painel.replaceChildren(cabecalho('Colar lista', botaoFechar(cancelarColar, 'Fechar (igual a "Cancelar")')), el('div', { class: 'corpo' }, corpo))
    caixa.focus()
  }

  async function comecar (ignorarErros) {
    const lida = regras.lerLista(rascunho)
    erros = lida.erros
    if (!lida.itens.length) {
      erros = lida.erros.length ? lida.erros : [{ numero: 1, texto: '(nenhuma linha)' }]
      desenhar()
      return
    }
    if (erros.length && !ignorarErros) { desenhar(); return }
    log('lista começada:', lida.itens.length, 'item(ns)', erros.length ? '(' + erros.length + ' linha(s) com erro ignoradas)' : '')
    estado = { itens: lida.itens, posicao: 0, painel: estado ? estado.painel : null }
    modo = 'navegar'
    erros = []
    rascunho = ''
    await irPara(0)
  }

  // Partes do painel que mudam com o tipo do item.
  const frasesDaEspera = {
    ciencia: 'Aguardando a ciência no SEI (confirme no OK)…',
    assinar: 'Aguardando a assinatura no SEI… Se a senha não aparecer preenchida, digite e aperte Enter.'
  }
  function documentoDoItem (item) {
    if (item.ate) {
      return [el('div', {}, el('span', { class: 'rotulo' }, 'Documentos '), el('strong', {}, `${item.documento} a ${item.ate}`)),
        el('div', { class: 'apoio' }, 'Ao abrir o processo, a extensão separa um item para cada documento dele nesse intervalo.')]
    }
    if (!item.documento) return el('div', { class: 'apoio' }, 'Sem documento: abre o processo.')
    return el('div', {}, el('span', { class: 'rotulo' }, 'Documento '), el('strong', {}, item.documento),
      item.doIntervalo ? el('span', { class: 'apoio' }, ` (de ${item.doIntervalo})`) : null)
  }
  function botaoPrincipal (item) {
    const botao = (texto, aoClicar, dica) => el('button', { type: 'button', class: 'botao principal', ...(dica ? { title: dica } : {}), onclick: aoClicar }, texto)
    if (item.ate) return botao('Conferir de novo', () => conferirIntervalo(true))
    if (item.ciencia) return botao('Dar ciência e próximo', () => agirEAvancar('ciencia'), 'Clica em "Ciência" no SEI; depois de você confirmar, abre o próximo')
    if (item.documento) return botao('Assinar e próximo', () => agirEAvancar('assinar'), 'Assina com a senha guardada no Firefox e abre o próximo')
    return botao('✓ Feito e próximo', feitoEProximo)
  }
  function linkDeFeito (item) {
    if (item.feito) return el('button', { type: 'button', class: 'link', onclick: desmarcarFeito }, 'Desmarcar feito')
    if (item.ate || !(item.documento || item.ciencia)) return null
    return el('button', { type: 'button', class: 'link', onclick: feitoEProximo }, 'Marcar feito e ir ao próximo')
  }

  // v0.3.0: "Feito e próximo" (v0.5.0: "Assinar e próximo"), lista completa, ciência em destaque, minimizar.
  function desenharNavegar () {
    const item = estado.itens[estado.posicao]
    const total = estado.itens.length
    const contador = el('span', { class: 'contador' }, regras.textoDoContador(estado))
    const minimizar = el('button', { type: 'button', class: 'icone', title: 'Minimizar', onclick: () => minimizarPainel(true) }, '–')
    if (estado.minimizado) {
      painel.className = 'painel minimizado'
      painel.replaceChildren(cabecalho('Assinaturas', contador,
        el('button', { type: 'button', class: 'icone', title: 'Próximo (Alt+→)', disabled: estado.posicao === total - 1, onclick: () => irPara(estado.posicao + 1) }, '▶'),
        el('button', { type: 'button', class: 'icone', title: 'Abrir o painel', onclick: () => minimizarPainel(false) }, '▢'),
        botaoFechar(limpar, 'Fechar e apagar a lista (igual a "Limpar lista")')))
      return
    }
    painel.className = 'painel'
    const corpo = [
      el('div', { class: 'item' + (item.ciencia ? ' ciencia' : '') },
        el('div', { class: 'etiquetas' },
          item.ciencia ? el('span', { class: 'etiqueta ciencia' }, 'Só dar ciência') : el('span', { class: 'etiqueta' }, 'Assinar'),
          item.feito ? el('span', { class: 'etiqueta feito' }, '✓ Feito') : null),
        item.processo ? el('div', {}, el('span', { class: 'rotulo' }, 'Processo '), el('strong', {}, item.processo)) : null,
        documentoDoItem(item),
        item.comentario ? el('div', { class: 'comentario' }, item.comentario) : null),
      aviso ? el('div', { class: 'erros' }, aviso) : null,
      el('div', { class: 'acoes' },
        el('button', { type: 'button', class: 'botao', title: 'Alt+←', disabled: estado.posicao === 0, onclick: () => irPara(estado.posicao - 1) }, '◀ Anterior'),
        el('button', { type: 'button', class: 'botao', title: 'Alt+→', disabled: estado.posicao === total - 1, onclick: () => irPara(estado.posicao + 1) }, 'Próximo ▶')),
      // v0.5.0: o botão principal assina (ou dá ciência) e avança. Sem documento e sem ciência, só marca
      // como feito, porque "Assinar" precisa de um documento aberto.
      estado.pendente ? el('div', { class: 'aguardando' }, frasesDaEspera[estado.pendente.tipo] || frasesDaEspera.assinar) : null,
      botaoPrincipal(item),
      el('div', { class: 'links' },
        ExtensaoIFTO.ajudas.botaoDaLista({ total, aberta: verLista, className: 'link', aoMudar: aberta => { verLista = aberta; desenhar() } }),
        el('button', { type: 'button', class: 'link', onclick: () => irPara(estado.posicao) }, 'Abrir novamente'),
        linkDeFeito(item),
        estado.pendente ? el('button', { type: 'button', class: 'link', onclick: cancelarPendente }, 'Cancelar a espera') : null,
        el('button', { type: 'button', class: 'link', onclick: voltarAoLugarPadrao }, 'Lugar padrão'),
        el('button', { type: 'button', class: 'link perigo', onclick: limpar }, 'Limpar lista')),
      verLista ? listaInteira() : null
    ]
    painel.replaceChildren(cabecalho('Lista de assinaturas', contador, minimizar, botaoFechar(limpar, 'Fechar e apagar a lista (igual a "Limpar lista")')), el('div', { class: 'corpo' }, corpo))
  }

  function listaInteira () {
    const lista = el('ol', { class: 'lista' }, estado.itens.map((item, indice) =>
      el('li', { class: [indice === estado.posicao ? 'atual' : '', item.feito ? 'feito' : '', item.ciencia ? 'ciencia' : ''].join(' ').trim() },
        el('button', { type: 'button', title: 'Abrir este item', onclick: () => irPara(indice) },
          el('span', { class: 'situacao' }, item.feito ? '✓' : '•'),
          el('span', {}, [item.processo, item.ate ? `${item.documento} a ${item.ate}` : item.documento].filter(Boolean).join(' · ')),
          item.comentario ? el('span', { class: 'apoio' }, ' ' + item.comentario) : null))))
    // Deixa o item atual à vista.
    setTimeout(() => { const atual = lista.querySelector('.atual'); if (atual) atual.scrollIntoView({ block: 'nearest' }) }, 0)
    return lista
  }

  // v0.4.0: clica no botão do próprio SEI (barra de botões, dentro do quadro da direita). A senha e a
  // confirmação continuam com o usuário, na janela do SEI.
  function acharBotaoDoSei (titulo, janela = window, profundidade = 0) {
    let documento
    try { documento = janela.document } catch (erro) { return null }
    const imagem = documento.querySelector(`#divArvoreAcoes a > img[title="${titulo}"]`)
    if (imagem) return imagem.parentElement
    if (profundidade > 3) return null
    for (const quadro of documento.querySelectorAll('iframe')) {
      const achado = quadro.contentWindow && acharBotaoDoSei(titulo, quadro.contentWindow, profundidade + 1)
      if (achado) return achado
    }
    return null
  }
  function clicarBotaoDoSei (titulo) {
    const botao = acharBotaoDoSei(titulo)
    if (!botao) {
      log.erro('não encontrei o botão', titulo, 'do SEI neste documento')
      if (estado.pendente) { delete estado.pendente; gravarEstado() }
      aviso = titulo === 'Ciência'
        ? 'Não encontrei o botão "Ciência" do SEI. Espere o documento abrir ou clique nele na árvore do processo.'
        // v0.9.3: documento de outro setor fora de bloco de assinatura (ou externo): o SEI não mostra o botão
        // e a extensão não tenta assinar.
        : 'O SEI não mostra "Assinar Documento" para este documento. Se ele ainda está abrindo, espere e tente de novo. Se for de outro setor (sem bloco de assinatura) ou um arquivo incluído, não é possível assinar aqui: clique em "Próximo".'
      desenhar()
      return
    }
    aviso = ''
    desenhar()
    botao.click()
    return true
  }

  // v0.5.0: "Assinar e próximo" e "Dar ciência e próximo". Guarda o que está esperando (estado.pendente) e
  // clica no botão do SEI. Na janela de assinatura, sites/sei/assinar-e-proximo.js clica em "Assinar" se o
  // Firefox já preencheu a senha e marca "enviado". Quando o SEI recarrega a árvore ou o documento depois
  // disso, a assinatura (ou a ciência) foi feita: marca o item e abre o próximo. Senha errada ou janela
  // fechada: a árvore não recarrega e o painel continua esperando (dá para cancelar a espera).
  // v0.66.7: o documento aberto à direita é outro que o do item (a pesquisa falhou ou o SEI ainda está abrindo).
  function outroDocumentoAberto ({ documento }, idAberto) {
    const aberto = idAberto && seiPedidos.arvoreAberta()?.documentos.find(doc => doc.id === idAberto)
    const numero = aberto ? regras.numeroDoRotulo(aberto.rotulo) : ''
    return Boolean(documento && numero && numero !== documento)
  }
  // v0.66.7 (usuário, 26/12/2026): o ✓ só vem se a árvore mostra uma assinatura a mais no documento (outra pessoa pode já
  // ter assinado). Linhas de quem assinou; null: o documento não está na árvore.
  const assinaturasDo = (lida, idDocumento) => lida?.documentos.find(doc => doc.id === idDocumento)?.assinaturas.length ?? null
  const temComparacao = ({ assinaturas }) => assinaturas !== null && assinaturas !== undefined
  async function assinou (pendente) {
    if (!temComparacao(pendente)) return true // vale o SEI ter recarregado, como antes
    const { documento, assinaturas: antes } = pendente
    const lida = seiPedidos.arvoreAberta()
    let depois = assinaturasDo(lida, documento)
    // Só o documento pode ter recarregado: lê a árvore outra vez no SEI.
    if (lida && !(depois > antes)) depois = assinaturasDo(await seiPedidos.lerArvoreAtual(lida).catch(erro => log.erro('não li a árvore:', erro && erro.message)), documento)
    log('linhas de assinatura do documento: antes', antes, '- depois', depois)
    return depois > antes
  }
  async function agirEAvancar (tipo) {
    log('clicando em', tipo === 'ciencia' ? 'Ciência' : 'Assinar Documento', '- item', estado.posicao + 1)
    // v0.54.6 (revisão de segurança): guarda o documento mostrado agora; a janela de assinatura só é clicada se for o mesmo.
    const documento = seiPedidos.documentoADireita() // sem documento (null): vale só o tempo
    if (outroDocumentoAberto(estado.itens[estado.posicao], documento)) {
      log.erro('o documento aberto não é o do item; não clico no botão do SEI.')
      aviso = 'O documento aberto não é o deste item. Espere ele abrir ou clique em "Abrir novamente".'
      desenhar()
      return
    }
    estado.pendente = { tipo, posicao: estado.posicao, desde: Date.now(), enviado: tipo === 'ciencia', documento, assinaturas: assinaturasDo(seiPedidos.arvoreAberta(), documento) }
    await gravarEstado()
    // v0.55.1: cancelar a ciência e clicar em outro documento não marca o item como feito.
    if (tipo === 'ciencia') document.getElementById('ifrArvore')?.contentDocument?.addEventListener('click', evento => { if (evento.isTrusted && estado?.pendente?.tipo === 'ciencia') cancelarPendente() }, { capture: true, once: true })
    clicarBotaoDoSei(tipo === 'ciencia' ? 'Ciência' : 'Assinar Documento')
  }
  async function cancelarPendente () {
    delete estado.pendente
    await gravarEstado()
    desenhar()
  }
  const ESPERA_MAXIMA = 3 * 60 * 1000
  async function conferirPendente () {
    const pendente = estado && estado.pendente
    if (!pendente) return
    if (Date.now() - pendente.desde > ESPERA_MAXIMA || pendente.posicao !== estado.posicao) {
      log.erro('espera do SEI desistida: passaram-se mais de 3 minutos ou mudou o item')
      delete estado.pendente
      await gravarEstado()
      desenhar()
      return
    }
    if (!pendente.enviado) return
    // v0.66.7 (revisão): sem a árvore não dá para comparar: ela confere ao terminar de carregar.
    if (pendente.tipo === 'assinar' && temComparacao(pendente) && !seiPedidos.arvoreAberta()) { log('a árvore ainda está carregando: confiro a assinatura depois.'); return }
    delete estado.pendente
    const item = estado.itens[pendente.posicao]
    // v0.66.7: depois de assinar, o SEI recarrega o mesmo documento. Outro à direita: foi a pessoa que saiu dele
    // (sessão terminada, conexão que caiu), e não dá para saber se assinou.
    const aberto = seiPedidos.documentoADireita()
    const outro = pendente.documento && aberto && aberto !== pendente.documento
    const feito = pendente.tipo !== 'assinar' || (!outro && await assinou(pendente))
    // v0.66.7 (revisão): enquanto a extensão lia a árvore, a pessoa pode ter ido a outro item ou apagado a lista.
    const agora = estado?.itens[pendente.posicao]
    if (!agora || agora.documento !== item.documento || agora.processo !== item.processo) return log('a lista mudou enquanto a assinatura era conferida.')
    if (estado.pendente?.desde === pendente.desde) delete estado.pendente
    if (estado.posicao !== pendente.posicao) {
      if (feito) agora.feito = true
      log('item', pendente.posicao + 1, feito ? 'feito' : 'sem assinatura confirmada', '- a pessoa já está em outro item')
      await gravarEstado()
      desenhar()
      return
    }
    if (!feito) {
      log.erro(outro ? 'outro documento foi aberto antes de o SEI confirmar a assinatura.' : 'o SEI recarregou sem assinatura nova no documento.')
      aviso = 'Não consegui conferir se este documento foi assinado. Clique em "Abrir novamente" e confira.'
      await gravarEstado()
      desenhar()
      return
    }
    await feitoEProximo()
  }
  // A árvore e o documento ficam em quadros da página principal; o SEI os recarrega depois de assinar.
  // v0.44.0 (spec juntar-arvore-e-quadros, D2): seiPedidos.vigiarQuadros, que vigia também o quadro de dentro da
  // área da direita.
  function vigiarQuadros () {
    seiPedidos.vigiarQuadros(({ id }) => { setTimeout(() => { conferirPendente(); if (id === 'ifrArvore') conferirIntervalo(false) }, 300) })
  }

  async function feitoEProximo () {
    estado.itens[estado.posicao].feito = true
    log('item', estado.posicao + 1, 'feito')
    const proximo = regras.proximoPendente(estado.itens, estado.posicao)
    if (proximo === -1) {
      aviso = ''
      await gravarEstado()
      desenhar()
      window.alert('Todos os itens da lista estão feitos. Clique em "Limpar lista" quando quiser apagá-la.')
      return
    }
    await irPara(proximo)
  }

  async function desmarcarFeito () {
    estado.itens[estado.posicao].feito = false
    await gravarEstado()
    desenhar()
  }

  async function minimizarPainel (minimizado) {
    estado.minimizado = minimizado
    await gravarEstado()
    desenhar()
  }

  // v0.3.0: atalhos Alt+→ (próximo) e Alt+← (anterior), também com o foco dentro do documento
  // (os quadros internos avisam por mensagem: sites/sei/lista-assinaturas-teclas.js).
  function atalho (acao) {
    if (!estado || modo !== 'navegar' || !sei.funcaoLigada(opcoes, 'listaAssinaturas', unidade)) return false
    if (acao === 'proximo' && estado.posicao < estado.itens.length - 1) irPara(estado.posicao + 1)
    else if (acao === 'anterior' && estado.posicao > 0) irPara(estado.posicao - 1)
    return true
  }
  document.addEventListener('keydown', evento => {
    const acao = regras.acaoDaTecla(evento)
    if (acao && atalho(acao)) evento.preventDefault()
  }, true)
  window.addEventListener('message', evento => {
    if (evento.origin !== location.origin || !evento.data) return
    // v0.26.4: "Não, corrigir antes" na janela do número do processo: para de esperar a assinatura.
    if (evento.data.extensaoIfto === 'assinar-recusado' && estado && estado.pendente) {
      delete estado.pendente
      gravarEstado()
      aviso = 'Este documento não foi assinado: ele tem possíveis divergências. Confira no editor e clique em "Assinar e próximo" de novo, ou clique em "Próximo".'
      desenhar()
      return
    }
    if (evento.data.extensaoIfto !== 'lista-assinaturas-tecla') return
    atalho(evento.data.acao)
  })

  async function voltarAoLugarPadrao () {
    estado.painel = null
    await gravarEstado()
    posicionar()
  }

  async function limpar () {
    if (!window.confirm('Apagar a lista de assinaturas deste navegador?')) return
    estado = null
    modo = 'fechado'
    await gravarEstado()
    desenhar()
  }

  function desenhar () {
    const ligada = sei.funcaoLigada(opcoes, 'listaAssinaturas', unidade)
    hospedeiro.style.display = ligada ? '' : 'none'
    if (modo === 'navegar' && !estado) modo = 'fechado'
    if (barraExtensao) barraExtensao.mostrar('lista-assinaturas', ligada && modo === 'fechado')
    if (!ligada) return
    if (modo === 'fechado') desenharFechado()
    else if (modo === 'colar') desenharColar()
    else desenharNavegar()
    posicionar()
  }

  // Outra aba mudou a lista ou as configurações: acompanha.
  navegador.storage.onChanged.addListener(async (mudancas, area) => {
    if (area !== 'local') return
    if (mudancas.configuracoes) opcoes = await configuracoes.lerConfiguracoes()
    if (mudancas[CHAVE]) {
      estado = await lerEstado()
      if (modo !== 'colar') modo = estado ? 'navegar' : 'fechado'
    }
    if (mudancas.configuracoes || mudancas[CHAVE]) desenhar()
  })

  vigiarQuadros()
  // A página principal recarregou depois de assinar (ex.: o SEI abriu o processo de novo): confere já.
  if (estado && estado.pendente && estado.pendente.enviado) conferirPendente()
  desenhar()
  setTimeout(() => conferirIntervalo(false), 300)

  // v0.43.0 (spec quadro-unico-e-cores, etapa 4): mesmo quadro e cores das outras janelas (comum/quadro.js):
  // borda verde fina, topo branco com a etiqueta IFTO, botões do topo de 28 px, foco visível, um só botão verde cheio.
  function estiloDoPainel () {
    return `
      :host { all: initial; ${globalThis.ExtensaoIFTO.quadro.VARIAVEIS} }
      .painel { position: fixed; z-index: 1000; width: 300px; max-width: calc(100vw - 16px); max-height: calc(100vh - 16px);
        box-sizing: border-box; display: flex; flex-direction: column;
        background: var(--cartao); color: var(--texto); border: 1px solid var(--marca); border-radius: 8px;
        box-shadow: 0 6px 20px rgba(0,0,0,.2); font: 13px/1.4 system-ui, sans-serif; }
      .painel.fechado { display: none; }
      .marca { flex: none; background: var(--marca); color: var(--cartao); font-size: 10px; font-weight: 700; line-height: 1.4; padding: 1px 4px; border-radius: 4px; }
      .cabecalho { flex: none; display: flex; align-items: center; gap: 6px; padding: 4px 4px 4px 10px; background: var(--cartao);
        border-bottom: 1px solid var(--linha); border-radius: 8px 8px 0 0; cursor: move; user-select: none; }
      .cabecalho strong { font-size: 14px; font-weight: 600; }
      .espaco { flex: 1; }
      .contador { font-weight: 700; font-size: 14px; }
      .corpo { min-height: 0; overflow-y: auto; padding: 8px 10px 10px; display: grid; gap: 8px; }
      /* v0.43.0 (usuário, 04/12/2026): texto de ajuda mais legível (antes cinza, 12 px). */
      .apoio { color: var(--texto); font-size: 13px; margin: 0; }
      .rotulo { color: var(--texto-2); }
      .item { display: grid; gap: 2px; }
      .etiquetas { display: flex; gap: 6px; margin-bottom: 2px; }
      .etiqueta { font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 10px; background: var(--ok-fundo); color: var(--ok); }
      .etiqueta.ciencia { background: var(--fundo); color: var(--texto); border: 1px solid var(--borda-forte); }
      .etiqueta.feito { background: var(--marca); color: var(--cartao); }
      .painel.minimizado { width: auto; }
      .painel.minimizado .cabecalho { border-bottom: 0; border-radius: 8px; }
      .icone { flex: none; min-width: 28px; height: 28px; border: 0; border-radius: 6px; background: none;
        color: var(--texto-2); font: inherit; font-size: 16px; line-height: 1; cursor: pointer; padding: 0 4px; }
      .icone:hover:not(:disabled) { background: var(--fundo); color: var(--texto); }
      .icone:disabled { opacity: .55; cursor: default; }
      .lista { margin: 0; padding: 0; list-style: none; max-height: 220px; overflow: auto; border-top: 1px solid var(--linha); }
      .lista button { display: flex; gap: 6px; width: 100%; text-align: left; border: 0; background: none;
        padding: 4px 2px; font: inherit; font-size: 12px; color: inherit; cursor: pointer; }
      .lista button:hover { background: var(--fundo); }
      .lista li.atual button { background: var(--ok-fundo); font-weight: 600; }
      .lista li.feito { color: var(--texto-2); }
      .lista li.feito .situacao { color: var(--ok); font-weight: 700; }
      .lista li.ciencia .situacao { color: var(--texto); font-weight: 600; }
      .comentario { margin-top: 4px; padding: 4px 6px; background: var(--pendente-fundo); color: var(--pendente); border-radius: 4px; font-weight: 600; }
      textarea { width: 100%; box-sizing: border-box; font: 12px/1.4 ui-monospace, monospace; padding: 6px;
        border: 1px solid var(--borda-forte); border-radius: 6px; resize: vertical; }
      .erros { background: var(--erro-fundo); color: var(--erro); border-radius: 6px; padding: 6px 8px; font-size: 12px; }
      .erros ul { margin: 4px 0; padding-left: 18px; max-height: 120px; overflow: auto; }
      .acoes { display: flex; gap: 6px; }
      .acoes .botao { flex: 1; }
      .botao { min-height: 32px; padding: 0 10px; border-radius: 6px; border: 1px solid var(--marca);
        background: var(--ok-fundo); color: var(--marca); font: inherit; cursor: pointer; }
      .botao:hover:not(:disabled) { filter: brightness(.95); }
      .botao.principal { background: var(--marca); border-color: var(--marca); color: var(--cartao); font-weight: 600; }
      .botao.principal:hover:not(:disabled) { background: var(--marca); filter: brightness(.9); }
      .aguardando { background: var(--pendente-fundo); color: var(--pendente); border-radius: 6px; padding: 6px 8px; font-size: 12px; }
      .botao.sei { font-weight: 600; }
      .botao:disabled { opacity: .55; cursor: default; }
      button:focus-visible, textarea:focus-visible { outline: 2px solid var(--marca); outline-offset: 2px; }
      .links { display: flex; flex-wrap: wrap; gap: 4px 12px; }
      .link { border: 0; background: none; padding: 0; color: var(--marca); font: inherit; font-size: 12px;
        text-decoration: underline; cursor: pointer; }
      .link.perigo { color: var(--erro); }
    `
  }
})()
