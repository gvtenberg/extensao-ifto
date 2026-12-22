// v0.54.2 (spec nota-imagem, etapa 5): o OCR (fundo/ocr-nota.js + bibliotecas/tesseract) num Chromium de verdade: a página 1 de uma
// nota só em imagem (DANFE) é desenhada com pdftoppm, lida e a chave impressa passa no dígito verificador. Teste de programação.
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync } = require('child_process')
const test = require('node:test')
const assert = require('node:assert')
const { chromium } = require('playwright')
const chaveNota = require('../../comum/chave-nota.js')

const RAIZ = path.join(__dirname, '..', '..')
const PDF = path.join(RAIZ, 'ferramentas-de-teste', 'notas-fiscais', 'Nota_Fiscal_Qualividros-img.pdf')
const CHAVE = '31261106003551000195550010000372031398157958'
const TIPOS = { '.js': 'text/javascript; charset=utf-8', '.gz': 'application/gzip', '.html': 'text/html' }
const pular = !fs.existsSync(PDF) && 'nota de exemplo ausente (ferramentas-de-teste)'

test('OCR: a chave impressa da nota em imagem é lida e confere', { skip: pular, timeout: 120000 }, async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'ocr-nota-'))
  execFileSync('pdftoppm', ['-r', '200', '-f', '1', '-l', '1', '-png', PDF, path.join(pasta, 'pagina')])
  const png = fs.readFileSync(path.join(pasta, fs.readdirSync(pasta).find(n => n.endsWith('.png')))).toString('base64')
  const navegador = await chromium.launch()
  try {
    const pagina = await navegador.newPage()
    await pagina.route('**/*', rota => {
      const url = new URL(rota.request().url())
      if (url.hostname !== 'ocr.teste') return rota.abort()
      if (url.pathname === '/') return rota.fulfill({ contentType: 'text/html', body: '<!doctype html><title>ocr</title>' })
      const arquivo = path.join(RAIZ, decodeURIComponent(url.pathname))
      if (!arquivo.startsWith(RAIZ) || !fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: '' })
      return rota.fulfill({ contentType: TIPOS[path.extname(arquivo)] || 'application/octet-stream', body: fs.readFileSync(arquivo) })
    })
    await pagina.goto('http://ocr.teste/')
    await pagina.evaluate(() => { globalThis.browser = { runtime: { getURL: p => 'http://ocr.teste/' + p } } })
    for (const script of ['comum/registro.js', 'comum/ajudas.js', 'bibliotecas/tesseract/tesseract.min.js', 'fundo/ocr-nota.js']) await pagina.addScriptTag({ url: '/' + script })
    const texto = await pagina.evaluate(async imagem => {
      const figura = new Image()
      await new Promise((resolve, reject) => { figura.onload = resolve; figura.onerror = reject; figura.src = 'data:image/png;base64,' + imagem })
      const tela = document.createElement('canvas')
      tela.width = figura.width
      tela.height = figura.height
      tela.getContext('2d').drawImage(figura, 0, 0)
      return globalThis.ExtensaoIFTO.ocrNota.lerTexto(tela)
    }, png)
    assert.strictEqual(chaveNota.chaveNoTexto(texto.texto), CHAVE)
    // palavras inseguras ficam de fora (o total "1894,5)" da imagem tem confiança baixa)
    assert.ok(!texto.confiavel.includes('1894,5)'))
    assert.ok(texto.confiavel.length > 200)
  } finally {
    await navegador.close()
    fs.rmSync(pasta, { recursive: true, force: true })
  }
})
