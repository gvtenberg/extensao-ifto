// v0.49.0 (spec mensagens-console, etapa 5, R8): a conferência de "arquivo sem linha no console".
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { TEM_LINHA } = require('../scripts/conferir-registro.js')

test('conferir registro: reconhece o ajudante, o do fundo e a linha direta no console', () => {
  assert.ok(TEM_LINHA.test("const log = globalThis.ExtensaoIFTO.registro.criar('x')"))
  assert.ok(TEM_LINHA.test("logFundo('passo')"))
  assert.ok(TEM_LINHA.test("console.warn('Extensão IFTO: editor: falhou')"))
})

test('conferir registro: arquivo sem linha é apontado', () => {
  assert.ok(!TEM_LINHA.test("const x = 1\nconsole.log('sem marca')"))
})
