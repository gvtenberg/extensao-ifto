// Spec testes-no-navegador (etapa 4, grupo A, parte 2): editor do SEI com a extensão: numeração do edital ao digitar, timbre/cabeçalho
// (corrigir, guardar como padrão da unidade) e restaurar a cópia. O Salvar é de um SEI falso.
/* global infraEditor, CustomEvent, chrome, getComputedStyle, window */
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
    // Os arquivos do CKEditor são os mesmos em qualquer página salva (mesma versão do SEI): sempre os do Despacho.
    const pasta = path.join(SALVOS, PASTA_EDITOR)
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
  await r.fundo.evaluate(u => chrome.storage.local.set({ unidadesSei: { 110000225: u } }), 'CGOC/DAP/PAL/REI/IFTO') // a unidade da página salva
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

const MINUTA = 'paginas-sei/SEI_IFTO - 3384558 - Minuta de Edital.html' // itens "10.10."
const UNIDADE = 'CGOC/DAP/PAL/REI/IFTO'
const unidadesGuardadas = async () => ((await r.fundo.evaluate(() => chrome.storage.local.get('configuracoes'))).configuracoes || {}).unidades || []
const desfazer = pagina => pagina.evaluate(() => infraEditor.editor.execute('undo'))
const botoesDe = a => (a ? a.botoes : [])

test('T124 – Edital: itens longos ("10.10.") feitos depois de abrir trazem o aviso sozinhos; depois de corrigir, o aviso passa a "corrigidos"', { skip: faltam(MINUTA) }, async () => {
  const p = await abrirEditor(MINUTA, '3384558')
  try {
    // Edital sem o aviso: corrige os itens que já estavam quebrados.
    assert.ok(await esperarAviso(p, 'numeracao-edital'), comConsola(r, await avisos(p)))
    await clicarAviso(p, 'numeracao-edital', 'Corrigir')
    await esperar(p, async () => /corrigidos/.test(((await avisos(p)).find(a => a.nome === 'numeracao-edital') || {}).texto || ''), 60)
    await p.waitForTimeout(2500)
    assert.equal(await p.evaluate(() => window.ExtensaoIFTO.editorNumeracao.procurar().quebrados), 0)
    // Mudança no texto (como a pessoa digitando): os itens voltam a ficar quebrados e o aviso volta sozinho, com o botão.
    for (let i = 0; i < 4 && !(await p.evaluate(() => window.ExtensaoIFTO.editorNumeracao.procurar().quebrados)); i++) await desfazer(p)
    await esperar(p, async () => botoesDe((await avisos(p)).find(a => a.nome === 'numeracao-edital')).some(b => /^Corrigir/.test(b)), 60)
    const aviso = (await avisos(p)).find(a => a.nome === 'numeracao-edital')
    assert.ok(aviso && /^\d+ itens numerados/.test(aviso.texto) && botoesDe(aviso).some(b => /^Corrigir/.test(b)), comConsola(r, await avisos(p)))
    // Corrigir de novo: o aviso fica resolvido e nenhum item quebrado resta.
    await clicarAviso(p, 'numeracao-edital', 'Corrigir')
    await esperar(p, async () => /corrigidos/.test(((await avisos(p)).find(a => a.nome === 'numeracao-edital') || {}).texto || ''), 60)
    assert.equal(await p.evaluate(() => window.ExtensaoIFTO.editorNumeracao.procurar().quebrados), 0)
  } finally { await p.close() }
})

// ---------- Timbre / cabeçalho ----------

// Texto de cada seção do editor e o desfazer do editor (Ctrl+Z).
const cabecalhoDe = async pagina => { const c = await conteudo(pagina); const nome = Object.keys(c).find(n => /Minist(é|&eacute;)rio da Educa/.test(c[n])); return { nome, html: c[nome] } }
const imgsDe = html => (html.match(/<img/g) || []).length

test('T656 – Corrigir cabeçalho: Desfazer devolve o cabeçalho de antes e Refazer corrige de novo', { skip: faltam(OFICIO) }, async () => {
  await configurar(r, { unidades: [{ sigla: UNIDADE, linhas: ['Gabinete Teste da Unidade'] }] })
  const p = await abrirEditor(OFICIO, '3412517')
  try {
    await esperarAviso(p, 'conferir-cabecalho')
    const antes = (await cabecalhoDe(p)).html
    const pronto = async botao => esperar(p, async () => (((await avisos(p)).find(a => a.nome === 'conferir-cabecalho') || {}).botoes || []).includes(botao), 60)
    await clicarAviso(p, 'conferir-cabecalho', 'Corrigir cabeçalho')
    await pronto('Desfazer')
    const feito = (await cabecalhoDe(p)).html
    assert.ok(feito !== antes, 'Corrigir não mudou o cabeçalho')
    await clicarAviso(p, 'conferir-cabecalho', 'Desfazer')
    await pronto('Refazer')
    const volta = semTags((await cabecalhoDe(p)).html)
    assert.equal(volta, semTags(antes), 'Desfazer não devolveu o cabeçalho de antes: [' + volta + '] contra [' + semTags(antes) + ']')
    await clicarAviso(p, 'conferir-cabecalho', 'Refazer')
    await pronto('Desfazer')
    assert.equal(semTags((await cabecalhoDe(p)).html), semTags(feito), 'Refazer não corrigiu de novo')
  } finally { await p.close() }
})

test('T141 – Corrigir cabeçalho: o brasão fica; entram "Campus Palmas" e as linhas do setor cadastradas (e "Reitoria" fica); Ctrl+Z desfaz antes de salvar', { skip: faltam(OFICIO) }, async () => {
  await configurar(r, { unidades: [{ sigla: UNIDADE, linhas: ['Gabinete Teste da Unidade'] }] })
  const p = await abrirEditor(OFICIO, '3412517')
  try {
    const aviso = await esperarAviso(p, 'conferir-cabecalho')
    assert.ok(aviso && botoesDe(aviso).includes('Corrigir cabeçalho'), comConsola(r, await avisos(p)))
    const antes = await cabecalhoDe(p)
    assert.ok(!/Campus Palmas/.test(antes.html) && /Reitoria/.test(antes.html) && imgsDe(antes.html) >= 1, 'o cabeçalho de partida não é o esperado')
    await clicarAviso(p, 'conferir-cabecalho', 'Corrigir cabeçalho')
    await esperar(p, async () => /Cabeçalho corrigido/.test(((await avisos(p)).find(a => a.nome === 'conferir-cabecalho') || {}).texto || ''), 60)
    const depois = await cabecalhoDe(p)
    const texto = semTags(depois.html)
    assert.ok(/Minist.rio da Educa..o/.test(texto) && /Campus Palmas/.test(texto) && /Gabinete Teste da Unidade/.test(texto) && /Reitoria/.test(texto), comConsola(r, texto))
    assert.ok(texto.indexOf('Campus Palmas') < texto.indexOf('Gabinete Teste da Unidade'), 'as linhas do setor vêm depois de "Campus Palmas"')
    assert.equal(imgsDe(depois.html), imgsDe(antes.html), 'o brasão não ficou')
    // Ctrl+Z desfaz antes de salvar (pode precisar de mais de um passo: outras mudanças automáticas vieram antes).
    for (let i = 0; i < 5 && /Gabinete Teste da Unidade/.test((await cabecalhoDe(p)).html); i++) await desfazer(p)
    assert.ok(!/Gabinete Teste da Unidade/.test((await cabecalhoDe(p)).html), 'Ctrl+Z não desfez a correção')
    assert.strictEqual(r.salvosEditor.length, 0, 'algo foi salvo sem o clique')
  } finally { await p.close() }
})

test('T143 – Guardar este cabeçalho como padrão da unidade: a janela mostra as linhas do setor e, ao confirmar, elas ficam em Minhas unidades', { skip: faltam(NOTIFICACAO) }, async () => {
  const p = await abrirEditor(NOTIFICACAO, '3412518')
  try {
    assert.ok(await esperarAviso(p, 'guardar-unidade'), comConsola(r, await avisos(p)))
    assert.equal((await unidadesGuardadas()).length, 0, 'a unidade já tinha dados')
    await clicarAviso(p, 'guardar-unidade', 'Guardar')
    await esperar(p, async () => (await unidadesGuardadas()).length > 0, 40)
    assert.ok(r.dialogos.length, 'sem a janela de confirmação. ' + comConsola(r, ''))
    for (const linha of ['Diretoria de Administração e Planejamento', 'Gerência de Aquisições e Contratos', 'Coordenação de Gestão Orçamentária e Contratos']) assert.ok(r.dialogos[0].includes(linha), 'a janela não mostra: ' + linha + ' | ' + r.dialogos[0])
    const u = (await unidadesGuardadas()).find(x => x.sigla === UNIDADE)
    assert.ok(u && ['Diretoria de Administração e Planejamento', 'Gerência de Aquisições e Contratos', 'Coordenação de Gestão Orçamentária e Contratos'].every(l => (u.linhas || []).includes(l)), JSON.stringify(await unidadesGuardadas()))
  } finally { await p.close() }
})

test('T296 – Cabeçalho corrigido não pede para guardar de novo; cabeçalho feito à mão igual ao guardado: a extensão diz que já é o padrão', { skip: faltam(OFICIO, NOTIFICACAO) }, async () => {
  await configurar(r, { unidades: [{ sigla: UNIDADE, linhas: ['Diretoria Guardada Antes'] }] })
  let p = await abrirEditor(OFICIO, '3412517')
  try {
    const a = await esperarAviso(p, 'conferir-cabecalho')
    assert.ok(a && botoesDe(a).some(b => /^Guardar este cabeçalho como padrão/.test(b)) && botoesDe(a).includes('Corrigir cabeçalho'), comConsola(r, await avisos(p)))
    await clicarAviso(p, 'conferir-cabecalho', 'Corrigir cabeçalho')
    await esperar(p, async () => /Cabeçalho corrigido/.test(((await avisos(p)).find(x => x.nome === 'conferir-cabecalho') || {}).texto || ''), 60)
    assert.ok(!botoesDe((await avisos(p)).find(x => x.nome === 'conferir-cabecalho')).some(b => /^Guardar este cabeçalho/.test(b)), comConsola(r, await avisos(p)))
  } finally { await p.close() }
  // Outro documento: a pessoa muda o cabeçalho à mão para ficar igual ao guardado e clica em "Guardar este cabeçalho…".
  p = await abrirEditor(NOTIFICACAO, '3412518')
  try {
    const a = await esperarAviso(p, 'conferir-cabecalho')
    assert.ok(a && botoesDe(a).some(b => /^Guardar este cabeçalho como padrão/.test(b)), comConsola(r, await avisos(p)))
    await p.evaluate(() => {
      const ed = infraEditor.editor
      const paragrafos = []
      for (const raiz of ed.model.document.getRoots()) for (const { item } of ed.model.createRangeIn(raiz)) if (item.is('element', 'paragraph')) paragrafos.push(item)
      const texto = pr => [...pr.getChildren()].map(c => c.data || '').join('')
      ed.model.change(w => {
        for (const pr of paragrafos) {
          const t = texto(pr)
          if (/^Diretoria de Administra/.test(t)) { w.remove(w.createRangeIn(pr)); w.insertText('Diretoria Guardada Antes', pr, 0) } else if (/^(Ger.ncia de Aquisi|Coordena..o de Gest.o Or)/.test(t)) w.remove(pr)
        }
      })
    })
    await clicarAviso(p, 'conferir-cabecalho', 'Guardar este cabeçalho')
    await esperar(p, async () => /já é o padrão/.test(((await avisos(p)).find(x => x.nome === 'conferir-cabecalho') || {}).texto || ''), 40)
    const depois = (await avisos(p)).find(x => x.nome === 'conferir-cabecalho')
    assert.ok(depois && /já é o padrão da unidade/.test(depois.texto), comConsola(r, depois))
    assert.strictEqual(r.dialogos.length, 0, 'abriu a janela de confirmação: ' + r.dialogos[0])
    assert.deepEqual((await unidadesGuardadas()).find(x => x.sigla === UNIDADE).linhas, ['Diretoria Guardada Antes'])
  } finally { await p.close() }
})

for (const ordem of [['conferir-cabecalho', 'linhas-em-branco'], ['linhas-em-branco', 'conferir-cabecalho']]) {
  test(`T658 – cabeçalho e linha em branco perto de quem assina: cada Desfazer e Refazer funciona (${ordem[0] === 'conferir-cabecalho' ? 'cabeçalho' : 'linha'} primeiro)`, { skip: faltam(OFICIO) }, async () => {
    await configurar(r, { unidades: [{ sigla: UNIDADE, linhas: ['Gabinete Teste da Unidade'] }] })
    const p = await abrirEditor(OFICIO, '3412517')
    try {
      await esperarAviso(p, 'conferir-cabecalho')
      await esperarAviso(p, 'linhas-em-branco')
      await p.waitForTimeout(1500)
      const passo = async (nome, botao, espera) => {
        await clicarAviso(p, nome, botao)
        await esperar(p, async () => (((await avisos(p)).find(a => a.nome === nome) || {}).botoes || []).includes(espera), 60)
        assert.ok(!/Não consegui/.test(((await avisos(p)).find(a => a.nome === nome) || {}).texto || ''), nome + ' ' + botao)
      }
      const [a, b] = ordem
      const inicio = nome => nome === 'conferir-cabecalho' ? 'Corrigir cabeçalho' : 'Adicionar'
      await passo(a, inicio(a), 'Desfazer')
      await passo(b, inicio(b), 'Desfazer')
      await passo(a, 'Desfazer', 'Refazer')
      await passo(b, 'Desfazer', 'Refazer')
      await passo(a, 'Refazer', 'Desfazer')
      await passo(b, 'Refazer', 'Desfazer')
      await passo(b, 'Desfazer', 'Refazer')
      await passo(a, 'Desfazer', 'Refazer')
    } finally { await p.close() }
  })
}
