// v0.43.0 (spec quadro-unico-e-cores, usuário 04/12/2026: "o sistema o mais padronizado possível"): um só quadro
// para toda janela da extensão, no SEI e nos outros sites, e uma só lista de cores. Nenhuma janela nova escreve o
// próprio CSS de quadro: usa criarQuadro (ou o ESTILO daqui, quando monta a janela por conta própria).
// A lista de cores é copiada em comum/estilo.css (páginas da própria extensão); um teste falha se as duas diferirem.
// Fonte: o sistema da pessoa (system-ui). A IBM Plex Sans fica só nas páginas da própria extensão, para nenhum
// site perceber a extensão pelo arquivo da fonte.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO = globalThis.ExtensaoIFTO || {}

  const CORES = {
    '--marca': '#1E5E33',
    '--texto': '#1B2420',
    '--texto-2': '#5B6660',
    '--linha': '#E2E6E3',
    '--borda-forte': '#D5DBD7',
    '--fundo': '#F5F6F4',
    '--cartao': '#FFFFFF',
    '--erro': '#9B1C1C',
    '--erro-fundo': '#FDE7E4',
    '--pendente': '#7A4B00',
    '--pendente-fundo': '#FFF1D6',
    '--ok': '#1E5E33',
    '--ok-fundo': '#E7F2EA'
  }
  const VARIAVEIS = Object.entries(CORES).map(([nome, valor]) => `${nome}: ${valor};`).join(' ')

  // Quadro (D2): fundo branco, borda verde de 1 px, cantos de 8 px, título em negrito com a etiqueta IFTO, "–" e "×"
  // de 28 px à direita, linha fina acima dos botões (32 px). Um só botão verde cheio por janela (.principal).
  const ESTILO = `
    :host { all: initial; ${VARIAVEIS} }
    .janela { position: fixed; z-index: 2147483000; box-sizing: border-box; font: 14px/1.5 system-ui, sans-serif; color: var(--texto);
      background: var(--cartao); border: 1px solid var(--marca); border-radius: 8px; box-shadow: 0 6px 20px rgba(0,0,0,.2);
      display: flex; flex-direction: column; max-height: calc(100vh - 32px); text-align: left; }
    .janela * { box-sizing: border-box; }
    .janela.recolhida > :not(.topo) { display: none; }
    .topo { display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 12px; cursor: move; user-select: none; }
    .marca { flex: none; background: var(--marca); color: var(--cartao); font-size: 10px; font-weight: 700; line-height: 1.4; padding: 1px 4px; border-radius: 4px; }
    .titulo { flex: 1; min-width: 0; margin: 0; font-size: 15px; font-weight: 600; }
    .topo button.icone { flex: none; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 6px; background: none;
      color: var(--texto-2); font: inherit; font-size: 18px; line-height: 1; cursor: pointer; }
    .topo button.icone:hover { background: var(--fundo); color: var(--texto); }
    .corpo { padding: 4px 16px 12px; overflow-y: auto; overflow-x: hidden; overflow-wrap: anywhere; }
    .botoes { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; padding: 10px 16px 12px; border-top: 1px solid var(--linha); }
    .botoes:empty { display: none; }
    /* v0.43.0 (usuário, 04/12/2026): botão comum com fundo verde-claro (destaca no quadro branco); principal verde
       escuro cheio; perigo branco com contorno vermelho. */
    button.acao { min-height: 32px; padding: 0 12px; border-radius: 6px; border: 1px solid var(--marca); background: var(--ok-fundo);
      color: var(--marca); font: inherit; font-size: 13px; cursor: pointer; }
    button.acao:hover:not(:disabled) { filter: brightness(.95); }
    button.acao.principal { background: var(--marca); color: var(--cartao); }
    button.acao.perigo { background: var(--cartao); border-color: var(--erro); color: var(--erro); }
    button:disabled, input:disabled, select:disabled { opacity: .55; cursor: default; }
    :focus-visible { outline: 2px solid var(--marca); outline-offset: 2px; }
    p { margin: 0; }
    a { color: var(--marca); }
    .apoio { color: var(--texto-2); font-size: 13px; }
    .aviso { border-radius: 6px; padding: 8px 10px; font-size: 13px; }
    .aviso.erro, .aviso.vermelho { background: var(--erro-fundo); color: var(--erro); }
    .aviso.pendente, .aviso.amarelo { background: var(--pendente-fundo); color: var(--pendente); }
    .aviso.ok, .aviso.verde { background: var(--ok-fundo); color: var(--ok); }
  `

  // criarQuadro({ titulo, recolher, aoCancelar, aoFechar, estilo, classe, pai, focar })
  // Monta o quadro numa "shadow root" (o estilo do site não muda a janela, e vice-versa), móvel pelo topo
  // (comum/janela-movel.js). × e Esc = a pessoa desistiu: chamam aoCancelar (parar o fluxo) e fecham.
  // pai: onde pôr a janela (padrão document.body; null = quem chama põe e chama api.focar()).
  // focar: false nas janelas que abrem sem um clique (o foco não sai do que a pessoa digita no SEI).
  // Devolve { hospedeiro, raiz, janela, topo, titulo, corpo, barra, cancelada, aoCancelar, cancelar(), fechar(), focar() }.
  function criarQuadro ({ titulo = '', recolher = false, fechar = true, aoCancelar = null, aoFechar = null, estilo = '', classe = '', pai = document.body, focar = true } = {}) {
    const hospedeiro = document.createElement('div')
    hospedeiro.dataset.extensaoIfto = 'quadro'
    const raiz = hospedeiro.attachShadow({ mode: 'open' })
    const folha = document.createElement('style')
    folha.textContent = ESTILO + estilo
    const janela = elemento('div', 'janela' + (classe ? ' ' + classe : ''))
    janela.setAttribute('role', 'dialog')
    janela.setAttribute('aria-label', String(titulo))
    const tituloEl = elemento('h1', 'titulo', titulo)
    const topo = elemento('div', 'topo')
    topo.append(elemento('span', 'marca', 'IFTO'), tituloEl)
    if (recolher) {
      const botao = elemento('button', 'icone recolher', '–')
      Object.assign(botao, { type: 'button', title: 'Recolher ou abrir a janela' })
      botao.addEventListener('click', () => janela.classList.toggle('recolhida'))
      topo.append(botao)
    }
    let botaoFechar = null
    if (fechar) {
      botaoFechar = elemento('button', 'icone fechar', '×')
      Object.assign(botaoFechar, { type: 'button', title: 'Fechar' })
      topo.append(botaoFechar)
    }
    const corpo = elemento('div', 'corpo')
    const barra = elemento('div', 'botoes')
    janela.append(topo, corpo, barra)
    raiz.append(folha, janela)

    let aberto = true
    const api = {
      hospedeiro, raiz, janela, topo, titulo: tituloEl, corpo, barra,
      cancelada: false,
      aoCancelar,
      get aberto () { return aberto },
      cancelar () {
        if (!aberto) return
        api.cancelada = true
        if (api.aoCancelar) { try { api.aoCancelar() } catch (erro) { console.warn('Extensão IFTO: erro ao parar o fluxo da janela:', erro) } }
        api.fechar()
      },
      fechar () {
        if (!aberto) return
        aberto = false
        hospedeiro.remove()
        document.removeEventListener('keydown', teclas, true)
        if (aoFechar) aoFechar()
      },
      // O foco vai para a janela ao abrir; sem isso o Esc quase nunca chegava a ela.
      focar () { janela.tabIndex = -1; janela.focus({ preventScroll: true }) }
    }
    // Esc só fecha quando o foco está na janela (a página continua usável por trás).
    const teclas = evento => { if (evento.key === 'Escape' && evento.composedPath().includes(hospedeiro)) { evento.stopPropagation(); api.cancelar() } }
    document.addEventListener('keydown', teclas, true)
    if (botaoFechar) botaoFechar.addEventListener('click', () => api.cancelar())
    evitarSobreposicao(janela)
    if (ExtensaoIFTO.janelaMovel) ExtensaoIFTO.janelaMovel.tornarMovel(janela, alvo => topo.contains(alvo))
    else console.warn('Extensão IFTO: comum/janela-movel.js não carregado; a janela "' + titulo + '" não pode ser arrastada.')
    if (pai) {
      pai.append(hospedeiro)
      if (focar) api.focar()
    }
    return api
  }

  // v0.43.0 (usuário, 04/12/2026): uma janela da extensão NUNCA fica sobre outra. Janelas = os elementos fixos de
  // primeiro nível dentro das "shadow roots" marcadas com data-extensao-ifto (janelas, caixa do editor, painel da
  // lista de assinaturas, barra da extensão, mensagens). arrumar(el): se el bate em outra, vai para o lugar livre
  // mais perto de onde estava (a tela é varrida a cada 16 px); sem lugar livre, fica onde está (linha no console).
  const MARGEM = 8
  function janelasAbertas (exceto) {
    const lista = []
    for (const hospedeiro of document.querySelectorAll('[data-extensao-ifto]')) {
      const sombra = hospedeiro.shadowRoot
      if (!sombra || (exceto && exceto.getRootNode() === sombra)) continue
      for (const filho of sombra.children) {
        if (filho.tagName === 'STYLE') continue
        const caixa = filho.getBoundingClientRect()
        if (!caixa.width || !caixa.height || getComputedStyle(filho).position !== 'fixed') continue
        lista.push(caixa)
      }
    }
    return lista
  }
  function arrumar (el) {
    if (!el || !el.isConnected) return
    const caixa = el.getBoundingClientRect()
    if (!caixa.width || !caixa.height) return
    const outras = janelasAbertas(el)
    const bate = (x, y) => outras.some(o => x < o.right + MARGEM && x + caixa.width > o.left - MARGEM && y < o.bottom + MARGEM && y + caixa.height > o.top - MARGEM)
    if (!bate(caixa.left, caixa.top)) return
    const maxX = window.innerWidth - caixa.width - MARGEM
    const maxY = Math.max(MARGEM, window.innerHeight - Math.min(caixa.height, window.innerHeight - 2 * MARGEM) - MARGEM)
    let melhor = null
    for (let y = MARGEM; y <= maxY; y += 16) {
      for (let x = maxX; x >= MARGEM; x -= 16) {
        const custo = Math.abs(x - caixa.left) + Math.abs(y - caixa.top)
        if ((!melhor || custo < melhor.custo) && !bate(x, y)) melhor = { x, y, custo }
      }
    }
    if (!melhor) { console.warn('Extensão IFTO: não há lugar livre na tela para a janela sem ficar sobre outra janela da extensão.'); return }
    Object.assign(el.style, { left: Math.round(melhor.x) + 'px', top: Math.round(melhor.y) + 'px', right: 'auto', bottom: 'auto' })
    console.log('Extensão IFTO: janela levada para um lugar livre, para não ficar sobre outra janela da extensão.')
  }
  // Confere ao aparecer e sempre que a janela muda de tamanho (conteúdo novo pode fazê-la crescer sobre outra).
  function evitarSobreposicao (el) {
    if (typeof ResizeObserver === 'undefined') return
    let pedido = 0
    new ResizeObserver(() => { cancelAnimationFrame(pedido); pedido = requestAnimationFrame(() => arrumar(el)) }).observe(el)
  }

  function elemento (tag, classe, texto) {
    const novo = document.createElement(tag)
    if (classe) novo.className = classe
    if (texto != null) novo.textContent = texto
    return novo
  }

  ExtensaoIFTO.quadro = { CORES, VARIAVEIS, ESTILO, criarQuadro, arrumar, evitarSobreposicao }
  if (typeof module !== 'undefined') module.exports = { CORES, VARIAVEIS, ESTILO, criarQuadro, arrumar, evitarSobreposicao }
})()
