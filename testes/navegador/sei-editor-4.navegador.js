// Spec testes-no-navegador, etapa 4 (parte 4): editor do SEI (CKEditor 5 de verdade, da página salva) com a extensão:
// data, espaços, timbre, capa, restaurar, tabelas e avisos na página do documento.
/* global infraEditor, CustomEvent, chrome, getComputedStyle, innerWidth, innerHeight */
const { test, before, after } = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, abrirSei, configurar, botoesDaBarra, copiado, ate, faltam, SALVOS, SEI, comConsola, esperar, hoje, lerSalvo, respostaHtml } = require('./ajudantes.js')

const DESPACHO = 'paginas-sei/Despacho-3392797-editor.html' // Despacho não assinado (unidade CGOC), data 19/11/2026
const ID_DESPACHO = '3671153'

let r
before(async () => { r = await abrirNavegador(); await prepararEditorB(r) })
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
  const novo = guardadoNoSei.get(id)
  if (!novo) return h
  return h.replace(/(window\.INFRA_EDITOR_CONFIG = )(\{[\s\S]*?\});<\/script>/, (tudo, ini, json) => {
    const cfg = JSON.parse(json)
    // Seção somente leitura (separadores, identificador): o SEI manda vazia no Salvar, mas guarda a do modelo.
    for (const [secao, html] of Object.entries(novo)) if (!cfg.rootsAttributes?.[secao]?.somenteLeitura) cfg.initialData[secao] = html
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
const escrever = (pagina, frase, nome) => pagina.evaluate(({ frase, nome }) => {
  const ed = infraEditor.editor
  const raizes = ed.model.document.getRoots().filter(x => x.rootName !== '$graveyard' && !x.getAttribute('somenteLeitura'))
  const raiz = nome ? ed.model.document.getRoot(nome) : raizes.sort((a, b) => b.childCount - a.childCount)[0]
  ed.model.change(w => { const p = w.createElement('paragraph'); w.insertText(frase, p); w.insert(p, raiz, 'end') })
}, { frase, nome })
const indicador = pagina => pagina.evaluate(() => {
  const t = document.querySelector('[data-extensao-ifto="copia"] > span')
  return t ? { texto: t.textContent, frase: t.title, junto: Boolean(t.closest('[data-extensao-ifto="copia"]').previousElementSibling?.matches('button.salvar__buttonview')) } : null
})
// O relógio da cópia é de 30 s; o mesmo guardar roda quando o SEI começa a salvar (evento do editor-salvamento.js).
// O teste manda esse evento para não esperar 30 s.
const guardarAgora = pagina => pagina.evaluate(() => document.dispatchEvent(new CustomEvent('extensao-ifto-salvando')))
// SEI falso para o Salvar do editor: confirmação (XML) e gravação (JSON com a versão nova). Cada Salvar vai para r.salvosEditor.
async function seiSalvaEditor () {
  if (r.salvosEditor) return
  r.salvosEditor = []
  await r.contexto.route(u => /acao_ajax=corfirmacao_atualizacao_documento/.test(u.search), rota => rota.fulfill({ status: 200, contentType: 'application/xml', body: '<resultado><complemento nome="Confirmar">N</complemento><complemento nome="Mensagem"></complemento></resultado>' }))
  await r.contexto.route(u => /acao_rest=editor_salvar_conteudo/.test(u.search), rota => {
    const dados = JSON.parse(rota.request().postData() || '{}')
    r.salvosEditor.push(dados)
    if (r.seiGuarda) guardadoNoSei.set(new URL(rota.request().url()).searchParams.get('id_documento'), Object.fromEntries((dados.secoesConteudo || []).map(x => [x.nome, x.html])))
    return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ versao: 9000 + r.salvosEditor.length }) })
  })
}

// ---------- Avisos na página do documento (quadro "documento_visualizar") ----------

const ASSINADO = 'paginas-sei/documento-assinado-sem-extensao_files/controlador_data/controlador_B27S.html'
const DESPACHO_PAGINA = 'paginas-sei/SEI_IFTO - 3391318 - Despacho.html' // não assinado, data 19/11/2026
const OFICIO_PAGINA = 'paginas-sei/Oficio.html' // Ofício não assinado, "28 de abril de 2026"
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const [DIA, MES, ANO] = hoje().split('/').map(Number)
const HOJE_ESCRITO = `${DIA === 1 ? '1º' : String(DIA).padStart(2, '0')} de ${MESES[MES - 1]} de ${ANO}`

// Avisos da janela "Avisos da extensão" na página do documento (qualquer quadro).
async function avisosDaPagina (pagina) {
  const lista = []
  for (const q of pagina.frames()) {
    const itens = await q.evaluate(() => {
      const h = document.querySelector('[data-extensao-ifto="avisos"]')
      if (!h) return []
      return [...h.shadowRoot.querySelectorAll('.aviso-item')].map(i => ({ nome: i.dataset.nome, texto: i.textContent, botoes: [...i.querySelectorAll('button')].map(b => b.textContent.trim()) }))
    }).catch(() => [])
    lista.push(...itens)
  }
  return lista
}
const esperarAvisosDaPagina = async (pagina, vezes = 40) => { await esperar(pagina, async () => (await avisosDaPagina(pagina)).length > 0, vezes); return avisosDaPagina(pagina) }

test('T150 – aviso de data errada na página do documento, com botão para abrir o editor', { skip: faltam(DESPACHO_PAGINA) }, async () => {
  await configurar(r, { conferirData: true })
  const p = await abrirSei(r, DESPACHO_PAGINA, { acao: 'documento_visualizar' })
  try {
    const lista = await esperarAvisosDaPagina(p)
    const data = lista.find(a => a.nome === 'conferir-data')
    assert.ok(data && /precisa de correção/.test(data.texto) && /mês ou o ano está errado/.test(data.texto), comConsola(r, lista))
    assert.ok(/Corrigir data no editor|Editar Conteúdo/.test(data.texto), comConsola(r, data))
  } finally { await p.close() }
})

test('T155 – documento assinado não tem aviso de data', { skip: faltam(ASSINADO) }, async () => {
  const p = await abrirSei(r, ASSINADO, { acao: 'documento_visualizar' })
  try {
    await p.waitForTimeout(2500)
    assert.ok(/assinado eletronicamente/i.test(await p.evaluate(() => document.body.textContent)), 'a página não é de documento assinado')
    assert.deepStrictEqual((await avisosDaPagina(p)).filter(a => /data/.test(a.nome)), [])
  } finally { await p.close() }
})

test('T116 – Ofício com a data de hoje: sem aviso de data; com data antiga, o aviso aparece', { skip: faltam(OFICIO_PAGINA) }, async () => {
  await configurar(r, { conferirData: true })
  const antigo = await abrirSei(r, OFICIO_PAGINA, { acao: 'documento_visualizar' })
  try {
    assert.ok((await esperarAvisosDaPagina(antigo)).some(a => a.nome === 'conferir-data'), comConsola(r, await avisosDaPagina(antigo)))
  } finally { await antigo.close() }
  const html = lerSalvo(OFICIO_PAGINA).replaceAll('28 de abril de 2026', HOJE_ESCRITO)
  await r.contexto.route(u => u.searchParams.get('oficio_hoje') === '1', rota => rota.fulfill(respostaHtml(html)))
  const p = await r.contexto.newPage()
  try {
    await p.goto(`${SEI}/sei/controlador.php?acao=documento_visualizar&oficio_hoje=1`)
    await p.waitForTimeout(3000)
    assert.deepStrictEqual((await avisosDaPagina(p)).filter(a => a.nome === 'conferir-data'), [], comConsola(r, ''))
  } finally { await p.close() }
})

// ---------- Editor inteiro da página salva (Notificação, Capa: sem seções vazias montadas) ----------

// O carregador do SEI pede os arquivos do editor pelos endereços originais (/infra_js/editor/…): servidos de uma
// pasta salva. As cópias salvas desses arquivos (async, fora de ordem, quebram o editor) voltam vazias.
const ATIVOS = /\/infra_(?:js|css)\/editor\/(?:translations\/)?([\w.-]+?)\.(js|css)$|\/editor\/ck5\/dist\/(sei\.umd)\.(js)$/
const UNIDADE_B = '110000999'
let variantes = 0
const PASTA_EDITOR = DESPACHO.replace(/\.html?$/i, '_files')
async function prepararEditorB (r) {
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
async function abrirEditorB (r, rel, { unidade = 'PAL/REI/IFTO', trocar = t => t } = {}) {
  await r.fundo.evaluate(([n, u]) => chrome.storage.local.set({ unidadesSei: { [n]: u } }), [UNIDADE_B, unidade])
  const id = String(++variantes)
  const texto = trocar(lerSalvo(rel)).replace(/<head[^>]*>/i, cabeca => `${cabeca}<base href="${SEI}/__salvo/${path.posix.dirname(rel)}/">`)
  await r.contexto.route(u => u.searchParams.get('editor_teste') === id, rota => rota.fulfill(respostaHtml(texto)))
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  pagina.on('dialog', d => d.accept())
  await pagina.goto(`${SEI}/sei/controlador.php?acao=editor_montar&infra_unidade_atual=${UNIDADE_B}&editor_teste=${id}`, { waitUntil: 'load' })
  await esperar(pagina, () => editorPronto(pagina), 100)
  assert.ok(await editorPronto(pagina), 'o editor do SEI não montou: ' + rel)
  return pagina
}

// ---------- Salvar e abrir de novo ----------

// Espera o aviso "nome" (janela única de avisos).
async function esperarAvisoB (pagina, nome, vezes = 80) {
  let achado = null
  await esperar(pagina, async () => { achado = await avisoDe(pagina, nome); return achado }, vezes)
  return achado
}
const clicarSalvar = async pagina => {
  const antes = r.salvosEditor.length
  await pagina.evaluate(() => document.querySelector('button.salvar__buttonview').click())
  await esperar(pagina, () => r.salvosEditor.length > antes, 40)
  assert.ok(r.salvosEditor.length > antes, 'o Salvar não chegou ao SEI')
}
const semTags = html => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ')
const semNumeros = html => html.replace(/ data-c="\d+"/g, '')
const fim = async () => { r.seiGuarda = false; guardadoNoSei.clear() }

test('T114 – "Corrigir data" muda a data para hoje, e continua hoje depois de salvar e abrir de novo; o resto fica igual', { skip: faltam(DESPACHO) }, async () => {
  await configurar(r, { salvamentoAutomatico: false, conferirData: true })
  await seiSalvaEditor()
  r.seiGuarda = true
  let p = await abrirEditor(DESPACHO, ID_DESPACHO)
  let antes
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'data-documento'), 40)
    antes = await conteudo(p)
    await clicarAviso(p, 'data-documento', 'Corrigir data')
    await esperar(p, async () => /Data corrigida/.test(((await avisos(p)).find(a => a.nome === 'data-documento') || {}).texto || ''), 40)
    await clicarSalvar(p)
  } finally { await p.close() }
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await p.waitForTimeout(2500)
    const depois = await conteudo(p)
    const texto = semTags(Object.values(depois).join(' '))
    assert.ok(texto.includes(`Palmas, ${HOJE_ESCRITO}.`), comConsola(r, (texto.match(/Palmas, [^.]*\./) || [])[0]))
    assert.ok(!(await avisos(p)).some(a => a.nome === 'data-documento'), comConsola(r, await avisos(p)))
    // O resto do texto não mudou (só a data).
    const volta = semNumeros(Object.values(depois).join('\n')).replace(`Palmas, ${HOJE_ESCRITO}.`, 'Palmas, 19 de novembro de 2026.')
    assert.ok(semTags(volta) === semTags(semNumeros(Object.values(antes).join('\n'))) || semTags(volta).replace(/\s/g, '') === semTags(semNumeros(Object.values(antes).join('\n'))).replace(/\s/g, ''), 'o texto mudou além da data')
  } finally { await p.close(); await fim() }
})

// ---------- Capa de Processo, timbre ----------

const CAPA = 'paginas-sei/SEI_IFTO - 3392584 - Capa de Processo.htm' // processo 23236.023326/2026-94, texto de outro processo
const SOLICITACAO = 'paginas-sei/SEI_IFTO - 3399442 - Solicitação de nota de empenho.htm'
const CGOC = 'CGOC/DAP/PAL/REI/IFTO'
const textoSecoes = async pagina => semTags(Object.values(await conteudo(pagina)).join(' '))
const avisoDe = async (pagina, nome) => (await avisos(pagina)).find(a => a.nome === nome)

test('T220 T223 – Capa com dados de outro processo: avisos do número e de cada dado; corrigir põe os do processo; espaço antes de "Processo:"', { skip: faltam(CAPA) }, async () => {
  await r.fundo.evaluate(() => chrome.storage.local.set({ dadosDosProcessos: { '23236.023326/2026-94': { autuacao: '20/11/2026', tipo: 'Gestão de Contrato: Processo de Pagamento', especificacao: 'Contrato nº 99/2026 - EMPRESA CERTA LTDA', interessados: ['EMPRESA CERTA LTDA'], em: new Date().toISOString() } } }))
  const p = await abrirEditorB(r, CAPA, { unidade: CGOC })
  try {
    assert.ok(await esperarAvisoB(p, 'conferir-processo'), comConsola(r, await avisos(p)))
    const capa = await esperarAvisoB(p, 'conferir-capa')
    assert.ok(capa, comConsola(r, (await avisos(p)).map(a => a.nome)))
    for (const campo of ['Data de Autuação', 'Especificação', 'Interessado(s)']) assert.ok(capa.texto.includes(campo), campo + ' | ' + capa.texto)
    // T223: o aviso do espaço lista "Processo:" (a linha de espaço entre o timbre e o Processo).
    const espaco = await esperarAvisoB(p, 'espacamento')
    assert.ok(espaco && /Processo: 23236/.test(espaco.texto), comConsola(r, espaco))
    const antesTxt = await conteudo(p)
    assert.ok(Object.values(antesTxt).some(h => h.includes('extensao-ifto: espacamento')), 'o espaço não foi posto no texto')
    await clicarAviso(p, 'conferir-processo', 'Corrigir')
    await esperar(p, async () => (await textoSecoes(p)).includes('Processo: 23236.023326/2026-94'), 40)
    await clicarAviso(p, 'conferir-capa', 'Corrigir')
    await esperar(p, async () => (await textoSecoes(p)).includes('EMPRESA CERTA LTDA'), 40)
    const texto = await textoSecoes(p)
    assert.ok(texto.includes('Processo: 23236.023326/2026-94') && texto.includes('Data de Autuação: 20/11/2026') && texto.includes('Contrato nº 99/2026 - EMPRESA CERTA LTDA'), comConsola(r, texto.slice(0, 900)))
    assert.ok(!texto.includes('016968/2026-37'), 'o número antigo continua')
  } finally { await p.close() }
})

// v0.60.21 (spec melhorias-pequenas-sei, etapa 2): o cadastro tem outro assunto; a Capa salva tem o 004.
const assuntoNoCadastro = assuntos => r.fundo.evaluate(a => chrome.storage.local.set({ dadosDosProcessos: { '23236.023326/2026-94': { interessados: [], assuntos: a, em: new Date().toISOString() } } }), assuntos)

test('T735 – Assunto errado na Capa de Processo: aviso com os códigos e "Corrigir a capa" põe o do cadastro', { skip: faltam(CAPA) }, async () => {
  await assuntoNoCadastro(['023.03 - REESTRUTURAÇÕES (Ascensão; Promoções)'])
  const p = await abrirEditorB(r, CAPA, { unidade: CGOC })
  try {
    const capa = await esperarAvisoB(p, 'conferir-capa')
    assert.ok(capa && /023\.03/.test(capa.texto) && /004/.test(capa.texto), comConsola(r, capa))
    await clicarAviso(p, 'conferir-capa', 'Corrigir')
    await esperar(p, async () => (await textoSecoes(p)).includes('023.03 - REESTRUTURAÇÕES'), 40)
    const texto = await textoSecoes(p)
    assert.ok(/Assunto\(s\):\s*023\.03 - REESTRUTURAÇÕES \(Ascensão; Promoções\)/.test(texto), comConsola(r, texto.slice(0, 900)))
  } finally { await p.close() }
})

test('T736 – Assunto certo, ou conferência do assunto desligada: sem aviso', { skip: faltam(CAPA) }, async () => {
  for (const [assuntos, ligada] of [[['004 - ACORDOS'], true], [['023.03 - X'], false]]) {
    await assuntoNoCadastro(assuntos)
    await configurar(r, { conferirAssunto: ligada })
    const p = await abrirEditorB(r, CAPA, { unidade: CGOC })
    try {
      assert.ok(await esperarAvisoB(p, 'conferir-processo'), comConsola(r, await avisos(p))) // a conferência já rodou
      assert.equal(await avisoDe(p, 'conferir-capa'), undefined, comConsola(r, await avisos(p)))
    } finally { await p.close(); await configurar(r, { conferirAssunto: true }) }
  }
})

test('T221 – timbre com letra minúscula: o aviso aponta; "Corrigir timbre" deixa "Gestão Orçamentária"', { skip: faltam(CAPA) }, async () => {
  const p = await abrirEditorB(r, CAPA, { unidade: CGOC, trocar: t => t.replace(/Gest(?:ã|&atilde;)o Or(?:ç|&ccedil;)amentária|Gest&atilde;o Or&ccedil;ament&aacute;ria/g, m => m.replace('Or', 'or')) })
  try {
    const timbre = await esperarAvisoB(p, 'conferir-cabecalho')
    assert.ok(timbre, comConsola(r, (await avisos(p)).map(a => a.nome + ': ' + a.texto.slice(0, 120))))
    assert.ok(/mai[úu]scula|Gestão Orçamentária/i.test(timbre.texto), timbre.texto)
    await clicarAviso(p, 'conferir-cabecalho', 'Corrigir')
    await esperar(p, async () => /Gestão Orçamentária/.test(await textoSecoes(p)), 40)
    assert.ok(/Gestão Orçamentária/.test(await textoSecoes(p)), comConsola(r, await textoSecoes(p)))
  } finally { await p.close() }
})

test('T231 – "Reitoria" no timbre: sem aviso sobre ela; "Corrigir cabeçalho" mantém a linha', { skip: faltam(SOLICITACAO) }, async () => {
  const p = await abrirEditorB(r, SOLICITACAO, { unidade: 'PAL/REI/IFTO' })
  try {
    const timbre = await esperarAvisoB(p, 'conferir-cabecalho')
    assert.ok(timbre && !/Reitoria/.test(timbre.texto), comConsola(r, timbre))
    await clicarAviso(p, 'conferir-cabecalho', 'Corrigir')
    await esperar(p, async () => /Gabinete da Direção-Geral/.test(await textoSecoes(p)), 40)
    const texto = await textoSecoes(p)
    assert.ok(/Reitoria Campus Palmas/.test(texto), comConsola(r, texto.slice(0, 400)))
  } finally { await p.close() }
})

// ---------- Numeração do edital, estilos, tabelas ----------

// ---------- Recortar, copiar e colar trecho com tabela ----------

const tabelasDe = html => html.match(/<table[\s\S]*?<\/table>/g) || []
// Seleciona a primeira tabela inteira (como a pessoa ao clicar na borda) e põe o foco no editor.
const selecionarTabela = pagina => pagina.evaluate(() => {
  const ed = window.infraEditor.editor
  for (const raiz of ed.model.document.getRoots()) {
    if (raiz.rootName === '$graveyard') continue
    for (const { item } of ed.model.createRangeIn(raiz)) {
      if (item.is('element', 'table')) {
        ed.model.change(w => w.setSelection(item, 'on'))
        ed.editing.view.focus()
        return raiz.rootName
      }
    }
  }
  return null
})
// Põe o cursor no fim da seção (depois da tabela) e dá Enter para ter um parágrafo novo.
const cursorNoFim = (pagina, nome) => pagina.evaluate(n => {
  const ed = window.infraEditor.editor
  ed.model.change(w => { w.setSelection(ed.model.document.getRoot(n), 'end') })
  ed.editing.view.focus()
}, nome)

test('T118 – recortar e colar trecho com tabela mantém a tabela igual; copiar e colar duas vezes; Ctrl+Z desfaz', { skip: faltam(SOLICITACAO) }, async () => {
  const p = await abrirEditorB(r, SOLICITACAO, { unidade: 'PAL/REI/IFTO' })
  try {
    await esperarAvisoB(p, 'espacamento')
    const raiz = await selecionarTabela(p)
    assert.ok(raiz, 'sem tabela no documento')
    const original = tabelasDe((await conteudo(p))[raiz])
    assert.ok(original.length >= 1)
    // T118: recortar, colar em outro lugar (fim da seção).
    await p.keyboard.press('Control+x')
    await p.waitForTimeout(300)
    assert.strictEqual(tabelasDe((await conteudo(p))[raiz]).length, original.length - 1, 'a tabela não saiu ao recortar')
    await cursorNoFim(p, raiz)
    await p.keyboard.press('Control+v')
    await p.waitForTimeout(500)
    const depois = tabelasDe((await conteudo(p))[raiz])
    assert.strictEqual(depois.length, original.length, comConsola(r, 'tabelas ' + depois.length))
    assert.ok(depois.some(t => semNumeros(t) === semNumeros(original[0])), 'a tabela colada é diferente da original')
    await p.evaluate(() => window.infraEditor.editor.execute('undo'))
    assert.strictEqual(tabelasDe((await conteudo(p))[raiz]).length, original.length - 1, 'Ctrl+Z não desfez a colagem')
    await p.evaluate(() => window.infraEditor.editor.execute('undo'))
    assert.strictEqual(tabelasDe((await conteudo(p))[raiz]).length, original.length, 'Ctrl+Z não desfez o recorte')
    // T119: copiar e colar duas vezes em lugares diferentes: as duas cópias iguais à original.
    await selecionarTabela(p)
    await p.keyboard.press('Control+c')
    await cursorNoFim(p, raiz)
    await p.keyboard.press('Control+v')
    await p.waitForTimeout(300)
    await p.keyboard.press('Enter')
    await p.keyboard.press('Control+v')
    await p.waitForTimeout(500)
    const todas = tabelasDe((await conteudo(p))[raiz])
    assert.strictEqual(todas.length, original.length + 2, comConsola(r, 'tabelas ' + todas.length))
    const iguais = todas.filter(t => semNumeros(t) === semNumeros(original[0]))
    assert.ok(iguais.length >= 3, 'as cópias não são iguais à original: ' + iguais.length)
  } finally { await p.close() }
})
test('T129 – trocar o estilo do texto de uma célula cinza mantém o fundo; Ctrl+Z volta ao estilo anterior, ainda cinza', { skip: faltam(SOLICITACAO) }, async () => {
  const p = await abrirEditorB(r, SOLICITACAO, { unidade: 'PAL/REI/IFTO', trocar: t => t.replace('<td data-c=\\"19\\">', '<td style=\'background-color:#cccccc;\' data-c=\\"19\\">') })
  try {
    const celula = () => p.evaluate(() => {
      const td = [...document.querySelectorAll('.ck-editor__editable td')].find(c => c.textContent.trim() === 'ITEM')
      return td ? { fundo: getComputedStyle(td).backgroundColor, classe: td.querySelector('p').className.replace(/ck-\S+/g, '').trim() } : null
    })
    const antes = await celula()
    assert.ok(antes && antes.fundo === 'rgb(204, 204, 204)' && /Centralizado/.test(antes.classe), comConsola(r, antes))
    await esperarAvisoB(p, 'espacamento')
    await p.click('.ck-editor__editable td:has-text("ITEM") p')
    await p.click('.ck-toolbar .ck-dropdown > button:has-text("IFTO_Tabela_Texto_Centralizado")')
    await esperar(p, () => p.evaluate(() => [...document.querySelectorAll('.ck-dropdown__panel .ck-list__item button')].some(x => /Tabela.*Justificado/.test(x.textContent))), 20)
    await p.evaluate(() => [...document.querySelectorAll('.ck-dropdown__panel .ck-list__item button')].find(x => /Tabela.*Justificado/.test(x.textContent)).click())
    await esperar(p, async () => /Justificado/.test((await celula()).classe), 20)
    const depois = await celula()
    assert.ok(/Justificado/.test(depois.classe) && depois.fundo === 'rgb(204, 204, 204)', comConsola(r, depois))
    await p.evaluate(() => window.infraEditor.editor.execute('undo'))
    const volta = await celula()
    assert.ok(/Centralizado/.test(volta.classe) && volta.fundo === 'rgb(204, 204, 204)', comConsola(r, volta))
  } finally { await p.close() }
})

// ---------- Estilos aprendidos de outro tipo ----------

// Clica num parágrafo da seção (aria-label) e abre a lista de estilos (primeiro menu da barra); devolve os nomes.
async function nomesDosEstilos (pagina, secao) {
  await pagina.keyboard.press('Escape')
  await pagina.click(`.ck-editor__editable[aria-label="${secao}"] p >> nth=0`)
  await pagina.waitForTimeout(300)
  await pagina.click('.ck-toolbar .ck-dropdown > button >> nth=0')
  await pagina.waitForTimeout(600)
  return pagina.evaluate(() => {
    const painel = [...document.querySelectorAll('.ck-dropdown__panel')].find(x => x.checkVisibility())
    return painel ? [...painel.querySelectorAll('.ck-list__item .ck-button__label')].map(l => l.textContent.trim()) : []
  })
}
const PORTARIA = 'paginas-sei/SEI_IFTO - 3390422 - Portaria de Pessoal.html'
test('T182 – estilos de uma Portaria aparecem com "★" na lista de estilos do Despacho', { skip: faltam(PORTARIA, DESPACHO) }, async () => {
  const portaria = await abrirEditorB(r, PORTARIA, { unidade: CGOC })
  await portaria.waitForTimeout(3000)
  // Estilos usados no texto da Portaria (a extensão aprende os nomes ao abrir o editor).
  const estilosPortaria = await portaria.evaluate(() => [...new Set([...document.querySelectorAll('.ck-editor__editable p[class]')].flatMap(e => [...e.classList]).filter(c => /^IFTO_|^Item_|^Texto_/.test(c)))])
  await portaria.close()
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    let nomes = []
    await esperar(p, async () => { nomes = await nomesDosEstilos(p, 'Corpo'); return nomes.some(n => n.startsWith('★')) }, 15)
    const proprios = nomes.filter(n => !n.startsWith('★'))
    // Um estilo da Portaria que o Despacho não tem aparece com "★".
    const aprendido = estilosPortaria.find(c => !proprios.includes(c) && nomes.includes('★ ' + c))
    assert.ok(aprendido, comConsola(r, { daPortaria: estilosPortaria, proprios, lista: nomes.filter(n => n.startsWith('★')) }))
  } finally { await p.close() }
})

// ---------- Ver diferenças ----------

test('T210 – "Ver diferenças": painel sem escurecer a página, a página rola com ele aberto, × e Esc fecham', { skip: faltam(DESPACHO) }, async () => {
  await configurar(r, { salvamentoAutomatico: true })
  await seiSalvaEditor()
  const frase = 'Frase do teste das diferenças.'
  let p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => /ligado|Salvo/.test((await indicador(p))?.texto || ''), 60)
    await escrever(p, frase)
    await guardarAgora(p)
    await esperar(p, async () => /^Salvo neste/.test((await indicador(p))?.texto || ''), 40)
  } finally { await p.close() }
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'salvamento-automatico'), 60)
    const painel = () => p.evaluate(() => {
      const h = document.querySelector('[data-extensao-ifto="diferencas"]')
      if (!h || !h.isConnected) return null
      const j = h.shadowRoot.querySelector('.janela').getBoundingClientRect()
      // Escurecer a página seria um elemento que cobre a tela inteira; o centro do editor tem de ser do editor.
      const cobre = [...h.shadowRoot.querySelectorAll('*')].some(e => { const c = e.getBoundingClientRect(); return c.width >= innerWidth - 2 && c.height >= innerHeight - 2 })
      const fundo = h.shadowRoot.querySelector('.janela') && getComputedStyle(h).backgroundColor
      return { esquerda: j.left, largura: j.width, cobre, fundo, tela: innerWidth, noEditor: Boolean(document.elementFromPoint(200, 400) && !h.contains(document.elementFromPoint(200, 400))) }
    })
    const lerEntra = () => p.evaluate(() => { const h = document.querySelector('[data-extensao-ifto="diferencas"]'); return h ? h.shadowRoot.querySelectorAll('.entra').length : 0 })
    await clicarAviso(p, 'salvamento-automatico', 'Ver diferenças')
    await esperar(p, async () => (await lerEntra()) > 0, 40)
    const aberto = await painel()
    assert.ok(aberto && !aberto.cobre && aberto.largura < aberto.tela / 2 && aberto.noEditor, comConsola(r, aberto))
    assert.ok(!aberto.fundo || /rgba\(0, 0, 0, 0\)|transparent/.test(aberto.fundo), 'fundo escuro: ' + aberto.fundo)
    // Rolar o documento com a janela aberta.
    const rolou = await p.evaluate(async () => {
      const alvo = [...document.querySelectorAll('*')].find(e => e.scrollHeight > e.clientHeight + 100 && /auto|scroll/.test(getComputedStyle(e).overflowY)) || document.scrollingElement
      const antes = alvo.scrollTop
      alvo.scrollTop = antes + 200
      await new Promise(resolve => setTimeout(resolve, 100))
      return alvo.scrollTop !== antes
    })
    assert.ok(rolou, 'a página não rolou com o painel aberto')
    await p.keyboard.press('Escape')
    await esperar(p, async () => !(await painel()), 20)
    assert.strictEqual(await painel(), null, 'Esc não fechou')
    await clicarAviso(p, 'salvamento-automatico', 'Ver diferenças')
    await esperar(p, async () => Boolean(await painel()), 40)
    await p.evaluate(() => [...document.querySelector('[data-extensao-ifto="diferencas"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === '×').click())
    await esperar(p, async () => !(await painel()), 20)
    assert.strictEqual(await painel(), null, 'o × não fechou')
  } finally { await p.close() }
})

// ---------- Menu de cópia da árvore ----------

const GAC = 'paginas-sei/SEI - 23236.005567_2026-51.html'
test('T190 – menu de cópia: o segundo clique vale (link para o editor), o aviso aparece e o menu fecha cerca de 1 s depois', { skip: faltam(GAC) }, async () => {
  const p = await abrirSei(r, GAC)
  try {
    await p.waitForTimeout(2500)
    const arvore = p.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
    const id = '3678299'
    await arvore.click(`#anchorImg${id}`)
    const opcoes = arvore.locator('#serialtip a.clipboard[data-clipboard-text]:visible')
    await opcoes.first().waitFor({ timeout: 8000 })
    const dados = await opcoes.evaluateAll(l => l.map(a => ({ tipo: a.getAttribute('tipo'), texto: a.getAttribute('data-clipboard-text') })))
    const link = dados.find(d => d.tipo === 'link')
    assert.ok(link && dados.length >= 2, comConsola(r, dados))
    // Primeiro clique numa opção que não é a do link, logo em seguida no link do editor.
    await opcoes.evaluateAll(l => { l.find(a => a.getAttribute('tipo') !== 'link').click(); l.find(a => a.getAttribute('tipo') === 'link').click() })
    const mensagem = await arvore.evaluate(() => (document.getElementById('divMsgClipboard') || {}).textContent)
    assert.strictEqual(mensagem, 'Link para o editor copiado.', comConsola(r, mensagem))
    const aberto = () => arvore.$$eval('#serialtip [data-serialtip-target]', ms => ms.some(m => getComputedStyle(m).display !== 'none'))
    assert.ok(await aberto(), 'o menu fechou na hora')
    assert.ok(await ate(async () => !(await aberto()), 3000), 'o menu não fechou sozinho')
    assert.strictEqual(await copiado(r, p), link.texto, 'o que foi copiado não é o link do editor')
  } finally { await p.close() }
})

// ---------- Avisos da página do documento: timbre, rodapé e fechar ao abrir o editor ----------

let docs = 0
// Serve uma página salva de documento como "documento_visualizar" da unidade dada (a página inteira, sem a árvore).
async function abrirDocumento (rel, { trocar = t => t, unidade = CGOC } = {}) {
  const numero = '110000225'
  await r.fundo.evaluate(([n, u]) => chrome.storage.local.set({ unidadesSei: { [n]: u } }), [numero, unidade])
  const id = String(++docs)
  const html = trocar(lerSalvo(rel))
  await r.contexto.route(u => u.searchParams.get('doc_teste') === id, rota => rota.fulfill(respostaHtml(html)))
  const p = await r.contexto.newPage()
  p.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  await p.goto(`${SEI}/sei/controlador.php?acao=documento_visualizar&infra_unidade_atual=${numero}&id_documento=${id}&doc_teste=${id}`)
  return p
}

test('T140 – página do documento: aviso do timbre e do rodapé da unidade (Reitoria no rodapé); documento assinado sem aviso', { skip: faltam(PORTARIA, ASSINADO) }, async () => {
  const p = await abrirDocumento(PORTARIA)
  try {
    await esperar(p, async () => (await avisosDaPagina(p)).some(a => a.nome === 'conferir-cabecalho'), 60)
    const aviso = (await avisosDaPagina(p)).find(a => a.nome === 'conferir-cabecalho')
    assert.ok(aviso && /reitoria@ifto\.edu\.br/i.test(aviso.texto) && /não confere com os dados da unidade/.test(aviso.texto), comConsola(r, await avisosDaPagina(p)))
  } finally { await p.close() }
  const assinado = await abrirDocumento(ASSINADO)
  try {
    await assinado.waitForTimeout(2500)
    assert.deepStrictEqual((await avisosDaPagina(assinado)).filter(a => /cabecalho|rodape/.test(a.nome)), [])
  } finally { await assinado.close() }
})

test('T244 – abrir o editor (botão do SEI) fecha os avisos da página do documento', { skip: faltam(PORTARIA) }, async () => {
  // O botão "Editar Conteúdo" do SEI fica no quadro de cima: aqui um link com o mesmo onclick faz o papel dele.
  const p = await abrirDocumento(PORTARIA, { trocar: t => t.replace(/<\/body>/i, '<a id="editarFalso" href="#" onclick="window.editou = true; return false /* editarConteudo */">Editar</a></body>') })
  try {
    await esperar(p, async () => (await avisosDaPagina(p)).length > 0, 60)
    const estado = () => p.evaluate(() => {
      const h = document.querySelector('[data-extensao-ifto="avisos"]')
      if (!h) return null
      const s = h.shadowRoot
      return { caixa: !s.querySelector('.caixa').hidden, icone: !s.querySelector('.icone').hidden }
    })
    assert.ok((await estado()).caixa, 'os avisos não estavam abertos')
    await p.click('#editarFalso')
    await esperar(p, async () => !(await estado()).caixa, 20)
    const depois = await estado()
    assert.ok(!depois.caixa && depois.icone, comConsola(r, depois))
  } finally { await p.close() }
})

// ---------- Lista de assinaturas: linha não reconhecida ----------

test('T14 – linha errada na lista de assinaturas: aparece em vermelho; dá para corrigir ou "Começar só com as reconhecidas"', { skip: faltam(GAC) }, async () => {
  await configurar(r, { listaAssinaturas: 'sempre' })
  await r.fundo.evaluate(() => chrome.storage.local.remove('listaAssinaturas'))
  const p = await abrirSei(r, GAC)
  try {
    await esperar(p, async () => (await botoesDaBarra(p)).some(b => /^Lista de assinaturas$/.test(b)), 60)
    await p.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(b => /^Lista de assinaturas$/.test(b.textContent.trim())).click())
    await p.waitForTimeout(300)
    await p.evaluate(() => {
      const raiz = document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot
      const caixa = raiz.querySelector('textarea')
      caixa.value = '23236.021417/2026-95 - 3383423 dar ciência\n23236.0214/2026-95'
      caixa.dispatchEvent(new Event('input'))
      ;[...raiz.querySelectorAll('button')].find(b => b.textContent === 'Conferir e começar').click()
    })
    await p.waitForTimeout(500)
    const tela = await p.evaluate(() => {
      const raiz = document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot
      const erros = raiz.querySelector('.erros')
      return erros ? { texto: erros.textContent, cor: getComputedStyle(erros).color, fundo: getComputedStyle(erros).backgroundColor, botoes: [...raiz.querySelectorAll('button')].map(b => b.textContent.trim()) } : null
    })
    assert.ok(tela && /Linha 2: 23236\.0214\/2026-95/.test(tela.texto), comConsola(r, tela))
    const [rv, gv, bv] = tela.cor.match(/\d+/g).map(Number)
    assert.ok(rv > gv && rv > bv, 'a linha errada não está em vermelho: ' + tela.cor)
    assert.ok(tela.botoes.includes('Conferir e começar') && tela.botoes.some(b => /^Começar só com as 1 reconhecida/.test(b)), comConsola(r, tela.botoes))
    await p.evaluate(() => [...document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot.querySelectorAll('button')].find(b => /^Começar só com/.test(b.textContent)).click())
    await esperar(p, async () => Boolean(await r.fundo.evaluate(async () => (await chrome.storage.local.get('listaAssinaturas')).listaAssinaturas)), 20)
    const lista = await r.fundo.evaluate(async () => (await chrome.storage.local.get('listaAssinaturas')).listaAssinaturas)
    assert.deepStrictEqual(lista.itens.map(i => i.documento), ['3383423'], comConsola(r, lista))
  } finally { await p.close() }
})

// ---------- T153, T154: Ateste não assinado com o mês errado na data do fim do texto ----------

// Ateste 3412529 (processo 23236.003379/2026-99), não assinado, "Palmas, 27 de novembro de 2026.": a regra compara com
// hoje, então a data é errada fora de novembro de 2026. Editor e página do documento (quadro da direita) salvos à parte.
const ATESTE_DATA = 'paginas-sei/SEI_IFTO - 3412529 - Ateste Fatura Materiais-data-incorreta.html'
const ATESTE_DATA_PAGINA = 'paginas-sei/SEI_IFTO - 3412529 - Ateste Fatura Materiais-data-incorreta-iframe.html'
const ID_ATESTE = '3692055'
const DATA_ATESTE = '27 de novembro de 2026'
const ateste = () => faltam(ATESTE_DATA, ATESTE_DATA_PAGINA) || (MES === 11 && ANO === 2026 && 'a data do Ateste é deste mês')

test('T153 – Ateste com o mês errado na data do fim do texto: o aviso da data aparece na página do documento e no editor', { skip: ateste() }, async () => {
  await configurar(r, { conferirData: true })
  const p = await abrirSei(r, ATESTE_DATA_PAGINA, { acao: 'documento_visualizar' })
  try {
    const lista = await esperarAvisosDaPagina(p)
    const data = lista.find(a => a.nome === 'conferir-data')
    assert.ok(data && /mês ou o ano está errado/.test(data.texto), comConsola(r, lista))
  } finally { await p.close() }
  await configurar(r, { salvamentoAutomatico: false, conferirData: true })
  const ed = await abrirEditor(ATESTE_DATA, ID_ATESTE)
  try {
    await esperar(ed, async () => Boolean(await avisoDe(ed, 'data-documento')), 40)
    const aviso = await avisoDe(ed, 'data-documento')
    assert.ok(aviso && /mês ou o ano está errado/.test(aviso.texto), comConsola(r, await avisos(ed)))
    assert.ok(aviso.botoes.some(b => b.includes(`Corrigir data para ${HOJE_ESCRITO}`)), comConsola(r, aviso))
  } finally { await ed.close() }
})

// Pergunta "Assinar mesmo assim?" (janela-assinar, shadow DOM) e o clique num botão dela.
const perguntaAssinar = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="janela-assinar"]')
  return h ? { texto: h.shadowRoot.textContent, botoes: [...h.shadowRoot.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()) } : null
})
const responderPergunta = (pagina, texto) => pagina.evaluate(texto => [...document.querySelector('[data-extensao-ifto="janela-assinar"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === texto).click(), texto)
// O "Assinar" do editor anota o clique que chega ao botão (a extensão para o clique antes, quando pergunta).
const anotarAssinarDoEditor = pagina => pagina.evaluate(() => {
  window.cliques = []
  document.querySelector('button[data-cke-tooltip-text^="Assinar"]').addEventListener('click', () => window.cliques.push('assinar'))
})
const clicarAssinarDoEditor = pagina => pagina.evaluate(() => document.querySelector('button[data-cke-tooltip-text^="Assinar"]').click())

test('T154 – "Assinar" no editor com a data de mês errado: pergunta antes; "Não, corrigir antes" não assina; "Assinar mesmo assim" segue; data só fora do padrão não para', { skip: ateste() }, async () => {
  // Só a data conferida (processo e cargo desligados), para a pergunta ter só ela.
  await configurar(r, { salvamentoAutomatico: false, conferirData: true, conferirProcesso: false, conferirCargo: false })
  let ed = await abrirEditor(ATESTE_DATA, ID_ATESTE)
  try {
    await anotarAssinarDoEditor(ed)
    await clicarAssinarDoEditor(ed)
    await esperar(ed, async () => Boolean(await perguntaAssinar(ed)), 40)
    let p = await perguntaAssinar(ed)
    assert.ok(p, comConsola(r, 'sem a pergunta antes de assinar'))
    assert.ok(p.texto.includes('Assinar mesmo assim?'), p.texto)
    assert.ok(p.texto.includes(`Data: o texto diz ${DATA_ATESTE}, mas hoje é ${HOJE_ESCRITO}.`), p.texto)
    assert.deepStrictEqual(p.botoes.filter(b => /^(Assinar mesmo assim|Não, corrigir antes)$/.test(b)), ['Assinar mesmo assim', 'Não, corrigir antes'])
    await responderPergunta(ed, 'Não, corrigir antes')
    await ed.waitForTimeout(500)
    assert.deepStrictEqual(await ed.evaluate(() => window.cliques), [], '"Não, corrigir antes" assinou')
    await clicarAssinarDoEditor(ed)
    await esperar(ed, async () => Boolean(await perguntaAssinar(ed)), 40)
    p = await perguntaAssinar(ed)
    assert.ok(p, 'a pergunta não voltou no segundo clique')
    await responderPergunta(ed, 'Assinar mesmo assim')
    await ed.waitForTimeout(500)
    assert.deepStrictEqual(await ed.evaluate(() => window.cliques), ['assinar'], '"Assinar mesmo assim" não seguiu para a assinatura do SEI')
  } finally { await ed.close() }
  // A data de hoje só fora do padrão (mês com letra maiúscula): avisa no editor, mas não para a assinatura. Um dia que
  // já passou é data errada desde a v0.34.2, por isso a de hoje.
  const mesMaiusculo = MESES[MES - 1][0].toUpperCase() + MESES[MES - 1].slice(1)
  ed = await abrirEditor(ATESTE_DATA, ID_ATESTE, { trocar: [[DATA_ATESTE, HOJE_ESCRITO.replace(MESES[MES - 1], mesMaiusculo)]] })
  try {
    await anotarAssinarDoEditor(ed)
    await clicarAssinarDoEditor(ed)
    await ed.waitForTimeout(3000)
    assert.equal(await perguntaAssinar(ed), null, 'perguntou com a data só fora do padrão: ' + JSON.stringify(await perguntaAssinar(ed)))
    assert.deepStrictEqual(await ed.evaluate(() => window.cliques), ['assinar'], comConsola(r, 'a data só fora do padrão parou a assinatura'))
    assert.ok(/letra minúscula/.test((await avisoDe(ed, 'data-documento') || {}).texto || ''), comConsola(r, await avisos(ed)))
  } finally { await ed.close() }
})
