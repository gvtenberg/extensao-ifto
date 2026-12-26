// Testes do navegador (peças em sei-editor-2-comum.js; divididos para rodar em paralelo).
/* global chrome */
const { test, before, after } = require('node:test')
const assert = require('node:assert')
const { usarNavegador, DESPACHO, ID_DESPACHO, clicarAviso, textoTodo, escrever, guardarAgora, FRASE, copiaGuardada, estadoDoAviso, responderPerguntas, abrirComVersaoSalva, clicarEEsperar, abrirNavegador, faltam, comConsola, esperar } = require('./sei-editor-2-comum.js')
let r
before(async () => { r = await abrirNavegador(); usarNavegador(r) })
after(async () => { if (r) await r.fechar() })

test('T647 – Restaurar: documento salvo no SEI depois da versão: o Refazer pergunta de novo (uma vez, com as duas frases se escreveu depois)', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirComVersaoSalva(FRASE, () => r.fundo.evaluate(async id => { const k = 'salvamentoAutomatico:' + id; const c = (await chrome.storage.local.get(k))[k]; c.versaoSei = 'versao-antiga'; await chrome.storage.local.set({ [k]: c }) }, ID_DESPACHO))
  const dialogos = responderPerguntas(p)
  try {
    await clicarEEsperar(p, 'Restaurar', '✓ Versão salva restaurada.')
    assert.equal(dialogos.mensagens.length, 1)
    assert.match(dialogos.mensagens[0], /foi salvo no SEI depois desta versão\. Restaurar apaga o que foi salvo no SEI depois\. Restaurar mesmo assim\?/)
    dialogos.mensagens.length = 0
    const a = await clicarEEsperar(p, 'Desfazer', 'Restauração desfeita.')
    assert.ok(a.vermelho.some(v => /foi salvo no SEI depois desta versão/.test(v)), 'o aviso vermelho sumiu depois do Desfazer: ' + JSON.stringify(a))
    // Sem escrever nada: uma pergunta só, a do SEI.
    dialogos.mensagens.length = 0
    await clicarEEsperar(p, 'Refazer', '✓ Versão salva restaurada.')
    assert.equal(dialogos.mensagens.length, 1)
    assert.equal(dialogos.mensagens[0], 'O documento foi salvo no SEI depois desta versão. Restaurar apaga o que foi salvo no SEI depois. Refazer mesmo assim?')
    // Escrevendo depois de desfazer: uma pergunta com as duas frases.
    await clicarEEsperar(p, 'Desfazer', 'Restauração desfeita.')
    await escrever(p, 'Escrito depois de desfazer.')
    dialogos.mensagens.length = 0
    await clicarEEsperar(p, 'Refazer', '✓ Versão salva restaurada.')
    assert.equal(dialogos.mensagens.length, 1)
    assert.equal(dialogos.mensagens[0], 'O documento foi salvo no SEI depois desta versão. Restaurar apaga o que foi salvo no SEI depois. O que você escreveu depois de desfazer sai do editor. Refazer mesmo assim?')
  } finally { await p.close() }
})

test('T649 – Restaurar: se o Desfazer falha, o aviso mostra o motivo, mantém o botão e o salvamento automático continua', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirComVersaoSalva(FRASE)
  responderPerguntas(p)
  try {
    await clicarEEsperar(p, 'Restaurar', '✓ Versão salva restaurada.')
    // O editor recusa a primeira montagem (a do Desfazer); a segunda, a de volta ao texto de agora, funciona.
    await p.evaluate(() => { const infra = window.infraEditor; const montar = infra.montar; let falhou = false; infra.montar = function (...a) { if (!falhou) { falhou = true; return Promise.reject(new Error('falha de teste')) } return montar.apply(this, a) } })
    await clicarAviso(p, 'salvamento-automatico', 'Desfazer')
    await esperar(p, async () => /^Não consegui desfazer\./.test((await estadoDoAviso(p)).estado || ''), 100)
    const a = await estadoDoAviso(p)
    assert.ok(/O editor não aceitou a cópia/.test(a.estado) && a.botoes[0] === 'Desfazer', comConsola(r, a))
    assert.ok((await textoTodo(p)).includes(FRASE), 'o texto mudou apesar da falha')
    // O salvamento automático não ficou parado: o que se escreve agora é guardado.
    await escrever(p, 'Escrito depois da falha.')
    await guardarAgora(p)
    await esperar(p, async () => JSON.stringify(await copiaGuardada()).includes('Escrito depois da falha.'), 60)
    // Nova tentativa funciona.
    await clicarEEsperar(p, 'Desfazer', 'Restauração desfeita.')
  } finally { await p.close() }
})
