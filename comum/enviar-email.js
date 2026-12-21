// v0.56.3: regras da janela "Enviar Documento por Correio Eletrônico" do SEI, sem depender da página.
(function (raiz) {
  const { extrairEmails } = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas

  // Texto que o SEI entende como lista: "a@x; b@x; c@x".
  function listaParaCopiar (emails) {
    return emails.join('; ')
  }

  // O campo "Remetente" só tem a opção vazia ("null") quando a unidade não tem e-mail cadastrado.
  function unidadeSemEmail (valoresDasOpcoes) {
    return !valoresDasOpcoes.some(valor => valor && valor !== 'null')
  }

  // v0.56.3: endereço da janela "Enviar Correspondência Eletrônica" do processo, escrito pelo SEI na página da árvore
  // (linkProcedimentoEnviarEmail). Vazio se a página não tem.
  function linkDoEmailDoProcesso (html) {
    const achado = /controlador\.php\?acao=procedimento_enviar_email&[^"'\s<>]*/.exec(String(html || ''))
    return achado ? achado[0].replace(/&amp;/g, '&') : ''
  }

  // Lê a janela de e-mail do SEI: true se o campo Remetente não tem nenhum endereço, false se tem, null se a página
  // não é a janela (erro, sessão vencida): nesse caso nada é escondido.
  function semEmailNaPagina (html) {
    const campo = /<select\b[^>]*\bid="selDe"[^>]*>([\s\S]*?)<\/select>/i.exec(String(html || ''))
    if (!campo) return null
    const valores = [...campo[1].matchAll(/<option\b[^>]*\bvalue="([^"]*)"/gi)].map(achado => achado[1])
    return unidadeSemEmail(valores)
  }

  const api = { listaParaCopiar, unidadeSemEmail, linkDoEmailDoProcesso, semEmailNaPagina }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { enviarEmail: api })
})(globalThis)
