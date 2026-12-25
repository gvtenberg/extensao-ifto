const { test } = require('node:test')
const assert = require('node:assert/strict')
const { carregar } = require('./fundo-de-mentira.js')
const { semAsNotas } = require('../comum/leituras.js')

const linha = celulas => `<tr>${celulas.map(texto => `<td><p>${texto}</p></td>`).join('')}</tr>`
const FOLHA = `<table><tbody>${linha(['<strong>Empresa</strong>', '<strong>Nº da Nota</strong>', '<strong>Competência da Fatura</strong>', '<strong>Ateste</strong>', '<strong>Sicaf</strong>', '<strong>N° Empenho</strong>'])}${linha(['EMPRESA A', '100', 'Outubro/2026', '1', '2', '2026NE1'])}</tbody></table>`

test('semAsNotas tira a chave e os dados do site da nota, e só dela', () => {
  assert.deepEqual(semAsNotas({ 'imagem:111': 1, 'portal:111': 2, 'nota:111': 5, 'ateste:111': 6, 'imagem:1112': 3, 'portal:222': 4 }, ['111']), { 'ateste:111': 6, 'imagem:1112': 3, 'portal:222': 4 })
  assert.deepEqual(semAsNotas(undefined, ['111']), {})
})

// v0.60.18: o que foi lido da nota em imagem fica guardado só até a Folha ser escrita no editor.
test('Folha escrita no editor: apaga as leituras das notas dela; se a escrita falha, elas ficam', async () => {
  const { rodar, memoria, contexto } = carregar()
  const { criarTarefa, CHAVE_TAREFA } = contexto.ExtensaoIFTO.folhaEncaminhamento
  const nota = { empresa: 'EMPRESA A', numero: '9750', emissao: '16/11/2026', empenho: '2026NE1', seiNota: { id: '9', numero: '3435826' } }
  const preparar = () => {
    memoria[CHAVE_TAREFA] = JSON.parse(JSON.stringify(criarTarefa({ idProcesso: '1', notas: [nota] })))
    memoria.leituras = { 'imagem:3435826': { chave: 'a' }, 'portal:3435826': { portal: {} }, 'imagem:3435828': { chave: 'b' } }
  }
  contexto.editor = { html: FOLHA, grava: false }
  rodar(`rodarNoEditor = () => async (funcao, args) => {
    if (funcao === ExtensaoIFTO.editorLer) return { ok: true, secoes: [{ nome: 'corpo', editavel: true, html: editor.html }] }
    if (!editor.grava) return { ok: false, erro: 'x' }
    editor.html = args[0].corpo
    return { ok: true }
  }`)
  preparar()
  assert.equal((await rodar('folhaNoEditor({})')).ok, false)
  assert.equal(Object.keys(memoria.leituras).length, 3)
  contexto.editor.grava = true
  const feita = await rodar('folhaNoEditor({})')
  assert.equal(feita.ok, true, feita.erro)
  assert.deepEqual(Object.keys(memoria.leituras), ['imagem:3435828'])
})
