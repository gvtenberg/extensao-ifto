// v0.54.4 (spec nota-imagem, etapa 4, D3, D7): roda na aba do meudanfe (plano B quando o Portal da NF-e falha). Escreve a chave no
// campo e pede à pessoa para resolver o desafio e clicar em BUSCAR. Quem lê o resultado é a parte de fundo (sonda a busca e baixa
// o XML); aqui a extensão não resolve o desafio nem clica por conta própria.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('meudanfe')
  const { chave } = globalThis.extensaoIftoAviso || {}
  const campo = document.querySelector('#searchTxt')
  if (!campo || !chave) { log('página sem o campo da chave: esperando'); return }
  if (!campo.value) {
    campo.value = chave
    campo.dispatchEvent(new Event('input', { bubbles: true }))
    campo.dispatchEvent(new Event('change', { bubbles: true }))
  }
  log('chave no campo; esperando a pessoa resolver o desafio e clicar em BUSCAR')
  ExtensaoIFTO.avisoDoSite.criarAviso({ nome: 'meudanfe', tipoParar: 'portalCancelar', titulo: 'Conferência da nota', destaque: true }).textContent = 'O Portal da NF-e não respondeu. Resolva o desafio deste site e clique em BUSCAR: a extensão lê a nota sozinha.'
})()
