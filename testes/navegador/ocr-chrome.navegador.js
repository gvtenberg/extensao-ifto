// v0.54.5 (spec nota-imagem, etapa 5): o OCR no Chrome: uma página da extensão manda a imagem da nota ao service worker
// (recado "ocrImagem"), que usa a página escondida (offscreen) e devolve o texto. Teste de programação (sem cartão).
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync } = require('child_process')
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador } = require('./ajudantes.js')
const chaveNota = require('../../comum/chave-nota.js')

const PDF = path.join(__dirname, '..', '..', 'ferramentas-de-teste', 'notas-fiscais', 'Nota_Fiscal_Qualividros-img.pdf')
const CHAVE = '31261106003551000195550010000372031398157958'
const pular = !fs.existsSync(PDF) && 'nota de exemplo ausente (ferramentas-de-teste)'

test('OCR no Chrome: a chave impressa da nota em imagem volta pelo recado ocrImagem', { skip: pular, timeout: 180000 }, async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'ocr-chrome-'))
  execFileSync('pdftoppm', ['-r', '200', '-f', '1', '-l', '1', '-png', PDF, path.join(pasta, 'pagina')])
  const base64 = fs.readFileSync(path.join(pasta, fs.readdirSync(pasta).find(n => n.endsWith('.png')))).toString('base64')
  const r = await abrirNavegador()
  try {
    const pagina = await r.contexto.newPage()
    await pagina.goto(`chrome-extension://${r.extensaoId}/configuracoes/index.html`)
    const resposta = await pagina.evaluate(imagem => chrome.runtime.sendMessage({ tipo: 'ocrImagem', base64: imagem }), base64)
    assert.ok(!resposta.erro, resposta.erro)
    assert.strictEqual(chaveNota.chaveNoTexto(resposta.texto), CHAVE)
    assert.ok(resposta.confiavel.length > 200)
  } finally {
    await r.fechar()
    fs.rmSync(pasta, { recursive: true, force: true })
  }
})
