const { test } = require('node:test')
const assert = require('node:assert/strict')
const s = require('../comum/situacoes-apropriacao.js')

// v0.56.0 (spec nomes-situacoes-apropriacao, etapa 1).
test('situações da apropriação: a lista tem os 77 códigos das 4 listas, todos com nome', () => {
  const codigos = Object.keys(s.NOMES)
  assert.equal(codigos.length, 77)
  for (const c of codigos) assert.match(c, /^[A-Z]{3}\d{3}$/)
  for (const nome of Object.values(s.NOMES)) assert.ok(nome.trim().length > 5)
})

test('situações da apropriação: código conhecido mostra "código - nome"', () => {
  assert.equal(s.textoDaOpcao('DSP001'), 'DSP001 - AQUISICAO DE SERVICOS - PESSOAS JURIDICAS')
  assert.equal(s.textoDaOpcao('ETQ001'), 'ETQ001 - BAIXA DE ESTOQUES DE ALMOXARIFADO POR CONSUMO (C/C 007)')
})

test('situações da apropriação: código desconhecido ou vazio fica só com o código', () => {
  assert.equal(s.textoDaOpcao('ZZZ999'), 'ZZZ999')
  assert.equal(s.textoDaOpcao('ZZZ999', ''), 'ZZZ999')
  assert.equal(s.textoDaOpcao(''), '')
  assert.equal(s.textoDaOpcao(undefined), '')
})

test('situações da apropriação: o nome da página vale mais que o da lista', () => {
  assert.equal(s.textoDaOpcao('DSP001', ' OUTRO NOME '), 'DSP001 - OUTRO NOME')
  assert.equal(s.textoDaOpcao('ZZZ999', 'NOME DA PAGINA'), 'ZZZ999 - NOME DA PAGINA')
})

test('situações da apropriação: nome diferente só quando difere além de acento, caixa, espaços e ponto final', () => {
  assert.equal(s.nomeDiferente('DSP001', 'aquisição de serviços  - pessoas jurídicas.'), false)
  assert.equal(s.nomeDiferente('DSP001', 'OUTRO NOME'), true)
  assert.equal(s.nomeDiferente('DSP001', ''), false)
  assert.equal(s.nomeDiferente('ZZZ999', 'QUALQUER'), false)
})
