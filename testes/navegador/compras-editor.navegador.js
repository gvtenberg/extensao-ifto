// Compras IFTO: o texto da peça posto no documento e salvo (sites/sei/editor-preencher.js), pelo caminho de verdade: o fundo abre
// a janela do editor (CKEditor 5 da página salva), escreve no corpo, clica em Salvar e avisa a aba do SEI. O SEI falso recebe
// o Salvar: nada sai do computador. O editor antigo (CKEditor 4) não é usado no IFTO e fica de fora.
/* global chrome */
const { test, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const { usarNavegador, DESPACHO, ID_DESPACHO, servirEditor, enderecoDoEditor, seiSalvaEditor, rotasPostas, abrirNavegador, faltam, SEI, comConsola } = require('./sei-editor-2-comum.js')

const TEXTO = '<p class="Texto_Justificado">Peça do teste: aquisição de <strong>10 cadeiras</strong>, R$ 1.234,56.</p><table border="1"><tbody><tr><td>Item</td><td>Descrição</td></tr></tbody></table>'
const semTags = html => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

let r
beforeEach(async () => {
  r = await abrirNavegador()
  usarNavegador(r)
  rotasPostas.clear()
  await seiSalvaEditor()
  await servirEditor(DESPACHO)
  await r.contexto.route(u => u.pathname === '/aba-do-sei', rota => rota.fulfill({ status: 200, contentType: 'text/html', body: '<title>SEI</title>' }))
})
afterEach(async () => { if (r) await r.fechar() })

// Pede ao fundo como a página do SEI pede e espera o recado do fim. Devolve o resultado e a janela do editor.
async function preencher (html = TEXTO, comAJanela = async () => {}) {
  const sei = await r.contexto.newPage()
  await sei.goto(SEI + '/aba-do-sei')
  const janela = r.contexto.waitForEvent('page')
  const resultado = r.fundo.evaluate(({ urlEditor, idDocumento, html }) => new Promise((resolve, reject) => {
    const enviar = chrome.tabs.sendMessage.bind(chrome.tabs)
    chrome.tabs.sendMessage = async (id, recado, opcoes) => {
      if (recado.tipo !== 'comprasResultado') return enviar(id, recado, opcoes)
      resolve(recado.resultado)
      return { recebido: true }
    }
    chrome.tabs.query({ url: 'https://sei.ifto.edu.br/aba-do-sei' }).then(([tab]) => globalThis.tratarRecado({ tipo: 'comprasPreencher', urlEditor, idDocumento, html }, { tab })).then(resposta => { if (!resposta.ok) reject(new Error(resposta.erro)) }, reject)
  }), { urlEditor: enderecoDoEditor(DESPACHO, ID_DESPACHO), idDocumento: ID_DESPACHO, html })
  const editor = await janela
  await comAJanela(editor)
  return { editor, resultado: await resultado }
}

// O texto de cada seção como o SEI abriu, sem as somente leitura (o SEI as manda vazias no Salvar).
const secoes = editor => editor.evaluate(() => { const e = window.infraEditor.editor; return Object.fromEntries(e.model.document.getRootNames().map(nome => [nome, e.getData({ rootName: nome })])) })
const CORPO = 'txaEditor_839'
const salvas = () => Object.fromEntries(r.salvosEditor[0].secoesConteudo.map(({ nome, html }) => [nome, html]))
const fechou = async editor => { for (let i = 0; i < 40 && !editor.isClosed(); i++) await new Promise(resolve => setTimeout(resolve, 100)); return editor.isClosed() }
const pular = { skip: faltam(DESPACHO) }

test('T957 – Peça do Compras IFTO: o texto vai só para o corpo do documento, é salvo uma vez e a janela fecha', pular, async () => {
  const { editor, resultado } = await preencher()
  assert.deepEqual([resultado.ok, resultado.salvou, resultado.corpo, resultado.erro], [true, 'sim', CORPO, ''], comConsola(r, resultado))
  assert.equal(r.salvosEditor.length, 1)
  const { [CORPO]: corpo, ...outras } = salvas()
  assert.match(semTags(corpo), /^Peça do teste: aquisição de 10 cadeiras ?, R\$ 1\.234,56\. Item Descrição$/)
  assert.match(corpo, /class="Texto_Justificado"/)
  assert.match(corpo, /<strong>10 cadeiras<\/strong>/)
  assert.match(corpo, /<table/)
  const junto = semTags(Object.values(outras).join(' '))
  for (const parte of ['Ministério da Educação', 'DESPACHO Nº 71/2026', 'Palmas, 19 de novembro de 2026.', '23236.023277/2026-90', 'Ao Senhor Procurador-Chefe', 'NOME DO SERVIDOR', '77021-090']) assert.ok(junto.includes(parte), 'saiu do documento: ' + parte)
  assert.ok(!junto.includes('Peça do teste'), 'o texto foi também para outra seção')
  assert.ok(await fechou(editor), 'a janela do editor ficou aberta')
  assert.ok(!r.pedidos.some(({ url }) => /assinar/i.test(url)), 'a extensão pediu para assinar')
})

test('T957 – O SEI recusa o Salvar: a pessoa recebe o erro e a janela fica aberta com o texto', pular, async () => {
  r.erroDoSei = 500
  const { editor, resultado } = await preencher()
  assert.equal(resultado.ok, false, comConsola(r, resultado))
  assert.match(resultado.erro, /^O SEI (não salvou \(erro 500\)|respondeu: )/)
  assert.equal(editor.isClosed(), false)
  assert.match(semTags((await secoes(editor))[CORPO]), /Peça do teste/)
})

test('T957 – O SEI pergunta antes de salvar: a extensão responde "não" e mostra a pergunta', pular, async () => {
  r.perguntaDoSei = 'O documento foi alterado por outra pessoa. Deseja continuar?'
  const { editor, resultado } = await preencher()
  assert.equal(resultado.ok, false, comConsola(r, resultado))
  assert.match(resultado.erro, /alterado por outra pessoa/)
  assert.equal(r.salvosEditor.length, 0, 'salvou por cima sem a pessoa responder')
  assert.equal(editor.isClosed(), false)
})

test('T957 – Editor sem seção com nome de corpo: nada é escrito nem salvo', pular, async () => {
  r.trocarNoEditor = html => html.replace(/"label":"Corpo"/g, '"label":"Parte"')
  const { editor, resultado } = await preencher()
  assert.equal(resultado.erro, 'Não consegui saber qual seção do editor é o corpo do texto.', comConsola(r, resultado))
  assert.ok(!Object.values(await secoes(editor)).some(html => /Peça do teste/.test(html)))
  assert.equal(r.salvosEditor.length, 0)
})

test('T957 – Texto com script não chega ao editor', pular, async () => {
  const { editor, resultado } = await preencher(TEXTO + '<img src="x" onerror="alert(1)">')
  assert.equal(resultado.erro, 'O texto da peça tem conteúdo não permitido.', comConsola(r, resultado))
  assert.equal(r.salvosEditor.length, 0)
  assert.equal(editor.isClosed(), false)
})

// v0.66.7: a segunda abertura da página era sempre dada como "salvou", mesmo sem nada escrito.
test('T957 – A página do editor não abre na primeira vez: ao recarregar, o texto é escrito e salvo', pular, async () => {
  let vezes = 0
  await r.contexto.route(u => u.searchParams.get('acao') === 'editor_montar', rota => ++vezes === 1 ? rota.abort() : rota.fallback())
  const { editor, resultado } = await preencher(TEXTO, async janela => {
    for (let i = 0; i < 100 && !vezes; i++) await janela.waitForTimeout(100)
    await janela.waitForTimeout(1000)
    // O navegador às vezes cancela este recarregar (ERR_ABORTED). O que vale é o fim: sem página nova, o resultado não chega.
    await janela.reload().catch(() => {})
  })
  assert.deepEqual([resultado.ok, resultado.salvou], [true, 'sim'], comConsola(r, resultado))
  assert.match(semTags(salvas()[CORPO]), /^Peça do teste/)
  assert.equal(r.salvosEditor.length, 1)
  assert.ok(await fechou(editor))
})
test('T957 – A página recarrega antes do Salvar: o texto é escrito na página nova', pular, async () => {
  await r.contexto.addInitScript(() => {
    if (!/acao=editor_montar/.test(location.search) || sessionStorage.getItem('teste')) return
    sessionStorage.setItem('teste', '1')
    Object.defineProperty(window, 'infraEditor', { get: () => undefined, set: () => {} }) // o editor não monta na primeira
    window.addEventListener('load', () => setTimeout(() => location.reload(), 1500))
  })
  const { resultado } = await preencher()
  assert.deepEqual([resultado.ok, resultado.salvou], [true, 'sim'], comConsola(r, resultado))
  assert.equal(r.salvosEditor.length, 1)
})
test('T957 – O editor que recarrega a página ao salvar conta como salvo, e o texto não é escrito duas vezes', pular, async () => {
  await r.contexto.addInitScript(() => {
    window.addEventListener('click', evento => { if (evento.target.closest('button.salvar__buttonview')) setTimeout(() => location.reload(), 600) }, true)
  })
  const { resultado } = await preencher()
  assert.deepEqual([resultado.ok, resultado.salvou], [true, 'recarregou'], comConsola(r, resultado))
  assert.equal(r.salvosEditor.length, 1)
})

test('T525 – Console com a linha "Extensão IFTO: editor, …" da parte que roda dentro da página do editor, sem o texto da peça nem o do documento', pular, async () => {
  let doDocumento = []
  // Lê o texto do documento quando o editor monta, antes de a janela fechar.
  const { resultado } = await preencher(TEXTO, async editor => {
    editor.on('console', m => { if (/^Extensão IFTO/.test(m.text())) r.consola.push(m.text()) })
    await editor.waitForFunction(() => window.infraEditor?.editor?.model)
    doDocumento = Object.values(await secoes(editor)).flatMap(html => html.split('</p>')).map(semTags).filter(frase => frase.length > 25)
  })
  assert.equal(resultado.ok, true, comConsola(r, resultado))
  assert.ok(r.consola.some(l => l.startsWith('Extensão IFTO: editor, Compras: ')), comConsola(r, 'sem a linha'))
  assert.ok(doDocumento.length > 2, 'o texto do documento não foi lido')
  assert.deepEqual(['Peça do teste', '10 cadeiras', ...doDocumento].filter(frase => r.consola.some(l => l.includes(frase))), [], 'texto do documento no Console')
})
