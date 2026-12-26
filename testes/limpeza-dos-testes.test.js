// Limpeza das sobras dos testes no navegador: só o que é de processo encerrado, e só nomes que os testes criam.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { sobras, apagarSobras, citada } = require('../scripts/limpeza-dos-testes.js')

function montar (t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'limpeza-'))
  t.after(() => fs.rmSync(base, { recursive: true, force: true }))
  const pastas = { temporaria: 'tmp', extensoes: 'ext', copias: 'copias', salvos: 'salvos' }
  for (const [k, v] of Object.entries(pastas)) { pastas[k] = path.join(base, v); fs.mkdirSync(pastas[k]) }
  // Encerrados: 11 e 12. Vivo: 21.
  return { ...pastas, vivo: pid => pid === '21', comandos: '' }
}
const nomes = lista => lista.map(x => path.basename(x.alvo)).sort()

test('limpeza dos testes: processo encerrado sai, rodando fica, nome parecido fica', t => {
  const o = montar(t)
  for (const n of ['extensao-ifto-testes-11', 'extensao-ifto-testes-21', 'extensao-ifto-perfil-12-aBc', 'extensao-ifto-perfil-21-aBc', 'extensao-ifto-perfil-XyZ123', 'chromium-11', 'outra']) fs.mkdirSync(path.join(o.temporaria, n))
  for (const n of ['extensao-11', 'extensao-21']) fs.mkdirSync(path.join(o.extensoes, n))
  assert.deepEqual(nomes(sobras(o)), ['extensao-11', 'extensao-ifto-perfil-12-aBc', 'extensao-ifto-testes-11'])
  apagarSobras(o)
  assert.deepEqual(fs.readdirSync(o.temporaria).sort(), ['chromium-11', 'extensao-ifto-perfil-21-aBc', 'extensao-ifto-perfil-XyZ123', 'extensao-ifto-testes-21', 'outra'])
  assert.deepEqual(fs.readdirSync(o.extensoes), ['extensao-21'])
})

test('limpeza dos testes: pasta citada na linha de comando de um navegador aberto fica', t => {
  const o = montar(t)
  fs.mkdirSync(path.join(o.temporaria, 'extensao-ifto-testes-11'))
  assert.equal(sobras({ ...o, comandos: 'chrome --user-data-dir=/tmp/extensao-ifto-testes-11/perfil' }).length, 0)
  assert.equal(citada('/tmp/extensao-ifto-testes-11', '/tmp/extensao-ifto-testes-112/x'), false)
})

test('limpeza dos testes: a lista apaga só as cópias com o número do processo, dentro da pasta das páginas salvas', t => {
  const o = montar(t)
  const fora = path.join(path.dirname(o.salvos), 'fora-11.html')
  for (const a of ['a-11.html', 'a-21.html', 'a-3611130.html', 'real.html']) fs.writeFileSync(path.join(o.salvos, a), '')
  fs.writeFileSync(fora, '')
  fs.writeFileSync(path.join(o.copias, '11.txt'), [...['a-11.html', 'a-3611130.html', 'real.html', 'nem-existe-11.html'].map(a => path.join(o.salvos, a)), fora].join('\n') + '\n')
  fs.writeFileSync(path.join(o.copias, '21.txt'), path.join(o.salvos, 'a-21.html') + '\n')
  apagarSobras(o)
  assert.deepEqual(fs.readdirSync(o.salvos).sort(), ['a-21.html', 'a-3611130.html', 'real.html'])
  assert.ok(fs.existsSync(fora))
  assert.deepEqual(fs.readdirSync(o.copias), ['21.txt'])
})
