// v0.26.3 (spec conferir-documento, D2/D7): janela "Assinar mesmo assim?" mostrada antes de o SEI assinar
// um documento com o número do processo errado. Usada pela árvore do processo, pelo editor e pela lista de
// assinaturas. Devolve 'assinar' ou 'nao'. Nunca assina: quem assina é o próprio SEI.
(function (raiz) {
  const log = raiz.ExtensaoIFTO.registro.criar('conferir antes de assinar') // v0.49.0 (spec mensagens-console, etapa 3)
  // v0.43.0 (spec quadro-unico-e-cores, etapa 4, D11): quadro de comum/quadro.js com a pergunta numa faixa amarela
  // dentro (antes: título laranja sem borda). v0.43.0: sem fundo escuro, à direita e movível.
  const ESTILO = `
    .janela { top: 70px; right: 16px; width: min(480px, calc(100vw - 32px)); }
    .corpo { display: grid; gap: 10px; }
    .aviso { font-size: 14px; font-weight: 600; }
    ul { margin: 0; padding-left: 18px; }
  `
  const { criarElemento: criar } = globalThis.ExtensaoIFTO.ajudas

  // titulo: frase do alto; linhas: lista (pode ser vazia); rotuloNao: texto do botão que não assina.
  // Devolve 'assinar', 'nao' (botão rotuloNao) ou 'fechar' (× e Esc). v0.43.2 (pedido do usuário, 05/12/2026): o × e
  // o Esc só fecham, sem assinar e sem abrir o editor; antes, valiam como "Não, corrigir antes".
  function perguntar (titulo, linhas, rotuloNao) {
    return new Promise(resolve => {
      let respondida = false
      const responder = resposta => { if (respondida) return; respondida = true; log(linhas.length, 'divergência(s); resposta da pessoa:', resposta); resolve(resposta) }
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

  // v0.57.2: lê um documento do SEI (até 20 s) e diz o que está divergente para assinar. Devolve { html, problemas }
  // ou null quando não deu para ler (SEI lento): quem chama deixa o documento de fora, nunca trava.
  // Antes, os mesmos passos no bloco de assinatura e na lista de assinaturas.
  async function lerParaAssinar (link, opcoes, unidade) {
    const { ajudas, seiPedidos, conferirDocumento: regras } = raiz.ExtensaoIFTO
    try {
      const lido = await ajudas.comPrazo(seiPedidos.pedirAoSei(link), 20000)
      if (!lido) throw new Error('o SEI demorou mais de 20 segundos')
      return { html: lido.html, problemas: regras.problemasParaAssinar(lido.html, opcoes, new Date(), unidade) }
    } catch (erro) {
      log.erro('não consegui ler um documento para conferir:', erro && erro.message)
      return null
    }
  }
  // v0.57.2: a pergunta sobre os documentos com divergência de um grupo ("do bloco", "da lista"), uma linha por documento.
  function perguntarDivergencias (doGrupo, linhas) {
    const titulo = linhas.length === 1
      ? `Este documento ${doGrupo} tem possíveis divergências. Assinar mesmo assim?`
      : `Estes documentos ${doGrupo} têm possíveis divergências. Assinar mesmo assim?`
    return perguntar(titulo, linhas, 'Não, corrigir antes')
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { janelaAssinar: { perguntar, lerParaAssinar, perguntarDivergencias } })
})(globalThis)
