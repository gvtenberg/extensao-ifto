const { test } = require('node:test')
const assert = require('node:assert/strict')
const manifesto = require('../manifest.json')
const impressao = require('../comum/impressao.js')
const { PADROES } = require('../comum/configuracoes.js')

// v0.39.0: impressão em paisagem.
test('impressão: o estilo devolve a escolha do papel e da orientação', () => {
  assert.match(impressao.ESTILO_LIBERAR, /@page\s*{\s*size:\s*auto/)
  assert.equal(PADROES.impressaoPaisagem, true)
})

test('impressão: só páginas da web recebem o estilo', () => {
  assert.equal(impressao.ehPaginaDaWeb('https://contratos.sistema.gov.br/arp/adesao/1/show'), true)
  assert.equal(impressao.ehPaginaDaWeb('about:addons'), false)
  assert.equal(impressao.ehPaginaDaWeb('moz-extension://abc/configuracoes/index.html'), false)
  assert.equal(impressao.ehPaginaDaWeb('não é endereço'), false)
})

test('impressão: sozinha no sistema.gov.br; nos outros sites, só com permissão opcional', () => {
  const contratos = manifesto.content_scripts.find(c => c.matches.includes(impressao.ORIGENS_SISTEMA_GOV[0]))
  assert.ok(contratos && contratos.js.includes('sites/impressao/paisagem.js'))
  for (const origem of impressao.ORIGENS_TODOS) {
    assert.ok(manifesto.optional_host_permissions.includes(origem))
    assert.ok(!manifesto.host_permissions.includes(origem))
  }
})

test('impressão: "todos os sites" não conta como permissão do Compras IFTO nem do Gov.br (revisão)', () => {
  const compras = ['https://compras-ifto-teste-v1-mbro.onrender.com/*']
  assert.equal(impressao.acessoProprio(['*://*/*'], compras, false), false)
  assert.equal(impressao.acessoProprio(['*://*/*', ...compras], compras, false), true)
  assert.equal(impressao.acessoProprio(['*://*/*'], compras, true), true) // anotado no clique do botão do site
  assert.equal(impressao.acessoProprio(undefined, compras, false), false)
})

test('impressão: "Revogar acesso" vale mesmo com o navegador ainda permitindo o site (v0.60.17)', async () => {
  const contratos = ['*://contratos.sistema.gov.br/*', '*://contratos.comprasnet.gov.br/*']
  const guardado = {}
  // O Firefox devolve as permissões quando a extensão é instalada novamente: aqui elas estão sempre dadas.
  const navegador = {
    storage: { local: { get: async () => structuredClone(guardado), set: async novo => { Object.assign(guardado, novo) } } },
    permissions: { contains: async () => true, getAll: async () => ({ origins: ['*://*.sistema.gov.br/*', ...contratos] }) }
  }
  assert.equal(await impressao.temAcessoProprio(navegador, contratos, 'contratos'), true)
  assert.equal(await impressao.acessoRevogado(navegador, 'contratos'), false) // sem anotação: não foi revogado
  await impressao.anotarAcessoProprio(navegador, 'contratos', false)
  assert.equal(await impressao.temAcessoProprio(navegador, contratos, 'contratos'), false)
  assert.equal(await impressao.acessoRevogado(navegador, 'contratos'), true)
  await impressao.anotarAcessoProprio(navegador, 'contratos', true)
  assert.equal(await impressao.temAcessoProprio(navegador, contratos, 'contratos'), true)
})

test('impressão: o padrão do manifest cobre contratos, atas e compras do sistema.gov.br', () => {
  const re = new RegExp('^' + impressao.ORIGENS_SISTEMA_GOV[0].replace(/[.]/g, '\\.').replace(/\*/g, '.*') + '$')
  assert.ok(re.test('https://contratos.sistema.gov.br/arp/adesao/161847/show'))
  assert.ok(re.test('https://compras.sistema.gov.br/'))
  assert.ok(!re.test('https://sei.ifto.edu.br/sei/'))
})

// v0.56.2: página inteira ao imprimir no SEI.
test('impressão: a altura da tela do SEI volta a crescer na impressão, ligada por padrão', () => {
  assert.equal(PADROES.impressaoPaginaInteira, true)
  assert.match(impressao.ESTILO_PAGINA_INTEIRA, /^@media print/)
  for (const id of ['divInfraAreaGlobal', 'divInfraAreaTela', 'divInfraAreaTelaD']) assert.match(impressao.ESTILO_PAGINA_INTEIRA, new RegExp('#' + id))
  assert.match(impressao.ESTILO_PAGINA_INTEIRA, /height:\s*auto\s*!important/)
  assert.match(impressao.ESTILO_PAGINA_INTEIRA, /\.divAreaGrafico\s*{\s*width:\s*auto\s*!important/)
  assert.match(impressao.ESTILO_PAGINA_INTEIRA, /overflow:\s*visible\s*!important/)
})
