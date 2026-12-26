// v0.54.1 (spec nota-imagem, etapa 4): o leitor da aba da Consulta Pública da NFS-e Nacional (sites/portal-nfse/leitura.js) nas
// páginas salvas de verdade: no formulário escreve a chave e mostra o aviso (sem resolver o desafio nem consultar); no resultado
// entrega a nota lida (nota 9583); resultado de outra chave é ignorado. Teste de programação (sem cartão).
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
const { chromium } = require('playwright')
const { trocarExato } = require('./copia-da-extensao.js')

const RAIZ = path.join(__dirname, '..', '..')
const PASTA = path.join(RAIZ, 'ferramentas-de-teste', 'notas-fiscais')
const FORMULARIO = path.join(PASTA, 'NFS-e _ Consulta Pública de NFS-e-somente-html.html')
const RESULTADO = path.join(PASTA, 'NFS-e _ Consulta Pública de NFS-e-depois-pesquisa-somente-html.html')
const CHAVE = '41024061215014790000131000000000958326111234567899'
const MEUDANFE = path.join(PASTA, 'Meu Danfe-somente-html.html')
const CHAVE_NFE = '31261106003551000195550010000372031398157958'
const OUTRA = '17260945778439000188550010000035101243789800'
const SCRIPTS = ['comum/registro.js', 'comum/ajudas.js', 'comum/janela-movel.js', 'comum/quadro.js', 'comum/aviso-do-site.js', 'comum/recado-fundo.js', 'comum/conferir-documento.js', 'comum/ic-contratos.js', 'comum/chave-nota.js', 'comum/portal-nfe.js']

let navegador
test.before(async () => { navegador = await chromium.launch() })
test.after(async () => { await navegador.close() })

// limiteDanfse: limite do download do DANFSe só neste teste, no lugar dos 20 segundos da extensão.
async function rodar (arquivo, chave, { danfseMudo = false, espera = 300, limiteDanfse = null } = {}) {
  const pagina = await navegador.newPage()
  pagina.on('dialog', dialogo => dialogo.dismiss().catch(() => {}))
  await pagina.route('**/*', rota => {
    const url = new URL(rota.request().url())
    if (url.hostname === 'nfse.teste' && url.pathname === '/') return rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(arquivo) })
    if (url.hostname === 'nfse.teste' && url.pathname.startsWith('/ConsultaPublica/Download/DANFSe')) return danfseMudo ? null : rota.fulfill({ status: 200, contentType: 'application/pdf', body: '%PDF-1.4 teste' })
    return rota.abort()
  })
  await pagina.goto('http://nfse.teste/', { waitUntil: 'domcontentloaded' })
  await pagina.evaluate(chaveDaBusca => {
    globalThis.browser = { runtime: { getURL: p => '/' + p, sendMessage: recado => { (globalThis.__recados = globalThis.__recados || []).push(recado); return Promise.resolve({}) } } }
    globalThis.extensaoIftoAviso = { chave: chaveDaBusca }
  }, chave)
  for (const script of [...SCRIPTS, 'sites/portal-nfe/pagina.js', 'sites/portal-nfse/leitura.js']) {
    const codigo = fs.readFileSync(path.join(RAIZ, script), 'utf8')
    await pagina.addScriptTag({ content: limiteDanfse && script.endsWith('portal-nfse/leitura.js') ? trocarExato(codigo, '}, 20000)', `}, ${limiteDanfse})`) : codigo })
  }
  await pagina.waitForTimeout(espera)
  const resultado = await pagina.evaluate(() => ({
    recados: (globalThis.__recados || []).filter(recado => recado.tipo !== 'registroLinha'),
    campo: (document.querySelector('#ChaveAcesso') || {}).value,
    aviso: Boolean(document.querySelector('[data-extensao-ifto="portal-nfse"]'))
  }))
  await pagina.close()
  return resultado
}
const pular = arquivo => !fs.existsSync(arquivo) && 'página salva ausente (ferramentas-de-teste)'

test('NFS-e: no formulário a chave é escrita no campo, o aviso aparece e nada é enviado', { skip: pular(FORMULARIO) }, async () => {
  const r = await rodar(FORMULARIO, CHAVE)
  assert.strictEqual(r.campo, CHAVE)
  assert.strictEqual(r.aviso, true)
  assert.deepStrictEqual(r.recados.map(recado => recado.tipo), ['portalEsperando'])
})

test('NFS-e: no resultado a nota lida é entregue (nota 9583)', { skip: pular(RESULTADO) }, async () => {
  const r = await rodar(RESULTADO, CHAVE)
  assert.strictEqual(r.recados.length, 1)
  assert.strictEqual(r.recados[0].tipo, 'portalLido')
  assert.strictEqual(r.recados[0].portal.numero, '9583')
  assert.strictEqual(r.recados[0].portal.valor, '141.615,37')
  // D4: o DANFSe do site vai junto (PDF de verdade tem %PDF no começo)
  assert.strictEqual(Buffer.from(r.recados[0].portal.pdfBase64, 'base64').toString().slice(0, 4), '%PDF')
})

test('NFS-e: DANFSe que não chega não segura a nota lida (20 segundos, v0.66.2)', { skip: pular(RESULTADO), timeout: 60000 }, async () => {
  const r = await rodar(RESULTADO, CHAVE, { danfseMudo: true, espera: 2500, limiteDanfse: 1000 })
  assert.deepStrictEqual(r.recados.map(recado => [recado.tipo, recado.portal && recado.portal.numero, Boolean(recado.portal && recado.portal.pdfBase64)]), [['portalLido', '9583', false]])
})

test('meudanfe: o leitor escreve a chave em #searchTxt e mostra o aviso, sem clicar em BUSCAR', { skip: pular(MEUDANFE) }, async () => {
  const pagina = await navegador.newPage()
  await pagina.route('**/*', rota => new URL(rota.request().url()).hostname === 'meudanfe.teste' && new URL(rota.request().url()).pathname === '/'
    ? rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(MEUDANFE) }) : rota.abort())
  await pagina.goto('http://meudanfe.teste/', { waitUntil: 'domcontentloaded' })
  await pagina.evaluate(chave => {
    globalThis.browser = { runtime: { getURL: p => '/' + p, sendMessage: recado => { (globalThis.__recados = globalThis.__recados || []).push(recado); return Promise.resolve({}) } } }
    globalThis.extensaoIftoAviso = { chave }
  }, CHAVE_NFE)
  for (const script of [...SCRIPTS, 'sites/portal-nfe/pagina.js', 'sites/meudanfe/leitura.js']) await pagina.addScriptTag({ content: fs.readFileSync(path.join(RAIZ, script), 'utf8') })
  await pagina.waitForTimeout(300)
  const r = await pagina.evaluate(() => ({ campo: document.querySelector('#searchTxt').value, aviso: Boolean(document.querySelector('[data-extensao-ifto="meudanfe"]')), recados: (globalThis.__recados || []).filter(x => x.tipo !== 'registroLinha') }))
  await pagina.close()
  assert.strictEqual(r.campo, CHAVE_NFE)
  assert.strictEqual(r.aviso, true)
  assert.deepStrictEqual(r.recados.map(recado => recado.tipo), ['portalEsperando'])
})

test('NFS-e: resultado de outra chave é ignorado', { skip: pular(RESULTADO) }, async () => {
  const r = await rodar(RESULTADO, OUTRA)
  assert.deepStrictEqual(r.recados, [])
})
