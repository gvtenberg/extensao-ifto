const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

// v0.66.3: o site da CGU manda para a tela de login quando recusa o pedido; a extensão não pode ficar esperando.
test('CGU: a tela de login encerra a consulta com o motivo', async () => {
  const entregues = []
  const contexto = {
    console: { log () {}, info () {}, warn () {}, error () {} },
    location: { pathname: '/signin' },
    window: { addEventListener () {} },
    document: { querySelector: () => null, getElementById: () => null },
    ExtensaoIFTO: {
      habilitacao: { formatarCpf: texto => texto, cpfParaConsole: texto => texto },
      ajudas: { esperar: async () => {}, soDigitos: texto => texto.replace(/\D/g, '') },
      regrasSicafCnpj: { formatarCnpj: texto => texto },
      habilitacaoPagina: { comecarPagina: async () => ({ log: Object.assign(() => {}, { erro () {} }), pedido: { documento: '10742006000350', esperaMs: 50 } }) },
      avisoDoSite: { criarAviso: () => ({}) },
      recadoFundo: { entregarPagina: resultado => entregues.push(resultado) }
    }
  }
  contexto.globalThis = contexto
  vm.createContext(contexto)
  await vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'sites', 'cgu', 'certidao.js'), 'utf8'), contexto)
  assert.equal(entregues.length, 1)
  assert.match(entregues[0].erro, /login/)
})
