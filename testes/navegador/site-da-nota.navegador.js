// v0.64.0 (spec dados-da-nota, etapa 7, D13): o site oficial numa janela pequena ou num quadro dentro do SEI (opções em
// teste). O fluxo é o da janela das notas, com as páginas salvas do Portal da NF-e. Cartões T840 e T841:
// o desafio do site de verdade só a pessoa resolve.
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
require('./ajudantes.js').liberarPermissoesOpcionais()
const { abrirNavegador, configurar, faltam, fingirPermissao, comConsola } = require('./ajudantes.js')
const { esperarBotao, clicarNaBarra, esperarJanela, abrirProcesso } = require('./pecas-grupo-c.js')
const { ARQ_9852, SEM_9852, P17252, NORMAL, CHAVE_9852 } = require('./pecas-nota-9852.js')

const PASTA = path.join(__dirname, '..', '..', 'ferramentas-de-teste')
const FORMULARIO = 'notas-fiscais/Portal da Nota Fiscal Eletrônica-somente-html.html'
const falta = [P17252, ...Object.values(ARQ_9852), NORMAL, FORMULARIO]
const TEXTO = /Nota 9852: a Receita pede este desafio para mostrar se a nota foi cancelada\. Resolva e clique em Continuar\./

// Abre o processo com a opção escolhida; o Portal responde com a página salva.
async function buscar (onde, arquivoPortal) {
  const r = await abrirNavegador()
  await fingirPermissao(r)
  await configurar(r, { conferirNotaSite: 'sempre', siteDaNota: onde })
  r.portal = []
  await r.contexto.route(u => new URL(u).hostname === 'www.nfe.fazenda.gov.br', async rota => {
    if (rota.request().resourceType() !== 'document') return rota.abort()
    r.portal.push(rota.request().frame().parentFrame() ? 'quadro' : 'pagina')
    await rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(path.join(PASTA, arquivoPortal)) })
  })
  const pagina = await abrirProcesso(r, P17252, { arquivos: ARQ_9852, trocas: SEM_9852 })
  await esperarBotao(pagina, /– Buscar$/, 30000)
  await clicarNaBarra(pagina, /– Buscar$/)
  return { r, pagina }
}
const tiposDeJanela = r => r.fundo.evaluate(async () => (await chrome.windows.getAll()).map(janela => janela.type))
const quadroDoPortal = pagina => pagina.frames().find(f => /nfe\.fazenda\.gov\.br/.test(f.url()))

async function esperar (teste, ms = 30000) {
  for (const fim = Date.now() + ms; Date.now() < fim; await new Promise(resolve => setTimeout(resolve, 200))) {
    const achado = await teste()
    if (achado) return achado
  }
  return null
}

test('T840 – janela pequena: o site abre numa janela própria com o texto e a chave; fechar a janela para o fluxo', { skip: faltam(...falta), timeout: 120000 }, async () => {
  const { r, pagina } = await buscar('janela', FORMULARIO)
  try {
    const site = await esperar(() => r.contexto.pages().find(p => /nfe\.fazenda\.gov\.br/.test(p.url())))
    assert.ok(site, comConsola(r, 'o site não abriu'))
    await site.locator('[data-extensao-ifto="portal-nfe"] .texto').waitFor({ timeout: 30000 })
    assert.match(await site.locator('[data-extensao-ifto="portal-nfe"] .texto').textContent(), TEXTO)
    assert.strictEqual(await site.locator('input[name$="txtChaveAcessoResumo"]').inputValue(), CHAVE_9852)
    assert.ok((await tiposDeJanela(r)).includes('popup'), 'não é uma janela pequena: ' + await tiposDeJanela(r))
    await site.close()
    assert.ok(await esperar(() => r.consola.some(linha => /cancelada pela pessoa/.test(linha))), comConsola(r, 'fechar não parou o fluxo'))
    assert.strictEqual(await pagina.locator('[data-extensao-ifto="janela"][data-titulo="Buscar SICAF e Simples"]').count(), 0)
  } finally { await r.fechar() }
})

test('T840 – janela pequena: a nota é lida, a janela fecha e a janela das notas aparece', { skip: faltam(...falta), timeout: 120000 }, async () => {
  const { r, pagina } = await buscar('janela', NORMAL)
  try {
    const { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF e Simples/, 40000)
    assert.ok(janela, comConsola(r, janelas.map(j => j.texto)))
    assert.ok(r.portal.length > 0, comConsola(r, 'o Portal não abriu'))
    assert.doesNotMatch(janela.texto, /diferente da nota no Portal|Não consegui (conferir|consultar)/, comConsola(r, janela.texto))
    assert.ok(!(await tiposDeJanela(r)).includes('popup'), 'a janela pequena ficou aberta')
  } finally { await r.fechar() }
})

test('T841 – dentro da página: o site fica numa janela da extensão, a chave é escrita no quadro e × para o fluxo', { skip: faltam(...falta), timeout: 120000 }, async () => {
  const { r, pagina } = await buscar('embutida', FORMULARIO)
  try {
    const caixa = pagina.locator('[data-extensao-ifto="janela"][data-titulo="Consulta da nota na Receita Federal"]')
    await caixa.locator('.corpo').waitFor({ timeout: 30000 })
    const altura = (await caixa.locator('.janela').boundingBox()).height
    assert.ok(altura > 400, 'a janela do site ficou pequena demais: ' + altura)
    assert.match(await caixa.locator('.corpo').textContent(), TEXTO)
    const chave = await esperar(async () => quadroDoPortal(pagina) && await quadroDoPortal(pagina).locator('input[name$="txtChaveAcessoResumo"]').inputValue().catch(() => ''))
    assert.strictEqual(chave, CHAVE_9852, comConsola(r, r.portal))
    assert.strictEqual(await quadroDoPortal(pagina).locator('[data-extensao-ifto="portal-nfe"]').count(), 0, 'só uma janela: o quadro do site não ganha outra')
    assert.deepStrictEqual(r.portal, ['quadro'])
    assert.strictEqual(r.contexto.pages().filter(p => /nfe\.fazenda/.test(p.url())).length, 0)
    await caixa.locator('button.fechar').click()
    assert.ok(await esperar(() => r.consola.some(linha => /cancelada pela pessoa/.test(linha))), comConsola(r, '× não parou o fluxo'))
    assert.strictEqual(await caixa.count(), 0)
    assert.strictEqual(pagina.isClosed(), false)
  } finally { await r.fechar() }
})

test('T841 – dentro da página: a nota é lida no quadro, a janela do site fecha e a aba do SEI continua', { skip: faltam(...falta), timeout: 120000 }, async () => {
  const { r, pagina } = await buscar('embutida', NORMAL)
  try {
    const { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF e Simples/, 40000)
    assert.ok(janela, comConsola(r, janelas.map(j => j.texto)))
    assert.deepStrictEqual(r.portal, ['quadro'])
    assert.doesNotMatch(janela.texto, /diferente da nota no Portal|Não consegui (conferir|consultar)/, comConsola(r, janela.texto))
    assert.ok(r.consola.some(linha => /no Portal da NF-e: lida/.test(linha)), comConsola(r, 'a nota não foi lida no quadro'))
    assert.strictEqual(await pagina.locator('[data-extensao-ifto="janela"][data-titulo="Consulta da nota na Receita Federal"]').count(), 0)
  } finally { await r.fechar() }
})
