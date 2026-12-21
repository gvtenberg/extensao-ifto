// v0.57.0 (spec consulta-direta-saldo-empenho, etapa 1): regras puras da consulta direta do saldo.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const saldo = require('../comum/saldo-empenho.js')

test('endereço do saldo: só com id numérico que veio da lista do site', () => {
  assert.equal(saldo.enderecoDoSaldo(14236723), '/consultasaldocontabilempenho/14236723/0')
  assert.equal(saldo.enderecoDoSaldo('14236723'), '/consultasaldocontabilempenho/14236723/0')
  for (const ruim of ['', null, undefined, 'abc', '12/3', '1 2', '-5']) assert.equal(saldo.enderecoDoSaldo(ruim), null, String(ruim))
})

test('leitura do saldo: valor, 0,00; vazio, HTML, HTML com valor dentro, negativo e erro = não li (null)', () => {
  assert.equal(saldo.lerSaldo('306.969,36'), 30696936)
  assert.equal(saldo.lerSaldo(' 82,77\n'), 8277)
  assert.equal(saldo.lerSaldo('0,00'), 0)
  for (const ruim of ['', '   ', '<html><body>82,77</body></html>', '<p>Erro</p>', '-1.000,00', 'Saldo: 82,77', '82.77', '1234,56', 'Server Error', null, undefined, 82.77]) assert.equal(saldo.lerSaldo(ruim), null, String(ruim))
})

test('empenhos do campus dos anos pedidos, sem repetidos e sem outra unidade', () => {
  const itens = [
    { id: 1, descricao: '2026NE000013 - (UG 158336) - 13.019.295/0002-70' },
    { id: 1, descricao: '2026NE000013 - (UG 158336) - 13.019.295/0002-70' },
    { id: 2, descricao: '2026NE000099 - (UG 158131) - 13.019.295/0002-70' },
    { id: 3, descricao: '2023NE000001 - (UG 158336) - 13.019.295/0002-70' },
    { id: 4, descricao: '2025NE000040 - (UG 158336) - 13.019.295/0002-70' },
    null
  ]
  assert.deepEqual(saldo.doCampusDosAnos(itens, ['2026', '2025', '2024']).map(item => item.id), [1, 4])
})

test('ordem da lista: com saldo (ano, depois número como número), depois não lido, depois 0,00', () => {
  const lista = [
    { numero: '2026NE5', saldo: 0 },
    { numero: '2026NE116', saldo: 100 },
    { numero: '2024NE1', saldo: null },
    { numero: '2026NE13', saldo: 50 },
    { numero: '2025NE40', saldo: 10 }
  ]
  assert.deepEqual(saldo.ordenarEmpenhos(lista).map(item => item.numero), ['2025NE40', '2026NE13', '2026NE116', '2024NE1', '2026NE5'])
})
