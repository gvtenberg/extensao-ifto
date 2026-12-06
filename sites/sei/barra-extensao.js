// v0.7.0: barra da extensão, igual em todas as unidades: no alto à direita, depois da barra de botões do
// processo. Cada função ligada (lista de assinaturas, documentos do pagamento…) põe o seu botão aqui.
(function () {
  if (window.top !== window) return
  if (!document.getElementById('lnkInfraUnidade')) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('barra da extensão') // v0.49.0 (spec mensagens-console, etapa 5)

  const hospedeiro = document.createElement('div')
  hospedeiro.dataset.extensaoIfto = 'barra'
  const raiz = hospedeiro.attachShadow({ mode: 'open' })
  const estilo = document.createElement('style')
  estilo.textContent = `
    :host { all: initial; ${globalThis.ExtensaoIFTO.quadro.VARIAVEIS} }
    /* v0.17.4: botões juntos numa só caixa pequena (um embaixo do outro), para não cobrir os links do SEI.
       v0.43.0 (spec quadro-unico-e-cores, D10): etiqueta IFTO, borda e cores iguais às das janelas (comum/quadro.js). */
    .barra { position: fixed; z-index: 1000; display: flex; flex-direction: column; align-items: stretch;
      max-width: min(260px, calc(100vw - 24px)); font: 12px/1.3 system-ui, sans-serif;
      background: var(--cartao); border: 1px solid var(--marca); border-radius: 8px; box-shadow: 0 2px 6px rgba(0,0,0,.12); overflow: hidden; }
    .barra.vazia, .barra.fechada { display: none; }
    /* v0.43.2 (usuário, 05/12/2026): a barra também se arrasta pelo topo, recolhe ("–") e fecha ("×"), como toda
       janela da extensão: com muitos botões ela cobria ícones do SEI e do PDF. */
    .topo { display: flex; align-items: center; gap: 2px; padding: 2px 2px 2px 8px; cursor: move; user-select: none; }
    .barra.recolhida > .botoes { display: none; }
    .marca { flex: none; margin-right: auto; background: var(--marca); color: var(--cartao); font-size: 10px; font-weight: 700;
      line-height: 1.4; padding: 1px 4px; border-radius: 4px; }
    .botoes { display: flex; flex-direction: column; }
    button { display: block; width: 100%; text-align: left; padding: 4px 8px; border: 0; border-top: 1px solid var(--linha);
      background: var(--cartao); color: var(--texto); font: inherit; cursor: pointer; }
    .botoes > button:first-child { border-top: 0; }
    .botoes > button[hidden] + button:not([hidden]) { border-top: 0; }
    button:hover:not(:disabled) { background: var(--ok-fundo); }
    button:disabled { opacity: .55; cursor: default; }
    button:focus-visible { outline: 2px solid var(--marca); outline-offset: -2px; }
    button[hidden] { display: none; }
    .topo button.icone { width: 22px; height: 22px; padding: 0; border: 0; border-radius: 6px; text-align: center;
      background: none; color: var(--texto-2); font-size: 15px; line-height: 1; }
    .topo button.icone:hover { background: var(--fundo); color: var(--texto); }
  `
  const barra = document.createElement('div')
  barra.className = 'barra vazia'
  const marca = document.createElement('span')
  marca.className = 'marca'
  marca.textContent = 'IFTO'
  const recolher = ExtensaoIFTO.janelaMovel.botaoRecolher(barra, 'icone')
  const fechar = document.createElement('button')
  Object.assign(fechar, { type: 'button', className: 'icone', textContent: '×', title: 'Fechar (volta ao recarregar a página)' })
  fechar.addEventListener('click', () => {
    barra.classList.add('fechada')
    log('fechada pela pessoa; volta ao recarregar a página.')
  })
  const topo = document.createElement('div')
  topo.className = 'topo'
  topo.title = 'Arraste para mover'
  topo.append(marca, recolher, fechar)
  const lista = document.createElement('div')
  lista.className = 'botoes'
  barra.append(topo, lista)
  raiz.append(estilo, barra)
  document.body.append(hospedeiro)
  ExtensaoIFTO.janelaMovel.tornarMovel(barra, alvo => topo.contains(alvo))

  // Mesmo lugar padrão do painel da lista de assinaturas: no alto do quadro da direita.
  function posicionar () {
    // Depois que a pessoa arrastou a barra (left definido), ela fica onde a pessoa pôs.
    if (barra.style.left) return ExtensaoIFTO.quadro.arrumar()
    const quadro = document.getElementById('divIframeVisualizacao')
    const barraDoAlto = document.getElementById('navInfraBarraNavegacao')
    let topo = 8
    if (quadro && quadro.getBoundingClientRect().height > 0) topo = quadro.getBoundingClientRect().top + 4
    else if (barraDoAlto) topo = barraDoAlto.getBoundingClientRect().bottom + 8
    Object.assign(barra.style, { top: Math.max(topo, 4) + 'px', right: '12px' })
    ExtensaoIFTO.quadro.arrumar()
  }

  const botoes = new Map()
  function atualizar () {
    const ordenados = [...botoes.values()].sort((a, b) => a.ordem - b.ordem)
    lista.replaceChildren(...ordenados.map(item => item.elemento))
    barra.classList.toggle('vazia', !ordenados.some(item => !item.elemento.hidden))
    posicionar()
  }

  // Cria (ou devolve) o botão de uma função. ordem: da esquerda para a direita.
  function botao (id, { texto, titulo, ordem = 50, aoClicar }) {
    if (botoes.has(id)) return botoes.get(id).elemento
    const elemento = document.createElement('button')
    elemento.type = 'button'
    elemento.title = titulo || ''
    elemento.append(' ' + texto)
    elemento.hidden = true
    elemento.addEventListener('click', aoClicar)
    botoes.set(id, { elemento, ordem })
    atualizar()
    return elemento
  }
  function mostrar (id, visivel) {
    const item = botoes.get(id)
    if (!item || item.elemento.hidden === !visivel) return
    item.elemento.hidden = !visivel
    atualizar()
  }
  // Onde termina a barra (para o painel da lista de assinaturas abrir logo abaixo dela).
  function fundo () {
    if (barra.classList.contains('vazia') || barra.classList.contains('fechada')) return null
    return barra.getBoundingClientRect().bottom
  }

  window.addEventListener('resize', posicionar)
  ExtensaoIFTO.barra = { botao, mostrar, fundo }
})()
