// v0.26.3 (spec conferir-documento, D2/D7): janela "Assinar mesmo assim?" mostrada antes de o SEI assinar
// um documento com o número do processo errado. Usada pela árvore do processo, pelo editor e pela lista de
// assinaturas. Devolve 'assinar' ou 'nao'. Nunca assina: quem assina é o próprio SEI.
(function (raiz) {
  // v0.43.0 (spec quadro-unico-e-cores, etapa 4, D11): quadro de comum/quadro.js com a pergunta numa faixa amarela
  // dentro (antes: título laranja sem borda). v0.43.0: sem fundo escuro, à direita e movível.
  const ESTILO = `
    .janela { top: 70px; right: 16px; width: min(480px, calc(100vw - 32px)); }
    .corpo { display: grid; gap: 10px; }
    .aviso { font-size: 14px; font-weight: 600; }
    ul { margin: 0; padding-left: 18px; }
  `
  const criar = (etiqueta, propriedades = {}) => Object.assign(document.createElement(etiqueta), propriedades)

  // titulo: frase do alto; linhas: lista (pode ser vazia); rotuloNao: texto do botão que não assina.
  // Devolve 'assinar', 'nao' (botão rotuloNao) ou 'fechar' (× e Esc). v0.43.2 (pedido do usuário, 05/12/2026): o × e
  // o Esc só fecham, sem assinar e sem abrir o editor; antes, valiam como "Não, corrigir antes".
  function perguntar (titulo, linhas, rotuloNao) {
    return new Promise(resolve => {
      let respondida = false
      const responder = resposta => { if (respondida) return; respondida = true; console.log('Extensão IFTO: conferir antes de assinar:', linhas.length, 'divergência(s); resposta da pessoa:', resposta); resolve(resposta) } // v0.49.0 (spec mensagens-console): comum/registro.js ainda não está em todos os grupos do manifest.json
      const quadro = raiz.ExtensaoIFTO.quadro.criarQuadro({ titulo: 'Conferir antes de assinar', estilo: ESTILO, pai: null, aoFechar: () => responder('fechar') })
      quadro.hospedeiro.dataset.extensaoIfto = 'janela-assinar'
      quadro.janela.setAttribute('role', 'alertdialog')
      quadro.corpo.append(criar('p', { className: 'aviso amarelo', textContent: titulo }))
      if (linhas.length) {
        const lista = criar('ul')
        for (const linha of linhas) lista.append(criar('li', { textContent: linha }))
        quadro.corpo.append(lista)
      }
      const assinar = criar('button', { type: 'button', className: 'acao', textContent: 'Assinar mesmo assim' })
      const nao = criar('button', { type: 'button', className: 'acao principal', textContent: rotuloNao })
      quadro.barra.append(assinar, nao)
      assinar.addEventListener('click', () => { responder('assinar'); quadro.fechar() })
      nao.addEventListener('click', () => { responder('nao'); quadro.fechar() })
      ;(document.body || document.documentElement).append(quadro.hospedeiro)
      nao.focus()
    })
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { janelaAssinar: { perguntar } })
})(globalThis)
