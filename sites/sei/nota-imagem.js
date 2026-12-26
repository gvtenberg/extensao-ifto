// v0.54.0 (spec nota-imagem, etapa 2, D10): uma leitura por nota. A nota que é só imagem tem a chave de acesso lida do
// código de barras ou QR (sites/sei/chave-imagem.js); o resultado (só dados, nunca o PDF) fica na memória da página pelo
// número do documento no SEI, e vale para o IC, a conferência com o ateste, o CNPJ e a Folha de Encaminhamento.
// v0.60.18: a chave e os dados do site oficial ficam também em storage.local por até 24 h ou até a Folha ser feita
// (fundo/folha.js). Antes era storage.session, que não existe na página do SEI: recarregar perdia a leitura.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO = globalThis.ExtensaoIFTO || {}
  const navegador = globalThis.browser || globalThis.chrome
  const log = ExtensaoIFTO.registro.criar('nota em imagem')
  const regrasDasLeituras = ExtensaoIFTO.leiturasRegras
  const naPagina = new Map()
  const semResposta = new Map() // v0.64.0: 'nfe' ou 'nfse' -> a resposta de quando o site falhou, neste fluxo
  const pdfsDoSite = new Map() // v0.54.5: PDF oficial (DANFSe ou meudanfe) em base64, só na memória
  const pdfsDaPagina = new Map() // v0.54.5: bytes da nota em imagem, só na memória da página (D10: o PDF nunca vai para o storage)

  const ehNota = doc => /\b(nota|fatura|boleto|NFS?-?e?|DANFE)\b/i.test(String((doc && doc.rotulo) || ''))
  const idDoDocumento = regrasDasLeituras.idDoDocumento
  // v0.64.0 (spec dados-da-nota): o que se lê da nota em imagem fica no mesmo lugar das outras leituras.
  const chaveDaImagem = id => regrasDasLeituras.chaveDe('imagem', id)
  const chaveDoPortal = id => regrasDasLeituras.chaveDe('portal', id)
  const chaveDoOcr = id => regrasDasLeituras.chaveDe('ocr', id)

  // v0.64.0 (D2): o site oficial vale por 24 h: a memória da página não guarda a data, então não serve para ele.
  const doSite = chave => chave.startsWith(chaveDoPortal(''))
  async function guardado (chave) {
    if (naPagina.has(chave) && !doSite(chave)) return naPagina.get(chave)
    const lida = await ExtensaoIFTO.leituras.guardado(chave)
    if (lida) naPagina.set(chave, lida)
    return lida || undefined
  }
  async function guardar (chave, achado) {
    naPagina.set(chave, achado)
    // O texto do OCR (pode ter nomes e endereços) e a chave não achada valem só enquanto a página está aberta.
    const { texto, ...dados } = achado
    if (dados.chave || dados.portal) await ExtensaoIFTO.leituras.gravar(chave, dados)
  }
  ExtensaoIFTO.leituras.aoEsquecer(ids => {
    for (const chave of [...naPagina.keys()]) if (ids.has(regrasDasLeituras.idDaChave(chave))) naPagina.delete(chave)
  })

  // leitura: { texto, itens, bytes? } (bytes só vêm quando o PDF não tem texto). Devolve a leitura com `chaveDaImagem`
  // (campos da chave: chaveNota.camposDaChave) ou null quando não há chave; os bytes saem (só dados ficam guardados).
  async function completar (leitura, doc, { ocr = false } = {}) {
    if (!leitura || String(leitura.texto || '').trim() || !leitura.bytes || !ehNota(doc)) return leitura
    const { bytes, ...resto } = leitura
    resto.somenteImagem = true // v0.54.5: PDF sem texto
    const id = idDoDocumento(doc)
    pdfsDaPagina.set(id, bytes)
    let achado = await guardado(chaveDaImagem(id))
    // v0.54.2: chave não achada sem OCR e agora com OCR ligado: tenta de novo (o OCR é o plano B do código de barras).
    if (achado === undefined || (!achado.chave && ocr && !achado.ocr)) {
      const lido = await ExtensaoIFTO.chaveImagem.lerChave(bytes, { ocr })
      achado = lido ? { chave: lido.chave, origem: lido.origem, texto: lido.textoOcr || '', ocr } : { chave: '', ocr }
      await guardar(chaveDaImagem(id), achado)
    } else log('nota', id, 'já lida antes: chave', achado.chave ? 'guardada' : 'não achada')
    // v0.54.3 (etapa 5, D1 passo 4, D6, D8): sem chave e com OCR, o texto lido da imagem faz as vezes do texto do PDF (`doOcr`: aviso amarelo).
    const doOcr = !achado.chave && Boolean(achado.texto && achado.texto.trim())
    if (doOcr) log('nota', id, 'sem chave: uso o texto lido pelo OCR (', achado.texto.length, 'letras)')
    return { ...resto, chaveDaImagem: achado.chave ? ExtensaoIFTO.chaveNota.camposDaChave(achado.chave) : null, ...(doOcr ? { texto: achado.texto, doOcr: true } : {}) }
  }

  // v0.54.0 (spec nota-imagem, etapa 3, D3, D10): a NF-e conferida no Portal da NF-e. Devolve { portal } (nota lida),
  // { semPermissao }, { falhou } (com pulado: "Seguir sem conferir") ou { cancelado } (a pessoa fechou a aba ou o aviso: para o fluxo). Só a leitura boa fica guardada.
  // v0.64.0 (D16): o site que falhou não é tentado de novo no mesmo fluxo; `novo` ("Conferir novamente") pergunta outra vez.
  async function conferirNotaNoPortal (doc, chave, { novo = false } = {}) {
    const id = chaveDoPortal(idDoDocumento(doc))
    const site = ExtensaoIFTO.portalNfe.ehNfse(chave) ? 'nfse' : 'nfe'
    if (novo) semResposta.delete(site)
    else {
      const antes = await guardado(id)
      if (antes && antes.portal && antes.portal.chave === chave) { log('nota', idDoDocumento(doc), 'já conferida no Portal: uso a leitura guardada'); return antes }
      if (semResposta.has(site)) { log('nota', idDoDocumento(doc), 'o site não respondeu há pouco: não abro de novo'); return semResposta.get(site) }
    }
    let resposta
    try { resposta = await ExtensaoIFTO.siteDaNota.conferir(chave) } catch (erro) { resposta = { falhou: (erro && erro.message) || 'A extensão não respondeu.' } }
    if (!resposta) resposta = { falhou: 'A extensão não respondeu.' }
    // D10: o PDF do site fica só na memória da página; o que vai para o storage são os dados.
    if (resposta.portal) {
      const { pdfBase64, ...dados } = resposta.portal
      if (pdfBase64) pdfsDoSite.set(idDoDocumento(doc), pdfBase64)
      await guardar(id, { portal: dados })
    }
    // v0.66.2: "Seguir sem conferir" vale só para esta nota; a próxima pergunta ao site.
    if (resposta.falhou && !resposta.pulado) semResposta.set(site, resposta)
    log('nota', idDoDocumento(doc), 'no Portal da NF-e:', resposta.portal ? 'lida' : resposta.semPermissao ? 'sem permissão' : resposta.cancelado ? 'cancelada pela pessoa' : resposta.falhou)
    return resposta
  }
  const novoFluxo = () => semResposta.clear()
  // O que o Portal deu para uma nota já conferida (o IC usa os dados do Portal, D4), sem abrir o site de novo.
  async function portalGuardado (doc) {
    const achado = await guardado(chaveDoPortal(idDoDocumento(doc)))
    return achado && achado.portal ? achado.portal : null
  }

  // v0.54.5 (etapa 5, D1 passo 4): a nota tem chave mas o site oficial falhou: o texto da imagem vem do OCR (uma vez por nota).
  // Devolve o texto das palavras seguras ou '' (sem OCR, sem os bytes da nota ou nada lido).
  async function textoPeloOcr (doc) {
    const id = chaveDoOcr(idDoDocumento(doc))
    const antes = await guardado(id)
    if (antes) return antes.texto
    const bytes = pdfsDaPagina.get(idDoDocumento(doc))
    if (!bytes) return ''
    const texto = await ExtensaoIFTO.chaveImagem.lerTextoOcr(bytes)
    if (texto) await guardar(id, { texto })
    log('nota', idDoDocumento(doc), 'site oficial sem resposta: texto lido pelo OCR,', texto.length, 'letras')
    return texto
  }

  // v0.54.5 (D4): o PDF oficial para anexar no lugar do PDF do SEI, só quando o do SEI é imagem. '' se não há.
  const pdfDoSite = (doc, leitura) => (leitura && leitura.somenteImagem && pdfsDoSite.get(idDoDocumento(doc))) || ''

  ExtensaoIFTO.notaImagem = { pdfDoSite, textoPeloOcr, completar, ehNota, conferirNotaNoPortal, portalGuardado, novoFluxo }
})()
