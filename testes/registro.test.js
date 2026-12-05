// v0.44.0 (spec mensagens-console, etapa 1): linha guardada (hora, texto) e texto do "Copiar diagnóstico" (R5, R7).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { novaLinha, textoDoDiagnostico } = require('../comum/registro.js')

test('registro: linha com hora hh:mm:ss, assunto e partes em texto (objeto em JSON, erro pela mensagem)', () => {
  const linha = novaLinha('Ordens Bancárias', ['OB', { numero: 12 }, new Error('falhou')], new Date(2026, 11, 5, 9, 7, 3))
  assert.equal(linha.hora, '09:07:03')
  assert.equal(linha.texto, 'Ordens Bancárias: OB {"numero":12} falhou')
})

test('registro: linha comprida é cortada em 500 letras', () => {
  assert.equal(novaLinha('x', ['a'.repeat(900)]).texto.length, 500)
})

test('registro: diagnóstico começa com a versão e o navegador, depois uma linha por registro', () => {
  const texto = textoDoDiagnostico([{ hora: '09:07:03', site: 'sei.ifto.edu.br', texto: 'Ordens Bancárias: início' }], '0.44.0', 'Firefox')
  assert.equal(texto, 'Extensão IFTO 0.44.0 – Firefox\n09:07:03 sei.ifto.edu.br Ordens Bancárias: início')
})
