// v0.41.0 (regra do usuário, 02/12/2026): toda janela da extensão aberta sobre a página pode ser arrastada, para não
// tampar informações do site. Arrasta-se pelo topo (ehAlca diz onde); botões, links e campos continuam clicáveis e o
// texto do resto da janela continua selecionável. A janela fica sempre dentro da tela.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO = globalThis.ExtensaoIFTO || {}
  function tornarMovel (janela, ehAlca = () => true) {
    janela.addEventListener('pointerdown', evento => {
      const alvo = evento.composedPath ? evento.composedPath()[0] : evento.target
      if (evento.button !== 0 || !alvo || !alvo.closest || alvo.closest('button, a, input, select, textarea') || !ehAlca(alvo)) return
      const caixa = janela.getBoundingClientRect()
      const dx = evento.clientX - caixa.left
      const dy = evento.clientY - caixa.top
      const mover = movimento => {
        const esquerda = Math.min(Math.max(0, movimento.clientX - dx), window.innerWidth - 80)
        const alto = Math.min(Math.max(0, movimento.clientY - dy), window.innerHeight - 40)
        Object.assign(janela.style, { left: esquerda + 'px', top: alto + 'px', right: 'auto', bottom: 'auto' })
      }
      const soltar = () => { janela.removeEventListener('pointermove', mover); janela.removeEventListener('pointerup', soltar) }
      janela.setPointerCapture(evento.pointerId)
      janela.addEventListener('pointermove', mover)
      janela.addEventListener('pointerup', soltar)
      evento.preventDefault()
    })
  }
  ExtensaoIFTO.janelaMovel = { tornarMovel }
  if (typeof module !== 'undefined') module.exports = { tornarMovel }
})()
