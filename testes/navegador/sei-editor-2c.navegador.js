// Testes do navegador (peças em sei-editor-2-comum.js; divididos para rodar em paralelo).
/* global chrome */
const { test, before, after } = require('node:test')
const assert = require('node:assert')
const { usarNavegador, DESPACHO, ID_DESPACHO, clicarAviso, textoTodo, escrever, guardarAgora, FRASE, copiaGuardada, estadoDoAviso, responderPerguntas, abrirComVersaoSalva, clicarEEsperar, abrirNavegador, faltam, comConsola, esperar } = require('./sei-editor-2-comum.js')
let r
before(async () => { r = await abrirNavegador(); usarNavegador(r) })
after(async () => { if (r) await r.fechar() })

test('T645 – Restaurar: Desfazer e Refazer; a versão mais nova volta e o que foi escrito depois pede confirmação', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirComVersaoSalva(FRASE)
  const dialogos = responderPerguntas(p)
  const EXTRA = 'Extra escrito depois de restaurar.'
  try {
    // 1. Restaurar: frase à vista, "Desfazer" cinza, não conta no número do ícone.
    let a = await clicarEEsperar(p, 'Restaurar', '✓ Versão salva restaurada.')
    assert.deepEqual({ botoes: a.botoes, cinza: a.cinza, resolvido: a.resolvido }, { botoes: ['Desfazer'], cinza: true, resolvido: true }, comConsola(r, a))
    assert.ok((await textoTodo(p)).includes(FRASE))
    // 2. Escreve mais e guarda: a versão mais nova guardada leva o extra (D8).
    await escrever(p, EXTRA)
    await guardarAgora(p)
    await esperar(p, async () => JSON.stringify(await copiaGuardada()).includes(EXTRA), 40)
    // 3. D10: Desfazer depois de escrever pergunta; "não" não muda nada; "sim" desfaz e o extra sai.
    dialogos.modo = 'recusar'
    await clicarAviso(p, 'salvamento-automatico', 'Desfazer')
    await esperar(p, async () => dialogos.mensagens.length > 0, 40)
    await p.waitForTimeout(500)
    assert.equal(dialogos.mensagens[0], 'O que você escreveu depois de restaurar sai do editor. Desfazer mesmo assim?')
    assert.ok((await textoTodo(p)).includes(EXTRA) && (await textoTodo(p)).includes(FRASE), 'Cancelar mudou o texto')
    assert.equal((await estadoDoAviso(p)).estado, '✓ Versão salva restaurada.')
    dialogos.modo = 'aceitar'
    a = await clicarEEsperar(p, 'Desfazer', 'Restauração desfeita.')
    // D7: "Refazer" no lugar de "Restaurar…"; "Ver diferenças" e "Descartar versão salva" ficam; ainda não conta no número.
    assert.deepEqual({ botoes: a.botoes, cinza: a.cinza, resolvido: a.resolvido }, { botoes: ['Refazer', 'Ver diferenças', 'Descartar versão salva'], cinza: false, resolvido: true }, comConsola(r, a))
    assert.ok(!(await textoTodo(p)).includes(FRASE) && !(await textoTodo(p)).includes(EXTRA))
    // O texto ao lado do Salvar volta ao aviso como ele está (com "Refazer"), não ao "Restaurar…".
    await p.evaluate(() => document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelector('.aviso-item[data-nome="salvamento-automatico"] .fechar').click())
    await p.evaluate(() => document.querySelector('[data-extensao-ifto="copia"] > span').click())
    await esperar(p, async () => (await estadoDoAviso(p)).botoes[0] === 'Refazer' && await p.evaluate(() => document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelector('.aviso-item[data-nome="salvamento-automatico"]').checkVisibility()), 40)
    // 4. Refazer sem ter escrito: não pergunta; traz a versão mais nova (com o extra).
    dialogos.mensagens.length = 0
    a = await clicarEEsperar(p, 'Refazer', '✓ Versão salva restaurada.')
    assert.deepEqual(dialogos.mensagens, [], 'perguntou sem ter o que perder')
    assert.ok((await textoTodo(p)).includes(FRASE) && (await textoTodo(p)).includes(EXTRA), 'a versão mais nova não voltou')
    // 5. Desfazer sem ter escrito: não pergunta. Depois escreve e Refazer pergunta (D9); "não" não muda, "sim" troca tudo.
    await clicarEEsperar(p, 'Desfazer', 'Restauração desfeita.')
    assert.deepEqual(dialogos.mensagens, [], 'o Desfazer perguntou sem ter o que perder')
    await escrever(p, 'Escrito depois de desfazer.')
    dialogos.modo = 'recusar'
    await clicarAviso(p, 'salvamento-automatico', 'Refazer')
    await esperar(p, async () => dialogos.mensagens.length > 0, 40)
    await p.waitForTimeout(500)
    assert.equal(dialogos.mensagens[0], 'O que você escreveu depois de desfazer sai do editor. Refazer mesmo assim?')
    assert.ok((await textoTodo(p)).includes('Escrito depois de desfazer.') && !(await textoTodo(p)).includes(FRASE), 'Cancelar mudou o texto')
    dialogos.modo = 'aceitar'
    await clicarEEsperar(p, 'Refazer', '✓ Versão salva restaurada.')
    assert.ok((await textoTodo(p)).includes(FRASE) && !(await textoTodo(p)).includes('Escrito depois de desfazer.'))
    // 6. Um novo Desfazer traz o texto de logo antes do Refazer (com o que foi escrito depois do Desfazer anterior).
    await clicarEEsperar(p, 'Desfazer', 'Restauração desfeita.')
    assert.ok((await textoTodo(p)).includes('Escrito depois de desfazer.') && !(await textoTodo(p)).includes(FRASE), 'o novo Desfazer não trouxe o texto de antes do Refazer')
    assert.strictEqual(r.pedidos.filter(x => x.metodo === 'POST').length, 0, 'algo foi enviado ao SEI')
  } finally { await p.close() }
})

test('T646 – Restaurar: versão que o editor não deixa igual mantém o aviso vermelho e o Desfazer; o aviso some no desfeito e volta no Refazer', { skip: faltam(DESPACHO) }, async () => {
  // Troca uma parte da cópia por um texto que o editor muda ao montar.
  const estragar = () => r.fundo.evaluate(async id => {
    const k = 'salvamentoAutomatico:' + id
    const c = (await chrome.storage.local.get(k))[k]
    const nome = Object.keys(c.secoes).sort((x, y) => c.secoes[y].length - c.secoes[x].length)[0]
    c.secoes[nome] += '<estranha-marca>marca que o editor não guarda</estranha-marca><p data-teste="x" style="mso-x:1">Fim</p>'
    await chrome.storage.local.set({ [k]: c })
  }, ID_DESPACHO)
  const p = await abrirComVersaoSalva(FRASE, estragar)
  responderPerguntas(p)
  try {
    let a = await clicarEEsperar(p, 'Restaurar', '✓ Versão salva restaurada.')
    assert.ok(a.botoes[0] === 'Desfazer' && a.vermelho.some(v => /não ficou igual à versão salva/.test(v)), comConsola(r, a))
    a = await clicarEEsperar(p, 'Desfazer', 'Restauração desfeita.')
    assert.ok(a.botoes[0] === 'Refazer' && !a.vermelho.some(v => /não ficou igual/.test(v)), comConsola(r, a))
    a = await clicarEEsperar(p, 'Refazer', '✓ Versão salva restaurada.')
    assert.ok(a.botoes[0] === 'Desfazer' && a.vermelho.some(v => /não ficou igual à versão salva/.test(v)), comConsola(r, a))
  } finally { await p.close() }
})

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
