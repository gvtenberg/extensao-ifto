const { test } = require('node:test')
const assert = require('node:assert/strict')
const { lerPdfDoIc } = require('../comum/instrumento-cobranca.js')

test('lerPdfDoIc: número e emissão do PDF do Instrumento de Cobrança; outro documento = null', () => {
  const texto = 'Visualizar Instrumentos de cobrança :: Contratos.gov.br\nTipo de Instrumento: Nota Fiscal\nNúmero: 9750\nDt. Emissão: 16/11/2026\nDt. Limite de Pagamento: 08/01/2027\nEmpenhos: Número Subelemento'
  assert.deepEqual(lerPdfDoIc(texto), { numero: '9750', emissao: '16/11/2026' })
  assert.equal(lerPdfDoIc('NOTA FISCAL Número: 9750 Dt. Emissão: 16/11/2026'), null)
  assert.equal(lerPdfDoIc(''), null)
})
