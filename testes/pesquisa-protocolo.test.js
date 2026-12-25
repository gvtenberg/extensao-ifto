const { test } = require('node:test')
const assert = require('node:assert/strict')
const p = require('../comum/pesquisa-protocolo.js')

const resultado = (procedimento, documento) => `<a href="https://sei.ifto.edu.br/sei/controlador.php?acao=procedimento_trabalhar&amp;acao_origem=protocolo_pesquisar&amp;id_procedimento=${procedimento}&amp;id_documento=${documento}&amp;infra_hash=x">23236.000001/2026-11</a>`

test('número de processo e número SEI de documento', () => {
  assert.equal(p.ehNumeroDeProcesso(' 23236.005567/2026-51 '), true)
  for (const outro of ['3000001', '23236.005567/2026', 'ver 23236.005567/2026-51']) assert.equal(p.ehNumeroDeProcesso(outro), false, outro)
  assert.equal(p.ehNumeroSei(' 3000001 '), true)
  for (const outro of ['12', 'Anexo 3000001', '']) assert.equal(p.ehNumeroSei(outro), false, outro)
})

test('resultado da pesquisa: o processo é o do id_documento pedido; outro id ou nada: vazio', () => {
  const html = resultado(10, 100) + resultado(20, 200)
  assert.equal(p.processoNoResultado(html, '200'), '20')
  assert.equal(p.processoNoResultado(html, '20'), '')
  assert.equal(p.processoNoResultado('<p>Nenhum resultado</p>', '200'), '')
  assert.equal(p.processoNoResultado('<a href="controlador.php?acao=documento_visualizar&amp;id_documento=200">x</a>', '200'), '')
})

test('busca: só o "Nº SEI", em documentos gerados e externos, sem os filtros que a tela traz', () => {
  const campos = p.camposDaBusca(' 3000001 ')
  assert.deepEqual([campos.txtProtocoloPesquisa, campos.rdoPesquisarEm, campos.chkSinDocumentosGerados, campos.chkSinDocumentosRecebidos], ['3000001', 'D', 'S', 'S'])
  assert.deepEqual([campos.txtDataInicio, campos.hdnIdUsuarioGerador1, campos.chkSinRestringirOrgao], ['', '', undefined])
})
