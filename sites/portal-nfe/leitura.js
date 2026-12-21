// v0.54.0 (spec nota-imagem, etapa 3): roda na aba do Portal da NF-e (injetado pela extensão a cada carregamento).
// Formulário: escreve a chave e pede à pessoa para resolver o desafio e clicar em "Continuar". Resultado: lê a nota e entrega.
// Site com erro: avisa a falha. A extensão não resolve o desafio nem clica por conta própria.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('Portal da NF-e')
  const { chave } = globalThis.extensaoIftoAviso || {}
  const texto = ExtensaoIFTO.ajudas.textoDoHtml(document.documentElement.outerHTML)
  const portal = ExtensaoIFTO.portalNfe.lerPortal(texto)
  const aviso = (mensagem, destaque) => { ExtensaoIFTO.avisoDoSite.criarAviso({ nome: 'portal-nfe', tipoParar: 'portalCancelar', titulo: 'Conferência da nota', destaque }).textContent = mensagem }

  if (portal) {
    log('resultado lido: NF-e', portal.numero, '- situação', portal.situacao || '(não lida)', '- eventos de carta:', portal.cartas.length)
    if (portal.chave !== chave) { log.erro('o resultado é de outra chave; ignorado'); return }
    ExtensaoIFTO.recadoFundo.avisar({ tipo: 'portalLido', portal })
    return
  }
  const falha = ExtensaoIFTO.portalNfe.falhaDoPortal(texto)
  if (falha) {
    log.erro('o site avisou:', falha)
    ExtensaoIFTO.recadoFundo.avisar({ tipo: 'portalFalhou', motivo: falha })
    return
  }
  const campo = document.querySelector('input[name$="txtChaveAcessoResumo"]')
  if (!campo || !chave) { log('página sem o campo da chave: esperando'); return }
  campo.value = chave
  campo.dispatchEvent(new Event('input', { bubbles: true }))
  campo.dispatchEvent(new Event('change', { bubbles: true }))
  log('chave escrita no campo; esperando a pessoa resolver o desafio e clicar em "Continuar"')
  aviso('Resolva o desafio do site e clique em "Continuar". A extensão lê a nota sozinha.', true)
})()
