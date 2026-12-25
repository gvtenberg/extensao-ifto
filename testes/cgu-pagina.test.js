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

test('CGU: entra pela página inicial, espera a lista de certidões e só então consulta', async () => {
  const passos = []
  let tela = 'inicio'
  let esperas = 0
  const entregues = []
  const campo = { id: 'cpfCnpj' }
  const botao = (nome, fazer) => ({ click () { passos.push(nome); if (fazer) fazer() } })
  const contexto = {
    console: { log () {}, info () {}, warn () {}, error () {} },
    location: { pathname: '/' },
    window: { addEventListener () {} },
    document: {
      querySelector (seletor) {
        if (seletor.startsWith('a[href="/consulta-certidao"]')) return tela === 'inicio' ? botao('entes', () => { tela = 'form' }) : null
        if (seletor.startsWith('input[type="checkbox"]')) return esperas >= 5 ? {} : null
        return null
      },
      querySelectorAll: () => [],
      getElementById: id => tela !== 'form' ? null : id === 'cpfCnpj' ? campo : botao('consultar', () => { contexto.location.pathname = '/signin' })
    },
    ExtensaoIFTO: {
      habilitacao: { formatarCpf: texto => texto, cpfParaConsole: texto => texto },
      ajudas: { esperar: async () => { esperas++ }, soDigitos: texto => texto.replace(/\D/g, ''), escreverNoCampo: () => passos.push('cnpj com a lista ' + (esperas >= 5)) },
      regrasSicafCnpj: { formatarCnpj: texto => texto },
      habilitacaoPagina: { comecarPagina: async () => ({ log: Object.assign(() => {}, { erro () {} }), pedido: { documento: '10742006000350', esperaMs: 2000 } }) },
      avisoDoSite: { criarAviso: () => ({}) },
      recadoFundo: { entregarPagina: resultado => entregues.push(resultado) }
    }
  }
  contexto.globalThis = contexto
  vm.createContext(contexto)
  await vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'sites', 'cgu', 'certidao.js'), 'utf8'), contexto)
  assert.deepEqual(passos, ['entes', 'cnpj com a lista true', 'consultar'])
})
