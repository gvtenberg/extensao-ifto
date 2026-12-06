// Spec testes-no-navegador (etapa 4, grupo A, parte 1): editor do SEI (CKEditor 5 de verdade, da página salva) com a extensão:
// espaço entre as partes (Despacho, Ofício, Notificação), timbre, colar tabela e restaurar. O Salvar é de um SEI falso.
/* global infraEditor, CustomEvent, chrome, getComputedStyle */
const { test, before, after } = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, configurar, faltam, SALVOS, SEI, comConsola, esperar } = require('./ajudantes.js')

const DESPACHO = 'paginas-sei/Despacho-3392797-editor.html' // Despacho não assinado (unidade CGOC), data 19/11/2026
const PASTA_EDITOR = 'paginas-sei/Despacho-3392797-editor_files'
let r
before(async () => { r = await abrirNavegador(); await seiSalvaEditor() })
after(async () => { if (r) await r.fechar() })

// Abre a página salva do editor como acao=editor_montar. A página salva já tem o editor montado (barra, seções) e
// os scripts do CKEditor duas vezes (as tags salvas e o carregador do SEI): tiramos o editor montado e as tags,
// deixamos só as seções vazias (#txaEditor_N) e o carregador do SEI busca os scripts salvos em <nome>_files/.
// Assim o CKEditor monta de verdade, com o texto de INFRA_EDITOR_CONFIG.initialData.
const rotasPostas = new Set()
const trocas = new Map() // [[texto, novo]] no HTML salvo, por página (a data de hoje, o timbre…)
// Texto que o SEI falso guardou com Salvar (só quando o teste liga r.seiGuarda): id do documento → { seção: html }.
// Ao abrir o editor de novo, ele vem com esse texto, como no SEI.
const guardadoNoSei = new Map()
function comTextoGuardado (h, id) {
  const novo = guardadoNoSei.get(id) || guardadoNoSei.get('*')
  if (!novo) return h
  return h.replace(/(window\.INFRA_EDITOR_CONFIG = )(\{[\s\S]*?\});<\/script>/, (tudo, ini, json) => {
    const cfg = JSON.parse(json)
    // O SEI falso devolve todas as seções como foram salvas (o espaço fica no identificador).
    for (const [secao, html] of Object.entries(novo)) cfg.initialData[secao] = html
    // Página em windows-1252 dentro de <script>: só ASCII e sem "</".
    return ini + JSON.stringify(cfg).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/<\//g, '<\\/') + ';</script>'
  })
}
async function abrirEditor (rel, idDocumento, { esperarAvisos = true, trocar = [] } = {}) {
  trocas.set(rel, trocar)
  if (!rotasPostas.has(rel)) {
    rotasPostas.add(rel)
    let pasta = path.join(SALVOS, rel.replace(/\.html?$/i, '_files'))
    // Página sem pasta própria: os arquivos do CKEditor são os mesmos (mesma versão do SEI).
    if (!fs.existsSync(pasta)) pasta = path.join(SALVOS, DESPACHO.replace(/\.html?$/i, '_files'))
    const lista = fs.readdirSync(pasta)
    await r.contexto.route(u => u.searchParams.get('salvo') === rel, rota => {
      let h = comTextoGuardado(fs.readFileSync(path.join(SALVOS, rel), 'latin1'), new URL(rota.request().url()).searchParams.get('id_documento'))
      for (const [de, para] of trocas.get(rel) || []) h = h.replaceAll(de, para)
      h = h.replace(/<script[^>]*src="[^"]*_files\/[^"]*"[^>]*><\/script>/g, '').replace(/<link[^>]*href="[^"]*_files\/[^"]*"[^>]*>/g, '')
      const ids = [...h.matchAll(/"(txaEditor_\d+)":"#/g)].map(m => m[1])
      const ini = h.indexOf('<div class="infra-editor__editor-completo"')
      h = h.slice(0, ini) + ids.map(i => `<div id="${i}"></div>`).join('') + h.slice(h.lastIndexOf('</body>'))
      return rota.fulfill({ status: 200, contentType: 'text/html', body: Buffer.from(h, 'latin1') })
    })
    await r.contexto.route(u => /\/(infra_js|infra_css)\/editor\/|\/editor\/ck5\//.test(u.pathname), rota => {
      const nome = path.basename(new URL(rota.request().url()).pathname).replace(/\.(js|css)$/, '')
      const arq = lista.find(a => a.startsWith(nome + '_'))
      if (!arq) return rota.fulfill({ status: 404, body: '' })
      return rota.fulfill({ status: 200, contentType: arq.endsWith('.css') ? 'text/css' : 'text/javascript', body: fs.readFileSync(path.join(pasta, arq)) })
    })
  }
  const pagina = await r.contexto.newPage()
  pagina.on('dialog', d => { r.dialogos.push(d.message()); d.accept() })
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  await pagina.goto(`${SEI}/sei/controlador.php?acao=editor_montar&id_procedimento=1&id_documento=${idDocumento}&infra_unidade_atual=110000225&salvo=${encodeURIComponent(rel)}`)
  await esperar(pagina, () => pagina.evaluate(() => Boolean(window.infraEditor && infraEditor.editor && infraEditor.editor.model)), 100)
  if (esperarAvisos) await esperar(pagina, async () => (await avisos(pagina)).length > 0, 60)
  return pagina
}

// Avisos da janela "Avisos da extensão" (shadow DOM): nome, texto, botões, se está escondido; e o ícone.
const avisos = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="avisos"]')
  if (!h) return []
  return [...h.shadowRoot.querySelectorAll('.aviso-item')].map(i => ({ nome: i.dataset.nome, texto: i.textContent, fechado: i.hidden, botoes: [...i.querySelectorAll('button.principal, button.secundario')].map(b => b.textContent) }))
})
// Clica num botão da janela de avisos: no aviso "nome" (texto do botão começa com "inicio"), ou num seletor do shadow.
const clicarAviso = (pagina, nome, inicio) => pagina.evaluate(({ nome, inicio }) => {
  const s = document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot
  const item = [...s.querySelectorAll('.aviso-item')].find(i => i.dataset.nome === nome)
  const b = [...item.querySelectorAll('button')].find(x => x.textContent.trim().startsWith(inicio))
  b.click()
}, { nome, inicio })

// Texto das seções editáveis do editor (HTML de getData), por nome da seção.
const conteudo = pagina => pagina.evaluate(() => {
  const ed = infraEditor.editor
  const saida = {}
  for (const raiz of ed.model.document.getRoots()) if (raiz.rootName !== '$graveyard') saida[raiz.rootName] = ed.getData({ rootName: raiz.rootName })
  return saida
})
// Escreve uma frase no fim da maior seção editável (como a pessoa digitando).
// SEI falso para o Salvar do editor: confirmação (XML) e gravação (JSON com a versão nova). Cada Salvar vai para r.salvosEditor.
async function seiSalvaEditor () {
  if (r.salvosEditor) return
  r.salvosEditor = []
  await r.contexto.route(u => /acao_ajax=corfirmacao_atualizacao_documento/.test(u.search), rota => rota.fulfill({ status: 200, contentType: 'application/xml', body: '<resultado><complemento nome="Confirmar">N</complemento><complemento nome="Mensagem"></complemento></resultado>' }))
  await r.contexto.route(u => /acao_rest=editor_salvar_conteudo/.test(u.search), rota => {
    const dados = JSON.parse(rota.request().postData() || '{}')
    r.salvosEditor.push(dados)
    // O SEI guarda por documento; aqui o último Salvar vale para o próximo editor aberto (o id da página salva é outro).
    if (r.seiGuarda) guardadoNoSei.set('*', Object.fromEntries((dados.secoesConteudo || []).map(x => [x.nome, x.html])))
    return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ versao: 9000 + r.salvosEditor.length }) })
  })
}


test.beforeEach(async () => {
  r.dialogos = []
  r.consola.length = 0
  r.salvosEditor.length = 0
  r.seiGuarda = false
  guardadoNoSei.clear()
  await configurar(r, { salvamentoAutomatico: false, conferirData: true, unidades: [] })
})
const todo = o => Object.values(o).join('\n')
const semTags = html => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ')
const blocosEspaco = html => (html.match(/extensao-ifto: espacamento/g) || []).length
const DESPACHO_3412516 = 'paginas-sei/SEI_IFTO - 3412516 - Despacho.html'
const OFICIO = 'paginas-sei/SEI_IFTO - 3412517 - Ofício.html'
const NOTIFICACAO = 'paginas-sei/SEI_IFTO - 3412518 - Notificação.html'
async function clicarSalvar (pagina) {
  const antes = r.salvosEditor.length
  await pagina.evaluate(() => document.querySelector('button.salvar__buttonview').click())
  await esperar(pagina, async () => r.salvosEditor.length > antes, 40)
  assert.ok(r.salvosEditor.length > antes, 'o Salvar não chegou ao SEI. ' + comConsola(r, ''))
}
const esperarAviso = async (pagina, nome, vezes = 60) => { await esperar(pagina, async () => (await avisos(pagina)).some(a => a.nome === nome), vezes); return (await avisos(pagina)).find(a => a.nome === nome) }

// Mostra o que foi salvo como o documento aparece (só o HTML salvo, com os estilos dele; sem a margem padrão do
// navegador) e mede o espaço acima de cada parágrafo que começa com o texto dado (px).
async function espacosNoDocumento (salvo, textos) {
  const p = await r.contexto.newPage()
  try {
    await p.setContent('<html><head><style>p{margin:0}</style></head><body style="font-size:16px">' + salvo.secoesConteudo.map(x => x.html).join('') + '</body></html>')
    return await p.evaluate(ts => ts.map(t => { const e = [...document.querySelectorAll('p')].find(x => x.textContent.trim().toLowerCase().startsWith(t.toLowerCase())); return e ? Math.round(parseFloat(getComputedStyle(e).marginTop) * 10) / 10 : null }), textos)
  } finally { await p.close() }
}
// Salva o documento, devolve as medidas do salvo e fecha.
async function salvarEMedir (f, id, textos) {
  r.seiGuarda = true
  const p = await abrirEditor(f, id)
  try {
    const caixa = await esperarAviso(p, 'espacamento')
    assert.ok(caixa, comConsola(r, await avisos(p)))
    await clicarSalvar(p)
    return { caixa, medidas: await espacosNoDocumento(r.salvosEditor.at(-1), textos) }
  } finally { await p.close() }
}
const itensDaCaixa = caixa => [...caixa.texto.matchAll(/"([^"]+)"/g)].map(m => m[1])

test('T163 – Ofício: a caixa lista onde o espaço foi posto; o Ofício salvo tem o espaço só nesses lugares', { skip: faltam(OFICIO) }, async () => {
  const lista = ['OFÍCIO Nº', 'Palmas,', 'Ao Reitor', 'Quadra 310']
  const naoLista = ['Assunto', 'Senhor Reitor', 'Respeitosamente', 'Instituto Federal']
  const { caixa, medidas } = await salvarEMedir(OFICIO, '3412517', [...lista, ...naoLista])
  const itens = itensDaCaixa(caixa)
  assert.equal(itens.length, lista.length, comConsola(r, caixa.texto))
  lista.forEach((t, i) => assert.ok(itens[i].toLowerCase().startsWith(t.toLowerCase()), `item ${i}: ${itens[i]}`))
  assert.ok(medidas.slice(0, 4).every(m => m > 0), 'sem espaço onde a caixa diz: ' + JSON.stringify(medidas))
  assert.ok(medidas.slice(4).every(m => m === 0), 'espaço fora dos lugares da caixa: ' + JSON.stringify(medidas))
})

test('T272 – Despacho novo: depois de Salvar, há espaço entre o Assunto e o destinatário e as outras partes mantêm o espaço', { skip: faltam(DESPACHO_3412516) }, async () => {
  const { caixa, medidas } = await salvarEMedir(DESPACHO_3412516, '3412516', ['Ao Senhor', 'DESPACHO Nº', 'Palmas,', 'NOME DO SERV', 'Quadra 310'])
  assert.ok(itensDaCaixa(caixa).some(t => /^Ao Senhor/.test(t)), 'a caixa não lista o destinatário: ' + caixa.texto)
  assert.ok(medidas.every(m => m > 0), 'falta espaço em alguma parte: ' + JSON.stringify(medidas))
  assert.ok(medidas[0] >= 10, 'espaço pequeno antes do destinatário: ' + medidas[0])
})

test('T227 – Notificação: espaço depois do timbre, salvo; ao abrir de novo a caixa do espaço não aparece', { skip: faltam(NOTIFICACAO), todo: 'ao abrir de novo com o espaço já salvo, a caixa "A extensão atualizou o espaçamento…" volta (o bloco salvo não é visto como igual ao novo); a parte do Salvar passa' }, async () => {
  const { medidas } = await salvarEMedir(NOTIFICACAO, '3412518', ['notifica', 'Assunto'])
  // Linha e meia entre o timbre e o número (letra de 16 px, linha de 24 px: mais de 24 px de espaço).
  assert.ok(medidas[0] >= 24, 'pouco espaço entre o timbre e o número: ' + JSON.stringify(medidas))
  const p = await abrirEditor(NOTIFICACAO, '3412518', { esperarAvisos: false })
  try {
    await p.waitForTimeout(3000)
    assert.ok(!(await avisos(p)).some(a => a.nome === 'espacamento'), comConsola(r, (await avisos(p)).map(a => a.nome)))
  } finally { await p.close() }
})

// ---------- Colar tabela duas vezes ----------

const SOLICITACAO = 'paginas-sei/SEI_IFTO - 3399442 - Solicitação de nota de empenho.htm' // tem tabela
const tabelasDe = html => html.match(/<table[\s\S]*?<\/table>/g) || []
const semNumeros = html => html.replace(/ data-c="\d+"/g, '')
// Seleciona a primeira tabela inteira (como a pessoa ao clicar na borda) e põe o foco no editor.
const selecionarTabela = pagina => pagina.evaluate(() => {
  const ed = infraEditor.editor
  for (const raiz of ed.model.document.getRoots()) {
    if (raiz.rootName === '$graveyard') continue
    for (const { item } of ed.model.createRangeIn(raiz)) {
      if (item.is('element', 'table')) { ed.model.change(w => w.setSelection(item, 'on')); ed.editing.view.focus(); return raiz.rootName }
    }
  }
  return null
})
const cursorNoFim = (pagina, nome) => pagina.evaluate(n => { const ed = infraEditor.editor; ed.model.change(w => w.setSelection(ed.model.document.getRoot(n), 'end')); ed.editing.view.focus() }, nome)

test('T119 – copiar tabela e colar em dois lugares: as cópias ficam iguais à original, também depois de salvar e abrir de novo', { skip: faltam(SOLICITACAO) }, async () => {
  r.seiGuarda = true
  let p = await abrirEditor(SOLICITACAO, '3399442')
  let raiz, original
  try {
    raiz = await selecionarTabela(p)
    assert.ok(raiz, 'sem tabela no documento')
    original = tabelasDe((await conteudo(p))[raiz])
    await p.keyboard.press('Control+c')
    await cursorNoFim(p, raiz)
    await p.keyboard.press('Control+v')
    await p.waitForTimeout(300)
    await p.keyboard.press('Enter')
    await p.keyboard.press('Control+v')
    await p.waitForTimeout(500)
    const todas = tabelasDe((await conteudo(p))[raiz])
    assert.equal(todas.length, original.length + 2, comConsola(r, 'tabelas ' + todas.length))
    assert.ok(todas.filter(t => semNumeros(t) === semNumeros(original[0])).length >= 3, 'as cópias não são iguais à original')
    await clicarSalvar(p)
  } finally { await p.close() }
  p = await abrirEditor(SOLICITACAO, '3399442', { esperarAvisos: false })
  try {
    await p.waitForTimeout(1500)
    const depois = tabelasDe((await conteudo(p))[raiz])
    assert.equal(depois.length, original.length + 2, 'depois de abrir de novo: ' + depois.length)
    assert.ok(depois.filter(t => semNumeros(t) === semNumeros(original[0])).length >= 3, 'as cópias mudaram ao abrir de novo')
  } finally { await p.close() }
})
