// v0.60.3: a barra de botões da extensão, a mesma no SEI (sites/sei/barra-extensao.js, de onde o desenho veio) e no
// Contratos.gov.br (sites/contratos/saldo-empenho-menu.js). Cada site só diz o lugar dela e que botões põe.
(function (raizGlobal) {
  const ExtensaoIFTO = raizGlobal.ExtensaoIFTO = raizGlobal.ExtensaoIFTO || {}

  // lugar(): { top, left ou right, … } enquanto a pessoa não a move. inicio: { left, top, recolhida } guardado antes;
  // aoMudar(estado) recebe o mesmo formato quando a pessoa a move ou recolhe (o SEI não guarda).
  ExtensaoIFTO.criarBarra = function ({ lugar, inicio = null, aoMudar = () => {} }) {
    const log = ExtensaoIFTO.registro.criar('barra da extensão') // v0.49.0 (spec mensagens-console, etapa 5)
    const { criarElemento: criar } = ExtensaoIFTO.ajudas
    const hospedeiro = criar('div')
    hospedeiro.dataset.extensaoIfto = 'barra'
    const raiz = hospedeiro.attachShadow({ mode: 'open' })
    const estilo = criar('style')
    estilo.textContent = `
      :host { all: initial; ${ExtensaoIFTO.quadro.VARIAVEIS} }
      /* v0.17.4: botões juntos numa só caixa pequena (um embaixo do outro), para não cobrir os links do SEI.
         v0.43.0 (spec quadro-unico-e-cores, D10): etiqueta IFTO, borda e cores iguais às das janelas (comum/quadro.js). */
      .barra { position: fixed; z-index: 1000; display: flex; flex-direction: column; align-items: stretch;
        max-width: min(260px, calc(100vw - 24px)); font: 12px/1.3 system-ui, sans-serif;
        background: var(--cartao); border: 1px solid var(--marca); border-radius: 8px; box-shadow: 0 2px 6px rgba(0,0,0,.12); overflow: hidden; }
      .barra.vazia, .barra.fechada, .barra.escondida { display: none; }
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
    const barra = criar('div', { className: 'barra vazia' })
    const recolher = ExtensaoIFTO.janelaMovel.botaoRecolher(barra, 'icone')
    const fechar = criar('button', { type: 'button', className: 'icone', textContent: '×', title: 'Fechar (volta ao recarregar a página)' })
    fechar.addEventListener('click', () => {
      barra.classList.add('fechada')
      log('fechada pela pessoa; volta ao recarregar a página.')
    })
    const topo = criar('div', { className: 'topo', title: 'Arraste para mover' }, [criar('span', { className: 'marca', textContent: 'IFTO' }), recolher, fechar])
    const lista = criar('div', { className: 'botoes' })
    barra.append(topo, lista)
    raiz.append(estilo, barra)
    document.body.append(hospedeiro)

    // Depois que a pessoa arrastou a barra, ela fica onde a pessoa pôs.
    let movida = null
    const avisarMudanca = () => aoMudar({ ...movida, recolhida: barra.classList.contains('recolhida') })
    ExtensaoIFTO.janelaMovel.tornarMovel(barra, alvo => topo.contains(alvo), {
      aoMover: () => { movida = { left: parseFloat(barra.style.left), top: parseFloat(barra.style.top) } }
    })
    barra.addEventListener('pointerup', () => { if (movida) avisarMudanca() })
    recolher.addEventListener('click', avisarMudanca)
    if (inicio) {
      if (Number.isFinite(inicio.left) && Number.isFinite(inicio.top)) movida = { left: inicio.left, top: inicio.top }
      barra.classList.toggle('recolhida', Boolean(inicio.recolhida))
    }

    function posicionar () {
      if (movida) {
        // Tela menor que a de antes: a barra continua à vista.
        const { width, height } = barra.getBoundingClientRect()
        const dentro = (valor, limite) => Math.max(0, Math.min(valor, limite)) + 'px'
        Object.assign(barra.style, lugar(), { left: dentro(movida.left, document.documentElement.clientWidth - width), top: dentro(movida.top, window.innerHeight - height), right: 'auto' })
      } else Object.assign(barra.style, lugar())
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
      const elemento = criar('button', { type: 'button', title: titulo || '', hidden: true }, [' ' + texto])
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
      if (['vazia', 'fechada', 'escondida'].some(classe => barra.classList.contains(classe))) return null
      return barra.getBoundingClientRect().bottom
    }
    // Some enquanto a janela aberta por ela está na tela (nunca as duas juntas).
    function esconder (sim) {
      barra.classList.toggle('escondida', sim)
      if (!sim) posicionar()
    }

    window.addEventListener('resize', posicionar)
    return { botao, mostrar, fundo, esconder }
  }
})(globalThis)
