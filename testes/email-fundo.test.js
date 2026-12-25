// v0.60.20 (revisão): os dados do e-mail de "Avisar a empresa" não ficam guardados depois do prazo.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { carregar } = require('./fundo-de-mentira.js')

test('dados do e-mail: o relógio apaga os do aviso dele, nunca os de um mais novo', async () => {
  const { rodar, memoria } = carregar()
  assert.equal(rodar('ExtensaoIFTO.enviarEmail.LIMITE_DA_ENTREGA_MS'), 120000)
  memoria.emailCertidao = { hora: 2 }
  await rodar('apagarEntregaDoEmail(1)')
  assert.ok(memoria.emailCertidao)
  await rodar('apagarEntregaDoEmail(2)')
  assert.equal(memoria.emailCertidao, undefined)
})
