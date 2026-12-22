// v0.54.0 (spec nota-imagem, etapa 3): roda na aba do Portal da NF-e (injetado pela extensão a cada carregamento).
// Formulário: escreve a chave e pede à pessoa para resolver o desafio e clicar em "Continuar". Resultado: lê a nota e entrega.
// Site com erro: avisa a falha. A extensão não resolve o desafio nem clica por conta própria.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  ExtensaoIFTO.portalNfePagina.rodarNaPagina({
    nomeDoLog: 'Portal da NF-e',
    nomeDoAviso: 'portal-nfe',
    seletorCampo: 'input[name$="txtChaveAcessoResumo"]',
    lerResultado: ExtensaoIFTO.portalNfe.lerPortal,
    lerFalha: ExtensaoIFTO.portalNfe.falhaDoPortal,
    logResultado: (portal, log) => log('resultado lido: NF-e', portal.numero, '- situação', portal.situacao || '(não lida)', '- eventos de carta:', portal.cartas.length),
    aoLer: portal => ExtensaoIFTO.recadoFundo.avisar({ tipo: 'portalLido', portal }),
    logCampo: 'chave escrita no campo; esperando a pessoa resolver o desafio e clicar em "Continuar"',
    textoDoAviso: 'Resolva o desafio do site e clique em "Continuar". A extensão lê a nota sozinha.'
  })
})()
