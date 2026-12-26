// v0.44.0 (spec juntar-pedir-ao-fundo): envio às páginas → fundo com runtime falso: resposta, demora, sem ligação
// e depois resposta, erro na hora (Chrome, T212), extensão atualizada e tarefa longa sem limite (D4).
const { test, mock } = require('node:test')
const assert = require('node:assert/strict')
const { pedir, pedirOuNada, avisar } = require('../comum/recado-fundo.js')

const comRuntime = sendMessage => { globalThis.browser = { runtime: { sendMessage } } }
const semLigacao = () => Promise.reject(new Error('Could not establish connection. Receiving end does not exist.'))
const nunca = () => new Promise(() => {})

test('recado ao fundo: devolve a resposta do fundo', async () => {
  comRuntime(async recado => ({ ok: true, tipo: recado.tipo }))
  assert.deepEqual(await pedir({ tipo: 'x' }), { ok: true, tipo: 'x' })
})

test('recado ao fundo: sem ligação tenta de novo uma vez depois de 1,5 s', async () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  let vezes = 0
  comRuntime(() => ++vezes === 1 ? semLigacao() : Promise.resolve({ ok: true }))
  const pedido = pedir({ tipo: 'x' })
  await new Promise(resolve => setImmediate(resolve))
  mock.timers.tick(1500)
  assert.deepEqual(await pedido, { ok: true })
  assert.equal(vezes, 2)
  mock.timers.reset()
})

test('recado ao fundo: erro na hora (Chrome) e extensão atualizada = semExtensao, sem nova tentativa', async () => {
  let vezes = 0
  comRuntime(() => { vezes++; throw new Error('Extension context invalidated.') })
  const resposta = await pedir({ tipo: 'x' }, { semExtensao: 'Feche e abra o editor.' })
  assert.deepEqual(resposta, { ok: false, erro: 'Feche e abra o editor.', recadoFalhou: true, semExtensao: true })
  assert.equal(vezes, 1)
  assert.equal((await pedir({ tipo: 'x' })).erro, 'A extensão foi atualizada. Aperte F5.')
})

test('recado ao fundo: sem resposta em 45 s = "demorou demais para responder"; pedirOuNada = null', async () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  comRuntime(nunca)
  const pedido = pedir({ tipo: 'x' })
  const nada = pedirOuNada({ tipo: 'x' })
  mock.timers.tick(45000)
  assert.equal((await pedido).erro, 'demorou demais para responder')
  assert.equal(await nada, null)
  mock.timers.reset()
})

test('recado ao fundo: tarefas longas (D4) não têm limite', async () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  let responder
  comRuntime(() => new Promise(resolve => { responder = resolve }))
  for (const tipo of ['tcuBuscar', 'habilitacaoSalvar']) {
    const pedido = pedir({ tipo })
    mock.timers.tick(120000)
    responder({ ok: true })
    assert.deepEqual(await pedido, { ok: true }, tipo)
  }
  mock.timers.reset()
})

test('recado ao fundo: avisar nunca dá erro, nem com o envio falhando na hora', () => {
  comRuntime(() => { throw new Error('Extension context invalidated.') })
  assert.doesNotThrow(() => avisar({ tipo: 'x' }))
})

test('v0.60.16: enquanto espera a resposta, pedir mantém o fundo ligado (o Firefox o desliga com 30 s e a resposta se perde)', async t => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] })
  const antes = globalThis.browser
  const enviados = []
  let responder
  globalThis.browser = { runtime: { sendMessage: recado => { enviados.push(recado.tipo); return recado.tipo === 'portalConferir' ? new Promise(resolve => { responder = resolve }) : Promise.resolve() } } }
  try {
    const { pedir } = require('../comum/recado-fundo.js')
    const pedido = pedir({ tipo: 'portalConferir', chave: '1' })
    await Promise.resolve()
    t.mock.timers.tick(65000)
    assert.deepEqual(enviados, ['portalConferir', 'manterAcordado', 'manterAcordado', 'manterAcordado'])
    responder({ portal: {} })
    assert.deepEqual(await pedido, { portal: {} })
    t.mock.timers.tick(65000)
    assert.equal(enviados.length, 4) // terminou: para de avisar
  } finally { globalThis.browser = antes }
})
