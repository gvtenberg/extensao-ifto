const { test } = require('node:test')
const assert = require('node:assert/strict')
const { carregar, CNPJ, ABA } = require('./fundo-de-mentira.js')

// v0.60.0 (spec certidoes-sicaf, etapa 4): a busca do e-mail da empresa no Nível I do SICAF (fundo/busca-email.js).
async function pedir () {
  const mundo = carregar()
  mundo.contexto.cnpj = CNPJ; mundo.contexto.aba = ABA
  const resposta = await mundo.rodar("buscarEmailNoSicaf({ cnpj, id: 'a' }, aba)")
  return { ...mundo, resposta, sicaf: () => ({ id: mundo.memoria.sicafTarefa.idAbaSicaf }) }
}
const entregue = feito => feito.recados.filter(recado => recado.tipo === 'emailSicafPronto')

test('e-mail no SICAF: entra pela consulta, vai ao Nível I e entrega o e-mail, sem PDF', async () => {
  const { rodar, feito, memoria, contexto, resposta, sicaf } = await pedir()
  assert.equal(resposta.ok, true)
  contexto.abaSicaf = sicaf()
  assert.equal((await rodar('qualCnpj(abaSicaf)')).soEntrada, true)
  await rodar('emailEntrouNoSicaf(abaSicaf)')
  assert.equal((await rodar('nivel1QualCnpj(abaSicaf)')).soEmail, true)
  await rodar("nivel1Resultado({ emails: ['vendas@exemplo.com.br'] }, abaSicaf)")
  assert.deepEqual(JSON.parse(JSON.stringify(entregue(feito).map(recado => [recado.id, recado.emails, recado.erro]))), [['a', ['vendas@exemplo.com.br'], '']])
  assert.equal(memoria.sicafTarefa, undefined)
  assert.equal(feito.downloads.length, 0)
})

test('e-mail no SICAF: com outra busca em andamento responde ocupado, e fechar a janela não a cancela', async () => {
  const { rodar, memoria, contexto } = carregar()
  contexto.cnpj = CNPJ; contexto.aba = ABA
  await rodar('iniciarBusca([cnpj], aba)')
  assert.equal((await rodar("buscarEmailNoSicaf({ cnpj, id: 'a' }, aba)")).ocupado, true)
  await rodar("cancelarEmailNoSicaf({ id: 'a' })")
  assert.ok(memoria.sicafTarefa)
})

test('e-mail no SICAF: uma busca do SEI não passa por cima dele', async () => {
  const { rodar, memoria } = await pedir()
  assert.equal((await rodar('iniciarBusca([cnpj], aba)')).ocupado, true)
  assert.ok(memoria.sicafTarefa.emailEmpresa)
})

test('e-mail no SICAF: sem sessão volta à entrada uma vez; na segunda, termina com o motivo', async () => {
  const { rodar, feito, memoria } = await pedir()
  assert.equal(await rodar('lerTarefa().then(voltarAEntrada)'), true)
  assert.equal(memoria.sicafTarefa.fase, 'sicaf')
  assert.equal(await rodar('lerTarefa().then(voltarAEntrada)'), false)
  assert.match(entregue(feito)[0].erro, /login novamente/)
})

test('e-mail no SICAF: o prazo de um pedido antigo não encerra o novo; cancelar avisa a janela', async () => {
  const { rodar, feito, memoria } = await pedir()
  await rodar("encerrarEmailNoSicaf('velho', 'O SICAF não respondeu a tempo.')")
  assert.ok(memoria.sicafTarefa)
  await rodar('cancelarBuscaPelaPessoa()')
  assert.match(entregue(feito)[0].erro, /cancelada/)
  assert.equal(memoria.sicafTarefa, undefined)
})
