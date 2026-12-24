// v0.60.1 (spec consulta-direta-saldo-empenho, etapa 4): regras puras do menu "Consultar Saldo Empenho".
const test = require('node:test')
const assert = require('node:assert')
const saldo = require('../comum/saldo-empenho.js')

test('número digitado: curto ou longo vira o longo; outra coisa não vale', () => {
  for (const texto of ['2026NE123', ' 2026ne000123 ', '2026 NE 123', '2026NE2026NE000123', '2027NE2026NE123']) assert.equal(saldo.numeroDigitado(texto), '2026NE000123', texto)
  assert.equal(saldo.comecoDoEmpenho(new Date(2026, 11, 31)), '2026NE')
  assert.equal(saldo.comecoDoEmpenho(new Date(2027, 0, 1)), '2027NE')
  for (const texto of ['', '123', 'NE123', '2026NE', '2026NE1234567', 'empenho 2026NE1', null]) assert.equal(saldo.numeroDigitado(texto), '', String(texto))
})

const linha = (ug, credor, numero) => ['', '158131 - IF DO TOCANTINS', ug, credor, 'Pregão', numero]
test('linhas das minutas: só o número exato, a UG do campus primeiro, sem repetir', () => {
  const numero = '2026NE000006'
  const achados = saldo.empenhosDasMinutas([
    linha('158131 - IF DO TOCANTINS', '14.211.195/0001-23 - AGENCIA - VIAGENS', numero),
    linha('158336 - IFTO/CAMPUS PALMAS', '04.795.101/0001-57 - FENIX', numero),
    linha('158336 - IFTO/CAMPUS PALMAS', '04.795.101/0001-57 - FENIX', numero), // repetida
    linha('158337 - IFTO/CAMPUS ARAGUAINA', '00.000.000/0001-91 - OUTRA', '2026NE000060'), // outro número
    linha(' - ', '00.000.000/0001-91 - SEM EMITENTE', numero),
    linha('158338 - X', '', numero)
  ], numero)
  assert.deepEqual(achados.map(a => [a.ug, a.fornecedor]), [['158336', 'FENIX'], ['158131', 'AGENCIA - VIAGENS']])
  assert.equal(achados[0].credor, '04.795.101/0001-57 - FENIX')
  assert.equal(achados[0].nomeUg, 'IFTO/CAMPUS PALMAS')
  assert.deepEqual(saldo.empenhosDasMinutas(null, numero), [])
})

test('id pelo autocomplete: um só com o número exato; "não encontrado", erro ou dois = nada', () => {
  const n = '2026NE000006'
  assert.equal(saldo.idDoAutocomplete([{ id: 14236723, numero: n }], n), '14236723')
  for (const resposta of [[{ id: n + 'empenho_nao_encontrado', numero: n }], { erro: 'Fornecedor não encontrado' }, [{ id: 1, numero: n }, { id: 2, numero: n }], [{ id: 3, numero: '2026NE000060' }], [], null]) assert.equal(saldo.idDoAutocomplete(resposta, n), '', JSON.stringify(resposta))
})

test('leitura dos subelementos: o primeiro por último, a soma na ordem da lista; parar no meio não continua', async () => {
  const ordem = []
  const subs = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  const valores = { a: 5095, b: 441300, c: 44313 }
  const lido = await saldo.lerSubelementos({ subs, lerTotal: async () => 490708, lerSub: async sub => { ordem.push(sub.id); return valores[sub.id] } })
  assert.deepEqual(ordem, ['b', 'c', 'a'])
  assert.deepEqual(lido.subs.map(s => s.id), ['a', 'b', 'c'])
  assert.equal(lido.saldo, 490708)
  let lidos = 0
  await assert.rejects(saldo.lerSubelementos({ subs, lerTotal: async () => 1, lerSub: async () => ++lidos, conferirParado: () => { if (lidos) throw new Error('parado') } }), /parado/)
  assert.equal(lidos, 1)
})
