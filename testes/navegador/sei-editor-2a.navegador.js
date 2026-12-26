// Testes do navegador (peças em sei-editor-2-comum.js; divididos para rodar em paralelo).
/* global chrome */
const { test, before, after } = require('node:test')
const assert = require('node:assert')
const { usarNavegador, DESPACHO, ID_DESPACHO, abrirEditor, avisos, clicarAviso, textoTodo, escrever, indicador, guardarAgora, botaoSalvar, seiSalvaEditor, FRASE, copiaGuardada, avisoCopia, escreverEGuardar, abrirNavegador, configurar, faltam, comConsola, esperar } = require('./sei-editor-2-comum.js')
const { diagnosticoComLinha } = require('./ajudantes.js')
let r
before(async () => { r = await abrirNavegador(); usarNavegador(r) })
after(async () => { if (r) await r.fechar() })

test('T192 T208 T211 T193 T209 T194 – cópia neste computador, restaurar, Salvar ligado e desfazer', { skip: faltam(DESPACHO) }, async () => {
  await configurar(r, { salvamentoAutomatico: true })
  let p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => /ligado/.test((await indicador(p))?.texto || ''), 60)
    await escrever(p, FRASE)
    await guardarAgora(p)
    await esperar(p, async () => /^Salvo neste/.test((await indicador(p))?.texto || ''), 40)
    const ind = await indicador(p)
    // T192/T208/T211: texto curto ao lado do Salvar, com a hora; a frase inteira no title.
    assert.ok(ind && /^Salvo neste computador hoje às \d/.test(ind.texto) && ind.frase === ind.texto && ind.junto, comConsola(r, ind))
    assert.ok(!/não respondeu/.test(ind.frase))
    // T525: o salvamento automático escreve a linha de diagnóstico (só número de seções, nunca o texto).
    assert.ok(r.consola.some(l => /^Extensão IFTO: salvamento automático: cópia guardada neste computador: \d+ seção/.test(l)), comConsola(r, 'sem a linha do salvamento automático'))
    assert.ok(!r.consola.some(l => l.includes(FRASE)), 'o texto do documento apareceu no console')
  } finally { await p.close() }
  // T193: aberto de novo, o aviso mostra a hora e restaurar traz a frase de volta, conferida.
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'salvamento-automatico'), 60)
    let aviso = (await avisos(p)).find(a => a.nome === 'salvamento-automatico')
    assert.ok(aviso && /hoje às \d/.test(aviso.texto) && aviso.botoes[0] === 'Restaurar versão salva neste computador', comConsola(r, aviso))
    assert.ok(!(await textoTodo(p)).includes(FRASE))
    // v0.56.4: o primeiro clique é em "Restaurar…"; depois de desfazer, o mesmo lugar tem "Refazer".
    const restaurar = async (botao = 'Restaurar') => {
      await clicarAviso(p, 'salvamento-automatico', botao)
      await esperar(p, async () => /✓ Versão salva restaurada|Não consegui/.test((await avisos(p)).find(a => a.nome === 'salvamento-automatico')?.texto || ''), 80)
    }
    await restaurar()
    aviso = (await avisos(p)).find(a => a.nome === 'salvamento-automatico')
    assert.ok(/Conferido: texto, formatação e comentários iguais aos da versão salva\./.test(aviso.texto), comConsola(r, aviso.texto))
    assert.ok((await textoTodo(p)).includes(FRASE), 'a frase não voltou')
    // T209: uma só linha de botões do editor e o Salvar ligado logo após restaurar.
    const salvar = await botaoSalvar(p)
    assert.ok(salvar.length === 1 && salvar[0].ligado, comConsola(r, salvar))
    assert.strictEqual(r.pedidos.filter(x => x.metodo === 'POST').length, 0, 'algo foi enviado ao SEI antes do Salvar')
    // T194: Desfazer volta o texto do SEI e o aviso passa a oferecer "Refazer" (com "Ver diferenças" e "Descartar").
    await clicarAviso(p, 'salvamento-automatico', 'Desfazer')
    await esperar(p, async () => (await avisos(p)).find(a => a.nome === 'salvamento-automatico')?.botoes[0] === 'Refazer' && !(await textoTodo(p)).includes(FRASE), 60)
    assert.ok(!(await textoTodo(p)).includes(FRASE), 'Desfazer não tirou a frase')
    assert.deepStrictEqual((await avisos(p)).find(a => a.nome === 'salvamento-automatico').botoes, ['Refazer', 'Ver diferenças', 'Descartar versão salva'])
    // T209: refazer e clicar em Salvar: o SEI recebe o texto restaurado.
    await restaurar('Refazer')
    await seiSalvaEditor()
    await p.evaluate(() => document.querySelector('button.salvar__buttonview').click())
    await esperar(p, () => r.salvosEditor.length > 0, 40)
    const enviado = JSON.stringify(r.salvosEditor)
    assert.ok(enviado.includes(FRASE), comConsola(r, 'Salvar enviou ' + r.salvosEditor.length))
  } finally { await p.close() }
})

// Frases do documento (parágrafos com mais de 25 letras), como estão no editor.
const frasesDoTexto = html => html.replace(/<style[\s\S]*?<\/style>/g, '').split(/<\/(?:p|td|h\d|li)>/).map(t => t.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()).filter(t => t.length > 25)
test('T525 – Diagnóstico copiado depois do salvamento automático: linha "salvamento automático" e nenhuma frase do documento, nem no Console', { skip: faltam(DESPACHO) }, async () => {
  await configurar(r, { salvamentoAutomatico: true, diagnostico: true })
  await r.fundo.evaluate(id => chrome.storage.local.remove('salvamentoAutomatico:' + id), ID_DESPACHO)
  const inicio = r.consola.length
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await escreverEGuardar(p, FRASE)
    const texto = await diagnosticoComLinha(r, /salvamento automático: cópia guardada/)
    assert.match(texto, /^\d\d:\d\d:\d\d sei\.ifto\.edu\.br salvamento automático: cópia guardada/m, texto)
    const consola = r.consola.slice(inicio)
    const frases = frasesDoTexto(await textoTodo(p))
    assert.ok(frases.length > 3 && frases.includes(FRASE), 'as frases do documento não foram lidas: ' + frases.length)
    assert.deepEqual(frases.filter(f => texto.includes(f) || consola.some(l => l.includes(f))), [], 'texto do documento no diagnóstico ou no Console')
  } finally {
    await p.close()
    await r.fundo.evaluate(id => chrome.storage.local.remove('salvamentoAutomatico:' + id), ID_DESPACHO)
  }
})

test('T196 T195 T197 – cópia apagada ao salvar e ao descartar, ver diferenças, outra janela e versão salva depois', { skip: faltam(DESPACHO) }, async () => {
  await configurar(r, { salvamentoAutomatico: true })
  // A cópia do teste anterior (T192) pode ainda existir: começa sem cópia.
  await r.fundo.evaluate(id => chrome.storage.local.remove('salvamentoAutomatico:' + id), ID_DESPACHO)
  await seiSalvaEditor()
  let p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    // T196: Salvar no SEI apaga a cópia deste computador.
    await escreverEGuardar(p, FRASE)
    await p.evaluate(() => document.querySelector('button.salvar__buttonview').click())
    await esperar(p, async () => /^Salvo no SEI/.test((await indicador(p))?.texto || ''), 40)
    const ind = await indicador(p)
    assert.ok(/^Salvo no SEI hoje às .*\. A versão deste computador foi apagada\.$/.test(ind.frase), comConsola(r, ind))
    assert.strictEqual(await copiaGuardada(), null)
    await escreverEGuardar(p, FRASE + ' Segunda.')
  } finally { await p.close() }
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => Boolean(await avisoCopia(p)), 60)
    // T195: "Ver diferenças" mostra só os parágrafos novos, em verde (o SEI falso não guarda o Salvar: as duas
    // frases faltam na página salva); Esc fecha.
    await clicarAviso(p, 'salvamento-automatico', 'Ver diferenças')
    const lerDif = () => p.evaluate(() => {
      const h = document.querySelector('[data-extensao-ifto="diferencas"]')
      return h && h.isConnected ? { entra: [...h.shadowRoot.querySelectorAll('.entra')].map(e => e.textContent), sai: h.shadowRoot.querySelectorAll('.sai').length } : null
    })
    await esperar(p, async () => (await lerDif())?.entra.length > 0, 40)
    const dif = await lerDif()
    assert.ok(dif && dif.entra.length === 2 && dif.entra.every(e => e.startsWith(FRASE)) && dif.sai === 0, comConsola(r, dif))
    await p.keyboard.press('Escape')
    await esperar(p, async () => !(await lerDif()), 20)
    assert.strictEqual(await lerDif(), null, 'Esc não fechou as diferenças')
    // T196: Descartar pede confirmação e apaga a cópia.
    let pergunta = ''
    p.once('dialog', d => { pergunta = d.message(); d.accept() })
    await clicarAviso(p, 'salvamento-automatico', 'Descartar')
    await esperar(p, async () => /foi apagada/.test((await avisoCopia(p))?.texto || ''), 40)
    assert.ok(/será apagada/.test(pergunta), pergunta)
    assert.strictEqual(await copiaGuardada(), null)
  } finally { await p.close() }
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  const outra = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => /ligado/.test((await indicador(p))?.texto || ''), 60)
    assert.ok(!(await avisoCopia(p)), 'aviso da cópia voltou depois de descartar')
    // T197: a segunda janela do mesmo documento avisa e não faz a cópia.
    await esperar(outra, async () => Boolean(await avisoCopia(outra)), 60)
    assert.ok(/aberto também em outra janela/.test((await avisoCopia(outra)).texto), comConsola(r, await avisoCopia(outra)))
    assert.ok(/^Parado: aberto em outra janela/.test((await indicador(outra)).texto))
    await outra.close()
    // T197: versão guardada antes de um Salvar no SEI (outra versão do documento): aviso em vermelho e Restaurar pergunta.
    await escreverEGuardar(p, FRASE + ' Terceira.')
  } finally { await p.close(); if (!outra.isClosed()) await outra.close() }
  await r.fundo.evaluate(async id => { const k = 'salvamentoAutomatico:' + id; const c = (await chrome.storage.local.get(k))[k]; c.versaoSei = 'versao-antiga'; await chrome.storage.local.set({ [k]: c }) }, ID_DESPACHO)
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => Boolean(await avisoCopia(p)), 60)
    const vermelho = await p.evaluate(() => [...document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelectorAll('.aviso-item[data-nome="salvamento-automatico"] p.erro')].map(e => e.textContent).join(' '))
    assert.ok(/foi salvo no SEI depois desta versão/.test(vermelho), comConsola(r, vermelho))
    let pergunta = ''
    p.once('dialog', d => { pergunta = d.message(); d.dismiss() })
    await clicarAviso(p, 'salvamento-automatico', 'Restaurar')
    await esperar(p, async () => Boolean(pergunta), 20)
    assert.ok(/Restaurar mesmo assim\?/.test(pergunta), pergunta)
    assert.ok(!(await textoTodo(p)).includes('Terceira'), 'restaurou sem confirmação')
    p.once('dialog', d => d.accept())
    await clicarAviso(p, 'salvamento-automatico', 'Descartar')
    await esperar(p, async () => !(await copiaGuardada()), 20)
  } finally { await p.close() }
})
