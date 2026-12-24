const { test } = require('node:test')
const assert = require('node:assert/strict')
const { esperarJanelaComTexto, clicarNaJanelaComTexto } = require('./navegador/ajudantes-janelas.js')

// A espera dos testes do navegador lê a página várias vezes; um clique pode levá-la a outro endereço no meio.
const pagina = { waitForTimeout: async () => {} }
const leitura = (...respostas) => async () => { const vez = respostas.shift(); if (vez instanceof Error) throw vez; return vez }

test('espera da janela: a página que navega no meio da leitura não derruba o teste', async () => {
  const navegando = new Error('page.evaluate: Execution context was destroyed, most likely because of a navigation')
  const { janela } = await esperarJanelaComTexto(pagina, /OB 1 de 2/, 5000, leitura(navegando, [{ texto: 'OB 1 de 2' }]))
  assert.equal(janela.texto, 'OB 1 de 2')
})

test('espera da janela: outro erro continua aparecendo', async () => {
  await assert.rejects(esperarJanelaComTexto(pagina, /x/, 5000, leitura(new Error('janela is not defined'))), /not defined/)
})

test('clique na janela: se deu certo, não lê a página de novo', async () => {
  await clicarNaJanelaComTexto({ evaluate: async () => true }, 'Começar (2)', leitura(new Error('leu sem precisar')))
})
