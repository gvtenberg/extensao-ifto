// Spec testes-no-navegador (etapa 4, grupo A, parte 5): Folha de Encaminhamento escrita no editor (T391, parte do editor). O Salvar é de um SEI falso.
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

const regrasFolha = require('../../comum/folha-encaminhamento.js')
const FOLHA_EDITOR = 'paginas-sei/SEI_IFTO - 3412522 - Folha de Encaminhamento.html'
const NOTA = { numero: '2026000001800', empresa: 'EMPRESA TESTE LTDA', cnpj: '00.000.000/0001-00', emissao: '26/11/2026', seiNota: { id: '3400001', numero: '3400001' }, ateste: { id: '3400002', numero: '3400002' }, sicaf: { id: '3400003', numero: '3400003' }, consulta: { id: '3400004', numero: '3400004' }, empenho: '2026NE000195', empenhoSei: { id: '3400005', numero: '3400005' } }
const guardarTarefa = (tarefa) => r.fundo.evaluate(t => chrome.storage.local.set({ folhaPendente: t }), tarefa)
const tabela = html => (html.match(/<table[\s\S]*?<\/table>/) || [''])[0]

test('T391 – Folha aberta no editor: a extensão escreve a tabela com uma linha por nota (links do SEI), a data de hoje, sem salvar; Ctrl+Z desfaz', { skip: faltam(FOLHA_EDITOR), todo: 'a data "Palmas, … de …" da Folha salva (3412522) fica numa seção diferente da tabela (txaEditor_1457 x 1462) e continua a antiga; o resto da tabela passa' }, async () => {
  // A cópia que o SEI abre depois de duplicar é aqui a Folha salva; a tarefa é a que o botão "Criar Folha" guarda.
  await guardarTarefa(regrasFolha.criarTarefa({ idProcesso: '3669881', modelo: null, notas: [NOTA], tipoConsulta: 'simples' }))
  const p = await abrirEditor(FOLHA_EDITOR, '3412522', { esperarAvisos: false })
  try {
    assert.ok(await esperarAviso(p, 'folha-encaminhamento'), comConsola(r, await avisos(p)))
    const aviso = (await avisos(p)).find(a => a.nome === 'folha-encaminhamento')
    assert.match(aviso.texto, /Folha preenchida pela extensão \(1 nota\)/)
    const secoes = await conteudo(p)
    const html = todo(secoes)
    const folha = regrasFolha.lerFolha(Object.values(secoes).find(h => regrasFolha.lerFolha(h) && /EMPRESA TESTE/.test(h)) || '')
    assert.ok(folha && folha.linhas.length === 1, 'a tabela não tem uma linha só: ' + comConsola(r, tabela(html).slice(0, 300)))
    const linha = tabela(html)
    assert.match(linha, /<strong>EMPRESA TESTE LTDA<\/strong>|<b>EMPRESA TESTE LTDA<\/b>/, 'empresa sem negrito')
    assert.match(semTags(linha), /Executado:\s*26\/11\/2026/)
    assert.match(semTags(linha), /2026-1800/, 'a nota longa não virou 2026-1800')
    for (const sei of ['3400001', '3400002', '3400003', '3400004', '3400005']) assert.ok(linha.includes(sei), 'sem o número SEI ' + sei)
    assert.ok((linha.match(/<a\b[^>]*class="ancora_sei"/g) || []).length >= 5, 'os números do SEI não são links do SEI (ancora_sei)')
    assert.match(semTags(html), /Assunto: Encaminhamento de/, 'o Assunto da Folha antiga mudou')
    assert.strictEqual(r.salvosEditor.length, 0, 'a extensão salvou')
    // Ctrl+Z (pode ser mais de um passo): a tabela antiga volta.
    for (let i = 0; i < 6 && /EMPRESA TESTE/.test(todo(await conteudo(p))); i++) await p.evaluate(() => infraEditor.editor.execute('undo'))
    assert.ok(!/EMPRESA TESTE/.test(todo(await conteudo(p))), 'Ctrl+Z não desfez')
    // A data fica por último: na Folha salva ela está noutra seção que a da tabela e não muda (veja o todo).
    const hojeTexto = regrasFolha.linhaDaData(new Date())
    assert.ok(semTags(html).includes(hojeTexto), 'a data de hoje não está na Folha: ' + hojeTexto)
  } finally { await p.close() }
})
