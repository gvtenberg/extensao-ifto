// Falhas guardadas dos testes no navegador, e a troca de trecho na cópia da extensão.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { guardarFalha, falhasGuardadas } = require('../scripts/falhas-dos-testes.js')
const { trocarExato, lerQuebra } = require('./navegador/copia-da-extensao.js')

test('falhas dos testes: uma pasta por falha, a nova nunca no lugar da antiga', t => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'falhas-'))
  t.after(() => fs.rmSync(base, { recursive: true, force: true }))
  const tarefa = path.join(base, 't1')
  fs.mkdirSync(path.join(tarefa, '1'), { recursive: true })
  fs.writeFileSync(path.join(tarefa, '1', 'console.txt'), 'linha')
  const destino = path.join(base, 'falhas')
  const opcoes = { destino, agora: new Date(2026, 11, 25, 9, 5, 7) }
  const teste = { arquivo: 'testes/navegador/sei-a.navegador.js', nome: 'T1 – Não abre: "x"' }
  const pastas = [1, 2].map(n => guardarFalha(teste, tarefa, 'saída ' + n, opcoes))
  assert.deepEqual(pastas.map(p => path.basename(p)), ['2026-12-25-090507-sei-a-T1-Nao-abre-x', '2026-12-25-090507-sei-a-T1-Nao-abre-x-2'])
  assert.equal(fs.readFileSync(path.join(pastas[0], 'saida.txt'), 'utf8'), 'saída 1')
  assert.equal(fs.readFileSync(path.join(pastas[1], '1', 'console.txt'), 'utf8'), 'linha')
  assert.match(falhasGuardadas(destino, Date.now() + 3 * 86400000 + 1000)[0], /\(há 3 dias\)$/)
  assert.deepEqual(falhasGuardadas(path.join(base, 'nada')), [])
})

test('troca na cópia da extensão: trecho que sumiu ou aparece mais vezes é erro', () => {
  assert.equal(trocarExato('a $1 b', '$1', '$&'), 'a $& b')
  assert.equal(trocarExato('x x', 'x', 'y', 2), 'y y')
  assert.throws(() => trocarExato('x x', 'x', 'y'), /aparece 2 vez/)
  assert.throws(() => trocarExato('abc', 'x', 'y'), /aparece 0 vez/)
  assert.deepEqual(lerQuebra('fundo/a.js::x()::'), ['fundo/a.js', 'x()', ''])
  assert.throws(() => lerQuebra('fundo/a.js::x()'), /QUEBRAR pede/)
})

test('pausas encurtadas nos testes: cada trecho continua na extensão, o número certo de vezes', () => {
  const { PAUSAS } = require('./navegador/pausas.js')
  for (const [arquivo, antigo, novo, vezes] of PAUSAS) trocarExato(fs.readFileSync(path.join(__dirname, '..', arquivo), 'utf8'), antigo, novo, vezes)
})
