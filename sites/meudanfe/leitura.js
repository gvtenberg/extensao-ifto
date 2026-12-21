// v0.54.4 (spec nota-imagem, etapa 4, D3, D7): roda na aba do meudanfe (plano B quando o Portal da NF-e falha). Escreve a chave no
// campo e pede à pessoa para resolver o desafio e clicar em BUSCAR. Quem lê o resultado é a parte de fundo (sonda a busca e baixa
// o XML); aqui a extensão não resolve o desafio nem clica por conta própria.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  ExtensaoIFTO.portalNfePagina.rodarNaPagina({
    nomeDoLog: 'meudanfe',
    nomeDoAviso: 'meudanfe',
    seletorCampo: '#searchTxt',
    soSeVazio: true,
    logCampo: 'chave no campo; esperando a pessoa resolver o desafio e clicar em BUSCAR',
    textoDoAviso: 'O Portal da NF-e não respondeu. Resolva o desafio deste site e clique em BUSCAR: a extensão lê a nota sozinha.'
  })
})()
