// Testes do navegador (peças em sei-editor-2-comum.js; divididos para rodar em paralelo).
/* global chrome */
const { test, before, after } = require('node:test')
const assert = require('node:assert')
const { usarNavegador, DESPACHO, ID_DESPACHO, abrirEditor, escrever, indicador, guardarAgora, FRASE, abrirNavegador, configurar, faltam, comConsola, esperar } = require('./sei-editor-2-comum.js')
let r
before(async () => { r = await abrirNavegador(); usarNavegador(r) })
after(async () => { if (r) await r.fechar() })

// ---------- Extensão recarregada (sempre o último teste deste arquivo) ----------

// Por último: recarrega a extensão (o fundo deste navegador deixa de existir).
// No Chromium, depois de recarregar, runtime.sendMessage dá erro na hora (não devolve promessa rejeitada): v0.43.2,
// pedirAoFundo pega esse erro também.
test('T212 – extensão recarregada com o editor aberto: "⚠ Feche e abra o editor de novo.", sem inglês e sem clique', { skip: faltam(DESPACHO) }, async () => {
  await configurar(r, { salvamentoAutomatico: true })
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => /ligado/.test((await indicador(p))?.texto || ''), 60)
    await r.fundo.evaluate(() => { setTimeout(() => chrome.runtime.reload(), 50) }).catch(() => {})
    await p.waitForTimeout(1500)
    await escrever(p, FRASE)
    await guardarAgora(p)
    await esperar(p, async () => /Feche/.test((await indicador(p))?.texto || ''), 60)
    const ind = await indicador(p)
    assert.strictEqual(ind && ind.texto, '⚠ Feche e abra o editor de novo.', comConsola(r, ind))
    let mensagem = ''
    p.once('dialog', d => { mensagem = d.message(); d.dismiss() })
    const cursor = await p.evaluate(() => { const t = document.querySelector('[data-extensao-ifto="copia"] > span'); t.click(); return t.style.cursor })
    await p.waitForTimeout(500)
    assert.strictEqual(mensagem, '', 'o clique abriu uma mensagem')
    assert.strictEqual(cursor, '', 'o texto parece clicável')
  } finally { await p.close() }
})
