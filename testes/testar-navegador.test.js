// v0.58.0: npm run testar-navegador roda cada teste num processo; nenhum teste pode ficar de fora da conta.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { nomesDosTestes, tarefas, somar, lerArgumentos, contaPorTarefa } = require('../scripts/testar-navegador.js')

const A = "test('T1 – abre \\'aspas\\'', async () => {})\ntest(\"T2 – fecha\", { skip: 1 }, () => {})\n"
const B = 'for (const a of lista) {\n  test(`T3 ${a}`, () => {})\n}\ntest(\'T4\', () => {})\n'

test('testar-navegador: um processo por teste; arquivo com nome montado na hora roda inteiro', () => {
  assert.deepEqual(nomesDosTestes(A), ["T1 – abre 'aspas'", 'T2 – fecha'])
  assert.equal(nomesDosTestes(B), null)
  assert.equal(nomesDosTestes('test.before(async () => {})\n' + A), null, 'um navegador só para o arquivo: roda inteiro')
  const arquivos = [{ arquivo: 'testes/navegador/a.js', codigo: A }, { arquivo: 'testes/navegador/b.js', codigo: B }]
  assert.deepEqual(tarefas(arquivos).map(t => t.nome), ['', "T1 – abre 'aspas'", 'T2 – fecha'])
  assert.deepEqual(tarefas(arquivos, ['T2']).map(t => t.nome), ['T2 – fecha'])
  assert.equal(tarefas(arquivos, ['b.js']).length, 1)
})

test('testar-navegador: soma os totais; processo que caiu ou não achou o teste conta como falha', () => {
  const total = [0, 0, 0, 0]
  const tarefa = { arquivo: 'testes/navegador/a.js', nome: 'T1' }
  assert.equal(somar(total, tarefa, { codigo: 0, saida: 'Total: 2 passaram, 0 falharam, 0 todo, 1 pulados\n' }), '')
  assert.match(somar(total, tarefa, { codigo: 1, saida: 'FALHOU: T1 [a.js]\n  motivo\nTotal: 0 passaram, 1 falharam, 0 todo, 0 pulados\n' }), /motivo$/)
  assert.match(somar(total, tarefa, { codigo: 0, saida: 'Total: 0 passaram, 0 falharam, 0 todo, 0 pulados\n' }), /sem resultado/)
  assert.match(somar(total, tarefa, { codigo: 1, saida: 'SyntaxError' }), /SyntaxError/)
  assert.deepEqual(total, [2, 3, 0, 1])
})

test('testar-navegador: --repetir pede um número e um nome; a conta sai por teste', () => {
  assert.deepEqual(lerArgumentos(['--repetir=12', 'T1']), { repetir: 12, filtros: ['T1'] })
  assert.deepEqual(lerArgumentos(['T1', 'T2']), { repetir: 1, filtros: ['T1', 'T2'] })
  assert.throws(() => lerArgumentos(['--repetir=0', 'T1']), /não existe/)
  assert.throws(() => lerArgumentos(['--repitir=2', 'T1']), /não existe/)
  assert.throws(() => lerArgumentos(['--repetir=2']), /nome dos testes/)
  const tarefa = { arquivo: 'testes/navegador/a.js', nome: 'T1' }
  assert.deepEqual(contaPorTarefa([{ tarefa, conta: [1, 0, 0, 0] }, { tarefa, conta: [0, 1, 0, 0] }, { tarefa: { ...tarefa, nome: '' }, conta: [3, 0, 0, 1] }]),
    ['T1 [a.js]: 1 passaram, 1 falharam, 0 pulados', 'arquivo inteiro [a.js]: 3 passaram, 0 falharam, 1 pulados'])
})
