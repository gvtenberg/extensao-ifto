// v0.64.0 (spec dados-da-nota, etapa 1): leitura do relatório de entrada do SUAP.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { lerComprovanteSuap } = require('../comum/comprovante-suap.js')
const { lerPdf, pastaDasNotas } = require('./ler-pdf-como-no-navegador.js')

const CABECALHO = `Dados da Entrada
Campus de Entrada: PALMAS Data de Entrada : 20/02/2026 00:00:00
Tipo de Entrada: Compra - Consumo Situação da Entrada: Entregue
Licitação: pregao - 90037/2024 Empenho: 2026NE000032 (UG: PALMAS)
Processo do Empenho: 23236.003029.2016-51 Data de Recebimento do Empenho: 26/01/2026
Número Nota Fiscal: 51 Data Nota Fiscal: 28/01/2026
Fornecedor: EMPRESA ALFA COMERCIO LTDA CPF/CNPJ Fornecedor: 31.302.907/0001-39
E-mail Fornecedor: Fone Fornecedor:
`
const DETALHAMENTO = `Detalhamento de Entrada
${CABECALHO}Itens da Entrada
1 007649
FONTE, CORRENTE 640,00 A
26 11561.01.00 4 160,0000 640,0000
2 005789
CAMERA
29 11561.01.00 5 285,0050 1.425,0250
Valor Total: 2.065,0250
`
const INVENTARIO = `Inventários da Entrada
${CABECALHO}Inventários da Entrada
# Número Material Cód. ED Conta Contábil Valor
1 104544 AR CONDICIONADO 36.000 BTU/H 12 12.311.03.0
1 7.000,00
2 104545 AR CONDICIONADO 36.000 BTU/H 12 12.311.03.0
1 7.000,00
`

test('detalhamento: cabeçalho, itens e total, em centavos arredondados', () => {
  const lido = lerComprovanteSuap(DETALHAMENTO)
  assert.deepEqual({ numero: lido.numero, data: lido.data, cnpj: lido.cnpj, empresa: lido.empresa, empenho: lido.empenho, campus: lido.campus, entrada: lido.entrada, tipoDeEntrada: lido.tipoDeEntrada, paginas: lido.paginas, total: lido.total },
    { numero: '51', data: '28/01/2026', cnpj: '31302907000139', empresa: 'EMPRESA ALFA COMERCIO LTDA', empenho: '2026NE32', campus: 'PALMAS', entrada: '20/02/2026', tipoDeEntrada: 'consumo', paginas: 'detalhamento', total: 206503 })
  assert.deepEqual(lido.itens, [{ quantidade: 4, unitario: 16000, total: 64000 }, { quantidade: 5, unitario: 28501, total: 142503 }])
})

test('só a página de inventários: sem itens para comparar e total pela soma das linhas', () => {
  const lido = lerComprovanteSuap(INVENTARIO)
  assert.equal(lido.paginas, 'inventario')
  assert.deepEqual(lido.itens, [])
  assert.equal(lido.total, 1400000)
})

test('as duas páginas: os itens e o total são os do detalhamento (não soma duas vezes)', () => {
  const lido = lerComprovanteSuap(DETALHAMENTO + INVENTARIO)
  assert.equal(lido.paginas, 'ambas')
  assert.equal(lido.itens.length, 2)
  assert.equal(lido.total, 206503)
})

test('outro texto não é relatório', () => {
  assert.equal(lerComprovanteSuap('Outros Chamado 27423 / SUAP / algo'), null)
  assert.equal(lerComprovanteSuap('Detalhamento de Entrada sem os dados'), null)
  assert.equal(lerComprovanteSuap(''), null)
})

const semArquivos = !pastaDasNotas() && 'sem ferramentas-de-teste/'
const REAIS = {
  'relatorio-entrada-suap.pdf': { numero: '51', data: '28/01/2026', entrada: '20/02/2026', cnpj: '31302907000139', empenho: '2026NE32', tipoDeEntrada: 'consumo', total: 238500, itens: [[4, 16000, 64000], [5, 28500, 142500], [10, 3200, 32000]] },
  'relatorio_ar_condicionado.pdf': { numero: '397', data: '11/05/2026', entrada: '02/06/2026', cnpj: '61474811000119', empenho: '2025NE185', tipoDeEntrada: 'permanente', total: 1245800, itens: [[2, 521800, 1043600], [1, 202200, 202200]] },
  'relatorio__1__merged.pdf': { numero: '192573', data: '26/01/2026', entrada: '12/02/2026', cnpj: '11319557000378', empenho: '2025NE186', tipoDeEntrada: 'permanente', total: 4900000, itens: [[7, 700000, 4900000]] }
}
for (const [arquivo, esperado] of Object.entries(REAIS)) {
  test(`relatório real: ${arquivo}`, { skip: semArquivos }, async () => {
    const lido = lerComprovanteSuap((await lerPdf(arquivo)).texto)
    const { itens, ...dados } = esperado
    for (const [chave, valor] of Object.entries(dados)) assert.equal(lido[chave], valor, chave)
    assert.equal(lido.campus, 'PALMAS')
    assert.deepEqual(lido.itens.map(item => [item.quantidade, item.unitario, item.total]), itens)
  })
}
