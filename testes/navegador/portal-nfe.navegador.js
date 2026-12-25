// v0.54.0 (spec nota-imagem, etapa 3): o leitor da aba do Portal da NF-e (sites/portal-nfe/leitura.js) nas páginas salvas de
// verdade: no formulário escreve a chave e mostra o aviso (sem clicar nem resolver o desafio); no resultado entrega a nota
// lida; a nota cancelada vem como cancelada; resultado de outra chave é ignorado. Teste de programação (sem cartão).
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
const { chromium } = require('playwright')

const RAIZ = path.join(__dirname, '..', '..')
const PASTA = path.join(RAIZ, 'ferramentas-de-teste')
const FORMULARIO = path.join(PASTA, 'notas-fiscais', 'Portal da Nota Fiscal Eletrônica-somente-html.html')
const NORMAL = path.join(PASTA, 'paginas-sei', 'Portal da Nota Fiscal Eletrônica-pagina-notas-somente-html.html')
const CANCELADA = path.join(PASTA, 'paginas-sei', 'Portal da Nota Fiscal Eletronica-nota-cancelada-somente-html.html')
const CHAVE_NORMAL = '43260919444651000107550010000098521356314140'
const CHAVE_CANCELADA = '17260945778439000188550010000035101243789800'
const SCRIPTS = ['comum/registro.js', 'comum/ajudas.js', 'comum/janela-movel.js', 'comum/quadro.js', 'comum/aviso-do-site.js', 'comum/recado-fundo.js', 'comum/portal-nfe.js']

let navegador
test.before(async () => { navegador = await chromium.launch() })
test.after(async () => { await navegador.close() })

async function rodar (arquivo, chave) {
  const pagina = await navegador.newPage()
  pagina.on('dialog', dialogo => dialogo.dismiss().catch(() => {}))
  await pagina.route('**/*', rota => {
    const url = new URL(rota.request().url())
    if (url.hostname === 'portal.teste' && url.pathname === '/') return rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(arquivo) })
    return rota.abort()
  })
  await pagina.goto('http://portal.teste/', { waitUntil: 'domcontentloaded' })
  await pagina.evaluate(chaveDaBusca => {
    globalThis.browser = { runtime: { getURL: p => '/' + p, sendMessage: recado => { (globalThis.__recados = globalThis.__recados || []).push(recado); return Promise.resolve({}) } } }
    globalThis.extensaoIftoAviso = { chave: chaveDaBusca }
  }, chave)
  for (const script of [...SCRIPTS, 'sites/portal-nfe/pagina.js', 'sites/portal-nfe/leitura.js']) await pagina.addScriptTag({ content: fs.readFileSync(path.join(RAIZ, script), 'utf8') })
  await pagina.waitForTimeout(300)
  const resultado = await pagina.evaluate(() => ({
    recados: (globalThis.__recados || []).filter(recado => recado.tipo !== 'registroLinha'),
    campo: (document.querySelector('input[name$="txtChaveAcessoResumo"]') || {}).value,
    aviso: Boolean(document.querySelector('[data-extensao-ifto="portal-nfe"]'))
  }))
  await pagina.close()
  return resultado
}
const pular = arquivo => !fs.existsSync(arquivo) && 'página salva ausente (ferramentas-de-teste)'

test('Portal: no formulário a chave é escrita no campo, o aviso aparece e nada é enviado', { skip: pular(FORMULARIO) }, async () => {
  const r = await rodar(FORMULARIO, CHAVE_NORMAL)
  assert.strictEqual(r.campo, CHAVE_NORMAL)
  assert.strictEqual(r.aviso, true)
  assert.deepStrictEqual(r.recados.map(recado => recado.tipo), ['portalEsperando'])
})

test('Portal: no resultado a nota lida é entregue (NF-e 9852)', { skip: pular(NORMAL) }, async () => {
  const r = await rodar(NORMAL, CHAVE_NORMAL)
  assert.strictEqual(r.recados.length, 1)
  assert.strictEqual(r.recados[0].tipo, 'portalLido')
  assert.strictEqual(r.recados[0].portal.numero, '9852')
  assert.strictEqual(r.recados[0].portal.valor, '24.868,02')
})

test('Portal: nota cancelada chega como cancelada, com a data do evento', { skip: pular(CANCELADA) }, async () => {
  const r = await rodar(CANCELADA, CHAVE_CANCELADA)
  assert.strictEqual(r.recados[0].portal.cancelada, true)
  assert.strictEqual(r.recados[0].portal.canceladaEm, '25/09/2026')
})

test('Portal: resultado de outra chave é ignorado', { skip: pular(NORMAL) }, async () => {
  const r = await rodar(NORMAL, CHAVE_CANCELADA)
  assert.deepStrictEqual(r.recados, [])
})
