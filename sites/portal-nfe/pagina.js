// v0.57.2 (spec limpeza-codigo-repetido, etapa 6): o passo comum das 3 páginas de conferência da nota (Portal da NF-e,
// NFS-e Nacional e meudanfe), injetadas a cada carregamento: lê o resultado ou a falha do site e, se a página é o formulário,
// escreve a chave e avisa a pessoa. A extensão não resolve o desafio nem clica por conta própria.
(function (raiz) {
  const ExtensaoIFTO = raiz.ExtensaoIFTO

  // nomeDoLog: assunto das linhas do console. nomeDoAviso: nome da caixa de aviso. seletorCampo: onde vai a chave. soSeVazio: não escreve por cima do que já está.
  // lerResultado(texto) e lerFalha(texto): opcionais (o meudanfe é lido pelo fundo). logResultado(lido, log) e aoLer(lido, log): o que fazer com o resultado.
  // logCampo e textoDoAviso: o que fica no console e o que a pessoa lê quando a chave foi escrita.
  function rodarNaPagina ({ nomeDoLog, nomeDoAviso, seletorCampo, soSeVazio = false, lerResultado, lerFalha, logResultado, aoLer, logCampo, textoDoAviso }) {
    const log = ExtensaoIFTO.registro.criar(nomeDoLog)
    // janela: título e texto da janela pequena (D13). semAviso: o site está num quadro, e o texto fica na janela do SEI.
    const { chave, janela, semAviso } = raiz.extensaoIftoAviso || {}
    if (lerResultado || lerFalha) {
      const texto = ExtensaoIFTO.ajudas.textoDoHtml(document.documentElement.outerHTML)
      const lido = lerResultado && lerResultado(texto)
      if (lido) {
        logResultado(lido, log)
        if (lido.chave !== chave) { log.erro('o resultado é de outra chave; ignorado'); return }
        aoLer(lido, log)
        return
      }
      const falha = lerFalha && lerFalha(texto)
      if (falha) {
        log.erro('o site avisou:', falha)
        ExtensaoIFTO.recadoFundo.avisar({ tipo: 'portalFalhou', motivo: falha })
        return
      }
    }
    const campo = document.querySelector(seletorCampo)
    if (!campo || !chave) { log('página sem o campo da chave: esperando'); return }
    if (!soSeVazio || !campo.value) ExtensaoIFTO.ajudas.escreverNoCampo(campo, chave)
    log(logCampo)
    // v0.66.2: a pessoa vai resolver o desafio: o limite de tempo para aqui (fundo/busca-nota.js).
    ExtensaoIFTO.recadoFundo.avisar({ tipo: 'portalEsperando' })
    if (semAviso) return
    const seguir = ExtensaoIFTO.ajudas.criarElemento('button', { type: 'button', className: 'acao', textContent: 'Seguir sem conferir', onclick: () => { seguir.disabled = true; ExtensaoIFTO.recadoFundo.avisar({ tipo: 'portalPular' }) } })
    ExtensaoIFTO.avisoDoSite.criarAviso({ nome: nomeDoAviso, tipoParar: 'portalCancelar', titulo: janela ? janela.titulo : 'Conferência da nota', destaque: true, botao: seguir }).textContent = janela ? janela.texto : textoDoAviso
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { portalNfePagina: { rodarNaPagina } })
})(globalThis)
