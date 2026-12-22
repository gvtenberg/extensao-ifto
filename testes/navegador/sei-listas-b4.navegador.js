// Spec testes-no-navegador (etapa 5, grupo B, parte 1): editor do SEI com a pergunta "Assinar mesmo assim?" (número do
// processo, cargo), opção "Todos os estilos" desligada e copiar/colar conteúdo. Editor salvo (CKEditor 5) montado no Chromium.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, configurar, faltam, SALVOS, SEI, comConsola, esperar } = require('./ajudantes.js')

const CAPA_ERRADA = 'paginas-sei/SEI_IFTO - 3392584 - Capa de Processo.htm'
const DESPACHO = 'paginas-sei/Despacho-3392797-editor.html'
const UNIDADE = '110001'
const NUMERO_ERRADO = '23236.016968/2026-37'
const NUMERO_CERTO = '23236.023326/2026-94'

// Abre o editor salvo (CKEditor de verdade, arquivos da pasta _files). trocar(texto): muda a página antes.
async function abrirEditor (r, rel, { unidade = 'CGOC/GAC/DAP/PAL/REI/IFTO', trocar = t => t, id = 3392797 } = {}) {
  const pasta = rel.replace(/\.html?$/i, '_files')
  const arquivos = fs.readdirSync(path.join(SALVOS, pasta))
  await r.contexto.route(u => /^\/(infra_js|infra_css)\/editor\/|\/editor\/ck5\/dist\//.test(u.pathname), rota => {
    const nome = path.basename(new URL(rota.request().url()).pathname)
    const achado = arquivos.find(f => f === nome || f === nome + '.download' || f.startsWith(nome.replace(/\.(js|css)$/, '') + '_'))
    if (!achado) return rota.fulfill({ status: 404, body: '' })
    return rota.fulfill({ status: 200, contentType: nome.endsWith('.css') ? 'text/css' : 'text/javascript', body: fs.readFileSync(path.join(SALVOS, pasta, achado)) })
  })
  await r.contexto.route(u => u.searchParams.get('acao') === 'editor_montar', rota => {
    let html = trocar(fs.readFileSync(path.join(SALVOS, rel), 'latin1'))
    html = html.replace(/<script[^>]*src="[^"]*_files\/[^"]*"[^>]*>\s*<\/script>/g, '')
    html = html.replace(/(src|href)="([^"]*_files\/[^"]*)"/g, (t, a, v) => `${a}="/__salvo/${path.posix.dirname(rel)}/${v.split('/').map(encodeURIComponent).join('/')}"`)
    return rota.fulfill({ status: 200, contentType: 'text/html', body: Buffer.from(html, 'latin1') })
  })
  await r.fundo.evaluate(([u, n]) => chrome.storage.local.set({ unidadesSei: { [u]: n } }), [UNIDADE, unidade]) // eslint-disable-line no-undef
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  await pagina.goto(`${SEI}/sei/controlador.php?acao=editor_montar&id_documento=${id}&infra_unidade_atual=${UNIDADE}`, { waitUntil: 'load' })
  await esperar(pagina, () => pagina.evaluate(() => Boolean(window.infraEditor && window.infraEditor.editor && window.infraEditor.editor.model)).catch(() => false), 100)
  return pagina
}
const perguntaAssinar = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="janela-assinar"]')
  return h ? { texto: h.shadowRoot.textContent, botoes: [...h.shadowRoot.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()) } : null
})
const responder = (pagina, texto) => pagina.evaluate(texto => [...document.querySelector('[data-extensao-ifto="janela-assinar"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === texto).click(), texto)
// O "Assinar" do editor anota o clique que chega ao botão (a extensão para o clique antes, quando pergunta).
const anotarAssinar = pagina => pagina.evaluate(() => {
  window.cliques = []
  document.querySelector('button[data-cke-tooltip-text^="Assinar"]').addEventListener('click', () => window.cliques.push('assinar'))
})
const clicarAssinar = pagina => pagina.evaluate(() => document.querySelector('button[data-cke-tooltip-text^="Assinar"]').click())
const esperarPergunta = async pagina => { let p = null; await esperar(pagina, async () => { p = await perguntaAssinar(pagina); return Boolean(p) }, 60); return p }

test('T137 – "Assinar" no editor com o número do processo errado: a pergunta vem antes (botão e Ctrl+Shift+A); "Não, corrigir antes" não assina; "Assinar mesmo assim" segue; número certo assina direto', { skip: faltam(CAPA_ERRADA) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { salvamentoAutomatico: false, conferirProcesso: true, conferirData: false, conferirCargo: false })
    let pagina = await abrirEditor(r, CAPA_ERRADA)
    await anotarAssinar(pagina)
    await clicarAssinar(pagina)
    let p = await esperarPergunta(pagina)
    assert.ok(p, comConsola(r, 'sem a pergunta antes de assinar'))
    assert.match(p.texto, /Assinar mesmo assim\?/)
    assert.match(p.texto, new RegExp('Número do processo: o documento está no processo ' + NUMERO_CERTO.replace(/[./]/g, '\\$&') + ', mas o texto diz ' + NUMERO_ERRADO.replace(/[./]/g, '\\$&')))
    assert.deepEqual(await pagina.evaluate(() => window.cliques), [], 'assinou antes de perguntar')
    await responder(pagina, 'Não, corrigir antes')
    await pagina.waitForTimeout(500)
    assert.equal(await perguntaAssinar(pagina), null, 'a pergunta não fechou')
    assert.deepEqual(await pagina.evaluate(() => window.cliques), [], '"Não, corrigir antes" assinou')
    // Ctrl+Shift+A: a mesma pergunta.
    await pagina.evaluate(() => document.querySelector('.ck-editor__editable').focus())
    await pagina.keyboard.press('Control+Shift+A')
    p = await esperarPergunta(pagina)
    assert.ok(p, comConsola(r, 'sem a pergunta no Ctrl+Shift+A'))
    assert.deepEqual(await pagina.evaluate(() => window.cliques), [], 'o atalho assinou antes de perguntar')
    await responder(pagina, 'Assinar mesmo assim')
    await pagina.waitForTimeout(500)
    assert.deepEqual(await pagina.evaluate(() => window.cliques), ['assinar'], '"Assinar mesmo assim" não seguiu para a assinatura do SEI')
    await pagina.close()
    // Com o número certo no texto, assina direto.
    pagina = await abrirEditor(r, CAPA_ERRADA, { trocar: t => t.split(NUMERO_ERRADO).join(NUMERO_CERTO) })
    await anotarAssinar(pagina)
    await clicarAssinar(pagina)
    await pagina.waitForTimeout(2500)
    assert.equal(await perguntaAssinar(pagina), null, 'perguntou com o número certo: ' + JSON.stringify(await perguntaAssinar(pagina)))
    assert.deepEqual(await pagina.evaluate(() => window.cliques), ['assinar'], comConsola(r, 'o número certo não assinou direto'))
  } finally { await r.fechar() }
})

// O texto do editor (a maior seção do Despacho salvo) trocado por um corpo escolhido; as outras seções ficam vazias.
function comCorpo (html) {
  return texto => texto.replace(/(window\.INFRA_EDITOR_CONFIG = )(\{[\s\S]*?\});<\/script>/, (tudo, a, json) => {
    const cfg = JSON.parse(json)
    const nomes = Object.keys(cfg.initialData)
    const maior = nomes.sort((x, y) => (cfg.initialData[y] || '').length - (cfg.initialData[x] || '').length)[0]
    for (const n of nomes) cfg.initialData[n] = n === maior ? html : (cfg.initialData[n] === null ? null : '')
    return a + JSON.stringify(cfg).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/<\//g, '<\\/') + ';</script>'
  })
}

test('T246 – Cargo da diretora-geral errado na PAL/REI/IFTO (no editor): "Assinar" pergunta "Assinar mesmo assim?" com o cargo; só a falta de itálico em "Campus" não pergunta', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { salvamentoAutomatico: false, conferirProcesso: false, conferirData: false, conferirCargo: true })
    // Cargo com a letra errada ("Diretora-geral"): pergunta.
    let pagina = await abrirEditor(r, DESPACHO, { unidade: 'PAL/REI/IFTO', trocar: comCorpo('<p>Maria Exemplo Souza</p><p>Diretora-geral do Campus Palmas</p>') })
    await anotarAssinar(pagina)
    await clicarAssinar(pagina)
    const p = await esperarPergunta(pagina)
    assert.ok(p, comConsola(r, 'sem a pergunta antes de assinar'))
    assert.match(p.texto, /Assinar mesmo assim\?/)
    assert.match(p.texto, /Diretora-geral do Campus Palmas|Diretora-Geral do Campus Palmas/, 'a pergunta cita o cargo: ' + p.texto)
    assert.deepEqual(await pagina.evaluate(() => window.cliques), [], 'assinou antes de perguntar')
    await responder(pagina, 'Não, corrigir antes')
    await pagina.waitForTimeout(500)
    assert.deepEqual(await pagina.evaluate(() => window.cliques), [], '"Não, corrigir antes" assinou')
    await pagina.close()
    // Cargo certo; só falta o itálico em "Campus" em outra parte do texto: assina direto.
    pagina = await abrirEditor(r, DESPACHO, { unidade: 'PAL/REI/IFTO', trocar: comCorpo('<p>O Campus Palmas informa.</p><p>Maria Exemplo Souza</p><p>Diretora-Geral do <i>Campus</i> Palmas</p>') })
    await anotarAssinar(pagina)
    await clicarAssinar(pagina)
    await pagina.waitForTimeout(2500)
    assert.equal(await perguntaAssinar(pagina), null, 'perguntou só por causa do itálico: ' + JSON.stringify(await perguntaAssinar(pagina)))
    assert.deepEqual(await pagina.evaluate(() => window.cliques), ['assinar'], comConsola(r, 'o cargo certo não assinou direto'))
  } finally { await r.fechar() }
})

// Itens da extensão (data-extensao-ifto) do editor: nome e texto.
const caixasDoEditor = pagina => pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto]')].map(h => ({ nome: h.dataset.extensaoIfto, texto: (h.shadowRoot || h).textContent.replace(/\s+/g, ' ') })))
const gravadas = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('configuracoes')).configuracoes)

test('T183 – "Todos os estilos" desligado e documento com estilo ★: aparece o aviso e "Ligar de novo" liga a opção e devolve os estilos com ★ à lista', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { salvamentoAutomatico: false, todosOsEstilos: false, conferirProcesso: false, conferirData: false, conferirCargo: false })
    const corpo = comCorpo('<p class="Item_nivel_2_Edital"><style>/* extensao-ifto: estilos extras: Item_nivel_2_Edital */.Item_nivel_2_Edital{margin-left:40px}</style>Paragrafo simples do teste de estilos</p>')
    const pagina = await abrirEditor(r, DESPACHO, { trocar: corpo })
    let aviso = null
    await esperar(pagina, async () => { aviso = (await caixasDoEditor(pagina)).find(c => /usa estilos da extensão/.test(c.texto)); return aviso }, 80)
    assert.ok(aviso, comConsola(r, await caixasDoEditor(pagina)))
    assert.match(aviso.texto, /Este documento usa estilos da extensão/)
    assert.equal((await gravadas(r)).todosOsEstilos, false, 'a opção deveria estar desligada')
    await pagina.evaluate(() => {
      const h = [...document.querySelectorAll('[data-extensao-ifto]')].find(x => /usa estilos da extensão/.test((x.shadowRoot || x).textContent))
      ;[...(h.shadowRoot || h).querySelectorAll('button')].find(b => /Ligar/.test(b.textContent)).click()
    })
    await esperar(pagina, async () => (await gravadas(r)).todosOsEstilos === true, 40)
    assert.equal((await gravadas(r)).todosOsEstilos, true, 'a opção não voltou a ficar ligada')
    await esperar(pagina, async () => (await caixasDoEditor(pagina)).some(c => /voltaram à lista/.test(c.texto)), 40)
    assert.ok((await caixasDoEditor(pagina)).some(c => /Opção ligada de novo: os estilos com ★ voltaram à lista/.test(c.texto)), comConsola(r, await caixasDoEditor(pagina)))
  } finally { await r.fechar() }
})

// ---------- Copiar e colar conteúdo entre janelas do editor (T198) ----------
const TEXTO_COPIADO = 'Texto copiado pelo teste automatico'
const secaoMaior = pagina => pagina.evaluate(() => { const e = window.infraEditor.editor; return e.model.document.getRootNames().sort((x, y) => e.getData({ rootName: y }).length - e.getData({ rootName: x }).length)[0] })
const textoDaSecao = (pagina, nome) => pagina.evaluate(n => window.infraEditor.editor.getData({ rootName: n }), nome)
const clicarNoBotao = (pagina, texto) => pagina.evaluate(texto => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === texto); if (!b) throw new Error('sem o botão ' + texto); b.click() }, texto)
const caixaDe = pagina => pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto]')].map(h => (h.shadowRoot || h).textContent.replace(/\s+/g, ' ')).join(' || '))
const esperarCaixa = async (pagina, padrao) => { let t = ''; await esperar(pagina, async () => { t = await caixaDe(pagina); return padrao.test(t) }, 60); return t }

test('T198 – Copiar e colar conteúdo entre janelas do editor: copia o texto mudado, pede confirmação ao colar, põe o texto com "Desfazer"; em outro documento avisa que o conteúdo é de outro documento', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { salvamentoAutomatico: false, copiarColarConteudo: true, conferirProcesso: false, conferirData: false, conferirCargo: false })
    let pagina = await abrirEditor(r, DESPACHO)
    pagina.on('dialog', d => d.accept())
    await esperar(pagina, async () => (await pagina.evaluate(() => [...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Copiar conteúdo'))), 60)
    const secao = await secaoMaior(pagina)
    const original = await textoDaSecao(pagina, secao)
    await pagina.evaluate(([n, t]) => window.infraEditor.editor.data.set({ [n]: `<p>${t}</p>` }), [secao, TEXTO_COPIADO])
    await clicarNoBotao(pagina, 'Copiar conteúdo')
    assert.match(await esperarCaixa(pagina, /Conteúdo copiado/), /Conteúdo copiado/, comConsola(r, await caixaDe(pagina)))
    await pagina.close()
    // Mesmo documento, outra janela: o texto de antes; colar põe o copiado.
    pagina = await abrirEditor(r, DESPACHO)
    pagina.on('dialog', d => d.accept())
    await esperar(pagina, async () => (await pagina.evaluate(() => [...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Colar conteúdo'))), 60)
    assert.ok(!(await textoDaSecao(pagina, secao)).includes(TEXTO_COPIADO), 'a janela nova já tinha o texto copiado')
    const dialogos = []
    pagina.removeAllListeners('dialog')
    pagina.on('dialog', d => { dialogos.push(d.message()); d.accept() })
    await clicarNoBotao(pagina, 'Colar conteúdo')
    await esperar(pagina, async () => (await textoDaSecao(pagina, secao)).includes(TEXTO_COPIADO), 60)
    assert.ok((await textoDaSecao(pagina, secao)).includes(TEXTO_COPIADO), comConsola(r, await caixaDe(pagina)))
    assert.ok(dialogos.some(m => /Trocar o texto desta janela pelo conteúdo copiado/.test(m)), 'sem o pedido de confirmação: ' + dialogos.join(' | '))
    assert.match(await esperarCaixa(pagina, /Desfazer/), /Desfazer/, 'sem o botão Desfazer')
    await pagina.evaluate(() => { for (const h of document.querySelectorAll('[data-extensao-ifto]')) { const b = [...(h.shadowRoot || h).querySelectorAll('button')].find(b => /^Desfazer/.test(b.textContent.trim())); if (b) { b.click(); return } } throw new Error('sem o botão Desfazer') })
    await esperar(pagina, async () => !(await textoDaSecao(pagina, secao)).includes(TEXTO_COPIADO), 60)
    assert.ok(!(await textoDaSecao(pagina, secao)).includes(TEXTO_COPIADO), 'o Desfazer não devolveu o texto de antes (' + original.length + ' caracteres)')
    await pagina.close()
    // Outro documento (outro número): o conteúdo copiado não serve.
    pagina = await abrirEditor(r, DESPACHO, { id: 3999999 })
    pagina.on('dialog', d => d.accept())
    await esperar(pagina, async () => (await pagina.evaluate(() => [...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Colar conteúdo'))), 60)
    await clicarNoBotao(pagina, 'Colar conteúdo')
    assert.match(await esperarCaixa(pagina, /outro documento/), /O conteúdo copiado é de outro documento/, comConsola(r, await caixaDe(pagina)))
  } finally { await r.fechar() }
})

// ---------- v0.56.4 (spec desfazer-refazer-correcao-automatica, etapa 2): Desfazer e Refazer de Colar conteúdo ----------
// O título "Tx…" ganha o número de cartão (Tnnn) na hora do merge.
const avisoDaColagem = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="avisos"]')
  const i = h && h.shadowRoot.querySelector('.aviso-item[data-nome="copia-manual"]')
  if (!i) return null
  return { estado: (i.querySelector('.estado') || {}).textContent, botoes: [...i.querySelectorAll('button.principal, button.secundario')].filter(b => b.checkVisibility()).map(b => b.textContent), cinza: Boolean(i.querySelector('.principal.neutro')), resolvido: Boolean(i.dataset.resolvido) }
})
const esperarColagem = async (pagina, frase) => { await esperar(pagina, async () => (await avisoDaColagem(pagina))?.estado === frase, 100); return avisoDaColagem(pagina) }
const clicarNaColagem = (pagina, texto) => pagina.evaluate(texto => { const b = [...document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelectorAll('.aviso-item[data-nome="copia-manual"] button')].find(x => x.textContent === texto); b.click() }, texto)

test('T648 – Colar conteúdo: Desfazer e Refazer com a mesma colagem; o que foi escrito depois pede confirmação', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { salvamentoAutomatico: false, copiarColarConteudo: true, conferirProcesso: false, conferirData: false, conferirCargo: false })
    let pagina = await abrirEditor(r, DESPACHO)
    await esperar(pagina, async () => (await pagina.evaluate(() => [...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Copiar conteúdo'))), 60)
    const secao = await secaoMaior(pagina)
    await pagina.evaluate(([n, t]) => window.infraEditor.editor.data.set({ [n]: `<p>${t}</p>` }), [secao, TEXTO_COPIADO])
    await clicarNoBotao(pagina, 'Copiar conteúdo')
    await esperarCaixa(pagina, /Conteúdo copiado/)
    await pagina.close()
    pagina = await abrirEditor(r, DESPACHO)
    const dialogos = { modo: 'aceitar', mensagens: [] }
    pagina.on('dialog', d => { dialogos.mensagens.push(d.message()); return dialogos.modo === 'recusar' ? d.dismiss() : d.accept() })
    await esperar(pagina, async () => (await pagina.evaluate(() => [...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Colar conteúdo'))), 60)
    const temColado = async () => (await textoDaSecao(pagina, secao)).includes(TEXTO_COPIADO)
    const digitar = frase => pagina.evaluate(([n, t]) => { const e = window.infraEditor.editor; const raiz = e.model.document.getRoot(n); e.model.change(w => { const p = w.createElement('paragraph'); w.insertText(t, p); w.insert(p, raiz, 'end') }) }, [secao, frase])
    await clicarNoBotao(pagina, 'Colar conteúdo')
    let a = await esperarColagem(pagina, '✓ Conteúdo colado.')
    assert.deepEqual({ botoes: a.botoes, cinza: a.cinza, resolvido: a.resolvido }, { botoes: ['Desfazer'], cinza: true, resolvido: true }, comConsola(r, a))
    assert.equal(await temColado(), true)
    dialogos.mensagens.length = 0 // a primeira pergunta é a de colar
    // Desfazer sem ter escrito: não pergunta.
    await clicarNaColagem(pagina, 'Desfazer')
    a = await esperarColagem(pagina, 'Colagem desfeita.')
    assert.deepEqual({ botoes: a.botoes, cinza: a.cinza, resolvido: a.resolvido }, { botoes: ['Refazer'], cinza: false, resolvido: true }, comConsola(r, a))
    assert.equal(await temColado(), false)
    assert.deepEqual(dialogos.mensagens, [])
    // Refazer sem ter escrito: não pergunta; cola o mesmo conteúdo.
    await clicarNaColagem(pagina, 'Refazer')
    await esperarColagem(pagina, '✓ Conteúdo colado.')
    assert.equal(await temColado(), true)
    assert.deepEqual(dialogos.mensagens, [])
    // D10: escreveu depois de colar: Desfazer pergunta; "não" não muda nada.
    await digitar('Escrito depois de colar.')
    dialogos.modo = 'recusar'
    await clicarNaColagem(pagina, 'Desfazer')
    await esperar(pagina, async () => dialogos.mensagens.length > 0, 40)
    await pagina.waitForTimeout(500)
    assert.equal(dialogos.mensagens[0], 'O que você escreveu depois de colar sai do editor. Desfazer mesmo assim?')
    assert.equal(await temColado(), true)
    assert.equal((await avisoDaColagem(pagina)).estado, '✓ Conteúdo colado.')
    dialogos.modo = 'aceitar'
    await clicarNaColagem(pagina, 'Desfazer')
    await esperarColagem(pagina, 'Colagem desfeita.')
    assert.equal(await temColado(), false)
    // D9: escreveu depois de desfazer: Refazer pergunta.
    await digitar('Escrito depois de desfazer.')
    dialogos.mensagens.length = 0
    dialogos.modo = 'recusar'
    await clicarNaColagem(pagina, 'Refazer')
    await esperar(pagina, async () => dialogos.mensagens.length > 0, 40)
    await pagina.waitForTimeout(500)
    assert.equal(dialogos.mensagens[0], 'O que você escreveu depois de desfazer sai do editor. Refazer mesmo assim?')
    assert.equal(await temColado(), false)
    dialogos.modo = 'aceitar'
    await clicarNaColagem(pagina, 'Refazer')
    await esperarColagem(pagina, '✓ Conteúdo colado.')
    assert.equal(await temColado(), true)
    // Fechar o aviso o tira de vez (passageiro), com o Desfazer.
    await pagina.evaluate(() => document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelector('.aviso-item[data-nome="copia-manual"] .fechar').click())
    assert.equal(await avisoDaColagem(pagina), null)
  } finally { await r.fechar() }
})
