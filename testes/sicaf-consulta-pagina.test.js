const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

// v0.66.3: sites/sicaf/consulta.js numa página de mentira, com o resultado da pesquisa já na tela.
const CNPJ = '10742006000350'
const script = fs.readFileSync(path.join(__dirname, '..', 'sites', 'sicaf', 'consulta.js'), 'utf8')

async function rodarPagina (relatorios, { semCampo = false } = {}) {
  const enviados = []
  const elemento = { id: 'x', click () {} }
  const linha = { querySelector: seletor => seletor.startsWith('a[') ? elemento : { textContent: 'linha' } }
  const contexto = {
    console: { log () {}, info () {}, warn () {}, error () {} },
    location: { href: 'consulta', toString () { return this.href } },
    window: { addEventListener () {} },
    document: { readyState: 'complete', querySelectorAll: () => semCampo ? [] : [linha], querySelector: () => elemento, getElementById: () => null },
    setTimeout
  }
  contexto.globalThis = contexto
  contexto.ExtensaoIFTO = {
    sicaf: { paginaDoCompras: () => 'consulta', formatarCnpj: texto => texto, lerLinhaDoResultado: () => ({ cnpj: CNPJ, nome: 'EMPRESA' }), paraBase64: () => 'JVBERg==', URL_CONSULTA_SICAF: 'consulta' },
    ajudas: { esperar: async () => {} },
    avisoDoSite: { criarAviso: () => ({}) },
    sicafRelatorio: { textoDosErros: () => '', pegarPdfComNovasTentativas: async () => new Uint8Array(1), pesquisarCnpj: async () => {} },
    recadoFundo: {
      pedirOuErro: async recado => {
        enviados.push(recado)
        if (recado.tipo !== 'sicafQualCnpj') return {}
        return enviados.length === 1 ? { cnpj: CNPJ, posicao: 0, total: 1, relatorios } : { fim: true }
      }
    }
  }
  vm.createContext(contexto)
  // Sem o campo, a pesquisa é a de verdade (sites/sicaf/relatorio.js).
  if (semCampo) {
    const { sicafRelatorio, ajudas } = contexto.ExtensaoIFTO
    Object.assign(contexto.ExtensaoIFTO, { registro: { criar: () => () => {} }, ajudas: { ...ajudas, soDigitos: texto => texto } })
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'sites', 'sicaf', 'relatorio.js'), 'utf8'), contexto)
    contexto.ExtensaoIFTO.sicafRelatorio = { ...sicafRelatorio, pesquisarCnpj: contexto.ExtensaoIFTO.sicafRelatorio.pesquisarCnpj }
  }
  await vm.runInContext(script, contexto)
  return enviados.find(recado => recado.tipo === 'sicafPdf')
}

test('SICAF: a situação do fornecedor e os outros relatórios chegam juntos', async () => {
  const recado = await rodarPagina(['sicaf-ativas', 'sicaf-impeditivas', 'sicaf-indiretos'])
  assert.equal(recado.erro, undefined)
  assert.equal(recado.arquivo, 'JVBERg==')
  assert.deepEqual(Object.keys(recado.relatorios), ['sicaf-ativas', 'sicaf-impeditivas', 'sicaf-indiretos'])
})

test('SICAF: sem relatórios a mais, só a situação', async () => {
  const recado = await rodarPagina([])
  assert.equal(recado.arquivo, 'JVBERg==')
  assert.equal(recado.relatorios, undefined)
})

test('SICAF: página sem o campo CNPJ vai com a marca, e o texto para as notas da CGOC é o de sempre', async () => {
  const recado = await rodarPagina([], { semCampo: true })
  assert.equal(recado.erro, 'Não encontrei o campo CNPJ na página do SICAF.')
  assert.equal(recado.semConsulta, true)
})
