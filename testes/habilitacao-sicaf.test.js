// Spec salvar-habilitacao, etapa 2 (R9 a R11): o que as linhas de "Consultar habilitação" dizem quando o SICAF não abre.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { carregar, CNPJ, ABA, esperar } = require('./fundo-de-mentira.js')

const NAO_ABRIU = 'O SICAF não abriu a consulta.'
const SEM_CPF = 'Não consultado: o CPF vem do SICAF.'
const SEM_CAMPO = 'Não encontrei o campo CNPJ na página do SICAF.'
const SICAF = ['sicaf-situacao', 'sicaf-ativas', 'sicaf-impeditivas', 'sicaf-indiretos']
const DO_CPF = ['cgu-cpf', 'cnj-cpf']

// Consulta parada à espera do SICAF, com a aba dele aberta (id 50).
async function noSicaf () {
  const mundo = carregar()
  Object.assign(mundo.contexto, { cnpj: CNPJ, aba: ABA, ids: [...SICAF, ...DO_CPF], sicaf: SICAF, abaSicaf: { id: 50 } })
  mundo.rodar('trabalho = novoTrabalho({ cnpj, ids }, aba)')
  mundo.pronto = mundo.rodar('passoSicaf(trabalho, sicaf, true)')
  await esperar()
  mundo.memoria.sicafTarefa.idAbaSicaf = 50
  mundo.receber = recado => { mundo.contexto.recado = { cnpj: CNPJ, ...recado }; return mundo.rodar('receberPdf(recado, abaSicaf)') }
  mundo.nivel1 = recado => { mundo.contexto.recado = recado; return mundo.rodar('nivel1Resultado(recado, abaSicaf)') }
  mundo.motivos = ids => ids.map(id => { mundo.contexto.id = id; return mundo.rodar('linhaDe(trabalho, id).motivo') })
  return mundo
}
const todas = (ids, texto) => ids.map(() => texto)

test('SICAF que não abre a consulta: as quatro linhas e as do CPF dizem o que houve', async () => {
  const m = await noSicaf()
  await m.receber({ erro: SEM_CAMPO, semConsulta: true })
  await m.nivel1({ erro: SEM_CAMPO, semConsulta: true })
  await m.pronto
  assert.deepEqual(m.motivos(SICAF), todas(SICAF, NAO_ABRIU))
  assert.deepEqual(m.motivos(DO_CPF), todas(DO_CPF, SEM_CPF))
  assert.ok(m.feito.linhas.some(linha => linha.includes(SEM_CAMPO)), 'o motivo técnico fica no console')
})

test('Nível I que não abre a tempo e prazo do SICAF: o CPF não veio', async () => {
  const m = await noSicaf()
  const prazos = []
  m.contexto.setTimeout = funcao => { prazos.push(funcao); return 0 }
  await m.receber({ arquivo: 'JVBERg==', relatorios: {} })
  for (const tocar of prazos) tocar()
  await m.pronto
  assert.deepEqual(m.motivos(DO_CPF), todas(DO_CPF, SEM_CPF))
  const prazo = await noSicaf()
  await prazo.rodar('pararBusca(trabalho.busca, "prazo")')
  await prazo.pronto
  assert.deepEqual(prazo.motivos(SICAF), todas(SICAF, 'O SICAF não terminou a tempo.'))
  assert.deepEqual(prazo.motivos(DO_CPF), todas(DO_CPF, SEM_CPF))
})

test('motivos mais exatos ficam como estão', async () => {
  const m = await noSicaf()
  await m.receber({ arquivo: 'JVBERg==', relatorios: { 'sicaf-ativas': { erro: 'Não encontrei este relatório na página do SICAF.' }, 'sicaf-impeditivas': { arquivo: 'JVBERg==' }, 'sicaf-indiretos': { arquivo: 'JVBERg==' } } })
  await m.nivel1({ erro: 'O SICAF não encontrou este CNPJ no Nível I.' })
  await m.pronto
  assert.deepEqual(m.motivos(SICAF), ['', 'Não encontrei este relatório na página do SICAF.', '', ''])
  assert.deepEqual(m.motivos(DO_CPF), todas(DO_CPF, 'O SICAF não encontrou este CNPJ no Nível I.'))
  const recusado = await noSicaf()
  await recusado.receber({ erro: 'O SICAF não encontrou este CNPJ.' })
  await recusado.nivel1({ cpfs: [] })
  await recusado.pronto
  assert.equal(recusado.motivos(SICAF)[0], 'O SICAF não encontrou este CNPJ.')
  assert.deepEqual(recusado.motivos(DO_CPF), todas(DO_CPF, 'O SICAF não mostrou o CPF do responsável legal.'))
})

test('notas da CGOC: o erro guardado é o texto de sempre', async () => {
  const m = carregar()
  Object.assign(m.contexto, { cnpj: CNPJ, aba: ABA, abaSicaf: { id: 50 } })
  let tarefa = null
  m.contexto.guardar = t => { tarefa = JSON.parse(JSON.stringify(t)) }
  m.rodar('irParaOSimples = async t => guardar(t)')
  await m.rodar('iniciarBusca([cnpj], aba, [], null)')
  m.memoria.sicafTarefa.idAbaSicaf = 50
  m.contexto.recado = { cnpj: CNPJ, erro: SEM_CAMPO, semConsulta: true }
  await m.rodar('receberPdf(recado, abaSicaf)')
  assert.deepEqual(tarefa.erros, { [CNPJ]: SEM_CAMPO })
  assert.equal(tarefa.habilitacao, undefined)
})
