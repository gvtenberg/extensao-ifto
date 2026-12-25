// v0.60.0 (saiu de habilitacao-fundo.test.js): as partes de fundo de verdade num navegador de mentira (abas,
// memória e downloads guardados em listas).
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const raiz = path.join(__dirname, '..')
const manifest = JSON.parse(fs.readFileSync(path.join(raiz, 'manifest.json'), 'utf8'))

function carregar () {
  const memoria = { configuracoes: { debug: true } } // v0.55.6: sem o debug o console fica calado
  const feito = { abas: [], fechadas: [], recados: [], downloads: [], linhas: [] }
  let proximaAba = 100
  const nada = { addListener () {} }
  const qualquer = new Proxy(function () {}, {
    get: (alvo, nome) => nome === 'then' ? undefined : (/^on[A-Z]/.test(String(nome)) ? nada : qualquer),
    apply: () => Promise.resolve({})
  })
  const com = partes => new Proxy(partes, { get: (alvo, nome) => nome in alvo ? alvo[nome] : qualquer[nome] })
  const area = com({
    get: async chave => chave in memoria ? { [chave]: structuredClone(memoria[chave]) } : {},
    set: async valores => { Object.assign(memoria, structuredClone(valores)) },
    remove: async chaves => { for (const chave of [].concat(chaves)) delete memoria[chave] }
  })
  const navegador = com({
    permissions: com({ contains: async () => true }),
    storage: com({ local: area }),
    tabs: com({
      create: async dados => { const aba = { id: ++proximaAba, ...dados }; feito.abas.push(aba); return aba },
      remove: async id => { feito.fechadas.push(id) },
      update: async () => ({}),
      sendMessage: async (id, recado) => { feito.recados.push(recado); return { recebido: true } }
    }),
    downloads: com({ download: async dados => { feito.downloads.push(dados); return 1 } })
  })
  const anotar = (...partes) => feito.linhas.push(partes.map(String).join(' '))
  const contexto = { console: { log: anotar, info: anotar, warn: anotar, error: anotar }, AbortController, AbortSignal, URLSearchParams, Response, URL, Blob: globalThis.Blob, TextDecoder, TextEncoder, setTimeout: () => 0, clearTimeout () {}, setInterval: () => 0, clearInterval () {}, atob, btoa, structuredClone, fetch: () => Promise.reject(new Error('sem rede')) }
  contexto.globalThis = contexto
  contexto.browser = navegador
  vm.createContext(contexto)
  for (const arquivo of manifest.background.scripts.filter(nome => !/pdf-texto|zxing|tesseract/.test(nome))) {
    vm.runInContext(fs.readFileSync(path.join(raiz, arquivo), 'utf8'), contexto, { filename: arquivo })
  }
  const rodar = codigo => vm.runInContext(codigo, contexto)
  return { rodar, feito, memoria, contexto }
}
const CNPJ = '10742006000350'
const ABA = { id: 1, windowId: 1, index: 0 }
const esperar = async () => { for (let i = 0; i < 50; i++) await new Promise(resolver => setImmediate(resolver)) }

module.exports = { carregar, CNPJ, ABA, esperar }
