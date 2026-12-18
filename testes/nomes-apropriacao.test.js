const { test } = require('node:test')
const assert = require('node:assert/strict')
const n = require('../comum/nomes-apropriacao.js')

// v0.56.0 (spec nomes-situacoes-apropriacao, etapa 5).
const LISTA = [{ codigo: '2026NP001666', nome: 'Banco do Brasil S.A.' }, { codigo: '2025DD000016', nome: 'Alfa Ltda' }]

test('nomes das apropriações: lê uma linha por código e ignora o que não vale', () => {
  const texto = '2026NP001666 = Banco do Brasil S.A.\n  2025dd000016=Alfa   Ltda \nlinha sem igual\nXX = nada\n2026NP000001 =\n2026NP000002 = Com = igual'
  assert.deepEqual(n.lerNomes(texto), [
    { codigo: '2026NP001666', nome: 'Banco do Brasil S.A.' },
    { codigo: '2025DD000016', nome: 'Alfa Ltda' },
    { codigo: '2026NP000002', nome: 'Com = igual' }
  ])
})

test('nomes das apropriações: código repetido fica com o último nome; o texto volta igual', () => {
  const lista = n.lerNomes('2026NP001666 = Um\n2026NP001666 = Dois')
  assert.deepEqual(lista, [{ codigo: '2026NP001666', nome: 'Dois' }])
  assert.deepEqual(n.lerNomes(n.nomesEmTexto(LISTA)), LISTA)
})

test('nomes das apropriações: guardar troca o nome, nome vazio apaga, código inválido não entra', () => {
  assert.deepEqual(n.guardarNome(LISTA, '2026np001666', 'Outro'), [LISTA[1], { codigo: '2026NP001666', nome: 'Outro' }])
  assert.deepEqual(n.guardarNome(LISTA, '2026NP001666', '  '), [LISTA[1]])
  assert.deepEqual(n.guardarNome(LISTA, 'abc', 'Nome'), LISTA)
  assert.deepEqual(LISTA.length, 2)
})

test('nomes das apropriações: "código - nome", ou só o código quando não há nome', () => {
  assert.equal(n.textoComNome('2026NP001666', LISTA), '2026NP001666 - Banco do Brasil S.A.')
  assert.equal(n.textoComNome('2026NP000116', LISTA), '2026NP000116')
  assert.equal(n.textoComNome('2026NP001666', []), '2026NP001666')
})

test('nomes das apropriações: ordem do site quando desligada; nomeados primeiro em ordem alfabética quando ligada', () => {
  const site = ['2026NP000116', '2026NP001666', '2026NP000117', '2025DD000016', '2026NP001666']
  assert.deepEqual(n.ordenar(site, LISTA, false), site)
  assert.deepEqual(n.ordenar(site, LISTA, true), ['2025DD000016', '2026NP001666', '2026NP001666', '2026NP000116', '2026NP000117'])
  assert.deepEqual(n.ordenar(site, [], true), site)
})
