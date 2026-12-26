// v0.38.0: fundo.js foi dividido em partes. Este teste carrega todas as partes de fundo, na ordem do
// manifest.json, num navegador de mentira, e confere que nada falta (cada recado chega a uma função que existe).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const raiz = path.join(__dirname, '..')
const manifest = JSON.parse(fs.readFileSync(path.join(raiz, 'manifest.json'), 'utf8'))

function navegadorDeMentira () {
  const ouvinte = () => ({ addListener () {} })
  const qualquer = new Proxy(function () {}, {
    get: (alvo, nome) => nome === 'then' ? undefined : (['onMessage', 'onInstalled', 'onStartup', 'onClicked', 'onRemoved', 'onUpdated', 'onChanged', 'onAdded'].includes(nome) ? ouvinte() : qualquer),
    apply: () => Promise.resolve({})
  })
  return qualquer
}

test('fundo: todas as partes carregam juntas e cada recado tem a sua função', () => {
  const contexto = { console, URL, Blob: globalThis.Blob, TextDecoder, TextEncoder, setTimeout, clearTimeout, setInterval, clearInterval, atob, btoa, fetch: () => Promise.reject(new Error('sem rede')) }
  contexto.globalThis = contexto
  contexto.browser = navegadorDeMentira()
  vm.createContext(contexto)
  // pdf-texto.js precisa do pdf.js e o ZXing (v0.54.0) do BigInt e o Tesseract (v0.54.2) de um navegador de verdade: não rodam neste navegador de mentira, ficam de fora.
  for (const arquivo of manifest.background.scripts.filter(nome => !nome.includes('pdf-texto') && !nome.includes('zxing') && !nome.includes('tesseract'))) {
    vm.runInContext(fs.readFileSync(path.join(raiz, arquivo), 'utf8'), contexto, { filename: arquivo })
  }
  const fundo = fs.readFileSync(path.join(raiz, 'fundo/fundo.js'), 'utf8')
  const chamadas = [...fundo.matchAll(/case '[^']+': return ([a-zA-Z]+)\((?:(?:\(\) => )?([a-zA-Z]+)[()])?/g)].flatMap(([, funcao, dentro]) => /^(anotarAbertura|depoisDeAbrir)$/.test(funcao) ? [funcao, dentro] : [funcao])
  assert.ok(chamadas.length > 20)
  for (const nome of new Set(chamadas)) assert.equal(vm.runInContext(`typeof ${nome}`, contexto), 'function', nome)
  // Chrome: fundo.js carrega as mesmas partes com importScripts (menos o OCR, v0.54.2: um service worker não cria trabalhadores; no Chrome o OCR fica para uma página offscreen).
  for (const arquivo of manifest.background.scripts.filter(nome => nome.startsWith('fundo/') && nome !== 'fundo/fundo.js' && nome !== 'fundo/ocr-nota.js')) {
    assert.ok(fundo.includes(`'/${arquivo}'`), arquivo)
  }
})
