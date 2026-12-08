// v0.54.2 (spec nota-imagem, etapa 5, D1, D12): OCR da página da nota (Tesseract.js, português), na parte de fundo do Firefox
// (a página do SEI bloqueia workers). A imagem nunca sai da extensão. Um trabalhador por leitura: nasce, lê e é encerrado
// (a memória do WASM é grande). Uma leitura por vez.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO = globalThis.ExtensaoIFTO || {}
  const navegador = globalThis.browser || globalThis.chrome
  const log = ExtensaoIFTO.registro.criar('OCR da nota')
  const PASTA = 'bibliotecas/tesseract'
  // D6: palavra que o OCR não leu com segurança fica de fora (em branco), nunca chutada. 60 de 100: "1894,5)" deu 37.
  const CONFIANCA_MINIMA = 60
  let fila = Promise.resolve()

  async function ler (imagem) {
    if (!globalThis.Tesseract) throw new Error('o leitor de texto (OCR) não foi carregado')
    const url = nome => navegador.runtime.getURL(`${PASTA}/${nome}`)
    const inicio = Date.now()
    const trabalhador = await globalThis.Tesseract.createWorker('por', 1, {
      workerPath: url('worker.min.js'), corePath: url('tesseract-core-simd-lstm.wasm.js'), langPath: url('').replace(/\/$/, ''), gzip: true,
      workerBlobURL: false, cacheMethod: 'none'
    })
    try {
      const { data } = await trabalhador.recognize(imagem)
      log('página lida em', Date.now() - inicio, 'ms;', data.text.length, 'letras; confiança', Math.round(data.confidence))
      // texto: tudo o que foi lido (a chave só vale pelo dígito verificador); confiavel: só as palavras seguras, linha a linha.
      const confiavel = (data.lines || []).map(linha => linha.words.filter(p => p.confidence >= CONFIANCA_MINIMA).map(p => p.text).join(' ')).join('\n')
      return { texto: data.text, confiavel }
    } finally {
      await trabalhador.terminate().catch(() => {})
    }
  }
  // imagem: canvas (ou o que o Tesseract aceita). Devolve { texto, confiavel }.
  function lerTexto (imagem) {
    const vez = fila.then(() => ler(imagem))
    fila = vez.catch(() => {})
    return vez
  }
  ExtensaoIFTO.ocrNota = { lerTexto }
})()
