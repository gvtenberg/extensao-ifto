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
    .topo { flex: none; display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 12px; cursor: move; user-select: none; }
    .marca { flex: none; background: var(--marca); color: var(--cartao); font-size: 10px; font-weight: 700; line-height: 1.4; padding: 1px 4px; border-radius: 4px; }
    .titulo { flex: 1; min-width: 0; margin: 0; font-size: 15px; font-weight: 600; }
    .topo button.icone { flex: none; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 6px; background: none;
      color: var(--texto-2); font: inherit; font-size: 18px; line-height: 1; cursor: pointer; }
    .topo button.icone:hover { background: var(--fundo); color: var(--texto); }
    .corpo { min-height: 0; padding: 4px 16px 12px; overflow-y: auto; overflow-x: hidden; overflow-wrap: anywhere; }
    .botoes { flex: none; display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; padding: 10px 16px 12px; border-top: 1px solid var(--linha); }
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
  // soSozinha: janela de apoio, que só aparece quando não há outra (v0.60.11, janelaDaFrente).
  // Devolve { hospedeiro, raiz, janela, topo, titulo, corpo, barra, cancelada, aoCancelar, cancelar(), fechar(), focar() }.
  function criarQuadro ({ titulo = '', recolher = false, fechar = true, aoCancelar = null, aoFechar = null, estilo = '', classe = '', pai = document.body, focar = true, soSozinha = false } = {}) {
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
      Object.assign(botao, { type: 'button', title: 'Recolher ou abrir a janela', ariaLabel: 'Recolher ou abrir a janela' })
      botao.addEventListener('click', () => janela.classList.toggle('recolhida'))
      topo.append(botao)
    }
    let botaoFechar = null
    if (fechar) {
      botaoFechar = elemento('button', 'icone fechar', '×')
      Object.assign(botaoFechar, { type: 'button', title: 'Fechar', ariaLabel: 'Fechar' })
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
        const tinhaFoco = document.activeElement === hospedeiro
        hospedeiro.remove()
        janelaFechada(hospedeiro)
        if (tinhaFoco) focarADaFrente()
        document.removeEventListener('keydown', teclas, true)
        if (aoFechar) aoFechar()
      },
      // O foco vai para a janela ao abrir; sem isso o Esc quase nunca chegava a ela.
      // v0.60.11: a janela de apoio escondida não tira o foco da que está na tela.
      focar () { if (soSozinha) arrumar(); janela.tabIndex = -1; janela.focus({ preventScroll: true }) },
      // v0.60.20: troca o conteúdo ou os botões. O que tinha o foco sai da janela, e sem o foco nela o Esc não chega.
      trocar (fazer) {
        const tinhaFoco = document.activeElement === hospedeiro
        fazer()
        if (tinhaFoco && !raiz.activeElement) api.focar()
      }
    }
    // Esc só fecha quando o foco está na janela (a página continua usável por trás).
    const teclas = evento => { if (evento.key === 'Escape' && evento.composedPath().includes(hospedeiro)) { evento.stopPropagation(); api.cancelar() } }
    document.addEventListener('keydown', teclas, true)
    if (botaoFechar) botaoFechar.addEventListener('click', () => api.cancelar())
    evitarSobreposicao(janela, { umaPorVez: true, soSozinha })
    janelasAbertas.add(hospedeiro) // conta quando entrar na página (quem a põe, ou o observador de janelas)
    if (ExtensaoIFTO.janelaMovel) ExtensaoIFTO.janelaMovel.tornarMovel(janela, alvo => topo.contains(alvo))
    else console.warn('Extensão IFTO: comum/janela-movel.js não carregado; a janela "' + titulo + '" não pode ser arrastada.')
    if (pai) {
      pai.append(hospedeiro)
      janelaAberta(hospedeiro)
      arrumar()
      if (focar) api.focar()
    }
    return api
  }

  // v0.43.2: o espaço livre da tela limita a altura. Só o conteúdo rola.
  const MARGEM = 8
  const registrados = new WeakMap()
  const limitar = (valor, maximo) => Math.max(MARGEM, Math.min(valor, maximo))
  function janelasDaExtensao () {
    return [...document.querySelectorAll('[data-extensao-ifto]')]
      .flatMap(hospedeiro => [...(hospedeiro.shadowRoot?.children || [])])
      .filter(filho => filho.tagName !== 'STYLE' && getComputedStyle(filho).position === 'fixed')
  }
  function podeMover (el, x, y) {
    const caixa = el.getBoundingClientRect()
    return !janelasDaExtensao().some(outra => {
      if (outra === el || getComputedStyle(outra).visibility === 'hidden') return false
      const o = outra.getBoundingClientRect()
      return o.width && o.height && x < o.right + MARGEM && x + caixa.width > o.left - MARGEM &&
        y < o.bottom + MARGEM && y + caixa.height > o.top - MARGEM
    })
  }
  function lugarLivre (caixa, outras, largura, altura, minimo) {
    const maxX = largura - caixa.width - MARGEM
    if (maxX < MARGEM) return null
    const xs = new Set([limitar(caixa.left, maxX), Math.max(MARGEM, maxX)])
    for (const outra of outras) {
      xs.add(limitar(outra.left - MARGEM - caixa.width, maxX))
      xs.add(limitar(outra.right + MARGEM, maxX))
    }
    let melhor = null
    let menorCusto = Infinity
    for (const x of xs) {
      const bloqueios = outras.filter(o => x < o.right + MARGEM && x + caixa.width > o.left - MARGEM)
        .sort((a, b) => a.top - b.top)
      let inicio = MARGEM
      for (const bloqueio of [...bloqueios, { top: altura }]) {
        const fim = Math.min(altura, bloqueio.top) - MARGEM
        const cabe = Math.min(caixa.height, fim - inicio)
        if (cabe >= Math.min(minimo, caixa.height)) {
          const y = Math.max(inicio, Math.min(caixa.top, fim - cabe))
          const custo = Math.abs(x - caixa.left) + Math.abs(y - caixa.top)
          // v0.55.2: altura que já serve (75% da janela) empata e vale o lugar mais perto da direita; antes a maior
          // altura ganhava e a janela ia para a esquerda da barra, em diagonal, por poucos pixels a mais.
          const bom = cabe >= caixa.height * 0.75
          const melhorBom = melhor && melhor.altura >= caixa.height * 0.75
          const ganha = !melhor || (bom && !melhorBom) || (bom && melhorBom ? custo < menorCusto : !melhorBom && cabe > melhor.altura)
          if (ganha) {
            melhor = { x, y, altura: cabe }
            menorCusto = custo
          }
        }
        if (bloqueio.bottom != null) inicio = Math.max(inicio, bloqueio.bottom + MARGEM)
      }
    }
    return melhor
  }

  function distribuirJanelas (caixas, obstaculos, largura, altura) {
    const retangulo = (caixa, lugar) => ({
      left: lugar.x, right: lugar.x + caixa.width, top: lugar.y, bottom: lugar.y + lugar.altura
    })
    function colocar (compactas) {
      const ocupados = [...obstaculos]
      return caixas.map(caixa => {
        const medida = compactas ? { ...caixa, height: caixa.minimo } : caixa
        const lugar = lugarLivre(medida, ocupados, largura, altura, caixa.minimo)
        if (lugar) ocupados.push(retangulo(caixa, lugar))
        return lugar
      })
    }
    const completos = colocar(false)
    if (completos.every(Boolean)) return completos
    const compactos = colocar(true)
    const reservados = compactos.map((lugar, i) => lugar && retangulo(caixas[i], lugar))
    return compactos.map((lugar, i) => {
      if (!lugar) return null
      const { x, y } = lugar
      const direita = x + caixas[i].width
      let fim = altura - MARGEM
      for (const outra of [...obstaculos, ...reservados.filter((_, indice) => indice !== i)]) {
        if (outra && outra.top >= y + lugar.altura && x < outra.right + MARGEM && direita > outra.left - MARGEM) {
          fim = Math.min(fim, outra.top - MARGEM)
        }
      }
      return { x, y, altura: Math.min(caixas[i].height, fim - y) }
    })
  }

  let observador
  let prioridade = 0
  const observados = new Set()

  // v0.60.11 (pedido do usuário, 23/12/2026): só uma janela da extensão na tela. Fica a última aberta; as outras
  // esperam escondidas (o que elas fazem continua) e voltam quando ela fecha. As de apoio (soSozinha) só aparecem
  // quando não há outra. Recebe os registros ({ ordem, umaPorVez, soSozinha }) e devolve o da frente (null = nenhuma).
  function janelaDaFrente (registros) {
    const ganha = (a, b) => a.soSozinha !== b.soSozinha ? !a.soSozinha : a.ordem > b.ordem
    return registros.filter(registro => registro.umaPorVez).reduce((frente, registro) => !frente || ganha(registro, frente) ? registro : frente, null)
  }

  // v0.60.20: a janela que estava esperando volta com o foco (só quando a que fechou o tinha).
  function focarADaFrente () {
    arrumar()
    const frente = janelaDaFrente(janelasDaExtensao().filter(el => el.offsetWidth && el.offsetHeight).map(el => registrados.get(el)).filter(Boolean))
    const janela = frente && janelasDaExtensao().find(el => registrados.get(el) === frente)
    if (janela && janela.tabIndex === -1 && janela.hasAttribute('tabindex')) janela.focus({ preventScroll: true })
  }

  function aplicarLugar (el, caixa, lugar) {
    const registro = registrados.get(el)
    if (!lugar) {
      if (!registro.esperando) {
        registro.esperando = true
        el.style.visibility = 'hidden'
        console.log('Extensão IFTO: janela em espera: há outra janela da extensão na tela.')
      }
      return
    }
    if (lugar.altura < caixa.height) el.style.maxHeight = lugar.altura + 'px'
    const ajustada = el.getBoundingClientRect()
    if (Math.abs(lugar.x - ajustada.left) > 0.5 || Math.abs(lugar.y - ajustada.top) > 0.5) {
      Object.assign(el.style, { left: lugar.x + 'px', top: lugar.y + 'px', right: 'auto', bottom: 'auto' })
      console.log('Extensão IFTO: janela ajustada ao espaço livre da tela.', { topo: lugar.y, altura: lugar.altura })
    }
    if (registro.esperando) {
      registro.esperando = false
      el.style.visibility = registro.visibility
      console.log('Extensão IFTO: a janela em espera voltou a aparecer.')
    }
  }

  // A barra também é observada: ela cresce depois de carregar os botões. O reajuste acontece antes de pintar.
  function arrumar () {
    const moviveis = []
    const obstaculos = []
    const janelas = janelasDaExtensao()
    for (const el of observados) {
      if (janelas.includes(el)) continue
      observador.unobserve(el)
      observados.delete(el)
    }
    // Janela sem tamanho (fechada ou ainda sem conteúdo) não conta.
    const frente = janelaDaFrente(janelas.filter(el => el.offsetWidth && el.offsetHeight).map(el => registrados.get(el)).filter(Boolean))
    for (const el of janelas) {
      if (observador && !observados.has(el)) {
        observador.observe(el)
        observados.add(el)
      }
      const registro = registrados.get(el)
      if (registro) el.style.maxHeight = registro.maxHeight
      const { left, top, width, height, right, bottom } = el.getBoundingClientRect()
      if (!width || !height) continue
      if (!registro) {
        obstaculos.push({ left, top, right, bottom })
        continue
      }
      if (registro.umaPorVez && registro !== frente) {
        aplicarLugar(el, null, null)
        continue
      }
      const fixas = [...el.children].filter(filho => filho.matches('.topo, .cabecalho, .botoes'))
      const minimo = fixas.length ? Math.min(height, 18 + fixas.reduce((soma, filho) => soma + filho.getBoundingClientRect().height, 0)) : height
      moviveis.push({ el, left, top, width, height, minimo })
    }
    // Se só uma couber, a que acabou de abrir fica acessível. A outra volta quando houver espaço.
    moviveis.sort((a, b) => registrados.get(b.el).ordem - registrados.get(a.el).ordem)
    const lugares = distribuirJanelas(moviveis, obstaculos, document.documentElement.clientWidth, document.documentElement.clientHeight)
    moviveis.forEach((caixa, i) => aplicarLugar(caixa.el, caixa, lugares[i]))
  }

  // v0.55.2 (pedido do usuário, processo 23236.021488/2026-98): com uma janela da extensão aberta, a barra de botões
  // recolhe sozinha (fica o topo "IFTO – ×", nunca some) e volta ao que era quando a última janela fecha. Se a pessoa
  // abrir ou recolher a barra com a janela aberta, a escolha é dela e a extensão não mexe mais. Barra fechada no ×
  // continua fechada. A conferência roda a cada janela aberta ou tirada da página, de qualquer jeito.
  const janelasAbertas = new Set()
  const janelasVistas = new WeakSet()
  let pessoaMexeuNaBarra = false
  const barraDaExtensao = () => {
    const hospedeiro = document.querySelector('[data-extensao-ifto="barra"]')
    return (hospedeiro && hospedeiro.shadowRoot && hospedeiro.shadowRoot.querySelector('.barra')) || null
  }
  function conferirBarra () {
    // A janela entra na lista antes de ir para a página: só conta quando está na página, e sai quando foi tirada dela.
    for (const hospedeiro of [...janelasAbertas]) {
      if (hospedeiro.isConnected) janelasVistas.add(hospedeiro)
      else if (janelasVistas.has(hospedeiro)) janelasAbertas.delete(hospedeiro)
    }
    const naPagina = [...janelasAbertas].filter(hospedeiro => hospedeiro.isConnected)
    const barra = barraDaExtensao()
    if (!naPagina.length) pessoaMexeuNaBarra = false
    if (!barra) return
    if (naPagina.length) {
      if (pessoaMexeuNaBarra || barra.classList.contains('recolhida') || barra.classList.contains('fechada')) return
      barra.classList.add('recolhida')
      barra.dataset.recolhidaSozinha = '1'
      console.log('Extensão IFTO: barra recolhida enquanto há janela da extensão aberta.')
    } else if (barra.dataset.recolhidaSozinha) {
      delete barra.dataset.recolhidaSozinha
      barra.classList.remove('recolhida')
      console.log('Extensão IFTO: barra aberta de novo (as janelas fecharam).')
    }
    arrumar()
  }
  // Chamado pelo botão "–" de janela-movel.js: a pessoa mexeu na barra.
  function pessoaMexeu (el) {
    if (!el || el !== barraDaExtensao()) return
    delete el.dataset.recolhidaSozinha
    if ([...janelasAbertas].some(hospedeiro => hospedeiro.isConnected)) pessoaMexeuNaBarra = true
  }
  const janelaAberta = hospedeiro => { janelasAbertas.add(hospedeiro); conferirBarra() }
  const janelaFechada = hospedeiro => { janelasAbertas.delete(hospedeiro); conferirBarra() }

  function evitarSobreposicao (el, { umaPorVez = false, soSozinha = false } = {}) {
    registrados.set(el, { umaPorVez, soSozinha, ordem: ++prioridade, maxHeight: el.style.maxHeight, visibility: el.style.visibility, esperando: false })
    if (!observador) {
      observador = new ResizeObserver(arrumar)
      const mudancas = new MutationObserver(registros => {
        const mudouJanela = registros.some(registro => [...registro.addedNodes, ...registro.removedNodes]
          .some(no => no.matches?.('[data-extensao-ifto]')))
        if (mudouJanela) { conferirBarra(); arrumar() }
      })
      mudancas.observe(document.documentElement, { childList: true, subtree: true })
      window.addEventListener('resize', arrumar)
    }
    if (el.isConnected) arrumar()
  }

  // v0.57.2: botão "IFTO" que aparece junto do texto selecionado (CNPJ no SEI e no Compras.gov.br). Antes, o mesmo código
  // em sites/sei/cnpj-selecionado.js e sites/compras/habilitacao.js. Devolve o hospedeiro (quem chamou o tira da página
  // com .remove()). reserva: espaço à direita que o botão precisa para não sair da tela.
  function botaoNaSelecao ({ texto, titulo, retangulo, aoClicar, reserva = 200 }) {
    const hospedeiro = document.createElement('div')
    hospedeiro.dataset.extensaoIfto = 'cnpj-selecionado'
    const raiz = hospedeiro.attachShadow({ mode: 'open' })
    const estilo = document.createElement('style')
    estilo.textContent = `
      :host { all: initial; ${VARIAVEIS} }
      .botoes { position: fixed; z-index: 2147483000; display: flex; gap: 6px; }
      button { display: flex; align-items: center; gap: 6px; padding: 4px 8px;
        border-radius: 6px; border: 1px solid var(--marca); background: var(--ok-fundo); color: var(--marca); font: 13px/1.4 system-ui, sans-serif;
        cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,.18); }
      button:hover { filter: brightness(.95); }
      button:focus-visible { outline: 2px solid var(--marca); outline-offset: 2px; }
      /* v0.43.0: cores da lista única (este arquivo) */
      .marca { background: var(--marca); color: var(--cartao); font-size: 10px; font-weight: 700; line-height: 1.4; padding: 1px 4px; border-radius: 4px; }
    `
    const caixa = elemento('div', 'botoes')
    const botao = elemento('button')
    botao.type = 'button'
    botao.title = titulo
    botao.append(elemento('span', 'marca', 'IFTO'), ' ' + texto)
    // mousedown não pode apagar a seleção antes do clique.
    botao.addEventListener('mousedown', evento => evento.preventDefault())
    botao.addEventListener('click', aoClicar)
    caixa.append(botao)
    const topo = Math.min(retangulo.bottom + 6, window.innerHeight - 34)
    const esquerda = Math.min(Math.max(retangulo.left, 4), window.innerWidth - reserva)
    Object.assign(caixa.style, { top: Math.max(topo, 4) + 'px', left: Math.max(esquerda, 4) + 'px' })
    raiz.append(estilo, caixa)
    document.documentElement.append(hospedeiro)
    evitarSobreposicao(caixa)
    return hospedeiro
  }

  function elemento (tag, classe, texto) {
    const novo = document.createElement(tag)
    if (classe) novo.className = classe
    if (texto != null) novo.textContent = texto
    return novo
  }

  // v0.57.2: contorno no botão ou na opção do site que a pessoa deve clicar (a extensão prepara, a pessoa clica).
  // cor: nome em CORES ('--marca' verde, '--pendente' alerta); grossura em pixels.
  function destacar (el, cor = '--marca', grossura = 4) {
    el.style.outline = `${grossura}px solid ${CORES[cor]}`
    el.style.outlineOffset = (grossura - 1) + 'px'
    el.scrollIntoView({ block: 'center' })
  }

  ExtensaoIFTO.quadro = { CORES, VARIAVEIS, ESTILO, criarQuadro, botaoNaSelecao, destacar, arrumar, evitarSobreposicao, podeMover, pessoaMexeu }
  if (typeof module !== 'undefined') module.exports = { CORES, VARIAVEIS, ESTILO, criarQuadro, arrumar, evitarSobreposicao, lugarLivre, distribuirJanelas, janelaDaFrente }
})()
