// v0.64.0 (spec dados-da-nota, etapa 3): o relatório do SUAP e o ateste de cada nota, pela árvore e pelo que foi lido.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const regras = require('../comum/nota-documentos.js')
const { lerArvore } = require('../comum/sei.js')
const { numeroSei, numeroDoIc } = require('../comum/sicaf.js')

let proximo = 0
const doc = (rotulo, extra = {}) => ({ id: String(++proximo), rotulo, temArquivo: true, feitoNoSei: false, ...extra })
const nota = (documento, extra = {}) => ({ id: documento.id, numero: numeroDoIc(documento.rotulo), sei: numeroSei(documento.rotulo), ...extra })
const lido = (numero, paginas = 'detalhamento', cnpj = '31302907000139') => ({ numero, cnpj, paginas })
const colunas = (resultado, notas) => notas.map(n => { const coluna = resultado.porNota[n.id].coluna; return coluna ? numeroSei(coluna.rotulo) : null })

test('relatório pelo número no nome, perto da nota, antes ou depois dela', () => {
  const antes = doc('Comprovante SUAP nº 51 (1000001)')
  const n51 = doc('Nota fiscal nº 051 EMPRESA (1000002)')
  const n39855 = doc('Nota fiscal nº 039.855 VALE (1000003)')
  const depois = doc('Relatório Entrada nota fiscal nº 39.855 - Vale (1000004)')
  const outros = [doc('Relatório SCDP nº 51 (1000005)'), doc('Relatório Medição NF 39855 (1000006)'), doc('Outros Chamado 27423 SUAP (1000007)')]
  const documentos = [antes, n51, n39855, depois, ...outros]
  const notas = [nota(n51), nota(n39855)]
  assert.deepEqual(regras.relatoriosALer(documentos, notas).map(d => numeroSei(d.rotulo)), ['1000001', '1000004', '1000007'])
  const resultado = regras.relatoriosDasNotas(documentos, notas, { [outros[2].id]: null })
  assert.deepEqual(colunas(resultado, notas), ['1000001', '1000004'])
})

test('o que está escrito no relatório decide: número de outra nota do processo, e PDF que não é relatório', () => {
  const n51 = doc('Nota fiscal nº 51 EMPRESA (1000010)')
  const n52 = doc('Nota fiscal nº 52 EMPRESA (1000011)')
  const trocado = doc('Relatório ENTRADA SUAP nota 51 (1000012)')
  const falso = doc('Relatório de entrada NF 52 (1000013)')
  const documentos = [n51, n52, trocado, falso]
  const notas = [nota(n51, { cnpj: '31302907000139' }), nota(n52, { cnpj: '31302907000139' })]
  const resultado = regras.relatoriosDasNotas(documentos, notas, { [trocado.id]: lido('52'), [falso.id]: null })
  assert.deepEqual(colunas(resultado, notas), [null, '1000012'])
})

test('número errado dentro do relatório, sem nota com esse número: fica na nota do nome (a conferência avisa)', () => {
  const n51 = doc('Nota fiscal nº 51 EMPRESA (1000015)')
  const relatorio = doc('Relatório ENTRADA SUAP nota 51 (1000016)')
  const resultado = regras.relatoriosDasNotas([n51, relatorio], [nota(n51)], { [relatorio.id]: lido('99') })
  assert.deepEqual(colunas(resultado, [nota(n51)]), ['1000016'])
})

test('entrada e inventário: a coluna leva o inventário; os números vêm do detalhamento', () => {
  const n = doc('Nota fiscal nº 192573 DENTEK (1000020)')
  const entrada = doc('Comprovante SUAP - Detalhamento de entrada (1000021)')
  const inventario = doc('Comprovante SUAP - Inventário de entrada (1000022)')
  const documentos = [n, entrada, inventario]
  const notas = [nota(n)]
  assert.deepEqual(regras.relatoriosALer(documentos, notas).map(d => d.id), [entrada.id, inventario.id])
  const dados = regras.relatoriosDasNotas(documentos, notas, { [entrada.id]: lido('192573'), [inventario.id]: lido('192573', 'inventario') }).porNota[n.id]
  assert.equal(dados.coluna.id, inventario.id)
  assert.equal(dados.leitura.paginas, 'detalhamento')
  assert.equal(dados.doisDoMesmoTipo, false)
})

test('dois do mesmo tipo: o mais novo, com aviso', () => {
  const n = doc('Nota fiscal nº 51 EMPRESA (1000030)')
  const velho = doc('Relatório de entrada SUAP nota 51 (1000031)')
  const novo = doc('Relatório de entrada SUAP nota 51 (1000032)')
  const dados = regras.relatoriosDasNotas([n, velho, novo], [nota(n)], {}).porNota[n.id]
  assert.equal(dados.coluna.id, novo.id)
  assert.equal(dados.doisDoMesmoTipo, true)
})

test('relatório nunca vai para nota de serviço (mesmo número, outro tipo)', () => {
  const material = doc('Nota fiscal nº 51 EMPRESA (1000040)')
  const servico = doc('Nota fiscal nº 51 EMPRESA (1000041)')
  const relatorio = doc('Relatório ENTRADA SUAP nota 51 (1000042)')
  const notas = [nota(material, { material: true }), nota(servico, { material: false })]
  assert.deepEqual(colunas(regras.relatoriosDasNotas([material, servico, relatorio], notas, {}), notas), ['1000042', null])
})

test('quem ficou sem relatório: os outros "Relatório …" desde a Folha anterior são lidos', () => {
  const antes = doc('Relatório geral (1000050)')
  const folha = doc('Folha de Encaminhamento 1 (1000051)', { temArquivo: false, feitoNoSei: true })
  const n = doc('Nota fiscal nº 51 EMPRESA (1000052)')
  const geral = doc('Relatório do almoxarifado (1000053)')
  const resultado = regras.relatoriosDasNotas([antes, folha, n, geral], [nota(n)], {})
  assert.deepEqual(resultado.aLer.map(d => d.id), [geral.id])
  const depois = regras.relatoriosDasNotas([antes, folha, n, geral], [nota(n)], { [geral.id]: lido('51') })
  assert.equal(depois.porNota[n.id].coluna.id, geral.id)
  assert.deepEqual(depois.aLer, [])
})

test('ateste: o mais novo assinado que cita a nota, antes ou depois dela', () => {
  const antes = doc('Ateste Fatura Materiais (1000060)', { temArquivo: false })
  const n = doc('Nota fiscal nº 51 EMPRESA ALFA (1000061)')
  const depois = doc('Ateste Fatura Materiais (1000062)', { temArquivo: false })
  const semAssinar = doc('Ateste Fatura Materiais (1000063)', { temArquivo: false })
  const item = data => ({ empresa: 'EMPRESA ALFA', notas: ['51'], seis: ['1000061'], data })
  const documentos = [antes, n, depois, semAssinar]
  const nossa = { ...nota(n), fornecedor: 'EMPRESA ALFA' }
  assert.deepEqual(regras.atestesDoIntervalo(documentos, nossa).map(d => d.id), [depois.id, antes.id, semAssinar.id])
  const achado = regras.atesteDaNota(documentos, nossa, { [antes.id]: [item('02/03/2026')], [depois.id]: [item('01/03/2026')], [semAssinar.id]: [item('')] })
  assert.equal(achado.doc.id, antes.id)
  assert.equal(achado.dois, true)
  assert.equal(achado.semAssinatura, false)
  assert.equal(regras.atesteDaNota(documentos, nossa, { [semAssinar.id]: [item('')] }).semAssinatura, true)
  assert.equal(regras.atesteDaNota(documentos, nossa, {}), null)
})

test('ateste com o mesmo número de outra empresa não é o da nota', () => {
  const n = doc('Nota fiscal nº 51 EMPRESA ALFA (1000070)')
  const outro = doc('Ateste Fatura Materiais (1000071)', { temArquivo: false })
  const achado = regras.atesteDaNota([n, outro], { ...nota(n), fornecedor: 'EMPRESA ALFA' }, { [outro.id]: [{ empresa: 'BETA SERVICOS', notas: ['51'], seis: [], data: '01/03/2026' }] })
  assert.equal(achado, null)
})

// ---------- Árvores reais ----------
const PAGINAS = path.join(__dirname, '../ferramentas-de-teste/paginas-sei')
const pular = !fs.existsSync(PAGINAS) && 'sem ferramentas-de-teste/'
const arvore = arquivo => {
  const bytes = fs.readFileSync(path.join(PAGINAS, arquivo))
  const texto = bytes.toString('utf8')
  return lerArvore(texto.includes('�') ? bytes.toString('latin1') : texto).documentos
}
const porSei = (documentos, sei) => documentos.find(documento => numeroSei(documento.rotulo) === sei)

test('árvore real de material de consumo: os relatórios antes da Folha 41', { skip: pular }, () => {
  const documentos = arvore('SEI - 23236.023830_2025-11-arvore_files/controlador_KkIm.html')
  const notas = ['3073484', '3078339', '3078929'].map(sei => nota(porSei(documentos, sei), { material: true }))
  const resultado = regras.relatoriosDasNotas(documentos, notas, {})
  assert.deepEqual(colunas(resultado, notas), ['3079998', '3080260', '3080264'])
  assert.deepEqual(regras.atestesDoIntervalo(documentos, notas[0]).slice(0, 1).map(d => numeroSei(d.rotulo)), ['3073486'])
})

test('árvore real de permanente: relatório pelo nome e pelo que está escrito', { skip: pular }, () => {
  const documentos = arvore('SEI - Árvore equipamentos permanentes.html')
  const notas = ['3073468', '3197349', '3270781'].map(sei => nota(porSei(documentos, sei), { material: true }))
  const lidos = {}
  const marcar = (sei, leitura) => { lidos[porSei(documentos, sei).id] = leitura }
  marcar('3073887', lido('192573', 'detalhamento', '11319557000378'))
  marcar('3073897', lido('192573', 'inventario', '11319557000378'))
  marcar('3270878', lido('211380', 'detalhamento', '11319557000378'))
  marcar('3270886', lido('211380', 'inventario', '11319557000378'))
  const aLer = regras.relatoriosALer(documentos, notas).map(d => numeroSei(d.rotulo))
  assert.deepEqual(aLer, ['3073887', '3073897', '3205127', '3270878', '3270886'])
  const resultado = regras.relatoriosDasNotas(documentos, notas, lidos)
  assert.deepEqual(colunas(resultado, notas), ['3073897', '3205127', '3270886'])
  assert.deepEqual(resultado.aLer, [])
})
