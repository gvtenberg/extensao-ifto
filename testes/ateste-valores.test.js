// v0.49.0 (spec ateste-valores, etapa 1): ateste com várias notas e um valor só; conta errada nos itens da nota.
const test = require('node:test')
const assert = require('node:assert/strict')
const sicaf = require('../comum/sicaf.js')
const ic = require('../comum/instrumento-cobranca.js')
const DANFES = require('./dados/danfe-produtos.json')

const linha = (quantidade, unitario, total, desconto = '0,00') => ({ quantidade, unitario, desconto, total })

test('V1: ateste com 2 notas e 1 valor não dá o mesmo valor às duas; com 1 nota, dá', () => {
  assert.equal(sicaf.valorDaNota({ notas: ['1', '2'], valores: ['10,00'] }, { numero: '1' }), '')
  assert.equal(sicaf.valorDaNota({ notas: ['1'], valores: ['10,00'] }, { numero: '1' }), '10,00')
})

test('V1: conferirNota avisa em vermelho (sem pedir confirmação dupla) e não avisa com 1 nota', () => {
  const texto = 'DANFE CHC SOLUCOES EM SERVICOS LTDA Nº 000.000.001 CNPJ 31.302.907/0001-39 INSTITUTO FEDERAL DE EDUCACAO 10.742.006/0003-50 VALOR TOTAL DA NOTA 10,00'
  const dois = sicaf.conferirNota(texto, { cnpj: '', notas: ['1', '2'], valores: ['10,00'], empenhos: [], empresa: '' }).avisos
  const aviso = dois.find(item => /valor só/.test(item.texto))
  assert.equal(aviso.nivel, 'vermelho')
  assert.equal(aviso.texto, 'O ateste tem 2 notas e um valor só. Peça para refazer o ateste com o valor de cada nota.')
  assert.ok(!aviso.duplo)
  const um = sicaf.conferirNota(texto, { cnpj: '', notas: ['1'], valores: ['10,00'], empenhos: [], empresa: '' }).avisos
  assert.ok(!um.some(item => /valor só/.test(item.texto)))
})

test('V2: quantidade × unitário diferente do total do item avisa', () => {
  const r = ic.conferirContasDaNota([linha('1,00', '5,00', '5,00'), linha('10,00', '10,00', '110,00')], '115,00')
  assert.deepEqual(r.avisos, ['Item 2: 10 × R$ 10,00 = R$ 100,00, mas a nota diz R$ 110,00. Peça à empresa outra nota fiscal.'])
})

test('V2: arredondamento de unitário com 4 casas (até 1 centavo) não é erro', () => {
  assert.deepEqual(ic.conferirContasDaNota([linha('3,0000', '33,3333', '100,00')], '100,00').avisos, [])
  assert.equal(ic.conferirContasDaNota([linha('3,0000', '33,3333', '100,02')], '100,02').avisos.length, 1)
})

test('V3: itens que não somam o valor da nota avisam; somando, não', () => {
  const certo = [linha('2,00', '5,00', '10,00'), linha('1,00', '3,00', '3,00')]
  assert.deepEqual(ic.conferirContasDaNota(certo, '13,00').avisos, [])
  assert.deepEqual(ic.conferirContasDaNota(certo, '14,00').avisos, ['Os itens somam R$ 13,00, mas a nota é R$ 14,00. Peça à empresa outra nota fiscal.'])
  assert.deepEqual(ic.conferirContasDaNota(certo, '').avisos, [])
})

test('V4: desconto entra na conta', () => {
  assert.deepEqual(ic.conferirContasDaNota([linha('10,00', '10,00', '90,00', '10,00')], '90,00').avisos, [])
  assert.equal(ic.conferirContasDaNota([linha('10,00', '10,00', '100,00', '10,00')], '100,00').avisos.length, 1)
})

test('sem produtos ou com número ilegível: sem aviso', () => {
  assert.deepEqual(ic.conferirContasDaNota([], '10,00'), { avisos: [], resumo: [], explicada: '' })
  assert.deepEqual(ic.conferirContasDaNota(null, '10,00').avisos, [])
  assert.deepEqual(ic.conferirContasDaNota([linha('x', '1,00', '1,00')], '1,00').avisos, [])
})

test('V4: as notas reais de exemplo não geram aviso', () => {
  assert.deepEqual(ic.conferirContasDaNota(ic.produtosDaNota(DANFES.refeicoes), '144.203,45').avisos, [])
  assert.deepEqual(ic.conferirContasDaNota(ic.produtosDaNota(DANFES.cameras), '1.995,00').avisos, [])
})

test('V6: produtosDaNota mantém a linha de conta errada e o preenchimento do IC continua recusando', () => {
  const itens = JSON.parse(JSON.stringify(DANFES.cameras))
  const produtos = ic.produtosDaNota(itens)
  assert.equal(produtos.length, 1)
  const errado = [{ ...produtos[0], total: '2.095,00' }]
  const plano = ic.planoDosItens(errado, '2.095,00', '285,00')
  assert.deepEqual(plano.linhas, [])
  assert.match(plano.erro, /preencha o item à mão/)
  assert.equal(ic.conferirContasDaNota(errado, '2.095,00').avisos.length, 1)
})
