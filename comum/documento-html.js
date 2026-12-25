// v0.61.0 (spec melhorias-pequenas-sei, etapa 3; D4, D5, D8): o documento feito no SEI vira um arquivo HTML que o
// SEI aceita como documento externo: sem <script> (o filtro do SEI recusa) e com os links para outros documentos
// trocados pelo "Link para Acesso Direto". Regras puras: rodam no navegador e no Node.
(function (raiz) {
  const doNode = typeof module !== 'undefined' && module.exports
  const ajudas = doNode ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const comentarios = doNode ? require('./documento-comentarios.js') : raiz.ExtensaoIFTO.documentoComentarios
  const ACESSO_DIRETO = 'https://sei.ifto.edu.br/sei/controlador.php?acao=procedimento_trabalhar'

  // A página de um documento feito no SEI: <body class="infra-doc">. Página de erro, de entrada e editor não têm.
  const ehPaginaDeDocumento = html => /<body\b[^>]*\bclass\s*=\s*["'][^"']*\binfra-doc\b/i.test(String(html || ''))
  const sessaoTerminou = (html, endereco) => /login\.php/i.test(String(endereco || '')) || /\b(?:name|id)\s*=\s*["']pwdSenha["']/i.test(String(html || ''))

  const nomeDoHtml = rotulo => (ajudas.limparNome(rotulo, { trocarPor: '-' }) || 'documento') + '.html'

  function semScripts (html) {
    const novo = comentarios.semBaloesDoSei(String(html || '')
      .replace(/<script\b[^>]*\/>/gi, '')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
      // o estilo dos balões de comentários fica num arquivo do SEI, que o arquivo baixado não tem.
      .replace(/<link\b[^>]*comentario[^>]*>/gi, ''))
    if (/<script\b/i.test(novo)) throw new Error('Não consegui limpar este documento.')
    // o arquivo é gravado em windows-1252, como o SEI.
    return novo.replace(/(<meta\b[^>]*charset\s*=\s*["']?)utf-8/gi, '$1windows-1252')
  }

  // idDoProcesso(id do protocolo do link, conteúdo do link) devolve o id do processo dele, ou '' se não se sabe (fica só o texto).
  function ligarLinks (html, idDoProcesso) {
    let ligados = 0
    let soTexto = 0
    const novo = String(html).replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (tudo, atributos, dentro) => {
      const href = (/\bhref\s*=\s*(["'])([\s\S]*?)\1/i.exec(atributos) || [])[2]
      if (!href || !/acao=protocolo_visualizar\b/.test(href)) return tudo
      const id = (/[?&;]id_protocolo=(\d+)/.exec(href) || [])[1]
      const processo = id ? idDoProcesso(id, dentro) : ''
      if (!processo) { soTexto++; return dentro }
      ligados++
      const endereco = `${ACESSO_DIRETO}&amp;id_procedimento=${processo}${processo === id ? '' : '&amp;id_documento=' + id}`
      const semGuardado = atributos.replace(/\sdata-cke-saved-href\s*=\s*(["'])[\s\S]*?\1/i, '')
      return `<a${semGuardado.replace(/(\bhref\s*=\s*)(["'])[\s\S]*?\2/i, (_, antes) => `${antes}"${endereco}"`)}>${dentro}</a>`
    })
    return { html: novo, ligados, soTexto }
  }

  // Ids dos protocolos para os quais o documento tem link (para saber de que processo são).
  const protocolosLigados = html => [...new Set([...String(html).matchAll(/acao=protocolo_visualizar(?:&amp;|&)id_protocolo=(\d+)/g)].map(([, id]) => id))]

  // Devolve { html, ligados, soTexto, semTrecho, tags } (tags: o que ficou no arquivo, para o console).
  function limparDocumento (pagina, idDoProcesso, itens = []) {
    const ligado = ligarLinks(semScripts(pagina), idDoProcesso)
    const { ligados, soTexto } = ligado
    const { html, semTrecho } = comentarios.porComentarios(ligado.html, itens)
    const tags = [...new Set([...html.matchAll(/<([a-z][a-z0-9]*)\b/gi)].map(([, tag]) => tag.toLowerCase()))].sort()
    return { html, ligados, soTexto, semTrecho, tags }
  }

  const api = { ehPaginaDeDocumento, sessaoTerminou, nomeDoHtml, semScripts, ligarLinks, protocolosLigados, limparDocumento }
  if (doNode) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { documentoHtml: api })
})(globalThis)
