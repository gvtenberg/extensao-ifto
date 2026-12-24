// v0.54.0 (spec nota-imagem, etapa 1): chave de acesso lida do código de barras (DANFE) ou do QR (DANFSe) das notas
// em imagem de ferramentas-de-teste/notas-fiscais, com o código de verdade (pdf.js + ZXing) numa página simples do Chromium.
// Sem cartão: teste de programação (o cartão do SEI vem na etapa 2, quando a chave passa a preencher o IC).
const http = require('http')
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
const { chromium } = require('playwright')
const { lerNotaParaIc } = require('../../comum/instrumento-cobranca.js')
const { camposDaChave } = require('../../comum/chave-nota.js')

const RAIZ = path.join(__dirname, '..', '..')
const NOTAS = path.join(RAIZ, 'ferramentas-de-teste', 'notas-fiscais')
const TIPOS = { '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.html': 'text/html', '.pdf': 'application/pdf' }
const PAGINA = `<!doctype html><script>globalThis.browser = { runtime: { getURL: p => location.origin + '/' + p } }</script>
${['comum/registro.js', 'comum/ajudas.js', 'comum/conferir-documento.js', 'comum/ic-contratos.js', 'comum/chave-nota.js', 'comum/codigo-barras.js', 'bibliotecas/zxing/zxing.min.js', 'bibliotecas/tesseract/tesseract.min.js', 'fundo/ocr-nota.js', 'sites/sei/pdf-texto.js', 'sites/sei/chave-imagem.js'].map(a => `<script src="/${a}"></script>`).join('\n')}`

const NOTA_9750 = 'Digitalizacao_em_23_de_dez._de_2026__08_53_04.pdf'
const NOTA_9751 = 'Digitalizacao_em_23_de_dez._de_2026__08_54_25.pdf'
// Notas em imagem de exemplo: arquivo → chave esperada e de onde ela vem (null = a imagem não tem código de barras).
const NOTAS_EM_IMAGEM = {
  'NFPALMAS12_10.pdf': { chave: '17261029524989000114550010000021951638374548', origem: 'barras' },
  'NFS_402___IFTO_PALMAS__SETEMBRO_2026_.pdf': { chave: '17093022230643835000120000000000040326100691621460', origem: 'qr' },
  'NF_3592_nov_26.pdf': { chave: '35499042269112514000135000000000359226118396410065', origem: 'qr' },
  'nfifto29_09.pdf': { chave: '17260929524989000114550010000021901150957196', origem: 'barras' },
  [NOTA_9750]: { chave: '53261120900592000105550010000097501838029670', origem: 'barras' }, // v0.60.9: foto de celular, página de 2048 pontos
  [NOTA_9751]: { chave: '53261120900592000105550010000097511441020637', origem: 'barras' }, // v0.60.16
  'Nota_Fiscal_Qualividros-img.pdf': null // sem código de barras na imagem: a chave vem do OCR da linha da chave (etapa 5)
}

let servidor
let navegador
let pagina
test.before(async () => {
  servidor = http.createServer((pedido, resposta) => {
    const rota = decodeURIComponent(pedido.url.split('?')[0])
    if (rota === '/') { resposta.setHeader('content-type', 'text/html'); return resposta.end(PAGINA) }
    const arquivo = rota.startsWith('/nota/') ? path.join(NOTAS, rota.slice(6)) : path.join(RAIZ, rota)
    if (!arquivo.startsWith(RAIZ) || !fs.existsSync(arquivo)) { resposta.statusCode = 404; return resposta.end() }
    resposta.setHeader('content-type', TIPOS[path.extname(arquivo)] || 'application/octet-stream')
    resposta.end(fs.readFileSync(arquivo))
  })
  await new Promise(ok => servidor.listen(0, ok))
  navegador = await chromium.launch()
  pagina = await navegador.newPage()
  pagina.on('pageerror', erro => console.log('erro na página:', erro.message))
  await pagina.goto(`http://localhost:${servidor.address().port}/`)
})
test.after(async () => { await navegador.close(); servidor.close() })

async function ler (arquivo) {
  return pagina.evaluate(async url => {
    const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer())
    return globalThis.ExtensaoIFTO.chaveImagem.lerLocal(bytes)
  }, '/nota/' + arquivo)
}

for (const [arquivo, esperado] of Object.entries(NOTAS_EM_IMAGEM)) {
  test(`chave pelo código de barras ou QR: ${arquivo}`, { skip: !fs.existsSync(path.join(NOTAS, arquivo)) && 'arquivo de teste ausente' }, async () => {
    const achado = await ler(arquivo)
    if (!esperado) return assert.strictEqual(achado, null)
    assert.strictEqual(achado && achado.chave, esperado.chave)
    assert.strictEqual(achado.origem, esperado.origem)
  })
}

test('T715 – Nota 9750 digitalizada pelo celular: chave, série, número e data de emissão', { skip: !fs.existsSync(path.join(NOTAS, NOTA_9750)) && 'arquivo de teste ausente', timeout: 120000 }, async () => {
  const { chave } = await ler(NOTA_9750)
  const texto = await pagina.evaluate(async url => globalThis.ExtensaoIFTO.chaveImagem.lerTextoLocal(new Uint8Array(await (await fetch(url)).arrayBuffer())), '/nota/' + NOTA_9750)
  const nota = lerNotaParaIc(texto, [], camposDaChave(chave))
  assert.deepEqual([nota.modelo, nota.chave, nota.serie, nota.numero, nota.emissao], ['nfe', chave, '1', '9750', '16/11/2026'], texto)
  assert.deepEqual([nota.referencia.mes, nota.referencia.ano], [11, 2026])
  assert.ok(['', '4.907,08'].includes(nota.valor), 'valor lido errado: ' + nota.valor)
})

test('T724 – Nota 9751 digitalizada pelo celular: todos os dados do cadastro lidos do arquivo', { skip: !fs.existsSync(path.join(NOTAS, NOTA_9751)) && 'arquivo de teste ausente', timeout: 120000 }, async () => {
  const { chave } = await ler(NOTA_9751)
  const texto = await pagina.evaluate(async url => globalThis.ExtensaoIFTO.chaveImagem.lerTextoLocal(new Uint8Array(await (await fetch(url)).arrayBuffer())), '/nota/' + NOTA_9751)
  const nota = lerNotaParaIc(texto, [], camposDaChave(chave))
  assert.deepEqual([nota.modelo, nota.serie, nota.numero, nota.emissao, nota.valor], ['nfe', '1', '9751', '16/11/2026', '2.769,80'], texto)
})
