// Tempos dos testes no navegador: ordem da fila, soma e o que fica guardado entre rodadas.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { ordenar, somarPor, guardar } = require('../scripts/tempos-dos-testes.js')

test('tempos dos testes: o mais demorado primeiro, o nunca medido na frente, sem medida a ordem não muda', () => {
  const fila = ['a', 'b', 'c', 'd'].map(nome => ({ arquivo: 'testes/navegador/x.js', nome }))
  const nomes = tempos => ordenar(fila, tempos).map(t => t.nome).join('')
  assert.equal(nomes({}), 'abcd')
  assert.equal(nomes({ 'x.js::a': { ms: 10 }, 'x.js::b': { ms: 30 }, 'x.js::d': { ms: 20 } }), 'cbda')
})

test('tempos dos testes: soma por linha, com vezes e tarefas', () => {
  const tempos = { t1: { medidas: [{ onde: 'a:1', ms: 5, vezes: 2 }, { onde: 'b:1', ms: 9 }] }, t2: { medidas: [{ onde: 'a:1', ms: 7, vezes: 1 }] } }
  assert.deepEqual(somarPor(tempos, t => t.medidas, m => m.onde).map(([n, s]) => [n, s.ms, s.vezes, s.tarefas.size]), [['a:1', 12, 3, 2], ['b:1', 9, 1, 1]])
})

test('tempos dos testes: guarda as tarefas que não rodaram e tira as que não existem mais', t => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'tempos-'))
  t.after(() => fs.rmSync(pasta, { recursive: true, force: true }))
  const arquivo = path.join(pasta, 'x', 'tempos.json')
  guardar({ a: 1, b: 1 }, new Set(['a', 'b']), arquivo)
  guardar({ a: 2 }, new Set(['a', 'c']), arquivo)
  assert.deepEqual(JSON.parse(fs.readFileSync(arquivo, 'utf8')), { a: 2 })
})
