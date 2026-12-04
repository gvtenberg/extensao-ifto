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
      // v0.43.0 (usuário, 04/12/2026): solta sobre outra janela da extensão = vai para o lugar livre mais perto (comum/quadro.js).
      const soltar = () => {
        janela.removeEventListener('pointermove', mover)
        janela.removeEventListener('pointerup', soltar)
        if (ExtensaoIFTO.quadro && ExtensaoIFTO.quadro.arrumar) ExtensaoIFTO.quadro.arrumar(janela)
      }
      janela.setPointerCapture(evento.pointerId)
      janela.addEventListener('pointermove', mover)
      janela.addEventListener('pointerup', soltar)
      evento.preventDefault()
    })
  }
  // v0.43.0 (usuário, 03/12/2026): botão "–" que recolhe a janela grande (fica só o topo) e a abre de novo; igual ao
  // das janelas do SEI (sites/sei/sicaf-janela.js). O CSS de quem usa esconde o resto: .recolhida > :not(.topo).
  function botaoRecolher (janela, classe = 'recolher') {
    const botao = document.createElement('button')
    Object.assign(botao, { type: 'button', className: classe, textContent: '–', title: 'Recolher ou abrir a janela' })
    botao.addEventListener('click', () => janela.classList.toggle('recolhida'))
    return botao
  }
  ExtensaoIFTO.janelaMovel = { tornarMovel, botaoRecolher }
  if (typeof module !== 'undefined') module.exports = { tornarMovel, botaoRecolher }
})()
