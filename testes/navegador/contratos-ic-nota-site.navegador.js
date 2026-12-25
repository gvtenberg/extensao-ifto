// v0.60.10: nota de material só em imagem no caminho "CNPJ selecionado" -> contrato do tipo Empenho: com a chave lida, os dados
// vêm do Portal da NF-e (página salva), são comparados com o ateste e preenchem o cadastro (peças em ic-e4-comum.js).
// A nota 9750 ocupa o lugar da 3626, e o Portal salvo (nota 9852) é servido com a chave dela: por isso o valor é diferente do ateste.
const test = require('node:test')
const assert = require('node:assert')
require('./ajudantes.js').liberarPermissoesOpcionais()
const { servirPortal, NOTA_9750, PORTAL, CHAVE_9750, portalCom, SEM_UG, materialNaLista, esperarFim, valores, abrirNavegador, faltam, comConsola, esperar, SALVOS, fs, path } = require('./ic-e4-comum.js')

const SEM = SEM_UG.skip || faltam(NOTA_9750, PORTAL)
const urls = r => r.contexto.pages().map(p => p.url())

async function comNotaEmImagem (responderPortal, usar) {
  const r = await abrirNavegador()
  let ateste
  try {
    await servirPortal(r, responderPortal)
    const aberto = await materialNaLista(r, { notaPdf: NOTA_9750 })
    ateste = aberto.ateste
    await usar({ r, ...aberto })
  } finally {
    await r.fechar()
    if (ateste) fs.rmSync(path.join(SALVOS, ateste), { force: true })
  }
}

test('T716 – Nota de material em imagem: emissão, série e valor vêm do Portal, e o valor diferente do ateste fica em vermelho no cadastro', { skip: SEM, timeout: 240000 }, async () => {
  await comNotaEmImagem(() => portalCom(CHAVE_9750), async ({ r, aba, sei }) => {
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

// v0.64.0 (spec dados-da-nota, D16): site sem resposta, com erro ou sem permissão: aviso vermelho e o cadastro abre assim mesmo.
for (const [caso, preparar, pagina, aviso] of [
  ['não responde', limite => { globalThis.ExtensaoIFTO.portalNfe.LIMITE_PORTAL_MS = limite }, '<!DOCTYPE html><html><body>Consulta</body></html>', /Não consegui consultar a Receita Federal\./],
  ['responde com erro', limite => { globalThis.ExtensaoIFTO.portalNfe.LIMITE_PORTAL_MS = limite }, '<!DOCTYPE html><html><body>Sistema temporariamente indisponível</body></html>', /Não consegui consultar a Receita Federal\./],
  ['está sem permissão', () => { const antes = chrome.permissions.contains; chrome.permissions.contains = async pedido => !JSON.stringify(pedido).includes('fazenda') && antes(pedido) }, '', /libere o site em Configurações/]
]) {
  test(`T804 – O site oficial ${caso}: aviso vermelho e o cadastro abre assim mesmo`, { skip: SEM, timeout: 240000 }, async () => {
    await comNotaEmImagem(() => pagina, async ({ r, aba, sei }) => {
      await r.contexto.route(u => /meudanfe/.test(u.hostname), rota => rota.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html>' }))
      await r.fundo.evaluate(preparar, 5000)
      await esperar(sei, async () => /\/create/.test(aba.url()), 600)
      assert.match(aba.url(), /\/create/, comConsola(r, urls(r)))
      const q = await esperarFim(aba, 300)
      assert.match(q && q.texto, aviso, comConsola(r, q))
    })
  })
}
