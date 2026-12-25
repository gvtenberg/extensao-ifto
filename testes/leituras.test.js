// v0.64.0 (spec dados-da-nota, etapa 2): o que fica guardado de cada documento, por quanto tempo, e se as conferências
// com o resumo da nota dão o mesmo resultado que com o texto.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const leituras = require('../comum/leituras.js')
const sicaf = require('../comum/sicaf.js')
const notaEmpenho = require('../comum/nota-empenho.js')
const icNota = require('../comum/ic-nota.js')
const { lerPdf, pastaDasNotas } = require('./ler-pdf-como-no-navegador.js')

const AGORA = new Date('2026-12-24T12:00:00Z')
const ha = horas => ({ em: new Date(AGORA - horas * 60 * 60 * 1000).toISOString() })

test('guarda por 7 dias; a conferência no site oficial, por 24 horas', () => {
  const todas = { 'nota:1': ha(6 * 24), 'nota:2': ha(8 * 24), 'portal:1': ha(23), 'portal:2': ha(25), 'ateste:3': ha(100) }
  assert.deepEqual(Object.keys(leituras.validas(todas, AGORA)), ['nota:1', 'portal:1', 'ateste:3'])
  assert.deepEqual(leituras.validas(undefined, AGORA), {})
})

test('depois da Folha saem a nota e o site dela; o ateste e o empenho ficam', () => {
  const todas = { 'nota:111111': 1, 'portal:111111': 1, 'imagem:111111': 1, 'ateste:111111': 1, 'empenho:111111': 1, 'nota:222222': 1 }
  assert.deepEqual(Object.keys(leituras.semAsNotas(todas, ['111111'])), ['ateste:111111', 'empenho:111111', 'nota:222222'])
})

test('ateste sem assinatura não é guardado; a chave é o número SEI do nome', () => {
  assert.equal(leituras.atesteAssinado([{ data: '24/12/2026' }]), true)
  assert.equal(leituras.atesteAssinado([{ data: '' }]), false)
  assert.equal(leituras.atesteAssinado([]), false)
  assert.equal(leituras.idDoDocumento({ id: '9', rotulo: 'Nota fiscal nº 51 EMPRESA (3073484)' }), '3073484')
  assert.equal(leituras.idDoDocumento({ id: '9', rotulo: 'sem número' }), '9')
})

const NOTA = `DANFE Nº 000.000.051 Série 1 EMPRESA ALFA COMERCIO LTDA CNPJ 31.302.907/0001-39
DESTINATÁRIO IFTO CAMPUS PALMAS 10.742.006/0003-50 DATA DA EMISSÃO 28/01/2026
EMPENHO 2026NE000032 VALOR TOTAL DA NOTA 2.385,00`
const ATESTE = { empresa: 'EMPRESA ALFA', cnpj: '31302907000139', notas: ['51'], seis: ['3073484'], empenhos: ['2026NE32'], valores: ['2.385,00'], data: '19/02/2026' }
const EMPENHO = { numero: '2026NE32', cnpj: '31302907000139', empresa: 'EMPRESA ALFA COMERCIO LTDA', valor: '2.385,00', valorCentavos: 238500, natureza: '339030', tipo: 'material' }

function mesmoResultado (texto, ateste, empenho) {
  const resumo = leituras.resumirNota(texto, null, [ateste.empresa, empenho.empresa])
  const guardado = JSON.parse(JSON.stringify(resumo))
  for (const [nome, conferir] of [
    ['com o ateste e o empenho', entrada => notaEmpenho.conferirNotaComEmpenho(entrada, ateste, empenho, { numeroNota: '51' })],
    ['os empenhos a procurar', entrada => notaEmpenho.numerosParaProcurar(entrada, ateste, {})],
    ['o empenho citado', entrada => notaEmpenho.empenhoCitado({ texto: entrada, ateste })],
    ['os CNPJs', entrada => sicaf.cnpjsDaNota(entrada)],
    ['os dados para o cadastro', entrada => icNota.lerNotaParaIc(entrada)],
    ['o optante', entrada => icNota.optanteDaNota(entrada)]
  ]) assert.deepEqual(conferir(guardado), conferir(texto), nome)
  return guardado
}

test('o resumo dá o mesmo resultado que o texto, com e sem diferenças; o texto não fica', () => {
  mesmoResultado(NOTA, ATESTE, EMPENHO)
  const outro = { ...ATESTE, empresa: 'OUTRA FIRMA', cnpj: '61474811000119', notas: ['52'], empenhos: ['2026NE99'], valores: ['1,00'] }
  const guardado = mesmoResultado(NOTA, outro, { ...EMPENHO, empresa: 'OUTRA FIRMA', cnpj: '61474811000119', numero: '2026NE99', valorCentavos: 100 })
  assert.doesNotMatch(JSON.stringify(guardado), /DESTINATÁRIO/)
  assert.deepEqual(leituras.nomesQueFaltam(guardado, ['OUTRA FIRMA', 'TERCEIRA']), ['TERCEIRA'])
})

test('nota real 51: o resumo dá o mesmo resultado que o texto', { skip: !pastaDasNotas() && 'sem ferramentas-de-teste/' }, async () => {
  const { texto } = await lerPdf('NF_e_51___CHC_Solucoes.pdf')
  mesmoResultado(texto, ATESTE, EMPENHO)
})

test('saldo do empenho guardado com a data; o não lido não apaga o anterior', () => {
  const { saldosParaGuardar } = require('../comum/saldo-empenho.js')
  const quando = new Date('2026-12-23T13:15:00Z')
  const antes = { '2026NE5': { centavos: 100, quando: 'antes' } }
  assert.deepEqual(saldosParaGuardar(antes, { '2026NE000032': 90000, '2026NE000005': null }, quando), { '2026NE5': { centavos: 100, quando: 'antes' }, '2026NE32': { centavos: 90000, quando: quando.toISOString() } })
})
