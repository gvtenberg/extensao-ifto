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

test('impressão: sozinha no Contratos.gov.br; nos outros sites, só com permissão opcional', () => {
  const contratos = manifesto.content_scripts.find(c => c.matches.includes(impressao.ORIGENS_CONTRATOS[0]))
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
