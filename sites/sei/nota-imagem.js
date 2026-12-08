// v0.54.0 (spec nota-imagem, etapa 2, D10): uma leitura por nota. A nota que é só imagem tem a chave de acesso lida do
// código de barras ou QR (sites/sei/chave-imagem.js); o resultado (só dados, nunca o PDF) fica na memória da página e em
// storage.session pelo número do documento no SEI, e vale para o IC, a conferência com o ateste e o CNPJ.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO = globalThis.ExtensaoIFTO || {}
  const navegador = globalThis.browser || globalThis.chrome
  const log = ExtensaoIFTO.registro.criar('nota em imagem')
  const CHAVE_SESSAO = 'notaImagem'
  const naPagina = new Map()

  const ehNota = doc => /\b(nota|fatura|NFS?-?e?|DANFE)\b/i.test(String((doc && doc.rotulo) || ''))
  const numeroDoDocumento = doc => String((doc && (doc.sei || doc.id)) || '')

  async function guardado (id) {
    if (naPagina.has(id)) return naPagina.get(id)
    try {
      const { [CHAVE_SESSAO]: todos = {} } = await navegador.storage.session.get(CHAVE_SESSAO)
      if (todos[id]) naPagina.set(id, todos[id])
      return todos[id]
    } catch (erro) { return undefined }
  }
  async function guardar (id, achado) {
    naPagina.set(id, achado)
    try {
      const { [CHAVE_SESSAO]: todos = {} } = await navegador.storage.session.get(CHAVE_SESSAO)
      await navegador.storage.session.set({ [CHAVE_SESSAO]: { ...todos, [id]: achado } })
    } catch (erro) { /* sem storage.session: vale só enquanto a página está aberta */ }
  }

  // leitura: { texto, itens, bytes? } (bytes só vêm quando o PDF não tem texto). Devolve a leitura com `chaveDaImagem`
  // (campos da chave: chaveNota.camposDaChave) ou null quando não há chave; os bytes saem (só dados ficam guardados).
  async function completar (leitura, doc, { ocr = false } = {}) {
    if (!leitura || String(leitura.texto || '').trim() || !leitura.bytes || !ehNota(doc)) return leitura
    const { bytes, ...resto } = leitura
    const id = numeroDoDocumento(doc)
    let achado = await guardado(id)
    // v0.54.2: chave não achada sem OCR e agora com OCR ligado: tenta de novo (o OCR é o plano B do código de barras).
    if (achado === undefined || (!achado.chave && ocr && !achado.ocr)) {
      const lido = await ExtensaoIFTO.chaveImagem.lerChave(bytes, { ocr })
      achado = lido ? { chave: lido.chave, origem: lido.origem, texto: lido.textoOcr || '', ocr } : { chave: '', ocr }
      await guardar(id, achado)
    } else log('nota', id, 'já lida antes: chave', achado.chave ? 'guardada' : 'não achada')
    // v0.54.3 (etapa 5, D1 passo 4, D6, D8): sem chave e com OCR, o texto lido da imagem faz as vezes do texto do PDF (`doOcr`: aviso amarelo).
    const doOcr = !achado.chave && Boolean(achado.texto && achado.texto.trim())
    if (doOcr) log('nota', id, 'sem chave: uso o texto lido pelo OCR (', achado.texto.length, 'letras)')
    return { ...resto, chaveDaImagem: achado.chave ? ExtensaoIFTO.chaveNota.camposDaChave(achado.chave) : null, ...(doOcr ? { texto: achado.texto, doOcr: true } : {}) }
  }

  // v0.54.0 (spec nota-imagem, etapa 3, D3, D10): a NF-e conferida no Portal da NF-e. Devolve { portal } (nota lida),
  // { semPermissao }, { falhou } ou { cancelado } (a pessoa fechou a aba ou o aviso: para o fluxo). Só a leitura boa fica guardada.
  async function conferirNoPortal (doc, chave) {
    const id = 'portal:' + numeroDoDocumento(doc)
    const antes = await guardado(id)
    if (antes && antes.portal && antes.portal.chave === chave) { log('nota', numeroDoDocumento(doc), 'já conferida no Portal: uso a leitura guardada'); return antes }
    let resposta
    try { resposta = await ExtensaoIFTO.recadoFundo.pedir({ tipo: 'portalConferir', chave }) } catch (erro) { resposta = { falhou: (erro && erro.message) || 'A extensão não respondeu.' } }
    if (!resposta) resposta = { falhou: 'A extensão não respondeu.' }
    if (resposta.portal) await guardar(id, { portal: resposta.portal })
    log('nota', numeroDoDocumento(doc), 'no Portal da NF-e:', resposta.portal ? 'lida' : resposta.semPermissao ? 'sem permissão' : resposta.cancelado ? 'cancelada pela pessoa' : resposta.falhou)
    return resposta
  }
  // O que o Portal deu para uma nota já conferida (o IC usa os dados do Portal, D4), sem abrir o site de novo.
  async function portalGuardado (doc) {
    const achado = await guardado('portal:' + numeroDoDocumento(doc))
    return achado && achado.portal ? achado.portal : null
  }

  ExtensaoIFTO.notaImagem = { completar, ehNota, conferirNoPortal, portalGuardado }
})()
