// v0.60.0 (saiu de habilitacao-fundo.test.js): as partes de fundo de verdade num navegador de mentira (abas,
// memória e downloads guardados em listas).
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const raiz = path.join(__dirname, '..')
const manifest = JSON.parse(fs.readFileSync(path.join(raiz, 'manifest.json'), 'utf8'))

// v0.66.4 (spec salvar-habilitacao): pasta de downloads de mentira. O histórico (itens) e o disco são separados, como no
// navegador. "arquivos": caminho -> número do download que o gravou ('antigo' = já estava lá). falhar(caminho) = 'erro'
// (interrompido) ou 'parado' (nunca termina); naoApagar = o navegador não consegue apagar.
function discoDeMentira (feito, { espaco = '' } = {}) {
  const raizDoDisco = '/casa/Downloads/'
  const disco = { arquivos: new Map(), itens: [], apagados: [], cancelados: [], falhar: () => '', aoGravar: () => {}, naoApagar: false, por: caminho => disco.arquivos.set(raizDoDisco + caminho, 'antigo'), nomes: () => [...disco.arquivos.keys()].map(caminho => caminho.split('/').pop()).sort() }
  const nomeLivre = caminho => {
    let livre = caminho
    for (let n = 1; disco.arquivos.has(livre); n++) livre = caminho.replace(/(\.\w+)$/, `${espaco}(${n})$1`)
    return livre
  }
  const achar = id => disco.itens.find(item => item.id === id)
  const downloads = {
    download: async dados => {
      feito.downloads.push(dados)
      const id = feito.downloads.length
      const pedido = raizDoDisco + dados.filename
      const item = { id, filename: dados.conflictAction === 'overwrite' ? pedido : nomeLivre(pedido), state: 'complete', exists: true }
      const falha = disco.falhar(dados.filename)
      if (falha) Object.assign(item, falha === 'erro' ? { state: 'interrupted', error: 'FILE_FAILED' } : { state: 'in_progress' })
      else disco.arquivos.set(item.filename, id)
      disco.itens.push(item)
      await disco.aoGravar(item)
      return id
    },
    search: async ({ id, filenameRegex }) => disco.itens.filter(item => (id === undefined || item.id === id) && (!filenameRegex || new RegExp(filenameRegex).test(item.filename))).map(item => ({ ...item })),
    removeFile: async id => { if (disco.naoApagar) throw new Error('arquivo em uso'); disco.apagados.push(achar(id).filename); disco.arquivos.delete(achar(id).filename) },
    erase: async ({ id }) => { disco.itens = disco.itens.filter(item => id !== undefined && item.id !== id) },
    cancel: async id => { disco.cancelados.push(id); if (achar(id).state === 'in_progress') achar(id).state = 'interrupted' }
  }
  return { disco, downloads }
}

function carregar (opcoes) {
  const memoria = { configuracoes: { debug: true } } // v0.55.6: sem o debug o console fica calado
  const feito = { abas: [], fechadas: [], atualizadas: [], recados: [], downloads: [], linhas: [], naTela: 1, enderecos: {} }
  const { disco, downloads } = discoDeMentira(feito, opcoes)
  let proximaAba = 100
  const nada = { addListener () {} }
  // v0.66.5: os eventos das abas guardam quem escuta, para o teste dispará-los.
  const evento = () => { const ouvintes = []; return { addListener: f => ouvintes.push(f), removeListener: f => { const i = ouvintes.indexOf(f); if (i >= 0) ouvintes.splice(i, 1) }, disparar: (...args) => Promise.all(ouvintes.map(f => f(...args))) } }
  const eventos = { onUpdated: evento(), onRemoved: evento() }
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
      create: async dados => { const aba = { id: ++proximaAba, ...dados }; feito.abas.push(aba); if (dados.active !== false) feito.naTela = aba.id; return aba },
      get: async id => ({ id, active: feito.naTela === id, url: feito.enderecos[id] }),
      remove: async id => { feito.fechadas.push(id) },
      update: async (id, mudanca) => { feito.atualizadas.push({ id, ...mudanca }); if (mudanca.active) feito.naTela = id; return {} },
      ...eventos,
      sendMessage: async (id, recado) => { feito.recados.push(recado); return { recebido: true } }
    }),
    downloads: com(downloads)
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
  return { rodar, feito, memoria, contexto, disco, eventos }
}
const CNPJ = '10742006000350'
const ABA = { id: 1, windowId: 1, index: 0 }
const esperar = async () => { for (let i = 0; i < 50; i++) await new Promise(resolver => setImmediate(resolver)) }

module.exports = { carregar, CNPJ, ABA, esperar }
