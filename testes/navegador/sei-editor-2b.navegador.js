// Testes do navegador (peças em sei-editor-2-comum.js; divididos para rodar em paralelo).
/* global chrome, getComputedStyle */
const { test, before, after } = require('node:test')
const assert = require('node:assert')
const { usarNavegador, DESPACHO, ID_DESPACHO, guardadoNoSei, abrirEditor, avisos, escrever, indicador, guardarAgora, botaoSalvar, FRASE, copiaGuardada, avisoCopia, escreverEGuardar, estiloDepoisDeAbrir, abrirNavegador, configurar, faltam, comConsola, esperar } = require('./sei-editor-2-comum.js')
let r
before(async () => { r = await abrirNavegador(); usarNavegador(r) })
after(async () => { if (r) await r.fechar() })

test('T203 – "Apagar todos os dados" com o editor aberto para o salvamento automático', { skip: faltam(DESPACHO) }, async () => {
  await configurar(r, { salvamentoAutomatico: true })
  let p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await escreverEGuardar(p, FRASE)
    // O mesmo que Configurações > Geral > "Apagar todos os dados da extensão" (configuracoes/index.js).
    await r.fundo.evaluate(() => chrome.storage.local.clear())
    await esperar(p, async () => /desligado/.test((await indicador(p))?.texto || ''), 40)
    const ind = await indicador(p)
    assert.ok(/^Salvamento automático desligado nas configurações/.test(ind.frase), comConsola(r, ind))
    // Escrever de novo não grava outra cópia.
    await escrever(p, 'Mais uma frase.')
    await guardarAgora(p)
    await p.waitForTimeout(1500)
    assert.strictEqual(await copiaGuardada(), null)
  } finally { await p.close() }
  await configurar(r, { salvamentoAutomatico: true })
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => /ligado/.test((await indicador(p))?.texto || ''), 60)
    assert.ok(!(await avisoCopia(p)), 'apareceu "Restaurar" depois de apagar os dados')
  } finally { await p.close() }
})

test('T181 T188 T207 – parágrafo com estilo ★ continua depois de salvar e abrir de novo, sem pedir para salvar', { skip: faltam(DESPACHO) }, async () => {
  const TRECHO = 'Paragrafo simples do teste de estilos'
  const { p, voltou } = await estiloDepoisDeAbrir(TRECHO, { escreverAntes: true, refazEspaco: true })
  try {
    // T181/T188: o parágrafo continua com o estilo (com o CSS da extensão) e a lista mostra o nome.
    assert.ok(voltou, comConsola(r, 'estilo perdido ao abrir de novo'))
    const recuo = await p.evaluate(() => { const e = document.querySelector('.ck-editor__editable[aria-label="Corpo"] p.Item_nivel_2_Edital'); return e ? parseFloat(getComputedStyle(e).marginLeft) + parseFloat(getComputedStyle(e).textIndent) : 0 })
    assert.ok(recuo !== 0, 'parágrafo sem o recuo do estilo')
    await p.click(`.ck-editor__editable[aria-label="Corpo"] p:has-text("${TRECHO}")`)
    await p.waitForTimeout(300)
    const nome = await p.evaluate(() => document.querySelector('.ck-toolbar .ck-dropdown > button').textContent.trim())
    assert.ok(/Item_nivel_2_Edital/.test(nome), nome)
    // T207: devolver o estilo não conta como mudança: o Salvar fica desligado (o SEI não pergunta ao fechar).
    await esperar(p, async () => !(await botaoSalvar(p))[0].ligado, 20)
    assert.deepStrictEqual(await botaoSalvar(p), [{ ligado: false }], comConsola(r, await avisos(p)))
  } finally { await p.close(); r.seiGuarda = false; guardadoNoSei.clear() }
})

// O SEI entrega o texto com entidades (&aacute;, &#x2013;) e o bloco <style> do CSS ★ dentro do parágrafo: v0.43.2,
// textoSimples (comum/todos-os-estilos.js) decodifica as entidades e tira o bloco, e o parágrafo é achado.
test('T181 T188 – estilo ★ num parágrafo com acentos continua ao abrir de novo', { skip: faltam(DESPACHO) }, async () => {
  const { p, voltou } = await estiloDepoisDeAbrir('Encaminhamos o processo epigrafado')
  try { assert.ok(voltou, 'estilo perdido ao abrir de novo') } finally { await p.close(); r.seiGuarda = false; guardadoNoSei.clear() }
})
