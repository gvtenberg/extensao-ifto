// v0.61.0 (spec melhorias-pequenas-sei, etapa 6): o que o SEI devolveu é mesmo o arquivo do documento? e com que
// extensão ele vai para a pasta. Regras puras: rodam no navegador e no Node.
(function (raiz) {
  const doNode = typeof module !== 'undefined' && module.exports
  const regrasDoHtml = doNode ? require('./documento-html.js') : raiz.ExtensaoIFTO.documentoHtml
  const LIMITE = 40 * 1024 * 1024
  const DO_TIPO = {
    'application/pdf': 'pdf', 'application/zip': 'zip', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'text/plain': 'txt', 'text/csv': 'csv', 'text/xml': 'xml', 'application/xml': 'xml', 'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx', 'application/vnd.ms-excel': 'xls', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
    'application/vnd.oasis.opendocument.text': 'odt', 'application/vnd.oasis.opendocument.spreadsheet': 'ods'
  }
  // Primeiros bytes de PDF, ZIP (também os do Office novo), PNG, JPEG, GIF e Office antigo.
  const ASSINATURAS = [['pdf', '%PDF'], ['zip', 'PK\x03\x04'], ['png', '\x89PNG'], ['jpg', '\xFF\xD8\xFF'], ['gif', 'GIF8'], ['doc', '\xD0\xCF\x11\xE0']]
  const assinatura = bytes => (ASSINATURAS.find(([, inicio]) => [...inicio].every((letra, i) => bytes[i] === letra.charCodeAt(0))) || [])[0] || ''

  // Nome do arquivo no Content-Disposition; '' se não houver.
  function nomeDaResposta (disposicao) {
    const texto = String(disposicao || '')
    const codificado = /filename\*\s*=\s*[\w-]+''([^;]+)/i.exec(texto)
    if (codificado) { try { return decodeURIComponent(codificado[1].trim()) } catch (erro) { /* usa o nome simples */ } }
    return ((/filename\s*=\s*"([^"]*)"/i.exec(texto) || /filename\s*=\s*([^;]+)/i.exec(texto) || [])[1] || '').trim()
  }

  // Extensão de um arquivo externo: do nome que o SEI mandou; sem ele, do tipo; desconhecido, nenhuma.
  function extensaoDe (disposicao, tipo) {
    const doNome = (/\.([a-z0-9]{1,6})$/i.exec(nomeDaResposta(disposicao)) || [])[1]
    return (doNome || DO_TIPO[String(tipo || '').split(';')[0].trim().toLowerCase()] || '').toLowerCase()
  }

  // Resposta do SEI para o arquivo de um documento externo. Lança o motivo (erro.pararTudo: a sessão terminou).
  function conferirExterno ({ bytes, disposicao, tipo, endereco }) {
    const conhecido = assinatura(bytes)
    const anexo = /^\s*attachment\b/i.test(disposicao || '')
    if (!anexo && !conhecido) {
      const inicio = String.fromCharCode(...bytes.slice(0, 20000))
      if (regrasDoHtml.sessaoTerminou(inicio, endereco)) throw Object.assign(new Error('A sessão do SEI terminou.'), { pararTudo: true })
      throw new Error('O SEI não devolveu o arquivo deste documento.')
    }
    if (bytes.length > LIMITE) throw new Error('O arquivo tem mais de 40 MB.')
    return { extensao: extensaoDe(disposicao, tipo) || conhecido, tipo: String(tipo || '').split(';')[0].trim() || 'application/octet-stream' }
  }

  const api = { LIMITE, nomeDaResposta, extensaoDe, conferirExterno }
  if (doNode) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { arquivoBaixado: api })
})(globalThis)
