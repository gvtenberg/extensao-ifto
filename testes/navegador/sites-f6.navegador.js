// Grupo F (spec testes-no-navegador): editor do SEI com a extensão: aviso da formatação da AGU só onde vale (T294), "Corrigir timbre"
// depois da divisão do fundo (T323) e diagnóstico do editor (T525). O editor salvo (CKEditor 5) monta de verdade; nada é salvo no SEI.
// Peças do editor copiadas de sei-editor-5 (hoje em sei-editor-5-comum.js e sei-editor-1-comum.js) (valeria estar em ajudantes.js).
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, abrirSei, ate, textoSalvo, configurar, faltam, SALVOS, SEI, comConsola, esperar, lerSalvo, respostaHtml, porExtenso } = require('./ajudantes.js')

const DESPACHO = 'paginas-sei/Tela-edicao-documento-SEI.html' // Despacho 3384977, CGOC, partes grudadas
const PASTA_EDITOR = 'paginas-sei/Despacho-3392797-editor_files'
const EDITAL = 'paginas-sei/Edital-3399512-formatacao-agu.html'
const UNIDADE = '110000999'
const ATIVOS = /\/infra_(?:js|css)\/editor\/(?:translations\/)?([\w.-]+?)\.(js|css)$|\/editor\/ck5\/dist\/(sei\.umd)\.(js)$/
let variantes = 0
async function prepararEditor (r) {
  await r.contexto.route(u => /\/__salvo\/.*_files\/(pt-br|ckeditor5|infra-editor|inicializador|sei)[._]/.test(decodeURIComponent(u.pathname)) && /\.js/.test(u.pathname), rota => rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' }))
  await r.contexto.route(u => ATIVOS.test(u.pathname), rota => {
    const m = ATIVOS.exec(new URL(rota.request().url()).pathname)
    const base = m[1] || m[3]
    const ext = m[2] || m[4]
    const pasta = path.join(SALVOS, PASTA_EDITOR)
    const arquivo = fs.readdirSync(pasta).find(n => n.startsWith(base + '_') && n.endsWith('.' + ext))
    if (!arquivo) return rota.fulfill({ status: 404, body: '' })
    return rota.fulfill({ status: 200, contentType: ext === 'css' ? 'text/css' : 'text/javascript', body: fs.readFileSync(path.join(pasta, arquivo)) })
  })
}
const editorPronto = pagina => pagina.evaluate(() => { const e = window.infraEditor && window.infraEditor.editor; return Boolean(e && e.model && e.editing) }).catch(() => false)
async function abrirEditor (r, rel, { unidade = 'PAL/REI/IFTO', trocar = t => t } = {}) {
  await r.fundo.evaluate(([n, u]) => chrome.storage.local.set({ unidadesSei: { [n]: u } }), [UNIDADE, unidade])
  const id = String(++variantes)
  const texto = trocar(lerSalvo(rel)).replace(/<head[^>]*>/i, cabeca => `${cabeca}<base href="${SEI}/__salvo/${path.posix.dirname(rel)}/">`)
  await r.contexto.route(u => u.searchParams.get('editor_teste') === id, rota => rota.fulfill(respostaHtml(texto)))
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  pagina.on('dialog', d => d.accept())
  await pagina.goto(`${SEI}/sei/controlador.php?acao=editor_montar&infra_unidade_atual=${UNIDADE}&id_documento=${id}&editor_teste=${id}`, { waitUntil: 'load' })
  await esperar(pagina, () => editorPronto(pagina), 100)
  assert.ok(await editorPronto(pagina), 'o editor do SEI não montou: ' + rel)
  return pagina
}
const avisos = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="avisos"]')
  if (!h) return []
  return [...h.shadowRoot.querySelectorAll('.aviso-item')].map(i => ({ nome: i.dataset.nome, texto: i.querySelector('.corpo').textContent, botoes: [...i.querySelectorAll('.corpo button')].map(b => b.textContent) }))
})
async function esperarAviso (pagina, nome, vezes = 300) {
  let achado = null
  await esperar(pagina, async () => { achado = (await avisos(pagina)).find(a => a.nome === nome); return achado }, vezes)
  return achado
}
// O documento "visto" (página salva do Edital) vira o texto do editor do Despacho, como em sei-editor-5-comum.js.
function comCorpo (rel) {
  const pagina = lerSalvo(rel)
  const ini = pagina.indexOf('<div class="conteudo"><div>') + '<div class="conteudo"><div>'.length
  const fim = pagina.indexOf('<hr style="border:1px solid #c0c0c0;">Criado por')
  const corpo = pagina.slice(ini, fim > 0 ? fim : undefined)
  return texto => texto.replace(/(window\.INFRA_EDITOR_CONFIG = )(\{[\s\S]*?\});<\/script>/, (tudo, a, json) => {
    const cfg = JSON.parse(json)
    const nomes = Object.keys(cfg.initialData)
    const maior = nomes.sort((x, y) => cfg.initialData[y].length - cfg.initialData[x].length)[0]
    for (const n of nomes) cfg.initialData[n] = n === maior ? corpo : ''
    return a + JSON.stringify(cfg).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/<\//g, '<\\/') + ';</script>'
  })
}
const clicarAviso = (pagina, nome) => pagina.evaluate(n => [...document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelectorAll('.aviso-item')].find(i => i.dataset.nome === n).querySelector('.principal').click(), nome)

let r
test.before(async () => { r = await abrirNavegador(); await prepararEditor(r) })
test.after(async () => { if (r) await r.fechar() })
test.beforeEach(async () => { r.consola.length = 0; await configurar(r, { conferirData: true, unidades: [], formatacaoAgu: 'automatica', diagnostico: true }) })
const FALTAM = faltam(DESPACHO, PASTA_EDITOR, EDITAL)

const CCL = 'CCL/GAC/DAP/PAL/REI/IFTO'
const linhasDoDiagnostico = () => r.fundo.evaluate(async () => ((await chrome.storage.session.get('diagnostico')).diagnostico || []).map(l => l.texto))

test('T294 – Aviso "Remover formatação da AGU" em Automática: não aparece fora da CCL nem em documento sem marcas na CCL; aparece na CCL com marcas', { skip: FALTAM }, async () => {
  const fora = await abrirEditor(r, DESPACHO, { unidade: 'PAL/REI/IFTO', trocar: comCorpo(EDITAL) })
  await esperar(fora, async () => (await avisos(fora)).length > 0, 60)
  await fora.waitForTimeout(1500)
  assert.ok(!(await avisos(fora)).some(a => a.nome === 'formatacao-agu'), 'aviso fora da CCL: ' + comConsola(r, await avisos(fora)))
  await fora.close()
  const semMarcas = await abrirEditor(r, DESPACHO, { unidade: CCL })
  await semMarcas.waitForTimeout(2500)
  assert.ok(!(await avisos(semMarcas)).some(a => a.nome === 'formatacao-agu'), 'aviso em documento sem marcas na CCL')
  await semMarcas.close()
  const com = await abrirEditor(r, DESPACHO, { unidade: CCL, trocar: comCorpo(EDITAL) })
  assert.ok(await esperarAviso(com, 'formatacao-agu'), comConsola(r, 'controle: na CCL com marcas o aviso deve aparecer'))
})

const conferirDeNovo = id => r.fundo.evaluate(async d => { for (const t of await chrome.tabs.query({})) chrome.tabs.sendMessage(t.id, { tipo: 'editorConferirDeNovo', documento: d }).catch(() => {}) }, id)

test('Diagnóstico do editor: linhas "formatação da AGU", "numeração das caixas" e "avisos do editor", sem texto do documento (parte do T525; o "salvamento automático" não roda no editor salvo)', { skip: FALTAM }, async () => {
  const pagina = await abrirEditor(r, DESPACHO, { unidade: CCL, trocar: comCorpo(EDITAL) })
  const id = String(variantes)
  assert.ok(await esperarAviso(pagina, 'formatacao-agu'))
  await clicarAviso(pagina, 'formatacao-agu')
  // A pessoa confirma no painel: as marcas saem do texto.
  const removerMarcados = () => pagina.evaluate(() => { const h = document.querySelector('[data-extensao-ifto="painel-revisao"]'); const b = h && h.shadowRoot.querySelector('button.acao.principal:not(:disabled)'); if (b) b.click(); return Boolean(b) })
  assert.ok(await ate(removerMarcados, 10000), comConsola(r, 'o painel de revisão não abriu'))
  let linhas = []
  assert.ok(await ate(async () => { linhas = await linhasDoDiagnostico(); return linhas.some(l => l.startsWith('formatação da AGU: marcas removidas:')) }, 20000), comConsola(r, linhas))
  await conferirDeNovo(id)
  for (let i = 0; i < 20; i++) { linhas = await linhasDoDiagnostico(); if (linhas.some(l => l.startsWith('avisos do editor:'))) break; await pagina.waitForTimeout(1000) }
  for (const assunto of ['formatação da AGU', 'numeração das caixas', 'avisos do editor']) assert.ok(linhas.some(l => l.startsWith(assunto + ':')), `sem linha "${assunto}": ` + linhas.map(l => l.split(':')[0]).join(', '))
  assert.ok(r.consola.some(l => /^Extensão IFTO: .*editor/.test(l)), comConsola(r, 'sem linha "Extensão IFTO: … editor …"'))
  // Só números e tamanhos: nenhuma frase do Edital nas linhas nem no Console (o título fixo dos quadros da AGU é o nome da marca,
  // escrito pela extensão).
  const frases = frasesDoEdital().filter(f => !/^Justificativa Modificação Item/.test(f))
  assert.ok(frases.length > 20, 'as frases do Edital não foram lidas: ' + frases.length)
  assert.deepEqual(frases.filter(f => linhas.some(l => l.includes(f)) || r.consola.some(l => l.includes(f))), [], 'texto do documento no diagnóstico ou no Console: ' + [...linhas, ...r.consola].filter(l => frases.some(f => l.includes(f))).join(' | '))
})
const frasesDoEdital = () => textoSalvo(EDITAL).split(/<\/(?:p|td|h\d|li)>/).map(t => t.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()).filter(t => t.length > 25)

test('T323 – Editor depois da divisão do fundo: um botão da extensão ("Corrigir data") muda o texto do documento', { skip: FALTAM }, async () => {
  const pagina = await abrirEditor(r, DESPACHO)
  const aviso = await esperarAviso(pagina, 'data-documento')
  assert.ok(aviso, comConsola(r, await avisos(pagina)))
  const antes = await pagina.evaluate(() => Object.values(Object.fromEntries(window.infraEditor.editor.model.document.getRootNames().map(n => [n, window.infraEditor.editor.getData({ rootName: n })]))).join(''))
  await clicarAviso(pagina, 'data-documento')
  await pagina.waitForTimeout(1500)
  const depois = await pagina.evaluate(() => Object.values(Object.fromEntries(window.infraEditor.editor.model.document.getRootNames().map(n => [n, window.infraEditor.editor.getData({ rootName: n })]))).join(''))
  assert.notEqual(antes, depois, 'o botão não mudou o documento')
  assert.ok(depois.includes(porExtenso()), 'a data de hoje não entrou no documento')
})
