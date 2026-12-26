// Peças comuns de sei-editor-1 e dos arquivos divididos dele (também usadas por sei-editor-4 e sei-editor-5). Não é teste.
// O editor salvo monta-se de novo no Chromium; nada é salvo no SEI.
/* global chrome */
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { configurar, SALVOS, SEI, comConsola, esperar, lerSalvo, respostaHtml } = require('./ajudantes.js')

const DESPACHO = 'paginas-sei/Tela-edicao-documento-SEI.html' // Despacho 3384977, CGOC, 12/11/2026, partes grudadas
const DESPACHO_COM_ESPACO = 'paginas-sei/Despacho-T266-antes.html' // Despacho 3399454, cabeçalho de outra unidade
const MINUTA = 'paginas-sei/SEI_IFTO - 3384558 - Minuta de Edital.html' // itens "10.10.", processo de outro edital
const CAPA = 'paginas-sei/SEI_IFTO - 3392584 - Capa de Processo.htm' // número do processo errado
const PASTA_EDITOR = 'paginas-sei/Despacho-3392797-editor_files' // arquivos do CKEditor 5 do SEI (versão 2.0.25)

// ---------- Peças deste arquivo (editor do SEI 5) ----------

// O carregador do SEI pede os arquivos do editor pelos endereços originais (/infra_js/editor/…): servidos de uma
// pasta salva. As cópias salvas desses arquivos (async, fora de ordem, quebram o editor) voltam vazias.
const ATIVOS = /\/infra_(?:js|css)\/editor\/(?:translations\/)?([\w.-]+?)\.(js|css)$|\/editor\/ck5\/dist\/(sei\.umd)\.(js)$/
const UNIDADE = '110000999'
let variantes = 0
async function prepararEditor (r) {
  await r.contexto.addInitScript(() => {
    window.primeiraTabela = () => {
      const e = window.infraEditor.editor
      for (const n of e.model.document.getRootNames()) {
        for (const { item } of e.model.createRangeIn(e.model.document.getRoot(n))) if (item.is('element', 'table')) return item
      }
      return null
    }
  })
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

// Abre o editor de uma página salva na unidade dada. trocar(texto): muda a página antes (outro tipo de documento,
// outra data, a marca MINUTA…). Servida por uma rota própria, com <base> na pasta salva para os arquivos dela.
async function abrirEditor (r, rel, { unidade = 'PAL/REI/IFTO', trocar = t => t } = {}) {
  await r.fundo.evaluate(([n, u]) => chrome.storage.local.set({ unidadesSei: { [n]: u } }), [UNIDADE, unidade])
  const id = String(++variantes)
  const texto = trocar(lerSalvo(rel)).replace(/<head[^>]*>/i, cabeca => `${cabeca}<base href="${SEI}/__salvo/${path.posix.dirname(rel)}/">`)
  await r.contexto.route(u => u.searchParams.get('editor_teste') === id, rota => rota.fulfill(respostaHtml(texto)))
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  pagina.on('dialog', d => d.accept())
  await pagina.goto(`${SEI}/sei/controlador.php?acao=editor_montar&infra_unidade_atual=${UNIDADE}&editor_teste=${id}`, { waitUntil: 'load' })
  await esperar(pagina, () => editorPronto(pagina), 100)
  assert.ok(await editorPronto(pagina), 'o editor do SEI não montou: ' + rel)
  return pagina
}

// Avisos da janela única do editor (data-extensao-ifto="avisos", shadow DOM).
const avisos = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="avisos"]')
  if (!h) return []
  return [...h.shadowRoot.querySelectorAll('.aviso-item')].map(i => ({
    nome: i.dataset.nome,
    texto: i.querySelector('.corpo').textContent,
    botoes: [...i.querySelectorAll('.corpo button')].map(b => b.textContent),
    fechar: Boolean(i.querySelector('.botoes-item .fechar')),
    resolvido: Boolean(i.dataset.resolvido)
  }))
})
async function esperarAviso (pagina, nome, condicao = () => true, vezes = 80) {
  let achado = null
  await esperar(pagina, async () => { achado = (await avisos(pagina)).find(a => a.nome === nome && condicao(a)); return achado }, vezes)
  return achado
}
// Clica no botão de um aviso (o principal ou o que começa com "texto").
const clicarAviso = (pagina, nome, texto) => pagina.evaluate(([n, t]) => {
  const item = [...document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelectorAll('.aviso-item')].find(i => i.dataset.nome === n)
  const botao = t ? [...item.querySelectorAll('.corpo button')].find(b => b.textContent.startsWith(t)) : item.querySelector('.principal')
  botao.click()
}, [nome, texto])
// Texto de cada seção do editor (o que o SEI salvaria) e o desfazer do editor (Ctrl+Z).
const secoes = pagina => pagina.evaluate(() => { const e = window.infraEditor.editor; return Object.fromEntries(e.model.document.getRootNames().map(n => [n, e.getData({ rootName: n })])) })
// Ao abrir, a extensão ainda põe o espaçamento automático, às vezes depois do aviso: só então o texto está parado.
async function esperarEspacamento (pagina) {
  await esperar(pagina, () => r.consola.some(linha => /espaçamento automático posto/.test(linha)), 100)
  assert.ok(r.consola.some(linha => /espaçamento automático posto/.test(linha)), comConsola(r, 'o espaçamento automático não entrou'))
}
async function secoesParadas (pagina) { await esperarEspacamento(pagina); return secoes(pagina) }
const desfazer = pagina => pagina.evaluate(() => window.infraEditor.editor.execute('undo'))
const semTags = html => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ')
// O editor numera os parágrafos de novo (data-c) quando uma parte muda: fora da comparação.
const semNumeros = html => html.replace(/ data-c="\d+"/g, '')
const mudadas = (antes, depois) => Object.keys(depois).filter(n => antes[n] !== depois[n])

// Navegador do arquivo de teste que está rodando (cada arquivo abre o seu no before).
let r
const usarNavegador = navegador => { r = navegador }
async function antesDeCada () {
  r.consola.length = 0
  await configurar(r, { conferirData: true, unidades: [] })
}

module.exports = { usarNavegador, antesDeCada, DESPACHO, DESPACHO_COM_ESPACO, MINUTA, CAPA, PASTA_EDITOR, UNIDADE, prepararEditor, editorPronto, abrirEditor, avisos, esperarAviso, clicarAviso, secoes, esperarEspacamento, secoesParadas, desfazer, semTags, semNumeros, mudadas }
