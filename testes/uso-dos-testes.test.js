// scripts/uso-dos-testes.js: quais testes do navegador usam o que mudou (npm run testar-navegador -- --mudados).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const vm = require('node:vm')
const { AVISO, identificar, marcar, lerUso, guardarUso, motivos, semTeste } = require('../scripts/uso-dos-testes.js')

// nome da função → identidade
const ids = (codigo, arquivo = 'comum/x.js', outros = {}) => new Map(identificar({ ...outros, [arquivo]: codigo })[arquivo].map(({ nome, id }) => [nome.replace(arquivo + ' ', ''), id]))
const mudaram = (antes, depois) => [...ids(antes)].filter(([, id]) => ![...ids(depois).values()].includes(id)).map(([nome]) => nome)

const BASE = `(function () {
  const LIMITE = 10 // comentário
  function somar (a, b) { return a + b + LIMITE }
  const dobro = n => n * 2
  function lista (itens) { return itens.map(item => dobro(item)) }
  globalThis.api = { somar, lista }
})()`

test('comentário, espaço e linha nova não mudam nada', () => {
  assert.deepEqual(mudaram(BASE, BASE.replace('// comentário', '/* outro */\n\n')), [])
})
test('só a função mexida muda, nem a de fora nem a do lado', () => {
  assert.deepEqual(mudaram(BASE, BASE.replace('a + b', 'a - b')), ['somar'])
  assert.deepEqual(mudaram(BASE, BASE.replace('n * 2', 'n * 3')), ['dobro'])
})
test('a constante mudada muda quem a usa', () => {
  assert.deepEqual(mudaram(BASE, BASE.replace('LIMITE = 10', 'LIMITE = 20')), ['somar'])
})
test('constante solta de um arquivo de fundo muda quem a usa em outro arquivo', () => {
  const uso = 'function esperar () { return PRAZO }'
  const com = valor => ids(uso, 'fundo/b.js', { 'fundo/a.js': `const PRAZO = ${valor}` }).get('esperar')
  assert.notEqual(com(1), com(2))
})
test('variável que só muda de lugar, para antes ou depois de uma ordem que a usa, muda quem a usa', () => {
  const certo = '(function () { const LIGADO = 1; comecar(); function comecar () { return LIGADO } })()'
  const tarde = '(function () { comecar(); const LIGADO = 1; function comecar () { return LIGADO } })()'
  assert.deepEqual(mudaram(tarde, certo), ['comecar'])
  assert.deepEqual(mudaram('const A = 1; const B = A; usar(B)', 'const B = A; const A = 1; usar(B)'), ['(arquivo)'])
})
test('função nova que ninguém chama não muda nada; entregue pelo arquivo também não; deixar de entregar muda', () => {
  const nova = BASE.replace('  globalThis.api', '  function nova () {}\n  globalThis.api')
  assert.deepEqual(mudaram(BASE, nova), [])
  assert.deepEqual(mudaram(BASE, nova.replace('{ somar,', '{ nova, somar,')), [])
  const entregas = codigo => identificar({ 'comum/x.js': codigo })['comum/x.js'].flatMap(funcao => funcao.entregas)
  assert.equal(entregas(BASE).length, 2)
  assert.deepEqual(entregas(BASE.replace('{ somar, lista }', '{ lista }')), entregas(BASE).slice(1))
})
test('recado novo no fundo não muda os outros; o recado mexido muda só ele', () => {
  const fundo = "function tratar (r) { switch (r.tipo) { case 'a': return um(); case 'b': case 'c': return dois() } }"
  assert.deepEqual(mudaram(fundo, fundo.replace("case 'b'", "case 'n': return nova(); case 'b'")), [])
  assert.deepEqual(mudaram(fundo, fundo.replace('dois()', 'tres()')), ["tratar/case 'b','c'"])
})
test('switch em que um caso continua no seguinte é da função inteira', () => {
  const codigo = 'function f (x) { switch (x) { case 1: a(); case 2: return b() } }'
  assert.deepEqual(mudaram(codigo, codigo.replace('b()', 'c()')), ['f'])
})
test('função apagada ou com outro nome deixa de existir', () => {
  assert.ok(mudaram(BASE, BASE.replace('function somar', 'function juntar')).includes('somar'))
})
test('função sem nome mexida não muda as outras sem nome', () => {
  const dois = 'function ligar () { a(() => 1); b(() => 2) }'
  assert.equal(mudaram(dois, dois.replace('=> 2', '=> 3')).length, 1)
})

test('o aviso não muda o resultado do código e sai uma vez por função', () => {
  const codigo = `'use strict'
const objeto = () => ({ a: 1 })
const encaixada = a => b => a + b
class Base { constructor () { this.x = 1 } }
class Filha extends Base { constructor () { super(); this.y = 2 } get soma () { return this.x + this.y } }
async function* gerar () { yield 1 }
function escolher (x) { switch (x) { case 'a': case 'b': return 1; case 'c': { return 2 } default: return 3 } }
function semPonto () { 'use strict'; return this === undefined }
const texto = \`v\${(() => 5)()}\`
saida = [objeto(), encaixada(1)(2), new Filha().soma, semPonto(), objeto().a, texto, escolher('b'), escolher('z')]`
  const rodar = fonte => { const avisos = []; const pendentes = []; const mundo = { saida: null, console: { log: linha => avisos.push(...linha.slice(AVISO.length).split(' ')) }, queueMicrotask: tarefa => pendentes.push(tarefa) }; vm.runInNewContext(fonte.replace(/^'use strict'\n/, ''), mundo); pendentes.forEach(tarefa => tarefa()); return { saida: JSON.stringify(mundo.saida), avisos } }
  const funcoes = identificar({ 'comum/x.js': codigo })['comum/x.js']
  const marcado = marcar(codigo, funcoes)
  assert.match(marcado, /^'use strict'/)
  const { saida, avisos } = rodar(marcado)
  assert.equal(saida, rodar(codigo).saida)
  assert.equal(new Set(avisos).size, avisos.length)
  const usadas = new Set(avisos)
  assert.deepEqual(funcoes.filter(({ id }) => !usadas.has(id)).map(({ nome }) => nome), ['comum/x.js gerar', "comum/x.js escolher/case 'c'"])
})

test('função que mudou e nenhum teste usa é avisada; sem rodada completa não há o que comparar', () => {
  const projeto = { funcoes: { 'comum/x.js': [{ id: 'novo', nome: 'x novo' }, { id: 'igual', nome: 'x igual' }, { id: 'usado', nome: 'x usado' }], 'scripts/y.js': [{ id: 'outro', nome: 'y' }] } }
  assert.deepEqual(semTeste(projeto, { ids: ['usado'], completa: ['igual'] }), ['x novo'])
  assert.deepEqual(semTeste(projeto, { ids: [] }), [])
})
test('fica guardado quem passou; quem falhou e quem não existe mais saem; o motivo é a função que mudou', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'extensao-ifto-uso-'))
  const arquivo = path.join(pasta, 'uso.json')
  try {
    const nomes = new Map([['a1', 'x a'], ['b1', 'x b'], ['c1', 'x c']])
    guardarUso({ um: ['a1', 'b1'], dois: ['b1'], tres: ['c1'] }, new Set(['um', 'dois', 'tres']), nomes, { arquivo })
    guardarUso({ dois: null }, new Set(['um', 'dois']), nomes, { arquivo })
    const uso = lerUso(arquivo)
    assert.deepEqual(Object.keys(uso.testes), ['um'])
    assert.deepEqual([...motivos(['um', 'dois'], uso, new Set(['a1', 'b1']))], [['um', ''], ['dois', 'ainda sem registro de quando passou']])
    assert.equal(motivos(['um'], uso, new Set(['a1', 'b2'])).get('um'), 'x b')
  } finally { fs.rmSync(pasta, { recursive: true }) }
})
