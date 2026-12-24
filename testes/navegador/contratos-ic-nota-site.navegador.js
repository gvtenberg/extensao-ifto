// v0.60.10: nota de material só em imagem no caminho "CNPJ selecionado" -> contrato do tipo Empenho: com a chave lida, os dados
// vêm do Portal da NF-e (página salva), são comparados com o ateste e preenchem o cadastro (peças em ic-e4-comum.js).
// A nota 9750 ocupa o lugar da 3626, e o Portal salvo (nota 9852) é servido com a chave dela: por isso o valor é diferente do ateste.
const test = require('node:test')
const assert = require('node:assert')
require('./ajudantes.js').liberarPermissoesOpcionais()
const { SEM_UG, materialNaLista, esperarFim, valores, abrirNavegador, faltam, comConsola, esperar, SALVOS, fs, path } = require('./ic-e4-comum.js')

const NOTA_9750 = 'notas-fiscais/Digitalizacao_em_23_de_dez._de_2026__08_53_04.pdf'
const PORTAL = 'paginas-sei/Portal da Nota Fiscal Eletrônica-pagina-notas-somente-html.html'
const CHAVE_9852 = '43260919444651000107550010000098521356314140'
const CHAVE_9750 = '53261120900592000105550010000097501838029670'
const SEM = SEM_UG.skip || faltam(NOTA_9750, PORTAL)
const urls = r => r.contexto.pages().map(p => p.url())

async function comNotaEmImagem (responderPortal, usar) {
  const r = await abrirNavegador()
  let ateste
  r.portalAbriu = 0
  try {
    await r.fundo.evaluate(async () => { const { configuracoes = {} } = await chrome.storage.local.get('configuracoes'); await chrome.storage.local.set({ configuracoes: { ...configuracoes, conferirNotaSite: 'sempre' } }) })
    await r.contexto.route(u => u.hostname === 'www.nfe.fazenda.gov.br', async rota => {
      if (rota.request().resourceType() !== 'document') return rota.abort()
      r.portalAbriu++
      await rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: responderPortal() })
    })
    const aberto = await materialNaLista(r, { notaPdf: NOTA_9750 })
    ateste = aberto.ateste
    await usar({ r, ...aberto })
  } finally {
    await r.fechar()
    if (ateste) fs.rmSync(path.join(SALVOS, ateste), { force: true })
  }
}

test('T716 – Nota de material em imagem: emissão, série e valor vêm do Portal, e o valor diferente do ateste fica em vermelho no cadastro', { skip: SEM, timeout: 240000 }, async () => {
  const portal = () => fs.readFileSync(path.join(SALVOS, PORTAL), 'utf8').split(CHAVE_9852).join(CHAVE_9750)
  await comNotaEmImagem(portal, async ({ r, aba, sei }) => {
    await esperar(sei, async () => /\/create/.test(aba.url()), 600)
    assert.match(aba.url(), /\/create/, comConsola(r, urls(r)))
    assert.equal(r.portalAbriu, 1, 'o Portal abre uma vez só por nota')
    const q = await esperarFim(aba, 300)
    assert.match(q && q.texto, /Valor diferente – no ateste: R\$ [\d.,]+; na nota: R\$ 24\.868,02/, comConsola(r, q))
    const campos = JSON.stringify(Object.entries(await valores(aba)).filter(([nome]) => /chave|emissao|serie|numero|valorref/i.test(nome)))
    assert.match(campos, new RegExp(CHAVE_9750), campos)
    assert.match(campos, /2026-09-24|24\/09\/2026/, campos)
    assert.match(campos, /24\.?868[.,]02/, campos)
  })
})

test('T716 – A pessoa fecha a aba do Portal: o cadastro não abre e o SEI deixa o botão para cadastrar', { skip: SEM, timeout: 240000 }, async () => {
  await comNotaEmImagem(() => '<!DOCTYPE html><html><body>Consulta</body></html>', async ({ r, sei }) => {
    const doPortal = () => r.contexto.pages().find(p => /nfe\.fazenda/.test(p.url()))
    await esperar(sei, async () => Boolean(doPortal()), 600)
    assert.ok(doPortal(), comConsola(r, urls(r)))
    await doPortal().close()
    await esperar(sei, async () => r.consola.some(l => /cancelada pela pessoa: não abro o cadastro/.test(l)), 150)
    assert.ok(r.consola.some(l => /cancelada pela pessoa: não abro o cadastro/.test(l)), comConsola(r, urls(r)))
    assert.ok(!urls(r).some(url => /\/create/.test(url)), 'abriu o cadastro depois de a pessoa parar')
    const botoes = await sei.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].flatMap(j => [...j.shadowRoot.querySelectorAll('button')].map(b => b.textContent.trim())))
    assert.ok(botoes.includes('Cadastrar no Contratos.gov.br'), JSON.stringify(botoes))
  })
})
