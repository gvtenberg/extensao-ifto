// v0.56.3: regras da janela "Enviar Documento por Correio Eletrônico" do SEI, sem depender da página.
(function (raiz) {
  // Texto que o SEI entende como lista: "a@x; b@x; c@x".
  function listaParaCopiar (emails) {
    return emails.join('; ')
  }

  // O campo "Remetente" só tem a opção vazia ("null") quando a unidade não tem e-mail cadastrado.
  function unidadeSemEmail (valoresDasOpcoes) {
    return !valoresDasOpcoes.some(valor => valor && valor !== 'null')
  }

  // v0.56.3: endereço da janela "Enviar Correspondência Eletrônica", escrito pelo SEI na página da árvore
  // (linkProcedimentoEnviarEmail ou linkDocumentoEnviarEmail). acao: 'procedimento_enviar_email' ou 'documento_enviar_email'. Vazio se a página não tem.
  function linkDoEmail (html, acao) {
    const achado = new RegExp(`controlador\\.php\\?acao=${acao}&[^"'\\s<>]*`).exec(String(html || ''))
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

  // v0.60.0: abre (só lê) a janela de e-mail pelo endereço e diz se a unidade não tem e-mail. pedir(endereco): devolve o HTML.
  const perguntarSemEmail = async (link, pedir) => semEmailNaPagina(await pedir(link))

  // v0.60.0 (spec certidoes-sicaf): o que a janela "Avisar a empresa" deixa para a janela de e-mail vale por pouco tempo.
  const LIMITE_DA_ENTREGA_MS = 2 * 60 * 1000
  const entregaVale = (entrega, agora) => Boolean(entrega) && agora - entrega.hora < LIMITE_DA_ENTREGA_MS

  // v0.62.0: modelos de e-mail (aviso de certidão vencida e envio de empenhos). "{campo}" vira o valor; campo que não
  // está em "valores" fica como está. A 1ª linha é o assunto.
  const LIMITE_DO_ASSUNTO = 250
  function preencherModelo (modelo, valores) {
    const texto = String(modelo || '').replace(/\{(\w+)\}/g, (inteiro, campo) => campo in valores ? valores[campo] : inteiro)
    const [assunto, ...resto] = texto.split('\n')
    return { assunto: assunto.trim().slice(0, LIMITE_DO_ASSUNTO), assuntoInteiro: assunto.trim(), texto: resto.join('\n').trim() }
  }
  // Assunto longo demais: corta o valor de um campo (o nome da empresa), nunca um número. v0.66.0 (de envio-empenho.js).
  function preencherCortando (modelo, valores, campo) {
    const montado = preencherModelo(modelo, valores)
    const sobra = montado.assuntoInteiro.length - LIMITE_DO_ASSUNTO
    if (sobra <= 0) return montado
    const valor = String(valores[campo])
    return preencherModelo(modelo, { ...valores, [campo]: valor.slice(0, Math.max(0, valor.length - sobra)).trim() })
  }
  const camposForaDaLista = (modelo, conhecidos) => [...new Set([...String(modelo || '').matchAll(/\{([^{}\s]+)\}/g)].map(achado => achado[1]))].filter(campo => !conhecidos.includes(campo))

  const api = { preencherModelo, preencherCortando, camposForaDaLista, LIMITE_DA_ENTREGA_MS, entregaVale, listaParaCopiar, unidadeSemEmail, linkDoEmail, semEmailNaPagina, perguntarSemEmail }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { enviarEmail: api })
})(globalThis)
