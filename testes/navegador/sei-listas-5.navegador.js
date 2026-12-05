// Spec testes-no-navegador (etapa 5, parte 5): editor com opções desligadas e a pergunta "Assinar mesmo assim?".
// Peças copiadas de sei-editor-3 e sei-listas-2 (aqueles arquivos não são editados).
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, configurar, faltam, SALVOS, SEI, comConsola, esperar, hoje } = require('./ajudantes.js')

const DESPACHO = 'paginas-sei/Despacho-3392797-editor.html'
const CAPA_ERRADA = 'paginas-sei/SEI_IFTO - 3392584 - Capa de Processo.htm'
const UNIDADE = '110001'

// Abre o editor salvo (CKEditor de verdade, arquivos da pasta _files).
async function abrirEditor (r, rel) {
  const pasta = rel.replace(/\.html?$/i, '_files')
  const arquivos = fs.readdirSync(path.join(SALVOS, pasta))
  await r.contexto.route(u => /^\/(infra_js|infra_css)\/editor\/|\/editor\/ck5\/dist\//.test(u.pathname), rota => {
    const nome = path.basename(new URL(rota.request().url()).pathname)
    const achado = arquivos.find(f => f === nome || f === nome + '.download' || f.startsWith(nome.replace(/\.(js|css)$/, '') + '_'))
    if (!achado) return rota.fulfill({ status: 404, body: '' })
    return rota.fulfill({ status: 200, contentType: nome.endsWith('.css') ? 'text/css' : 'text/javascript', body: fs.readFileSync(path.join(SALVOS, pasta, achado)) })
  })
  await r.contexto.route(u => u.searchParams.get('acao') === 'editor_montar', rota => {
    let html = fs.readFileSync(path.join(SALVOS, rel), 'latin1')
    html = html.replace(/<script[^>]*src="[^"]*_files\/[^"]*"[^>]*>\s*<\/script>/g, '')
    html = html.replace(/(src|href)="([^"]*_files\/[^"]*)"/g, (t, a, v) => `${a}="/__salvo/${path.posix.dirname(rel)}/${v.split('/').map(encodeURIComponent).join('/')}"`)
    return rota.fulfill({ status: 200, contentType: 'text/html', body: Buffer.from(html, 'latin1') })
  })
  await r.fundo.evaluate(u => chrome.storage.local.set({ unidadesSei: { [u]: 'CGOC/GAC/DAP/PAL/REI/IFTO' } }), UNIDADE) // eslint-disable-line no-undef
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  await pagina.goto(`${SEI}/sei/controlador.php?acao=editor_montar&id_documento=3392797&infra_unidade_atual=${UNIDADE}`, { waitUntil: 'load' })
  await esperar(pagina, () => pagina.evaluate(() => Boolean(window.infraEditor && window.infraEditor.editor && window.infraEditor.editor.model)).catch(() => false), 100)
  return pagina
}
const nomesDosAvisos = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="avisos"]')
  return h ? [...h.shadowRoot.querySelectorAll('.aviso-item')].map(i => i.dataset.nome) : []
})
const botoesDoEditor = pagina => pagina.evaluate(() => [...document.querySelectorAll('button')].map(b => b.textContent.trim()).filter(t => /conteúdo/i.test(t)))

test('T166 – "Espaço entre as partes" desligado: o editor abre sem o aviso e sem o espaço no texto', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { espacamentoDocumento: false })
    const pagina = await abrirEditor(r, DESPACHO)
    await pagina.waitForTimeout(4000)
    const nomes = await nomesDosAvisos(pagina)
    assert.ok(!nomes.includes('espacamento'), comConsola(r, nomes))
  } finally { await r.fechar() }
})

test('T199 – Cópia e colagem desligadas: nenhum botão "Copiar conteúdo" / "Colar conteúdo" no editor; ligadas, os dois aparecem', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { salvamentoAutomatico: false, copiarColarConteudo: false })
    let pagina = await abrirEditor(r, DESPACHO)
    await pagina.waitForTimeout(3000)
    assert.deepEqual(await botoesDoEditor(pagina), [], comConsola(r, 'botões com a opção desligada'))
    await pagina.close()
    await configurar(r, { copiarColarConteudo: true })
    pagina = await abrirEditor(r, DESPACHO)
    await esperar(pagina, async () => (await botoesDoEditor(pagina)).length >= 2, 60)
    assert.deepEqual((await botoesDoEditor(pagina)).sort(), ['Colar conteúdo', 'Copiar conteúdo'], comConsola(r, 'botões com a opção ligada'))
  } finally { await r.fechar() }
})

// Quadro da árvore feito pelo teste (copiado de sei-listas-2): "Assinar Documento" anota o clique; com comEditar,
// também "Editar Conteúdo" (o T445 fica sem ele: o Esc e o × da pergunta também abrem o editor).
const quadroDaArvore = (doc, comEditar = false) => `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>
<div id="divArvoreAcoes"><a href="#" onclick="window.cliques.push('assinar'); return false"><img title="Assinar Documento" alt="Assinar"></a>
${comEditar ? '<a href="#" onclick="editarConteudo(); return false">Editar Conteúdo</a>' : ''}</div>
<script>window.cliques = []; function editarConteudo () { window.cliques.push('editar') }</script>
<iframe id="ifrArvoreHtml" style="width:900px;height:500px" src="controlador.php?acao=documento_visualizar&amp;salvo=${encodeURIComponent(doc)}"></iframe></body></html>`
const pergunta = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="janela-assinar"]')
  return h ? { texto: h.shadowRoot.textContent, botoes: [...h.shadowRoot.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()) } : null
})

test('T445 – "Assinar mesmo assim?": o Esc e o × não assinam; a pergunta traz "Assinar mesmo assim" e "Não, corrigir antes"', { skip: faltam(CAPA_ERRADA) }, async () => {
  const r = await abrirNavegador()
  try {
    await r.contexto.route(u => u.searchParams.get('acao') === 'arvore_visualizar' && u.searchParams.get('teste') === CAPA_ERRADA, rota => rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: quadroDaArvore(CAPA_ERRADA) }))
    const pagina = await r.contexto.newPage()
    pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
    await pagina.goto(`${SEI}/sei/controlador.php?acao=arvore_visualizar&teste=${encodeURIComponent(CAPA_ERRADA)}`)
    await pagina.waitForTimeout(2000)
    await pagina.locator('img[title="Assinar Documento"]').click()
    await esperar(pagina, async () => Boolean(await pergunta(pagina)), 40)
    let p = await pergunta(pagina)
    assert.ok(p, comConsola(r, 'sem a pergunta'))
    assert.ok(p.botoes.includes('Assinar mesmo assim') && p.botoes.includes('Não, corrigir antes'), JSON.stringify(p))
    await pagina.keyboard.press('Escape')
    await pagina.waitForTimeout(500)
    assert.deepEqual(await pagina.evaluate(() => window.cliques), [], 'o Esc assinou')
    assert.equal(await pergunta(pagina), null, 'o Esc não fechou a pergunta')
    await pagina.locator('img[title="Assinar Documento"]').click()
    await esperar(pagina, async () => Boolean(await pergunta(pagina)), 40)
    p = await pergunta(pagina)
    assert.ok(p, 'a pergunta não voltou')
    await pagina.evaluate(() => { const s = document.querySelector('[data-extensao-ifto="janela-assinar"]').shadowRoot; const x = [...s.querySelectorAll('button')].find(b => b.textContent.trim() === '×'); if (x) x.click() })
    await pagina.waitForTimeout(500)
    assert.deepEqual(await pagina.evaluate(() => window.cliques), [], 'o × assinou')
  } finally { await r.fechar() }
})

// T154: página do documento do Ateste 3412529 (processo 23236.003379/2026-99), não assinado, "Palmas, 27 de novembro de
// 2026.": data errada fora de novembro de 2026 (a regra compara com hoje).
const ATESTE_DATA_PAGINA = 'paginas-sei/SEI_IFTO - 3412529 - Ateste Fatura Materiais-data-incorreta-iframe.html'
const [, MES_HOJE, ANO_HOJE] = hoje().split('/').map(Number)
const clicarNaPergunta = (pagina, texto) => pagina.evaluate(texto => [...document.querySelector('[data-extensao-ifto="janela-assinar"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === texto).click(), texto)

test('T154 – "Assinar Documento" na barra com a data de mês errado: pergunta com a data; "Não, corrigir antes" abre o editor sem assinar', { skip: faltam(ATESTE_DATA_PAGINA) || (MES_HOJE === 11 && ANO_HOJE === 2026 && 'a data do Ateste é deste mês') }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { conferirData: true, conferirProcesso: false, conferirCargo: false })
    await r.contexto.route(u => u.searchParams.get('acao') === 'arvore_visualizar' && u.searchParams.get('teste') === ATESTE_DATA_PAGINA, rota => rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: quadroDaArvore(ATESTE_DATA_PAGINA, true) }))
    const pagina = await r.contexto.newPage()
    pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
    await pagina.goto(`${SEI}/sei/controlador.php?acao=arvore_visualizar&teste=${encodeURIComponent(ATESTE_DATA_PAGINA)}`)
    await pagina.waitForTimeout(2000)
    await pagina.locator('img[title="Assinar Documento"]').click()
    await esperar(pagina, async () => Boolean(await pergunta(pagina)), 40)
    const p = await pergunta(pagina)
    assert.ok(p, comConsola(r, 'sem a pergunta antes de assinar'))
    assert.ok(p.texto.includes('Assinar mesmo assim?') && p.texto.includes('Data: o texto diz 27 de novembro de 2026'), p.texto)
    await clicarNaPergunta(pagina, 'Não, corrigir antes')
    await pagina.waitForTimeout(500)
    assert.deepEqual(await pagina.evaluate(() => window.cliques), ['editar'], '"Não, corrigir antes" assinou ou não abriu o editor')
  } finally { await r.fechar() }
})
