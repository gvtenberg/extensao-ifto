// v0.43.0 (revisão visual): aviso de andamento que a extensão mostra em sites de fora do SEI (SICAF, Simples Nacional,
// Contratos.gov.br). Um só desenho para todos: à direita, com a marca IFTO, movível (regra das janelas) e com × e Esc que
// PARAM a busca (regra "fechar para o fluxo"). Devolve o elemento do texto: quem usa troca o textContent dele.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO = globalThis.ExtensaoIFTO || {}
  const ESTILO = `
    :host { all: initial; }
    .aviso { position: fixed; z-index: 2147483000; top: 70px; right: 16px; width: min(380px, calc(100vw - 32px)); box-sizing: border-box;
      display: flex; gap: 8px; align-items: flex-start; padding: 10px 12px; border-radius: 8px; background: #fff; color: #1B2420;
      border: 2px solid #1E5E33; box-shadow: 0 6px 20px rgba(0,0,0,.2); font: 14px/1.5 system-ui, sans-serif; cursor: move; }
    .aviso.destaque { background: #FFF6D6; border-color: #B7791F; }
    .marca { background: #1E5E33; color: #fff; font-size: 10px; font-weight: 700; padding: 1px 4px; border-radius: 4px; margin-top: 3px; }
    .texto { flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .x { border: 0; background: none; font-size: 20px; line-height: 1; padding: 0 4px; cursor: pointer; color: #5B6660; }
  `
  // nome: data-extensao-ifto; tipoParar: recado ao fundo que cancela a busca ('sicafCancelar' ou 'icCancelar').
  function criar ({ nome, tipoParar, destaque = false }) {
    let hospedeiro = document.querySelector(`[data-extensao-ifto="${nome}"]`)
    if (hospedeiro) {
      hospedeiro.shadowRoot.querySelector('.aviso').classList.toggle('destaque', destaque)
      return hospedeiro.shadowRoot.querySelector('.texto')
    }
    hospedeiro = document.createElement('div')
    hospedeiro.dataset.extensaoIfto = nome
    const raiz = hospedeiro.attachShadow({ mode: 'open' })
    const estilo = Object.assign(document.createElement('style'), { textContent: ESTILO })
    const caixa = Object.assign(document.createElement('div'), { className: 'aviso' + (destaque ? ' destaque' : '') })
    const texto = Object.assign(document.createElement('div'), { className: 'texto' })
    const x = Object.assign(document.createElement('button'), { type: 'button', className: 'x', textContent: '×', title: 'Fechar e parar a busca' })
    caixa.append(Object.assign(document.createElement('span'), { className: 'marca', textContent: 'IFTO' }), texto, x)
    raiz.append(estilo, caixa)
    const parar = () => {
      document.removeEventListener('keydown', aoTeclar)
      hospedeiro.remove()
      try { (globalThis.browser || globalThis.chrome).runtime.sendMessage({ tipo: tipoParar }) } catch (erro) { console.warn('Extensão IFTO: não consegui avisar o fundo de que a busca foi fechada:', erro.message) }
      console.log('Extensão IFTO: aviso', nome, 'fechado pela pessoa; busca parada.')
    }
    const aoTeclar = evento => { if (evento.key === 'Escape' && !evento.defaultPrevented) parar() }
    document.addEventListener('keydown', aoTeclar)
    x.addEventListener('click', parar)
    if (ExtensaoIFTO.janelaMovel) ExtensaoIFTO.janelaMovel.tornarMovel(caixa)
    document.documentElement.append(hospedeiro)
    return texto
  }
  ExtensaoIFTO.avisoDoSite = { criar }
  if (typeof module !== 'undefined') module.exports = { criar }
})()
