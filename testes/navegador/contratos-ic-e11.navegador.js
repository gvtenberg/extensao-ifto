// Cadastro do Instrumento de Cobrança no Contratos.gov.br falso (peças em ic-e4-comum.js).
const test = require('node:test')
const assert = require('node:assert')
const { FALTA, ANO, cadastroComEmpenhos } = require('./ic-e4-comum.js')
test('T371 – Instrumento de Cobrança escolhe só empenho do campus: de outra unidade = vermelho; de 2025 = amarelo (restos a pagar); de 2026 = forma curta e saldo menor que a nota em amarelo', { skip: FALTA }, async () => {
  // Os cadastros rodam ao mesmo tempo (cada um com o seu navegador).
  const [outraUnidade, doAnoAnterior, doAnoAtual] = await Promise.all([
    cadastroComEmpenhos([{ id: 1, descricao: `${ANO}NE000099 - (UG 158131) - 13.019.295/0002-70 - 15/01/${ANO} - Saldo Empenho a Liquidar: 90.000,00` }, { id: 2, descricao: `${ANO - 1}NE000045 - (UG 158131) - 13.019.295/0002-70 - 15/01/${ANO - 1} - Saldo Empenho a Liquidar: 90.000,00` }]),
    cadastroComEmpenhos([{ id: 3, descricao: `${ANO - 1}NE000045 - (UG 158336) - 13.019.295/0002-70 - 15/01/${ANO - 1} - Saldo Empenho a Liquidar: 90.000,00` }]),
    cadastroComEmpenhos([{ id: 4, descricao: `${ANO}NE000013 - (UG 158336) - 13.019.295/0002-70 - 15/01/${ANO} - Saldo Empenho a Liquidar: 78,62` }], '78,62')
  ])
  assert.match(outraUnidade.q.texto, new RegExp(`não há empenho de ${ANO}, ${ANO - 1} nem ${ANO - 2} do campus \\(UG 158336\\)`), outraUnidade.q.texto)
  assert.ok(!new RegExp(`${ANO}NE99|${ANO - 1}NE45`).test(outraUnidade.q.texto.split('Preenchido:')[1] || ''), 'escolheu empenho de outra unidade')
  assert.match(doAnoAnterior.q.texto, new RegExp(`Empenho ${ANO - 1}NE45 \\(restos a pagar\\)`), doAnoAnterior.q.texto)
  assert.match(doAnoAtual.q.texto, new RegExp(`Empenho ${ANO}NE13\\b`), doAnoAtual.q.texto)
  assert.match(doAnoAtual.q.texto, /saldo do empenho no sistema \(R\$ 78,62\) menor que o valor da nota \(R\$ 42\.705,02\)/, doAnoAtual.q.texto)
})

test('T659 – Instrumento de Cobrança: saldo direto velho (82,77) abaixo da nota; depois do subelemento o site mostra o certo e o aviso amarelo não aparece', { skip: FALTA }, async () => {
  // Os cadastros rodam ao mesmo tempo (cada um com o seu navegador).
  const [velho, certo] = await Promise.all([
    cadastroComEmpenhos([{ id: 4, descricao: `${ANO}NE000013 - (UG 158336) - 13.019.295/0002-70 - 15/01/${ANO} - Saldo Empenho a Liquidar: 42.790,67` }], '42.790,67', undefined, undefined, { diretoVelho: '82,77' }),
    cadastroComEmpenhos([{ id: 4, descricao: `${ANO}NE000013 - (UG 158336) - 13.019.295/0002-70 - 15/01/${ANO} - Saldo Empenho a Liquidar: 78,62` }], '78,62')
  ])
  assert.match(velho.q.texto, new RegExp(`Empenho ${ANO}NE13\\b`), velho.q.texto)
  assert.ok(!/menor que o valor da nota/.test(velho.q.texto), velho.q.texto)
  assert.ok(velho.consola.some(l => /saldo velho do empenho .*primeira leitura 82,77, depois 42\.790,67, às \d/.test(l)), velho.consola.join('\n').slice(-600))
  assert.ok(velho.consola.some(l => /li de novo: 42\.790,67/.test(l)), velho.consola.join('\n').slice(-600))
  assert.match(certo.q.texto, /menor que o valor da nota/, certo.q.texto)
})
