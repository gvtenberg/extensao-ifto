// v0.59.0 (spec ordens-bancarias-pendentes): notas atestadas sem Ordem Bancária (nomes reais das árvores salvas).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const ob = require('../comum/ordem-bancaria.js')
const regras = require('../comum/ordens-pendentes.js')

const numeros = rotulo => ob.numerosDaOb(rotulo).map(n => n.curto)

test('número no nome da OB: os formatos das árvores salvas', () => {
  const casos = [
    ['CORP TRAVEL - NF 1520', ['1520']],
    ['CORP TRAVEL - FATURA 1760', ['1760']],
    ['CIEE - FATURA: 16460000078210', ['16460000078210']],
    ['FATURA 003839163 - REF DEZEMBRO/2024', ['3839163']],
    ['FATURA 004.437.832', ['4437832']],
    ['BRIGHT TELECOM NF/ 401', ['401']],
    ['BRIGHT TELECOM_NF 718', ['718']],
    ['NF00563', ['563']],
    ['Nota Fiscal nº 755 - SET/23', ['755']],
    ['Boleto 16150000088638', ['16150000088638']],
    ['2864', ['2864']],
    ['FENIX - NF 2025000357.pdf', ['357']],
    ['NF 2026-331', ['331']],
    ['Pontual Refrigeração NF 3250133', ['3250133']],
    ['NF: 3758 - BELA VISTA', ['3758']],
    ['BELA VISTA - NF 5444 - APOIO ADM OUTUBRO/2024', ['5444']],
    ['FENIX ASSESSORIA & GESTAO', []],
    ['REF SET/2024', []],
    ['REF PAGAMENTO 11ª PARCELA', []]
  ]
  for (const [nome, esperado] of casos) assert.deepEqual(numeros(`Ordem Bancária ${nome} (3000001)`), esperado, nome)
  assert.deepEqual(numeros('Ordem Ordem Bancária_VOLUS_NF 811595 (3000001)'), ['811595'])
  assert.equal(ob.ehOrdem({ rotulo: 'Ordem Ordem Bancária_VOLUS_NF 811595' }), true)
  assert.equal(ob.ehOrdem({ rotulo: 'Anexo Ordem Bancária Reitoria NF nº 2026-2488 CIEE (3287020)' }), false)
  assert.deepEqual(ob.numerosDaOb('Ordem Bancária NF 2025000357 (1)')[0].inteiro, '2025000357')
})

test('empresa no nome da OB', () => {
  const empresa = nome => ob.empresaDaOb(`Ordem Bancária ${nome} (3000001)`)
  assert.equal(empresa('CORP TRAVEL - NF 1520'), 'CORP TRAVEL')
  assert.equal(empresa('NF: 3758 - BELA VISTA'), 'BELA VISTA')
  assert.equal(empresa('CENTRO DE INTEGRACÃO NF 2020'), 'CENTRO DE INTEGRACÃO')
  for (const nome of ['NF 1825', '2864', 'FATURA 003839163 - REF DEZEMBRO/2024', 'Nota Fiscal nº 755 - SET/23', 'Boleto 16150000088638']) assert.equal(empresa(nome), '', nome)
})

test('número no nome da nota: ano e data não são número', () => {
  const casos = [
    ['Nota Fiscal - CIEE - Novembro 2024', []],
    ['Nota fiscal Oficinas - 01/06/2024 a 31/06/2024', []],
    ['Nota fiscal Fevereiro 2025 nº 3383', ['3383']],
    ['Nota fiscal n. 563/23 mês mar/abr 23', ['563']],
    ['Nota fiscal nº 063 CHC SOLUÇOES EM SERV. E COM. LTDA', ['63']],
    ['Nota fiscal nº 2026-1238 Outubro/2026', ['1238']],
    ['Nota fiscal nº 3378-2025 - CIEE - Outubro 2025', ['3378']],
    ['Fatura nº 2094 - 01-30/10/2026', ['2094']],
    ['Fatura 1715', ['1715']],
    ['Fatura', []]
  ]
  for (const [nome, esperado] of casos) assert.deepEqual(regras.numerosDaNota(`${nome} (3000001)`).map(n => n.curto), esperado, nome)
})

test('mesmaOrdem: o que já casava continua; os formatos novos só com o nome parecido', () => {
  const casa = (rotulo, dados) => ob.mesmaOrdem({ rotulo: `Ordem Bancária ${rotulo} (3000001)` }, dados)
  const chc = { favorecido: 'CHC SOLUCOES LTDA', nf: '64' }
  assert.equal(casa('CHC SOLUCOES - NF 64', chc), true)
  assert.equal(casa('VALE COMERCIO - NF 64', chc), true, '"NF 64" igual vale como antes')
  assert.equal(casa('CHC SOLUCOES - FATURA 64', chc), true)
  assert.equal(casa('VALE COMERCIO - FATURA 64', chc), false, 'outra empresa com o mesmo número')
  assert.equal(casa('FATURA 64', chc), true)
  const ano = { favorecido: 'FENIX ASSESSORIA', nf: '2026-331' }
  assert.equal(casa('FENIX - NF 331', ano), true)
  assert.equal(casa('NF 2026-331', ano), true)
  assert.equal(casa('NF_2026-331', ano), true)
  assert.equal(casa('OUTRA EMPRESA - NF 331', ano), false)
  assert.equal(casa('FATURA 331', ano), false, 'sem empresa, só o número inteiro')
})

// ---------- Pareamento, ateste e ordem ----------
let id = 0
const doc = (rotulo, extra = {}) => ({ id: String(++id), rotulo: `${rotulo} (${3000000 + id})`, temArquivo: true, pasta: '', ...extra })
const ateste = (nome = 'Ateste', extra = {}) => doc(nome, { temArquivo: false, feitoNoSei: true, ...extra })
const item = (empresa, notas, data = '10/12/2026', seis = []) => ({ empresa, notas, seis, data })
const hoje = new Date(2026, 11, 23)
async function achar (documentos, atestes, opcoes = {}) {
  const lidos = []
  const r = await regras.acharPendentes(documentos, { hoje, lerAteste: async d => { lidos.push(d.id); return atestes.get(d) || [] }, ...opcoes })
  return { ...r, lidos }
}

test('lista só a nota atestada sem OB; a OB vazia conta; nota sem ateste assinado não aparece', async () => {
  const paga = doc('Fatura nº 10 CORP TRAVEL')
  const falta = doc('Fatura nº 11 CORP TRAVEL')
  const vazia = doc('Fatura nº 12 CORP TRAVEL')
  const semAssinar = doc('Fatura nº 13 CORP TRAVEL')
  const semAteste = doc('Fatura nº 14 CORP TRAVEL')
  const a = ateste()
  const documentos = [paga, falta, vazia, semAssinar, semAteste, a, doc('Ordem Bancária CORP TRAVEL - NF 10'), doc('Ordem Bancária CORP TRAVEL - NF 12', { temArquivo: false })]
  const atestes = new Map([[a, [item('CORP TRAVEL', ['11']), item('CORP TRAVEL', ['13'], '')]]])
  const r = await achar(documentos, atestes)
  assert.deepEqual(r.itens.map(i => [i.numero, i.empresa, i.data, i.marcada, i.motivo, i.nome]), [['11', 'CORP TRAVEL', '10/12/2026', true, '', 'CORP TRAVEL - NF 11']])
  assert.deepEqual(r.naoLidos, [])
  assert.deepEqual(r.lidos, [a.id], 'cada ateste é lido uma vez')
})

test('ordem pela data do ateste; 12 meses com o limite incluído', async () => {
  const [n1, n2, n3] = [doc('Fatura nº 1'), doc('Fatura nº 2'), doc('Fatura nº 3')]
  const [a1, a2, a3] = [ateste(), ateste(), ateste()]
  const atestes = new Map([[a1, [item('X', ['1'], '22/12/2025')]], [a2, [item('X', ['2'], '23/12/2025')]], [a3, [item('X', ['3'], '17/12/2026')]]])
  const r = await achar([n1, a1, n2, a2, n3, a3], atestes)
  assert.deepEqual(r.itens.map(i => [i.numero, i.marcada]), [['3', true], ['2', true], ['1', false]])
  assert.equal(r.itens[2].motivo, 'ateste há mais de 12 meses')
})

test('mesmo número em duas notas: a OB vai para o nome parecido; sem o nome decidir, confira', async () => {
  const alfa = doc('Nota fiscal nº 5 ALFA COMERCIO')
  const beta = doc('Nota fiscal nº 5 BETA SERVICOS')
  const a = ateste()
  const atestes = new Map([[a, [item('ALFA COMERCIO', ['5']), item('BETA SERVICOS', ['5'])]]])
  const comNome = await achar([alfa, beta, a, doc('Ordem Bancária ALFA - NF 5')], atestes)
  assert.deepEqual(comNome.itens.map(i => i.id), [beta.id])
  const obSemNome = doc('Ordem Bancária NF 5')
  const semNome = await achar([alfa, beta, a, obSemNome], atestes)
  assert.deepEqual(semNome.itens.map(i => [i.marcada, i.motivo]), [[false, `confira a Ordem Bancária ${ob.numeroSeiDoDoc(obSemNome)}`], [false, `confira a Ordem Bancária ${ob.numeroSeiDoDoc(obSemNome)}`]])
  const duas = await achar([alfa, beta, a, doc('Ordem Bancária NF 5'), doc('Ordem Bancária NF 5')], atestes)
  assert.deepEqual(duas.itens, [])
})

// v0.60.20 (revisão): o ateste e a OB de uma empresa não servem à nota de outra com o mesmo número.
test('mesmo número em duas empresas: o ateste de uma não atesta a outra', async () => {
  const alfa = doc('Nota fiscal nº 5 ALFA COMERCIO')
  const beta = doc('Nota fiscal nº 5 BETA SERVICOS')
  const a = ateste()
  const daAlfa = doc('Ordem Bancária ALFA COMERCIO - NF 5')
  const so = await achar([alfa, beta, a, daAlfa], new Map([[a, [item('ALFA COMERCIO', ['5'])]]]))
  assert.deepEqual(so.itens, [])
  const seiDaAlfa = /\((\d+)\)/.exec(alfa.rotulo)[1]
  assert.deepEqual((await achar([alfa, beta, a, daAlfa], new Map([[a, [item('RAZAO DIFERENTE', ['5'], '10/12/2026', [seiDaAlfa])]]]))).itens, [])
  // O ateste dela vem depois: vale o dela.
  const a2 = ateste()
  const depois = await achar([alfa, beta, a, a2, daAlfa], new Map([[a, [item('ALFA COMERCIO', ['5'])]], [a2, [item('BETA SERVICOS', ['5'], '12/12/2026')]]]))
  assert.deepEqual(depois.itens.map(i => [i.id, i.empresa, i.data, i.marcada]), [[beta.id, 'BETA SERVICOS', '12/12/2026', true]])
})

test('OB de outra empresa com o mesmo número: a nota aparece desmarcada para conferir', async () => {
  const beta = doc('Nota fiscal nº 10 BETA SERVICOS')
  const a = ateste()
  const daAlfa = doc('Ordem Bancária ALFA COMERCIO - NF 10')
  const atestes = new Map([[a, [item('BETA SERVICOS', ['10']), item('ALFA COMERCIO', ['10'])]]])
  const r = await achar([beta, a, daAlfa], atestes)
  assert.deepEqual(r.itens.map(i => [i.id, i.marcada, i.motivo]), [[beta.id, false, `confira a Ordem Bancária ${ob.numeroSeiDoDoc(daAlfa)}`]])
  // Duas OBs da ALFA (parciais): a que sobra é da ALFA, não paga a BETA nem põe dúvida nela.
  const alfa = doc('Nota fiscal nº 10 ALFA COMERCIO')
  const parciais = await achar([alfa, beta, a, daAlfa, doc('Ordem Bancária ALFA COMERCIO - NF 10')], atestes)
  assert.deepEqual(parciais.itens.map(i => [i.id, i.marcada, i.motivo]), [[beta.id, true, '']])
  // Nome fantasia na árvore, razão social na OB: o ateste dá a razão social e a nota está paga.
  const fantasia = doc('Nota fiscal nº 11 LOJA AZUL')
  assert.deepEqual((await achar([fantasia, a, doc('Ordem Bancária BETA SERVICOS - NF 11')], new Map([[a, [item('BETA SERVICOS', ['11'])]]]))).itens, [])
})

test('nota sem número: o número vem do ateste; boleto só quando o ateste cita o número dele', async () => {
  const nota = doc('Nota Fiscal - CIEE - Novembro 2024')
  const boleto = doc('Boleto CIEE')
  const a = ateste()
  const atestes = new Map([[a, [item('CIEE', ['3383'])]]])
  const r = await achar([nota, boleto, a], atestes)
  assert.deepEqual(r.itens.map(i => [i.id, i.numero, i.marcada]), [[nota.id, '3383', true]])
  assert.deepEqual((await achar([nota, boleto, a, doc('Ordem Bancária CIEE - NF 3383')], atestes)).itens, [])
  const semNumero = await achar([nota, a], new Map([[a, [item('CIEE', [])]]]))
  assert.deepEqual(semNumero.itens.map(i => [i.semNumero, i.marcada, i.motivo, i.nome]), [[true, false, 'sem número: escreva no nome para marcar', 'CIEE - NF ']])
  assert.equal(regras.temNumeroNoNome('CIEE - NF '), false)
  assert.equal(regras.temNumeroNoNome('CIEE - NF 3383'), true)
})

test('pelo número SEI no ateste; nota cancelada desmarcada; ateste que não abre fica no aviso', async () => {
  const nota = doc('Fatura')
  const cancelada = doc('Fatura nº 20')
  const ruim = ateste()
  const a = ateste()
  const sei = /\((\d+)\)/.exec(nota.rotulo)[1]
  const documentos = [nota, cancelada, doc('Anexo Cancelamento NF nº 20'), ruim, a]
  const r = await achar(documentos, new Map([[a, [item('X', ['19'], '10/12/2026', [sei]), item('X', ['20'])]]]))
  assert.deepEqual(r.itens.map(i => [i.numero, i.marcada, i.motivo]), [['19', true, ''], ['20', false, 'nota cancelada']])
  assert.deepEqual(r.naoLidos, [ruim])
})

test('escolhas: só as notas pedidas, só atestes da pasta em diante, parar, e a OB criada nesse meio tempo', async () => {
  const antiga = doc('Fatura nº 30', { pasta: 'PASTA2' })
  const a1 = ateste('Ateste', { pasta: 'PASTA2' })
  const nova = doc('Fatura nº 31', { pasta: 'PASTA3' })
  const a2 = ateste('Ateste', { pasta: 'PASTA3' })
  const atestes = new Map([[a1, [item('X', ['30'])]], [a2, [item('X', ['31'])]]])
  const documentos = [antiga, a1, nova, a2]
  assert.deepEqual((await achar(documentos, atestes, { desdePasta: 3 })).itens.map(i => i.numero), ['31'])
  assert.deepEqual((await achar(documentos, atestes, { alvos: new Set([antiga.id]) })).itens.map(i => i.numero), ['30'])
  assert.equal(await regras.acharPendentes(documentos, { lerAteste: async d => atestes.get(d), continua: () => false }), null)
  const { itens } = await achar(documentos, atestes)
  assert.deepEqual(regras.comOrdemNaArvore([...documentos, doc('Ordem Bancária X - NF 31', { temArquivo: false })], itens).map(i => i.numero), ['31'])
})
