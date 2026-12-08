// v0.54.1 (spec nota-imagem, etapa 4, D3, D7): roda na aba da Consulta Pública da NFS-e Nacional (injetado a cada carregamento).
// Formulário: escreve a chave e pede à pessoa para resolver o desafio (hCaptcha) e clicar em "Consultar". Resultado: lê a nota e
// entrega. A extensão não resolve o desafio nem clica por conta própria.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('NFS-e Nacional')
  const { chave } = globalThis.extensaoIftoAviso || {}
  const texto = ExtensaoIFTO.ajudas.textoDoHtml(document.documentElement.outerHTML)
  const nota = ExtensaoIFTO.portalNfe.lerNfse(texto)
  const aviso = (mensagem, destaque) => { ExtensaoIFTO.avisoDoSite.criar({ nome: 'portal-nfse', tipoParar: 'portalCancelar', titulo: 'Conferência da nota', destaque }).textContent = mensagem }

  if (nota) {
    log('resultado lido: NFS-e', nota.numero, '- situação', nota.situacao || '(não lida)')
    if (nota.chave !== chave) { log.erro('o resultado é de outra chave; ignorado'); return }
    ExtensaoIFTO.recadoFundo.avisar({ tipo: 'portalLido', portal: nota })
    return
  }
  const falha = ExtensaoIFTO.portalNfe.falhaDaNfse(texto)
  if (falha) {
    log.erro('o site avisou:', falha)
    ExtensaoIFTO.recadoFundo.avisar({ tipo: 'portalFalhou', motivo: falha })
    return
  }
  const campo = document.querySelector('#ChaveAcesso')
  if (!campo || !chave) { log('página sem o campo da chave: esperando'); return }
  if (!campo.value) {
    campo.value = chave
    campo.dispatchEvent(new Event('input', { bubbles: true }))
    campo.dispatchEvent(new Event('change', { bubbles: true }))
  }
  log('chave no campo; esperando a pessoa resolver o desafio e consultar')
  aviso('Resolva o desafio do site e clique em "Consultar". A extensão lê a nota sozinha.', true)
})()
