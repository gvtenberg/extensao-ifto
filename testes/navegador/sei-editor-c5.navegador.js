// Grupo C (etapa 5, parte 2): caixa de avisos e painel de revisão do editor do SEI com o quadro novo (T444).
// Prelúdio copiado de sei-editor-5 (hoje em sei-editor-5-comum.js e sei-editor-1-comum.js) (editor salvo do CKEditor 5 montado de verdade; nada é salvo no SEI).
/* global chrome, getComputedStyle */
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, abrirSei, ate, responderAcao, textoSalvo, configurar, faltam, SALVOS, SEI, comConsola, esperar, lerSalvo, respostaHtml } = require('./ajudantes.js')
const DESPACHO = 'paginas-sei/Tela-edicao-documento-SEI.html' // Despacho 3384977, CGOC, 12/11/2026, partes grudadas
const DESPACHO_COM_ESPACO = 'paginas-sei/Despacho-T266-antes.html' // Despacho 3399454, cabeçalho de outra unidade
const CAPA = 'paginas-sei/SEI_IFTO - 3392584 - Capa de Processo.htm' // número do processo errado
const PASTA_EDITOR = 'paginas-sei/Despacho-3392797-editor_files' // arquivos do CKEditor 5 do SEI (versão 2.0.25)
// v0.43.0: o dia com dois dígitos, como o SEI escreve ("05 de dezembro"); dia 1 é "1º".

// ---------- Peças deste arquivo (editor do SEI 5) ----------

// O carregador do SEI pede os arquivos do editor pelos endereços originais (/infra_js/editor/…): servidos de uma
// pasta salva. As cópias salvas desses arquivos (async, fora de ordem, quebram o editor) voltam vazias.
const ATIVOS = /\/infra_(?:js|css)\/editor\/(?:translations\/)?([\w.-]+?)\.(js|css)$|\/editor\/ck5\/dist\/(sei\.umd)\.(js)$/
const UNIDADE = '110000999'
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

// Abre o editor de uma página salva na unidade dada. trocar(texto): muda a página antes (outro tipo de documento,
// outra data, a marca MINUTA…). Servida por uma rota própria, com <base> na pasta salva para os arquivos dela.
async function abrirEditor (r, rel, { unidade = 'PAL/REI/IFTO', trocar = t => t, dialogo = d => d.accept() } = {}) {
  await r.fundo.evaluate(([n, u]) => chrome.storage.local.set({ unidadesSei: { [n]: u } }), [UNIDADE, unidade])
  const id = String(++variantes)
  const texto = trocar(lerSalvo(rel)).replace(/<head[^>]*>/i, cabeca => `${cabeca}<base href="${SEI}/__salvo/${path.posix.dirname(rel)}/">`)
  await r.contexto.route(u => u.searchParams.get('editor_teste') === id, rota => rota.fulfill(respostaHtml(texto)))
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  pagina.on('dialog', d => { r.dialogos.push(d.message()); dialogo(d) })
  await pagina.goto(`${SEI}/sei/controlador.php?acao=editor_montar&infra_unidade_atual=${UNIDADE}&id_documento=${id}&editor_teste=${id}`, { waitUntil: 'load' })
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
const desfazer = pagina => pagina.evaluate(() => window.infraEditor.editor.execute('undo'))
const semTags = html => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ')
// O editor numera os parágrafos de novo (data-c) quando uma parte muda: fora da comparação.
const mudadas = (antes, depois) => Object.keys(depois).filter(n => antes[n] !== depois[n])

let r
test.before(async () => {
  r = await abrirNavegador()
  r.dialogos = []
  await prepararEditor(r)
})
test.after(async () => { if (r) await r.fechar() })
test.beforeEach(async () => {
  r.consola.length = 0
  r.dialogos.length = 0
  await configurar(r, { conferirData: true, unidades: [], formatacaoAgu: 'sempre' })
})

const AGU = 'paginas-sei/'
// Documento "visto" (página salva do documento) posto como texto do editor: a página do Despacho serve de editor,
// e o corpo do documento (div.conteudo) entra na maior seção, as outras ficam vazias.
function comCorpo (rel, html) {
  const pagina = html ? '' : lerSalvo(rel)
  const ini = html ? 0 : pagina.indexOf('<div class="conteudo"><div>') + '<div class="conteudo"><div>'.length
  const fim = pagina.indexOf('<hr style="border:1px solid #c0c0c0;">Criado por')
  const corpo = html || pagina.slice(ini, fim > 0 ? fim : undefined)
  return texto => texto.replace(/(window\.INFRA_EDITOR_CONFIG = )(\{[\s\S]*?\});<\/script>/, (tudo, a, json) => {
    const cfg = JSON.parse(json)
    const nomes = Object.keys(cfg.initialData)
    // txaEditor_839: o texto principal (só nele os estilos Item_… são permitidos)
    const maior = html && nomes.includes('txaEditor_839') ? 'txaEditor_839' : nomes.sort((x, y) => cfg.initialData[y].length - cfg.initialData[x].length)[0]
    for (const n of nomes) cfg.initialData[n] = n === maior ? corpo : ''
    return a + JSON.stringify(cfg).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/<\//g, '<\\/') + ';</script>'
  })
}

// Painel de revisão (lista à esquerda): linhas (texto, marcada, apagada) e mensagem.
const painel = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="painel-revisao"]')
  if (!h) return null
  const s = h.shadowRoot
  return {
    titulo: h.dataset.titulo || '',
    texto: [...s.querySelectorAll('.explicacao')].map(e => e.textContent).join(' '),
    linhas: [...s.querySelectorAll('.lista li')].map(li => ({ texto: li.querySelector('.texto').textContent, detalhe: (li.querySelector('.detalhe') || {}).textContent || '', marcada: li.querySelector('input').checked, apagada: li.querySelector('input').disabled })),
    botao: (s.querySelector('button.acao.principal') || {}).textContent,
    mensagem: (s.querySelector('.botoes p:not([hidden])') || {}).textContent || ''
  }
})
const noPainel = (pagina, fazer, indice = 0) => pagina.evaluate(([f, i]) => {
  const s = document.querySelector('[data-extensao-ifto="painel-revisao"]').shadowRoot
  if (f === 'linha') s.querySelectorAll('.lista li button.ir')[i].click()
  if (f === 'caixa') s.querySelectorAll('.lista li input')[i].click()
  if (f === 'principal') s.querySelector('button.acao.principal').click()
  if (f === 'fechar') s.querySelector('.fechar, [aria-label*="Fechar"]').click()
}, [fazer, indice])
const abrirComCorpo = (nome, opcoes = {}) => abrirEditor(r, DESPACHO, { trocar: comCorpo(AGU + nome + '.html'), ...opcoes })

const contorno = pagina => pagina.evaluate(() => [...document.body.children].filter(e => e.tagName === 'DIV' && /122, 75, 0/.test(e.style.borderColor || e.style.border)).length)
const riscados = html => (html.match(/<s>|<s |line-through/g) || []).length
const TODO = pagina => secoes(pagina).then(o => Object.values(o).join('\n'))

const TEXTO_DIGITADO = '<p class="Item_Nivel1">Do objeto</p><p class="Item_Nivel2">Primeiro item automático.</p><p class="Texto_Justificado">4.2. Segundo item digitado.</p><p class="Texto_Justificado">4.3. Terceiro item digitado.</p><p class="Texto_Justificado">Texto livre.</p>'
// Aparência de uma janela da extensão (shadow DOM): borda, etiqueta, botões do topo e fundo dos botões do corpo.
const aparencia = (pagina, hospedeiro) => pagina.evaluate(h => {
  const raiz = document.querySelector(`[data-extensao-ifto="${h}"]`).shadowRoot
  const caixa = raiz.querySelector('.caixa, .janela')
  const c = getComputedStyle(caixa)
  const topo = [...raiz.querySelectorAll('.topo button')].map(b => (b.getAttribute('aria-label') || b.title || b.textContent).trim())
  return {
    borda: c.borderTopColor, larguraBorda: c.borderTopWidth,
    marca: ((raiz.querySelector('.marca') || {}).textContent || '').trim(),
    topo, textos: [...raiz.querySelectorAll('.topo button')].map(b => b.textContent.trim()),
    fundos: [...raiz.querySelectorAll('.corpo button, .botoes button')].filter(b => b.checkVisibility()).map(b => getComputedStyle(b).backgroundColor)
  }
}, hospedeiro)
const VERDE_CHEIO = 'rgb(30, 94, 51)'

test('T444 – Caixa de avisos e painel de revisão: borda verde fina, etiqueta IFTO e ×; botões da caixa só com contorno; o painel arrasta, recolhe e o Esc fecha sem mudar o texto', { skip: faltam(DESPACHO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, DESPACHO, { trocar: comCorpo('', TEXTO_DIGITADO) })
  const a = await esperarAviso(pagina, 'numeracao-digitada')
  assert.ok(a, comConsola(r, await avisos(pagina)))
  const caixa = await aparencia(pagina, 'avisos')
  assert.equal(caixa.larguraBorda, '1px', JSON.stringify(caixa))
  assert.equal(caixa.borda, VERDE_CHEIO, 'borda não é verde: ' + caixa.borda)
  assert.equal(caixa.marca, 'IFTO')
  assert.ok(caixa.textos.includes('×'), 'sem o ×: ' + JSON.stringify(caixa.textos))
  assert.ok(caixa.fundos.length && caixa.fundos.every(f => f !== VERDE_CHEIO), 'botão verde cheio na caixa de avisos: ' + JSON.stringify(caixa.fundos))
  // Painel de revisão (abre só pelo clique).
  const antes = JSON.stringify(await secoes(pagina))
  await clicarAviso(pagina, 'numeracao-digitada')
  await esperar(pagina, async () => (await painel(pagina)) !== null)
  const p = await aparencia(pagina, 'painel-revisao')
  assert.equal(p.larguraBorda, '1px')
  assert.equal(p.borda, VERDE_CHEIO)
  assert.equal(p.marca, 'IFTO')
  assert.ok(p.textos.includes('×') && p.textos.includes('–'), 'sem – e ×: ' + JSON.stringify(p.textos))
  // Arrasta pelo título.
  const lugar = () => pagina.evaluate(() => { const c = document.querySelector('[data-extensao-ifto="painel-revisao"]').shadowRoot.querySelector('.janela').getBoundingClientRect(); return { x: c.left, y: c.top } })
  const topo = await pagina.evaluate(() => { const t = document.querySelector('[data-extensao-ifto="painel-revisao"]').shadowRoot.querySelector('.topo').getBoundingClientRect(); return { x: t.left + 60, y: t.top + t.height / 2 } })
  const antesLugar = await lugar()
  await pagina.mouse.move(topo.x, topo.y)
  await pagina.mouse.down()
  await pagina.mouse.move(topo.x - 800, topo.y + 60, { steps: 10 })
  await pagina.mouse.up()
  const depoisLugar = await lugar()
  assert.ok(Math.abs(depoisLugar.x - (antesLugar.x - 800)) < 10, 'o painel não arrastou pelo título (sem cobrir a caixa de avisos): ' + JSON.stringify({ antesLugar, depoisLugar }))
  // "–" recolhe: só o topo fica.
  const altura = () => pagina.evaluate(() => document.querySelector('[data-extensao-ifto="painel-revisao"]').shadowRoot.querySelector('.janela').getBoundingClientRect().height)
  const cheia = await altura()
  await pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="painel-revisao"]').shadowRoot.querySelectorAll('.topo button')].find(b => b.textContent.trim() === '–').click())
  await pagina.waitForTimeout(300)
  assert.ok(await altura() < cheia / 2, 'o – não recolheu')
  await pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="painel-revisao"]').shadowRoot.querySelectorAll('.topo button')].find(b => b.textContent.trim() === '–').click())
  // Tab entra no painel e Esc fecha sem mudar o texto.
  await pagina.evaluate(() => document.querySelector('[data-extensao-ifto="painel-revisao"]').shadowRoot.querySelector('button').focus())
  await pagina.keyboard.press('Tab')
  await pagina.keyboard.press('Escape')
  await esperar(pagina, async () => (await painel(pagina)) === null, 20)
  assert.equal(await painel(pagina), null, 'o Esc não fechou o painel')
  assert.equal(JSON.stringify(await secoes(pagina)), antes, 'o Esc mudou o texto')
  await pagina.close()
})
