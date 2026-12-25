const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

// v0.66.3: o site da CGU baixa um Blob sem tipo num link criado na hora; só a cópia da extensão deve ficar.
async function baixar (conteudo) {
  const feito = { baixados: 0, enviados: [] }
  class Ancora { click () { feito.baixados++ } }
  class Xhr { open () {} }
  const window = { location: { origin: 'x' }, postMessage: recado => feito.enviados.push(recado), fetch: async () => ({}) }
  const contexto = { window, console: { log () {} }, btoa, Blob, Uint8Array, URL: { createObjectURL: () => 'blob:1' }, HTMLAnchorElement: Ancora, XMLHttpRequest: Xhr }
  vm.createContext(contexto)
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'sites', 'cgu', 'captura-pdf.js'), 'utf8'), contexto)
  const link = new Ancora()
  link.href = contexto.URL.createObjectURL(new Blob([conteudo]))
  link.click()
  await new Promise(resolver => setTimeout(resolver, 30))
  return feito
}

test('CGU: o PDF vai para a extensão e o site não baixa a segunda cópia', async () => {
  const feito = await baixar('%PDF-1.4 certidao')
  assert.equal(feito.enviados.length, 1)
  assert.equal(feito.baixados, 0)
})

test('CGU: o que não é PDF é baixado pelo site, como antes', async () => {
  const feito = await baixar('outra coisa')
  assert.equal(feito.enviados.length, 0)
  assert.equal(feito.baixados, 1)
})
