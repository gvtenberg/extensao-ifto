// v0.54.0 (spec nota-imagem, etapa 1): chave de acesso de uma nota que é só imagem (D1, passo 1): lê o código de barras
// do DANFE ou o QR do DANFSe na página 1 do PDF, com o pdf.js (que desenha a página) e o ZXing (bibliotecas/zxing).
// Roda onde o pdf.js roda: no Firefox, na parte de fundo (a página manda o PDF como texto, como em pdf-texto.js);
// no Chrome, dentro da página. A chave só vale se passar no dígito verificador (comum/chave-nota.js).
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO = globalThis.ExtensaoIFTO || {}
  const log = ExtensaoIFTO.registro.criar('chave da nota em imagem')
  const ESCALAS = [3, 4]

  function decodificar (cinza, largura, altura, formatos) {
    const Z = globalThis.ZXing
    const fonte = new Z.RGBLuminanceSource(cinza, largura, altura)
    for (const Binarizador of [Z.HybridBinarizer, Z.GlobalHistogramBinarizer]) {
      try {
        const dicas = new Map([[Z.DecodeHintType.TRY_HARDER, true], [Z.DecodeHintType.POSSIBLE_FORMATS, formatos]])
        const leitor = new Z.MultiFormatReader()
        leitor.setHints(dicas)
        return leitor.decode(new Z.BinaryBitmap(new Binarizador(fonte))).getText()
      } catch (erro) { /* nada nesta imagem: tenta o outro binarizador */ }
    }
    return ''
  }

  async function desenharPagina (pagina, escala) {
    const vista = pagina.getViewport({ scale: escala })
    const tela = document.createElement('canvas')
    tela.width = Math.ceil(vista.width)
    tela.height = Math.ceil(vista.height)
    const contexto = tela.getContext('2d', { willReadFrequently: true })
    contexto.fillStyle = '#fff'
    contexto.fillRect(0, 0, tela.width, tela.height)
    await pagina.render({ canvasContext: contexto, viewport: vista }).promise
    const pixels = contexto.getImageData(0, 0, tela.width, tela.height).data
    const cinza = new Uint8ClampedArray(tela.width * tela.height)
    for (let i = 0; i < cinza.length; i++) cinza[i] = (pixels[i * 4] * 299 + pixels[i * 4 + 1] * 587 + pixels[i * 4 + 2] * 114) / 1000
    return { cinza, largura: tela.width, altura: tela.height, tela }
  }

  // v0.54.2 (etapa 5, D1 passo 2): sem código de barras nem QR, o OCR lê a página e a chave impressa só vale se passar no
  // dígito verificador. Só onde o OCR existe (Firefox, parte de fundo) e com a opção ligada.
  // v0.54.5: no Chrome a página lê o PDF e manda a imagem (PNG) ao fundo, que usa a página escondida do OCR.
  const ocrDaPagina = { lerTexto: tela => ExtensaoIFTO.recadoFundo.pedir({ tipo: 'ocrImagem', base64: tela.toDataURL('image/png').split(',')[1] }) }
  const temOcr = () => Boolean(ExtensaoIFTO.ocrNota || (ExtensaoIFTO.pdfTexto && !ExtensaoIFTO.pdfTexto.viaFundo && ExtensaoIFTO.recadoFundo))
  async function lerPeloOcr (pagina) {
    const { tela } = await desenharPagina(pagina, 3)
    const { texto, confiavel } = await (ExtensaoIFTO.ocrNota || ocrDaPagina).lerTexto(tela)
    const chave = ExtensaoIFTO.chaveNota.chaveNoTexto(texto)
    log(chave ? 'chave lida pelo OCR (' + chave.length + ' números)' : 'o OCR não achou uma chave válida: o texto lido segue para os dados da nota')
    // v0.54.3 (etapa 5, D1 passo 4, D6): sem chave, o texto das palavras seguras é o que a nota tem (textoOcr).
    return chave ? { chave, origem: 'ocr', escala: 3, textoOcr: '' } : { chave: '', origem: '', escala: 3, textoOcr: confiavel }
  }

  // Lê a página 1 e devolve { chave, origem: 'qr' | 'barras' | 'ocr', escala } ou null.
  async function lerLocal (bytes, { ocr = false } = {}) {
    const { chaveNota, codigoBarras } = ExtensaoIFTO
    if (!globalThis.ZXing) { log.erro('o leitor de código de barras não foi carregado'); return null }
    const pdfjs = await ExtensaoIFTO.pdfTexto.carregar()
    const dados = bytes instanceof Uint8Array ? bytes.slice() : new Uint8Array(bytes.slice(0))
    const tarefa = pdfjs.getDocument({ data: dados, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, stopAtErrors: false })
    const Z = globalThis.ZXing
    try {
      const pagina = await (await tarefa.promise).getPage(1)
      for (const escala of ESCALAS) {
        const { cinza, largura, altura } = await desenharPagina(pagina, escala)
        // 1) a página inteira e pedaços dela (acha o QR do DANFSe); 2) só as faixas com barras (DANFE, sem a moldura da nota)
        const formatos = [Z.BarcodeFormat.QR_CODE, Z.BarcodeFormat.CODE_128]
        const doQr = chaveNota.chaveNoTexto(decodificar(cinza, largura, altura, formatos))
        if (doQr) return { chave: doQr, origem: 'qr', escala }
        for (const pedaco of codigoBarras.REGIOES_DO_QR) {
          const parte = codigoBarras.regiao(cinza, largura, altura, pedaco)
          const chave = chaveNota.chaveNoTexto(decodificar(parte.cinza, parte.largura, parte.altura, formatos))
          if (chave) return { chave, origem: 'qr', escala }
        }
        const faixas = codigoBarras.acharBarras(cinza, largura, altura)
        for (const faixa of faixas) {
          const recorte = codigoBarras.recortar(cinza, largura, faixa)
          const chave = chaveNota.chaveNoTexto(decodificar(recorte.cinza, recorte.largura, recorte.altura, [Z.BarcodeFormat.CODE_128]))
          if (chave) return { chave, origem: 'barras', escala }
        }
        log('escala', escala, ': sem chave;', faixas.length, 'faixa(s) com barras')
      }
      if (ocr && temOcr()) return await lerPeloOcr(pagina).catch(erro => { log.erro('OCR falhou:', erro && erro.message); return null })
      return null
    } finally {
      tarefa.destroy().catch(() => {})
    }
  }

  // v0.54.5 (etapa 5, D1 passo 4): texto da página 1 pelo OCR (só as palavras seguras), para a nota que tem chave mas cujo site
  // oficial falhou. Roda onde o pdf.js roda (Firefox: fundo; Chrome: página, que manda a imagem ao fundo).
  async function lerTextoLocal (bytes) {
    if (!temOcr()) return ''
    const pdfjs = await ExtensaoIFTO.pdfTexto.carregar()
    const dados = bytes instanceof Uint8Array ? bytes.slice() : new Uint8Array(bytes.slice(0))
    const tarefa = pdfjs.getDocument({ data: dados, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, stopAtErrors: false })
    try {
      const { tela } = await desenharPagina(await (await tarefa.promise).getPage(1), 3)
      return (await (ExtensaoIFTO.ocrNota || ocrDaPagina).lerTexto(tela)).confiavel || ''
    } finally {
      tarefa.destroy().catch(() => {})
    }
  }
  // Nunca falha: sem OCR ou com erro devolve ''.
  async function lerTextoOcr (bytes) {
    try {
      const resposta = ExtensaoIFTO.pdfTexto.viaFundo
        ? await ExtensaoIFTO.recadoFundo.pedir({ tipo: 'lerTextoImagem', base64: ExtensaoIFTO.sicaf.paraBase64(bytes) })
        : { texto: await lerTextoLocal(bytes) }
      if (resposta && resposta.erro) throw new Error(resposta.erro)
      log('texto lido pelo OCR:', ((resposta && resposta.texto) || '').length, 'letras')
      return (resposta && resposta.texto) || ''
    } catch (erro) {
      log.erro('não consegui ler o texto da imagem:', erro && erro.message)
      return ''
    }
  }

  // bytes: ArrayBuffer ou Uint8Array do PDF. Nunca falha: sem chave devolve null (a nota segue para o OCR, etapa 5).
  async function lerChave (bytes, { ocr = false } = {}) {
    try {
      const resposta = ExtensaoIFTO.pdfTexto.viaFundo
        ? await ExtensaoIFTO.recadoFundo.pedir({ tipo: 'lerChaveImagem', base64: ExtensaoIFTO.sicaf.paraBase64(bytes), ocr })
        : { chave: await lerLocal(bytes, { ocr }) }
      if (resposta && resposta.erro) throw new Error(resposta.erro)
      const achado = resposta && resposta.chave
      log(achado && achado.chave ? 'chave lida ' + ({ qr: 'do QR', ocr: 'pelo OCR' }[achado.origem] || 'do código de barras') + ' (' + achado.chave.length + ' números)' : 'nenhuma chave no código de barras ou QR')
      return achado || null
    } catch (erro) {
      log.erro('não consegui ler o código de barras:', erro && erro.message)
      return null
    }
  }

  ExtensaoIFTO.chaveImagem = { lerChave, lerLocal, lerTextoOcr, lerTextoLocal }
})()
