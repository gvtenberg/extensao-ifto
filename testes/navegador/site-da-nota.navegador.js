// v0.64.0 (spec dados-da-nota, etapa 7, D13): o site oficial numa janela pequena ou num quadro dentro do SEI (opções em
// teste). O fluxo é o da janela das notas, com as páginas salvas do Portal da NF-e. Cartões T840 e T841:
// o desafio do site de verdade só a pessoa resolve.
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
require('./ajudantes.js').liberarPermissoesOpcionais()
const { abrirNavegador, configurar, faltam, fingirPermissao, comConsola, clicarAntesDaAba } = require('./ajudantes.js')
const { esperarBotao, clicarNaBarra, esperarJanela, abrirProcesso } = require('./pecas-grupo-c.js')
const { ARQ_9852, SEM_9852, P17252, NORMAL, CHAVE_9852 } = require('./pecas-nota-9852.js')

const PASTA = path.join(__dirname, '..', '..', 'ferramentas-de-teste')
const FORMULARIO = 'notas-fiscais/Portal da Nota Fiscal Eletrônica-somente-html.html'
const falta = [P17252, ...Object.values(ARQ_9852), NORMAL, FORMULARIO]
const TEXTO = /Nota 9852: a Receita pede este desafio para mostrar se a nota foi cancelada\. Resolva e clique em Continuar\./

// Abre o processo com a opção escolhida; o Portal responde com a página salva.
async function buscar (onde, arquivoPortal, limite, clicar) {
  const r = await abrirNavegador()
  await fingirPermissao(r)
  await configurar(r, { conferirNotaSite: 'sempre', siteDaNota: onde })
  r.portal = []
  if (limite) await r.fundo.evaluate(ms => { globalThis.ExtensaoIFTO.portalNfe.LIMITE_PORTAL_MS = ms }, limite)
  await r.contexto.route(u => new URL(u).hostname === 'www.nfe.fazenda.gov.br', async rota => {
    if (rota.request().resourceType() !== 'document') return rota.abort()
    r.portal.push(rota.request().frame().parentFrame() ? 'quadro' : 'pagina')
    if (!arquivoPortal) return // o site não responde nunca
    await rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(path.join(PASTA, arquivoPortal)) })
  })
  const pagina = await abrirProcesso(r, P17252, { arquivos: ARQ_9852, trocas: SEM_9852 })
  await esperarBotao(pagina, /– Buscar$/, 30000)
  const comecar = () => clicarNaBarra(pagina, /– Buscar$/)
  if (clicar) await clicarAntesDaAba(r, comecar, () => clicar(pagina)).catch(async erro => { await r.fechar(); throw erro })
  else await comecar()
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

const JANELA_DO_SITE = '[data-extensao-ifto="janela"][data-titulo="Consulta da nota na Receita Federal"]'
async function conferirSeguiu (r, pagina) {
  const { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF e Simples/, 20000)
  assert.ok(janela, comConsola(r, janelas.map(j => j.texto)))
  assert.match(janela.texto, /Nota não conferida na Receita Federal\./, comConsola(r, janela.texto))
  assert.strictEqual(await pagina.locator(JANELA_DO_SITE).count(), 0)
  assert.strictEqual(r.contexto.pages().filter(p => /nfe\.fazenda|meudanfe/.test(p.url())).length, 0, 'sobrou aba do site')
}

test('T933 – "Seguir sem conferir" na janela do SEI, com o site que nem abre', { skip: faltam(...falta), timeout: 120000 }, async () => {
  const { r, pagina } = await buscar('aba', null)
  try {
    const caixa = pagina.locator(JANELA_DO_SITE)
    await caixa.locator('.corpo').waitFor({ timeout: 30000 })
    assert.match(await caixa.locator('.corpo').textContent(), /Nota 9852: resolva o desafio \(captcha\) no site que abriu em outra aba\./)
    assert.ok(await esperar(() => r.portal.length > 0), comConsola(r, 'o Portal não abriu'))
    // A aba do site está na frente: o clique vai direto no botão.
    await caixa.locator('button', { hasText: 'Seguir sem conferir' }).evaluate(botao => botao.click())
    await conferirSeguiu(r, pagina)
  } finally { await r.fechar() }
})

test('T956 – "Seguir sem conferir" com a aba do site ainda abrindo', { skip: faltam(...falta), timeout: 120000 }, async () => {
  const { r, pagina } = await buscar('aba', null, 0, pagina => pagina.locator(JANELA_DO_SITE).locator('button', { hasText: 'Seguir sem conferir' }).click({ timeout: 30000 }))
  try {
    await conferirSeguiu(r, pagina)
  } finally { await r.fechar() }
})

test('T933 – "Seguir sem conferir" no aviso da página do site', { skip: faltam(...falta), timeout: 120000 }, async () => {
  const { r, pagina } = await buscar('aba', FORMULARIO)
  try {
    const site = await esperar(() => r.contexto.pages().find(p => /nfe\.fazenda\.gov\.br/.test(p.url())))
    // O botão fecha a própria aba: às vezes ela some antes de o Playwright confirmar o clique (26/12/2026).
    await site.locator('[data-extensao-ifto="portal-nfe"] button', { hasText: 'Seguir sem conferir' }).click({ timeout: 30000 })
      .catch(erro => { if (!site.isClosed()) throw erro })
    await conferirSeguiu(r, pagina)
  } finally { await r.fechar() }
})

test('T933 – "Seguir sem conferir" com o site dentro da página', { skip: faltam(...falta), timeout: 120000 }, async () => {
  const { r, pagina } = await buscar('embutida', FORMULARIO)
  try {
    await pagina.locator(JANELA_DO_SITE).locator('button', { hasText: 'Seguir sem conferir' }).click({ timeout: 30000 })
    await conferirSeguiu(r, pagina)
  } finally { await r.fechar() }
})

// Limite de 2 minutos da extensão, encurtado. O desafio aparece em até 1,7 s com 12 testes juntos (26/12/2026): sobra o triplo.
const LIMITE = 5000
for (const onde of ['aba', 'embutida']) {
  test(`T934 – O desafio na tela não tem limite de tempo (${onde}): o site fica aberto até a pessoa terminar`, { skip: faltam(...falta), timeout: 120000 }, async () => {
    const { r, pagina } = await buscar(onde, FORMULARIO, LIMITE)
    try {
      assert.ok(await esperar(() => r.portal.length > 0), comConsola(r, 'o Portal não abriu'))
      assert.ok(await esperar(() => r.linhas.some(linha => /desafio na tela: sem limite de tempo/.test(linha))), comConsola(r, 'o desafio não apareceu'))
      await pagina.waitForTimeout(LIMITE + 2000)
      assert.strictEqual(await pagina.locator(JANELA_DO_SITE).count(), 1, comConsola(r, 'a conferência terminou sozinha'))
      const aberto = onde === 'aba' ? r.contexto.pages().some(p => /nfe\.fazenda/.test(p.url())) : Boolean(quadroDoPortal(pagina))
      assert.ok(aberto, 'o site fechou com a pessoa no desafio')
      // Vencido o limite, a extensão troca o Portal pelo meudanfe (no modo embutido, a janela do SEI continua na tela).
      assert.strictEqual(await r.fundo.evaluate(() => conferenciaDoPortal && conferenciaDoPortal.via), 'portal', 'desistiu do Portal com a pessoa no desafio')
    } finally { await r.fechar() }
  })
}
