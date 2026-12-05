// Spec testes-no-navegador, etapa 1: processo do SEI salvo, aberto com a extensão no Chromium.
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, itensDaExtensao, faltam } = require('./ajudantes.js')

const PROCESSO = 'paginas-sei/SEI - 23236.005567_2026-51.html'

test('processo do SEI: barra da extensão aparece com os botões', { skip: faltam(PROCESSO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirSei(r, PROCESSO)
    await pagina.waitForTimeout(3000)
    const barra = (await itensDaExtensao(pagina)).find(i => i.tipo === 'barra')
    assert.ok(barra, 'barra da extensão não apareceu. Console: ' + r.consola.join(' | '))
    for (const botao of ['Lista de assinaturas', 'Lista para a direção']) assert.match(barra.texto, new RegExp(botao))
    assert.deepEqual(r.bloqueados, [], 'pedidos para fora do SEI')
  } finally { await r.fechar() }
})
