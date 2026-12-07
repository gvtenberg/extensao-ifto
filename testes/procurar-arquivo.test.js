// v0.53.1: modo "procurar" de scripts/ler-arquivo.js (acha um número dentro dos frames de uma página salva).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const path = require('node:path')

const script = path.join(__dirname, '..', 'scripts', 'ler-arquivo.js')
const amostra = path.join(__dirname, 'dados', 'amostra-procurar')
const procurar = numero => execFileSync('node', [script, 'procurar', numero, amostra], { encoding: 'utf8' })

test('procurar acha um documento que só aparece dentro do frame', () => {
  const saida = procurar('1234567')
  assert.match(saida, /controlador_ABCD\.html\t1x/)
})

test('procurar acha o empenho sem diferenciar maiúsculas', () => {
  assert.match(procurar('2026ne999'), /controlador_ABCD\.html/)
})

test('procurar acha o processo pelo nome do arquivo salvo (/ vira _)', () => {
  assert.match(procurar('23236.000001/2026-00'), /SEI - 23236\.000001_2026-00\.html/)
})

test('procurar diz que não achou quando o número não existe', () => {
  assert.match(procurar('9999999'), /não aparece em nenhum arquivo/)
})

test('procurar não conta texto de script', () => {
  assert.match(procurar('var x'), /não aparece/)
})
