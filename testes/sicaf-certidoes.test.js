// v0.60.0 (spec certidoes-sicaf): leitura das certidões do PDF do SICAF (texto como o pdf.js entrega; dados inventados).
const test = require('node:test')
const assert = require('node:assert')
const regras = require('../comum/sicaf-certidoes.js')

const texto = ({ federal = '17/04/2027', fgts = '14/12/2026', estadual = '06/01/2027', municipal = '23/01/2027', qualificacao = '30/06/2027', nivel4 = true, nivel6 = true } = {}) => [
  'Dados do Fornecedor ', 'CNPJ:   11.222.333/0001-81 ', 'Razão Social:   EMPRESA EXEMPLO LTDA ',
  'Situação do Fornecedor:   Credenciado   Data de Vencimento do Cadastro:   01/01/2020 ',
  'III - Regularidade Fiscal e Trabalhista Federal ',
  `Receita Federal e PGFN   ${federal}   Automática `, `FGTS   ${fgts}   Automática `,
  'Trabalhista   Validade:   13/03/2027   Automática (http://www.tst.jus.br/certidao) ', 'Validade:', 'Validade: ',
  ...(nivel4 ? ['IV - Regularidade Fiscal Estadual/Distrital e Municipal ', `Receita Estadual/Distrital   Validade:   ${estadual} `, `Receita Municipal   Validade:   ${municipal}`] : []),
  ...(nivel6 ? ['VI - Qualificação Econômico-Financeira', `${qualificacao} Validade: `] : []),
  'Declaração ', 'Declaramos para os fins exigidos na legislação', 'Emitido em: 22/12/2026 13:07   de'
].join('\n')
const vencidas = (opcoes, hoje = '23/12/2026') => regras.certidoesVencidas(regras.lerCertidoes(texto(opcoes)).certidoes, hoje)
const nomes = lista => lista.map(certidao => certidao.nome)

test('lê as seis certidões e a data de emissão; o vencimento do cadastro não conta', () => {
  const lido = regras.lerCertidoes(texto())
  assert.equal(lido.emitidoEm, '22/12/2026')
  assert.deepEqual(lido.certidoes.map(c => c.validade), ['17/04/2027', '14/12/2026', '13/03/2027', '06/01/2027', '23/01/2027', '30/06/2027'])
  assert.deepEqual(vencidas(), { vencidas: [{ nome: 'FGTS', validade: '14/12/2026' }], semData: [] })
})
test('nenhuma, várias, vence hoje, sem os níveis IV e VI, nível VI vencido', () => {
  assert.deepEqual(vencidas({ fgts: '20/01/2027' }).vencidas, [])
  assert.deepEqual(nomes(vencidas({ municipal: '01/12/2026' }).vencidas), ['FGTS', 'Receita Municipal'])
  assert.deepEqual(vencidas({ fgts: '23/12/2026' }).vencidas, [])
  assert.equal(regras.lerCertidoes(texto({ nivel4: false, nivel6: false })).certidoes.length, 3)
  assert.deepEqual(nomes(vencidas({ fgts: '20/01/2027', qualificacao: '30/06/2026' }).vencidas), ['Qualificação Econômico-Financeira'])
})
test('nome sem data e PDF sem certidão: nunca contam como válidos', () => {
  assert.deepEqual(vencidas({ fgts: '' }).semData, ['FGTS'])
  assert.deepEqual(regras.certidoesVencidas([], '23/12/2026').semData, ['das certidões'])
})
test('textos dos avisos', () => {
  const avisos = regras.avisosDeCertidoes(vencidas({ municipal: '23/11/2026', estadual: '' }))
  assert.equal(avisos.vermelho, 'Certidão vencida: FGTS (14/12/2026), Receita Municipal (23/11/2026).')
  assert.equal(avisos.amarelo, 'Não consegui ler a validade: Receita Estadual/Distrital. Confira no PDF.')
  assert.deepEqual(regras.avisosDeCertidoes(vencidas({ fgts: '20/01/2027' })), { vermelho: '', amarelo: '' })
})
