// Cadastro do Instrumento de Cobrança no Contratos.gov.br falso (peças em ic-e4-comum.js).
const test = require('node:test')
const assert = require('node:assert')
const { SUBS, FALTA, valores, ANO, campusNe, comCadastro, pedidosDiretos } = require('./ic-e4-comum.js')
test('T634 – Saldo do empenho lido direto: o aviso de saldo aparece igual; se a consulta direta falha, vale o jeito de antes; se as duas falham, o cadastro vem preenchido sem aviso de saldo; com saldo 0,00 os outros são lidos sem escolher cada um', { skip: FALTA }, async () => {
  const um = [campusNe(4, ANO, 13)]
  const aviso = new RegExp('saldo do empenho no sistema \\(R\\$ 78,62\\) menor que o valor da nota')
  // Os cenários rodam ao mesmo tempo (cada um com o seu navegador): o teste leva o tempo do mais lento.
  const cenarios = []
  const so = n => !process.env.SO_CENARIO || process.env.SO_CENARIO === n // SO_CENARIO=d9 roda só um cenário
  // Direta funciona: o saldo do subelemento é pedido com o id da lista do site e o aviso aparece.
  if (so('a')) cenarios.push(comCadastro({ empenhos: um }, async ({ r, q }) => {
    assert.match(q.texto, aviso, q.texto)
    assert.ok(pedidosDiretos(r).includes('/consultasaldocontabilempenho/4/3197'), 'sem consulta direta: ' + r.estado.saldoPedidos.join(' '))
  }))
  // Direta vazia: o jeito de antes (subelemento + texto do site) acha o mesmo saldo.
  if (so('b')) cenarios.push(comCadastro({ empenhos: um, preparar: r => { r.estado.diretoVazio = true } }, async ({ r, q }) => {
    assert.match(q.texto, aviso, q.texto)
    assert.ok(r.estado.saldoPedidos.some(p => /\/4\/3197$/.test(p)), 'não caiu no jeito de antes: ' + r.estado.saldoPedidos.join(' '))
  }))
  // As duas falham: preenche tudo, sem aviso de saldo e sem inventar zero.
  if (so('c')) cenarios.push(comCadastro({ empenhos: um, preparar: r => { r.estado.diretoFalha = true; r.estado.siteFalha = true } }, async ({ aba, q }) => {
    assert.match(q.texto, /Cadastro preenchido/, q.texto)
    assert.doesNotMatch(q.texto, /Saldo do empenho|sem saldo/, q.texto)
    assert.match(q.texto, new RegExp(`Não consegui ler o saldo do ${ANO}NE13: confira`), q.texto)
    assert.equal((await valores(aba))['contratofaturasempenhos[0][valorref]'], '42.705,02')
  }))
  // Saldo 0,00: os outros do campus são lidos pela consulta direta (sem escolher cada um); empenho com vários subelementos também conta (D9).
  const dois = [campusNe(1, ANO, 13), campusNe(2, ANO, 116)]
  if (so('d9')) cenarios.push(comCadastro({ vezes: 600, empenhos: dois, doDocumento: `${ANO}NE13`, preparar: r => { r.estado.saldoPorId = { 1: '0,00', 2: '99.999,00' }; r.estado.respostas.sub = [SUBS[0], { id: 3198, descricao_subelemento: '04 - OUTRO' }] } }, async ({ r, q, aba }) => {
    assert.match(q.texto, new RegExp(`Empenho ${ANO}NE116\\b`), q.texto)
    assert.match(q.texto, new RegExp(`O ${ANO}NE13 está sem saldo: usei o ${ANO}NE116\\.`), q.texto)
    // O site falso só põe o subelemento na lista quando há um só; com vários o quadro pede a escolha (um dos dois textos).
    assert.match(q.texto, /há mais de um subelemento|o site não mostrou o subelemento/, q.texto)
    assert.ok(pedidosDiretos(r).includes('/consultasaldocontabilempenho/2/3197'), 'o outro empenho não foi lido direto: ' + r.estado.saldoPedidos.join(' '))
    assert.match((await valores(aba))['contratofaturasempenhos[0][empenho]'], new RegExp(`^${ANO}NE000116`))
  }))
  // v0.57.1: empenho do ano anterior sem saldo e um do ano atual que cobre a nota: troca pelo do ano atual.
  if (so('anterior')) cenarios.push(comCadastro({ vezes: 600, empenhos: [campusNe(1, ANO - 1, 9), campusNe(2, ANO, 13)], doDocumento: `${ANO - 1}NE9`, preparar: r => { r.estado.saldoPorId = { 1: '0,00', 2: '99.999,00' } } }, async ({ q }) => {
    assert.match(q.texto, new RegExp(`O ${ANO - 1}NE9 está sem saldo: usei o ${ANO}NE13\\.`), q.texto)
  }))
  // Sem poder ler a lista do site: o laço de antes (escolhe um por um) ainda troca.
  if (so('laco')) cenarios.push(comCadastro({ empenhos: dois, doDocumento: `${ANO}NE13`, preparar: r => { r.estado.saldoPorId = { 1: '0,00', 2: '99.999,00' }; r.estado.listaFalha = true } }, async ({ q }) => {
    assert.match(q.texto, new RegExp(`Empenho ${ANO}NE116\\b`), q.texto)
    assert.match(q.texto, new RegExp(`O ${ANO}NE13 está sem saldo`), q.texto)
  }))
  await Promise.all(cenarios)
})
