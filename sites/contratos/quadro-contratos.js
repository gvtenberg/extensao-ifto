// v0.45.0 (spec instrumento-cobranca-preencher, etapa 4d3): peças comuns das janelas da extensão sobre as listas do
// Contratos.gov.br (lista de contratos e Minutas de empenho), tiradas de sites/contratos/lista-contratos.js para as
// duas janelas serem iguais (regra do usuário) sem copiar código. As duas listas são tabelas do mesmo tipo (#crudTable).
(function (raiz) {
  const criar = (tag, propriedades = {}, filhos = []) => { const el = Object.assign(document.createElement(tag), propriedades); el.append(...filhos.filter(Boolean)); return el }
  const esperar = ms => new Promise(resolver => setTimeout(resolver, ms))
  const ESTILO = `
    :host { all: initial; }
    .quadro { position: fixed; z-index: 2147483000; right: 16px; bottom: 16px; width: min(420px, calc(100vw - 32px)); max-height: 80vh; overflow: auto;
      background: #fff; color: #1B2420; border: 1px solid #C9D1CC; border-radius: 10px; box-shadow: 0 4px 14px rgba(0,0,0,.18);
      font: 14px/1.45 system-ui, sans-serif; padding: 14px 16px; }
    .topo { cursor: move; user-select: none; display: flex; align-items: center; justify-content: space-between; }
    .quadro.recolhida > :not(.topo) { display: none; }
    .topo .acoes { display: flex; gap: 2px; }
    .topo .parar, .topo .recolher { border: 0; background: none; font-size: 20px; line-height: 1; padding: 0 4px; color: #5B6660; text-align: center; }
    .marca { display: inline-block; background: #1E5E33; color: #fff; font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 4px; }
    h2 { font-size: 15px; margin: 6px 0; }
    p { margin: 0 0 8px; }
    .aviso { background: #FFF6D6; border: 1px solid #B7791F; border-radius: 6px; padding: 6px 8px; }
    .botoes { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
    button { padding: 6px 12px; border-radius: 6px; border: 1px solid #9AA6A0; background: #fff; font: inherit; cursor: pointer; text-align: left; }
    button.principal { background: #1E5E33; border-color: #1E5E33; color: #fff; }
    select { padding: 6px 8px; border-radius: 6px; border: 1px solid #9AA6A0; font: inherit; width: 100%; }
  `

  // Janela móvel (regra do usuário) com × que para o fluxo (regra de topo). nome: data-extensao-ifto; aoParar: o que apagar.
  function abrirQuadro (nome, aoParar) {
    const hospedeiro = criar('div')
    hospedeiro.dataset.extensaoIfto = nome
    const sombra = hospedeiro.attachShadow({ mode: 'open' })
    const quadro = criar('div', { className: 'quadro' })
    sombra.append(criar('style', { textContent: ESTILO }), quadro)
    document.body.append(hospedeiro)
    raiz.ExtensaoIFTO.janelaMovel.tornarMovel(quadro, alvo => Boolean(alvo.closest('.topo')))
    // v0.43.0: o Esc também para o fluxo, como o ×.
    const aoTeclar = evento => { if (evento.key === 'Escape' && !evento.defaultPrevented) { document.removeEventListener('keydown', aoTeclar); if (hospedeiro.isConnected) api.parar() } }
    document.addEventListener('keydown', aoTeclar)
    const api = {
      parado: false,
      async parar () {
        api.parado = true
        hospedeiro.remove()
        if (aoParar) await aoParar()
      },
      mostrar (...filhos) {
        const topo = criar('div', { className: 'topo', title: 'Arraste para mover' }, [criar('span', { className: 'marca', textContent: 'Extensão IFTO' }), criar('span', { className: 'acoes' }, [raiz.ExtensaoIFTO.janelaMovel.botaoRecolher(quadro), criar('button', { type: 'button', className: 'parar', textContent: '×', title: 'Parar e fechar', onclick: () => api.parar() })])])
        quadro.replaceChildren(topo, ...filhos.filter(Boolean))
      },
      aviso: texto => criar('p', { className: 'aviso', textContent: texto }),
      botoes: lista => criar('div', { className: 'botoes' }, lista),
      botao (texto, aoClicar, principal = false) {
        const botao = criar('button', { type: 'button', className: principal ? 'principal' : '', textContent: texto })
        botao.addEventListener('click', aoClicar)
        return botao
      }
    }
    return api
  }

  // Tabela do site (#crudTable) pronta: sem a caixa "Processando" e com ao menos uma linha.
  const tabelaPronta = () => {
    if (!document.getElementById('crudTable')) return false
    const caixa = document.getElementById('crudTable_processing')
    if (caixa && caixa.offsetParent !== null && getComputedStyle(caixa).display !== 'none') return false
    return Boolean(document.querySelector('#crudTable tbody tr'))
  }
  async function esperarTabela (parado = () => false, limiteMs = 20000) {
    const fim = Date.now() + limiteMs
    while (Date.now() < fim && !parado()) { if (tabelaPronta()) return true; await esperar(300) }
    return false
  }
  // Tira os filtros (escondem linhas; o botão "Remover filtros" só aparece com algum) e digita em "Pesquisar".
  // Devolve 'sem-tabela', 'sem-campo', 'parado' ou 'ok'.
  async function pesquisar (texto, parado = () => false) {
    if (!(await esperarTabela(parado))) return parado() ? 'parado' : 'sem-tabela'
    const remover = document.getElementById('remove_filters_button')
    if (remover && !remover.classList.contains('hidden')) { remover.click(); await esperar(1500); await esperarTabela(parado) }
    if (parado()) return 'parado'
    const campo = document.querySelector('#crudTable_filter input[type="search"]')
    if (!campo) return 'sem-campo'
    campo.value = texto
    campo.dispatchEvent(new Event('input', { bubbles: true }))
    campo.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: '0' }))
    await esperar(1500)
    await esperarTabela(parado, 10000)
    return parado() ? 'parado' : 'ok'
  }
  // Destaque no botão ou opção do site que a pessoa deve clicar (F22: a extensão prepara, a pessoa clica).
  function destacar (el) {
    if (!el) return false
    el.style.outline = '3px solid #E0A800'
    el.style.outlineOffset = '2px'
    el.scrollIntoView({ block: 'center' })
    return true
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { quadroContratos: { criar, esperar, abrirQuadro, esperarTabela, pesquisar, destacar } })
})(globalThis)
