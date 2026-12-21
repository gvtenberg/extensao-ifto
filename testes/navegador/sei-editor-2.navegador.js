// Spec testes-no-navegador, etapa 4 (parte 2): editor do SEI (CKEditor 5 de verdade, da página salva) com a
// extensão: salvamento automático, avisos do documento (espaço, itálico, data), janela de avisos e ícone.
/* global infraEditor, CustomEvent, chrome, getComputedStyle */
const { test, before, after } = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, configurar, faltam, SALVOS, SEI, comConsola, esperar, hoje, cicloDeCorrigir, exigirCiclo } = require('./ajudantes.js')

const DESPACHO = 'paginas-sei/Despacho-3392797-editor.html' // Despacho não assinado (unidade CGOC), data 19/11/2026
const ID_DESPACHO = '3671153'

let r
before(async () => { r = await abrirNavegador() })
after(async () => { if (r) await r.fechar() })

// Abre a página salva do editor como acao=editor_montar. A página salva já tem o editor montado (barra, seções) e
// os scripts do CKEditor duas vezes (as tags salvas e o carregador do SEI): tiramos o editor montado e as tags,
// deixamos só as seções vazias (#txaEditor_N) e o carregador do SEI busca os scripts salvos em <nome>_files/.
// Assim o CKEditor monta de verdade, com o texto de INFRA_EDITOR_CONFIG.initialData.
const rotasPostas = new Set()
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
async function abrirEditor (rel, idDocumento, { esperarAvisos = true } = {}) {
  if (!rotasPostas.has(rel)) {
    rotasPostas.add(rel)
    const pasta = path.join(SALVOS, rel.replace(/\.html?$/i, '_files'))
    const lista = fs.readdirSync(pasta)
    await r.contexto.route(u => u.searchParams.get('salvo') === rel, rota => {
      let h = comTextoGuardado(fs.readFileSync(path.join(SALVOS, rel), 'latin1'), new URL(rota.request().url()).searchParams.get('id_documento'))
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
const janelaAvisos = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="avisos"]')
  if (!h || !h.isConnected) return null
  const s = h.shadowRoot
  const icone = s.querySelector('.icone')
  return { visivel: getComputedStyle(h).display !== 'none', caixa: !s.querySelector('.caixa').hidden, icone: !icone.hidden, numero: (icone.querySelector('.numero') || {}).textContent || '' }
})
// Clica num botão da janela de avisos: no aviso "nome" (texto do botão começa com "inicio"), ou num seletor do shadow.
const clicarAviso = (pagina, nome, inicio) => pagina.evaluate(({ nome, inicio }) => {
  const s = document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot
  const item = [...s.querySelectorAll('.aviso-item')].find(i => i.dataset.nome === nome)
  const b = [...item.querySelectorAll('button')].find(x => x.textContent.trim().startsWith(inicio))
  b.click()
}, { nome, inicio })
const clicarNaJanela = (pagina, seletor) => pagina.evaluate(s => document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelector(s).click(), seletor)

// Texto das seções editáveis do editor (HTML de getData), por nome da seção.
const conteudo = pagina => pagina.evaluate(() => {
  const ed = infraEditor.editor
  const saida = {}
  for (const raiz of ed.model.document.getRoots()) if (raiz.rootName !== '$graveyard') saida[raiz.rootName] = ed.getData({ rootName: raiz.rootName })
  return saida
})
const textoTodo = async pagina => Object.values(await conteudo(pagina)).join('\n')
// Escreve uma frase no fim da maior seção editável (como a pessoa digitando).
const escrever = (pagina, frase, nome) => pagina.evaluate(({ frase, nome }) => {
  const ed = infraEditor.editor
  const raizes = ed.model.document.getRoots().filter(x => x.rootName !== '$graveyard' && !x.getAttribute('somenteLeitura'))
  const raiz = nome ? ed.model.document.getRoot(nome) : raizes.sort((a, b) => b.childCount - a.childCount)[0]
  ed.model.change(w => { const p = w.createElement('paragraph'); w.insertText(frase, p); w.insert(p, raiz, 'end') })
}, { frase, nome })

// ---------- Avisos do documento ----------

test('T654 – itálico de "Campus": Colocar, Desfazer e Refazer; o texto do editor confere a cada passo', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'conferir-italico'), 40)
    exigirCiclo(await cicloDeCorrigir(p, 'conferir-italico'), await avisos(p))
  } finally { await p.close() }
})

test('T247 T269 T270 – itálico de "Campus", janela de avisos vira ícone com número e o × do ícone', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'conferir-italico'), 40)
    const lista = await avisos(p)
    const italico = lista.find(a => a.nome === 'conferir-italico')
    assert.ok(italico && /sem itálico em 1 lugar/.test(italico.texto), comConsola(r, lista))
    // T247: o botão põe itálico em todos; Ctrl+Z (desfazer do editor) volta.
    await clicarAviso(p, 'conferir-italico', 'Colocar')
    await esperar(p, async () => /<i>Campus<\/i>|<em>Campus/.test(await textoTodo(p)), 30)
    assert.ok(/<i>Campus<\/i>|<em>Campus/.test(await textoTodo(p)), comConsola(r, await avisos(p)))
    await p.evaluate(() => infraEditor.editor.execute('undo'))
    assert.ok(!/<i>Campus<\/i>|<em>Campus/.test(await textoTodo(p)), 'Ctrl+Z não desfez o itálico')
    // T269: o × da janela a fecha e fica o ícone com o número do que há a corrigir; o clique no ícone abre a janela.
    const abertos = (await avisos(p)).length
    await clicarNaJanela(p, '.topo .fechar')
    let j = await janelaAvisos(p)
    assert.ok(j && !j.caixa && j.icone && Number(j.numero) > 0 && Number(j.numero) <= abertos, comConsola(r, j))
    await clicarNaJanela(p, '.icone .abrir')
    j = await janelaAvisos(p)
    assert.ok(j.caixa && !j.icone, comConsola(r, j))
    // T269: fechar um aviso só mostra "Mostrar 1 fechado"; o clique traz de volta.
    await p.evaluate(() => document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelector('.aviso-item .botoes-item .fechar').click())
    const reabrir = await p.evaluate(() => document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelector('.reabrir').textContent)
    assert.strictEqual(reabrir, 'Mostrar 1 fechado')
    await clicarNaJanela(p, '.reabrir')
    assert.ok((await avisos(p)).every(a => !a.fechado))
    // T270: o × do ícone tira o ícone sem abrir a janela.
    await clicarNaJanela(p, '.topo .fechar')
    await clicarNaJanela(p, '.icone .fechar')
    j = await janelaAvisos(p)
    assert.ok(j && !j.visivel && !j.caixa, comConsola(r, j))
  } finally { await p.close() }
})

test('T270 – ícone sem número quando só há o aviso do espaço ("Desfazer")', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'espacamento'), 40)
    // Fecha cada aviso que pede correção; fica só o do espaço (informação com "Desfazer").
    await p.evaluate(() => { for (const i of document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelectorAll('.aviso-item')) if (i.dataset.nome !== 'espacamento') i.remove() })
    await clicarNaJanela(p, '.topo .fechar')
    const j = await janelaAvisos(p)
    assert.ok(j.icone && j.numero === '', comConsola(r, j))
    await clicarNaJanela(p, '.icone .abrir')
    const lista = await avisos(p)
    assert.ok(lista.some(a => a.nome === 'espacamento' && a.botoes.some(b => /^Desfazer/.test(b))), comConsola(r, lista))
  } finally { await p.close() }
})

test('T184 T222 T250 – espaço automático entre as partes e linhas em branco perto de quem assina só com o clique', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'espacamento') && (await avisos(p)).some(a => a.nome === 'linhas-em-branco'), 40)
    const lista = await avisos(p)
    const espaco = lista.find(a => a.nome === 'espacamento')
    // T184/T222: espaço depois do timbre (antes do número), depois do Assunto (antes do destinatário) e em volta da assinatura.
    assert.ok(espaco && /DESPACHO Nº/.test(espaco.texto) && /Ao Senhor/.test(espaco.texto) && /NOME DO SERVIDOR/.test(espaco.texto), comConsola(r, lista))
    const bloco = await textoTodo(p)
    assert.ok(/extensao-ifto: espacamento/.test(bloco), 'bloco do espaço não está no editor')
    // T250: os dois lugares aparecem no aviso e nada muda antes do clique.
    const linhas = lista.find(a => a.nome === 'linhas-em-branco')
    assert.ok(/NOME DO SERVIDOR/.test(linhas.texto) && /Cargo\/função/.test(linhas.texto), comConsola(r, linhas))
    const antes = (await textoTodo(p)).match(/<p[^>]*>&nbsp;<\/p>/g)?.length || 0
    await clicarAviso(p, 'linhas-em-branco', 'Adicionar')
    await esperar(p, async () => /adicionada/.test((await avisos(p)).find(a => a.nome === 'linhas-em-branco').texto), 40)
    const depois = (await textoTodo(p)).match(/<p[^>]*>&nbsp;<\/p>/g)?.length || 0
    assert.strictEqual(depois, antes + 2, comConsola(r, await avisos(p)))
    // v0.57.1: "Desfazer" tira as linhas e "Refazer" põe de volta.
    const linhasVazias = async () => (await textoTodo(p)).match(/<p[^>]*>&nbsp;<\/p>/g)?.length || 0
    await clicarAviso(p, 'linhas-em-branco', 'Desfazer')
    await esperar(p, async () => (await linhasVazias()) === antes, 40)
    await clicarAviso(p, 'linhas-em-branco', 'Refazer')
    await esperar(p, async () => (await linhasVazias()) === antes + 2, 40)
    assert.strictEqual(r.pedidos.filter(x => x.metodo === 'POST').length, 0, 'algo foi enviado ao SEI')
  } finally { await p.close() }
})

test('T228 – "Corrigir data" troca só a data do fim pela de hoje', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'data-documento'), 40)
    const aviso = (await avisos(p)).find(a => a.nome === 'data-documento')
    assert.ok(aviso && /19 de novembro de 2026/.test(aviso.texto), comConsola(r, await avisos(p)))
    const antes = await textoTodo(p)
    await clicarAviso(p, 'data-documento', 'Corrigir')
    const [d, m, a] = hoje().split('/')
    const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
    const nova = `${d} de ${meses[m - 1]} de ${a}`
    await esperar(p, async () => /Data corrigida|Não consegui/.test((await avisos(p)).find(a => a.nome === 'data-documento').texto), 40)
    const fim = (await avisos(p)).find(a => a.nome === 'data-documento')
    const depois = await textoTodo(p)
    assert.ok(depois.includes('Palmas, ' + nova), comConsola(r, fim.texto))
    // Só a data do fim muda: o resto do texto continua igual (sem contar as marcas internas data-c do SEI).
    const limpo = t => t.replace(/ data-c="\d+"/g, '')
    assert.ok(limpo(depois.replace(nova, '19 de novembro de 2026')) === limpo(antes), 'outro trecho do texto mudou')
  } finally { await p.close() }
})

// ---------- Salvamento automático ----------

// Texto ao lado do botão Salvar (curto) e a frase inteira (title, ao passar o mouse).
const indicador = pagina => pagina.evaluate(() => {
  const t = document.querySelector('[data-extensao-ifto="copia"] > span')
  return t ? { texto: t.textContent, frase: t.title, junto: Boolean(t.closest('[data-extensao-ifto="copia"]').previousElementSibling?.matches('button.salvar__buttonview')) } : null
})
// O relógio da cópia é de 30 s; o mesmo guardar roda quando o SEI começa a salvar (evento do editor-salvamento.js).
// O teste manda esse evento para não esperar 30 s.
const guardarAgora = pagina => pagina.evaluate(() => document.dispatchEvent(new CustomEvent('extensao-ifto-salvando')))
const botaoSalvar = pagina => pagina.evaluate(() => [...document.querySelectorAll('button.salvar__buttonview')].map(b => ({ ligado: !b.classList.contains('ck-disabled') })))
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
const FRASE = 'Frase escrita pelo teste do salvamento automático.'

test('T192 T208 T211 T193 T209 T194 – cópia neste computador, restaurar, Salvar ligado e desfazer', { skip: faltam(DESPACHO) }, async () => {
  await configurar(r, { salvamentoAutomatico: true })
  let p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => /ligado/.test((await indicador(p))?.texto || ''), 60)
    await escrever(p, FRASE)
    await guardarAgora(p)
    await esperar(p, async () => /^Salvo neste/.test((await indicador(p))?.texto || ''), 40)
    const ind = await indicador(p)
    // T192/T208/T211: texto curto ao lado do Salvar, com a hora; a frase inteira no title.
    assert.ok(ind && /^Salvo neste computador hoje às \d/.test(ind.texto) && ind.frase === ind.texto && ind.junto, comConsola(r, ind))
    assert.ok(!/não respondeu/.test(ind.frase))
    // T525: o salvamento automático escreve a linha de diagnóstico (só número de seções, nunca o texto).
    assert.ok(r.consola.some(l => /^Extensão IFTO: salvamento automático: cópia guardada neste computador: \d+ seção/.test(l)), comConsola(r, 'sem a linha do salvamento automático'))
    assert.ok(!r.consola.some(l => l.includes(FRASE)), 'o texto do documento apareceu no console')
  } finally { await p.close() }
  // T193: aberto de novo, o aviso mostra a hora e restaurar traz a frase de volta, conferida.
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'salvamento-automatico'), 60)
    let aviso = (await avisos(p)).find(a => a.nome === 'salvamento-automatico')
    assert.ok(aviso && /hoje às \d/.test(aviso.texto) && aviso.botoes[0] === 'Restaurar versão salva neste computador', comConsola(r, aviso))
    assert.ok(!(await textoTodo(p)).includes(FRASE))
    // v0.56.4: o primeiro clique é em "Restaurar…"; depois de desfazer, o mesmo lugar tem "Refazer".
    const restaurar = async (botao = 'Restaurar') => {
      await clicarAviso(p, 'salvamento-automatico', botao)
      await esperar(p, async () => /✓ Versão salva restaurada|Não consegui/.test((await avisos(p)).find(a => a.nome === 'salvamento-automatico')?.texto || ''), 80)
    }
    await restaurar()
    aviso = (await avisos(p)).find(a => a.nome === 'salvamento-automatico')
    assert.ok(/Conferido: texto, formatação e comentários iguais aos da versão salva\./.test(aviso.texto), comConsola(r, aviso.texto))
    assert.ok((await textoTodo(p)).includes(FRASE), 'a frase não voltou')
    // T209: uma só linha de botões do editor e o Salvar ligado logo após restaurar.
    const salvar = await botaoSalvar(p)
    assert.ok(salvar.length === 1 && salvar[0].ligado, comConsola(r, salvar))
    assert.strictEqual(r.pedidos.filter(x => x.metodo === 'POST').length, 0, 'algo foi enviado ao SEI antes do Salvar')
    // T194: Desfazer volta o texto do SEI e o aviso passa a oferecer "Refazer" (com "Ver diferenças" e "Descartar").
    await clicarAviso(p, 'salvamento-automatico', 'Desfazer')
    await esperar(p, async () => (await avisos(p)).find(a => a.nome === 'salvamento-automatico')?.botoes[0] === 'Refazer' && !(await textoTodo(p)).includes(FRASE), 60)
    assert.ok(!(await textoTodo(p)).includes(FRASE), 'Desfazer não tirou a frase')
    assert.deepStrictEqual((await avisos(p)).find(a => a.nome === 'salvamento-automatico').botoes, ['Refazer', 'Ver diferenças', 'Descartar versão salva'])
    // T209: refazer e clicar em Salvar: o SEI recebe o texto restaurado.
    await restaurar('Refazer')
    await seiSalvaEditor()
    await p.evaluate(() => document.querySelector('button.salvar__buttonview').click())
    await esperar(p, () => r.salvosEditor.length > 0, 40)
    const enviado = JSON.stringify(r.salvosEditor)
    assert.ok(enviado.includes(FRASE), comConsola(r, 'Salvar enviou ' + r.salvosEditor.length))
  } finally { await p.close() }
})

const copiaGuardada = () => r.fundo.evaluate(async id => (await chrome.storage.local.get('salvamentoAutomatico:' + id))['salvamentoAutomatico:' + id] || null, ID_DESPACHO)
const avisoCopia = async pagina => (await avisos(pagina)).find(a => a.nome === 'salvamento-automatico')
// Escreve e guarda já a cópia neste computador (sem esperar os 30 s).
async function escreverEGuardar (pagina, frase) {
  await esperar(pagina, async () => /ligado|Salvo/.test((await indicador(pagina))?.texto || ''), 60)
  await escrever(pagina, frase)
  await guardarAgora(pagina)
  await esperar(pagina, async () => Boolean(await copiaGuardada()) && /^Salvo neste/.test((await indicador(pagina))?.texto || ''), 40)
}

test('T196 T195 T197 – cópia apagada ao salvar e ao descartar, ver diferenças, outra janela e versão salva depois', { skip: faltam(DESPACHO) }, async () => {
  await configurar(r, { salvamentoAutomatico: true })
  // A cópia do teste anterior (T192) pode ainda existir: começa sem cópia.
  await r.fundo.evaluate(id => chrome.storage.local.remove('salvamentoAutomatico:' + id), ID_DESPACHO)
  await seiSalvaEditor()
  let p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    // T196: Salvar no SEI apaga a cópia deste computador.
    await escreverEGuardar(p, FRASE)
    await p.evaluate(() => document.querySelector('button.salvar__buttonview').click())
    await esperar(p, async () => /^Salvo no SEI/.test((await indicador(p))?.texto || ''), 40)
    const ind = await indicador(p)
    assert.ok(/^Salvo no SEI hoje às .*\. A versão deste computador foi apagada\.$/.test(ind.frase), comConsola(r, ind))
    assert.strictEqual(await copiaGuardada(), null)
    await escreverEGuardar(p, FRASE + ' Segunda.')
  } finally { await p.close() }
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => Boolean(await avisoCopia(p)), 60)
    // T195: "Ver diferenças" mostra só os parágrafos novos, em verde (o SEI falso não guarda o Salvar: as duas
    // frases faltam na página salva); Esc fecha.
    await clicarAviso(p, 'salvamento-automatico', 'Ver diferenças')
    const lerDif = () => p.evaluate(() => {
      const h = document.querySelector('[data-extensao-ifto="diferencas"]')
      return h && h.isConnected ? { entra: [...h.shadowRoot.querySelectorAll('.entra')].map(e => e.textContent), sai: h.shadowRoot.querySelectorAll('.sai').length } : null
    })
    await esperar(p, async () => (await lerDif())?.entra.length > 0, 40)
    const dif = await lerDif()
    assert.ok(dif && dif.entra.length === 2 && dif.entra.every(e => e.startsWith(FRASE)) && dif.sai === 0, comConsola(r, dif))
    await p.keyboard.press('Escape')
    await esperar(p, async () => !(await lerDif()), 20)
    assert.strictEqual(await lerDif(), null, 'Esc não fechou as diferenças')
    // T196: Descartar pede confirmação e apaga a cópia.
    let pergunta = ''
    p.once('dialog', d => { pergunta = d.message(); d.accept() })
    await clicarAviso(p, 'salvamento-automatico', 'Descartar')
    await esperar(p, async () => /foi apagada/.test((await avisoCopia(p))?.texto || ''), 40)
    assert.ok(/será apagada/.test(pergunta), pergunta)
    assert.strictEqual(await copiaGuardada(), null)
  } finally { await p.close() }
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  const outra = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => /ligado/.test((await indicador(p))?.texto || ''), 60)
    assert.ok(!(await avisoCopia(p)), 'aviso da cópia voltou depois de descartar')
    // T197: a segunda janela do mesmo documento avisa e não faz a cópia.
    await esperar(outra, async () => Boolean(await avisoCopia(outra)), 60)
    assert.ok(/aberto também em outra janela/.test((await avisoCopia(outra)).texto), comConsola(r, await avisoCopia(outra)))
    assert.ok(/^Parado: aberto em outra janela/.test((await indicador(outra)).texto))
    await outra.close()
    // T197: versão guardada antes de um Salvar no SEI (outra versão do documento): aviso em vermelho e Restaurar pergunta.
    await escreverEGuardar(p, FRASE + ' Terceira.')
  } finally { await p.close(); if (!outra.isClosed()) await outra.close() }
  await r.fundo.evaluate(async id => { const k = 'salvamentoAutomatico:' + id; const c = (await chrome.storage.local.get(k))[k]; c.versaoSei = 'versao-antiga'; await chrome.storage.local.set({ [k]: c }) }, ID_DESPACHO)
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => Boolean(await avisoCopia(p)), 60)
    const vermelho = await p.evaluate(() => [...document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelectorAll('.aviso-item[data-nome="salvamento-automatico"] p.erro')].map(e => e.textContent).join(' '))
    assert.ok(/foi salvo no SEI depois desta versão/.test(vermelho), comConsola(r, vermelho))
    let pergunta = ''
    p.once('dialog', d => { pergunta = d.message(); d.dismiss() })
    await clicarAviso(p, 'salvamento-automatico', 'Restaurar')
    await esperar(p, async () => Boolean(pergunta), 20)
    assert.ok(/Restaurar mesmo assim\?/.test(pergunta), pergunta)
    assert.ok(!(await textoTodo(p)).includes('Terceira'), 'restaurou sem confirmação')
    p.once('dialog', d => d.accept())
    await clicarAviso(p, 'salvamento-automatico', 'Descartar')
    await esperar(p, async () => !(await copiaGuardada()), 20)
  } finally { await p.close() }
})

// ---------- v0.56.4 (spec desfazer-refazer-correcao-automatica, etapa 2): Desfazer e Refazer de Restaurar ----------
// Os títulos "Tx…" ganham o número de cartão (Tnnn) na hora do merge.
const estadoDoAviso = async pagina => {
  const a = await pagina.evaluate(() => {
    const i = document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelector('.aviso-item[data-nome="salvamento-automatico"]')
    const visivel = e => Boolean(e && e.checkVisibility())
    return { estado: (i.querySelector('.estado') || {}).textContent, botoes: [...i.querySelectorAll('button.principal, button.secundario')].filter(visivel).map(b => b.textContent), cinza: Boolean(i.querySelector('.principal.neutro')), resolvido: Boolean(i.dataset.resolvido), vermelho: [...i.querySelectorAll('p.erro')].filter(visivel).map(e => e.textContent) }
  })
  return a
}
const esperarAvisoEstado = async (pagina, frase) => {
  await esperar(pagina, async () => (await estadoDoAviso(pagina).catch(() => ({}))).estado === frase, 100)
  return estadoDoAviso(pagina)
}
// Responde às perguntas do navegador (confirm): aceita, ou recusa quando "modo" é 'recusar'.
function responderPerguntas (pagina) {
  const dados = { modo: 'aceitar', mensagens: [] }
  pagina.on('dialog', d => { dados.mensagens.push(d.message()); return dados.modo === 'recusar' ? d.dismiss() : d.accept() })
  return dados
}
// Deixa uma versão guardada neste computador e abre o editor de novo: o aviso oferece "Restaurar…".
async function abrirComVersaoSalva (frase, mudarCopia) {
  await configurar(r, { salvamentoAutomatico: true })
  await r.fundo.evaluate(id => chrome.storage.local.remove('salvamentoAutomatico:' + id), ID_DESPACHO)
  let p = await abrirEditor(DESPACHO, ID_DESPACHO)
  await escreverEGuardar(p, frase)
  await p.close()
  if (mudarCopia) await mudarCopia()
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  await esperar(p, async () => Boolean(await avisoCopia(p)), 60)
  return p
}
const clicarEEsperar = async (p, botao, estado) => { await clicarAviso(p, 'salvamento-automatico', botao); return esperarAvisoEstado(p, estado) }

test('T645 – Restaurar: Desfazer e Refazer; a versão mais nova volta e o que foi escrito depois pede confirmação', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirComVersaoSalva(FRASE)
  const dialogos = responderPerguntas(p)
  const EXTRA = 'Extra escrito depois de restaurar.'
  try {
    // 1. Restaurar: frase à vista, "Desfazer" cinza, não conta no número do ícone.
    let a = await clicarEEsperar(p, 'Restaurar', '✓ Versão salva restaurada.')
    assert.deepEqual({ botoes: a.botoes, cinza: a.cinza, resolvido: a.resolvido }, { botoes: ['Desfazer'], cinza: true, resolvido: true }, comConsola(r, a))
    assert.ok((await textoTodo(p)).includes(FRASE))
    // 2. Escreve mais e guarda: a versão mais nova guardada leva o extra (D8).
    await escrever(p, EXTRA)
    await guardarAgora(p)
    await esperar(p, async () => JSON.stringify(await copiaGuardada()).includes(EXTRA), 40)
    // 3. D10: Desfazer depois de escrever pergunta; "não" não muda nada; "sim" desfaz e o extra sai.
    dialogos.modo = 'recusar'
    await clicarAviso(p, 'salvamento-automatico', 'Desfazer')
    await esperar(p, async () => dialogos.mensagens.length > 0, 40)
    await p.waitForTimeout(500)
    assert.equal(dialogos.mensagens[0], 'O que você escreveu depois de restaurar sai do editor. Desfazer mesmo assim?')
    assert.ok((await textoTodo(p)).includes(EXTRA) && (await textoTodo(p)).includes(FRASE), 'Cancelar mudou o texto')
    assert.equal((await estadoDoAviso(p)).estado, '✓ Versão salva restaurada.')
    dialogos.modo = 'aceitar'
    a = await clicarEEsperar(p, 'Desfazer', 'Restauração desfeita.')
    // D7: "Refazer" no lugar de "Restaurar…"; "Ver diferenças" e "Descartar versão salva" ficam; ainda não conta no número.
    assert.deepEqual({ botoes: a.botoes, cinza: a.cinza, resolvido: a.resolvido }, { botoes: ['Refazer', 'Ver diferenças', 'Descartar versão salva'], cinza: false, resolvido: true }, comConsola(r, a))
    assert.ok(!(await textoTodo(p)).includes(FRASE) && !(await textoTodo(p)).includes(EXTRA))
    // O texto ao lado do Salvar volta ao aviso como ele está (com "Refazer"), não ao "Restaurar…".
    await p.evaluate(() => document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelector('.aviso-item[data-nome="salvamento-automatico"] .fechar').click())
    await p.evaluate(() => document.querySelector('[data-extensao-ifto="copia"] > span').click())
    await esperar(p, async () => (await estadoDoAviso(p)).botoes[0] === 'Refazer' && await p.evaluate(() => document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelector('.aviso-item[data-nome="salvamento-automatico"]').checkVisibility()), 40)
    // 4. Refazer sem ter escrito: não pergunta; traz a versão mais nova (com o extra).
    dialogos.mensagens.length = 0
    a = await clicarEEsperar(p, 'Refazer', '✓ Versão salva restaurada.')
    assert.deepEqual(dialogos.mensagens, [], 'perguntou sem ter o que perder')
    assert.ok((await textoTodo(p)).includes(FRASE) && (await textoTodo(p)).includes(EXTRA), 'a versão mais nova não voltou')
    // 5. Desfazer sem ter escrito: não pergunta. Depois escreve e Refazer pergunta (D9); "não" não muda, "sim" troca tudo.
    await clicarEEsperar(p, 'Desfazer', 'Restauração desfeita.')
    assert.deepEqual(dialogos.mensagens, [], 'o Desfazer perguntou sem ter o que perder')
    await escrever(p, 'Escrito depois de desfazer.')
    dialogos.modo = 'recusar'
    await clicarAviso(p, 'salvamento-automatico', 'Refazer')
    await esperar(p, async () => dialogos.mensagens.length > 0, 40)
    await p.waitForTimeout(500)
    assert.equal(dialogos.mensagens[0], 'O que você escreveu depois de desfazer sai do editor. Refazer mesmo assim?')
    assert.ok((await textoTodo(p)).includes('Escrito depois de desfazer.') && !(await textoTodo(p)).includes(FRASE), 'Cancelar mudou o texto')
    dialogos.modo = 'aceitar'
    await clicarEEsperar(p, 'Refazer', '✓ Versão salva restaurada.')
    assert.ok((await textoTodo(p)).includes(FRASE) && !(await textoTodo(p)).includes('Escrito depois de desfazer.'))
    // 6. Um novo Desfazer traz o texto de logo antes do Refazer (com o que foi escrito depois do Desfazer anterior).
    await clicarEEsperar(p, 'Desfazer', 'Restauração desfeita.')
    assert.ok((await textoTodo(p)).includes('Escrito depois de desfazer.') && !(await textoTodo(p)).includes(FRASE), 'o novo Desfazer não trouxe o texto de antes do Refazer')
    assert.strictEqual(r.pedidos.filter(x => x.metodo === 'POST').length, 0, 'algo foi enviado ao SEI')
  } finally { await p.close() }
})

test('T646 – Restaurar: versão que o editor não deixa igual mantém o aviso vermelho e o Desfazer; o aviso some no desfeito e volta no Refazer', { skip: faltam(DESPACHO) }, async () => {
  // Troca uma parte da cópia por um texto que o editor muda ao montar.
  const estragar = () => r.fundo.evaluate(async id => {
    const k = 'salvamentoAutomatico:' + id
    const c = (await chrome.storage.local.get(k))[k]
    const nome = Object.keys(c.secoes).sort((x, y) => c.secoes[y].length - c.secoes[x].length)[0]
    c.secoes[nome] += '<estranha-marca>marca que o editor não guarda</estranha-marca><p data-teste="x" style="mso-x:1">Fim</p>'
    await chrome.storage.local.set({ [k]: c })
  }, ID_DESPACHO)
  const p = await abrirComVersaoSalva(FRASE, estragar)
  responderPerguntas(p)
  try {
    let a = await clicarEEsperar(p, 'Restaurar', '✓ Versão salva restaurada.')
    assert.ok(a.botoes[0] === 'Desfazer' && a.vermelho.some(v => /não ficou igual à versão salva/.test(v)), comConsola(r, a))
    a = await clicarEEsperar(p, 'Desfazer', 'Restauração desfeita.')
    assert.ok(a.botoes[0] === 'Refazer' && !a.vermelho.some(v => /não ficou igual/.test(v)), comConsola(r, a))
    a = await clicarEEsperar(p, 'Refazer', '✓ Versão salva restaurada.')
    assert.ok(a.botoes[0] === 'Desfazer' && a.vermelho.some(v => /não ficou igual à versão salva/.test(v)), comConsola(r, a))
  } finally { await p.close() }
})

test('T647 – Restaurar: documento salvo no SEI depois da versão: o Refazer pergunta de novo (uma vez, com as duas frases se escreveu depois)', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirComVersaoSalva(FRASE, () => r.fundo.evaluate(async id => { const k = 'salvamentoAutomatico:' + id; const c = (await chrome.storage.local.get(k))[k]; c.versaoSei = 'versao-antiga'; await chrome.storage.local.set({ [k]: c }) }, ID_DESPACHO))
  const dialogos = responderPerguntas(p)
  try {
    await clicarEEsperar(p, 'Restaurar', '✓ Versão salva restaurada.')
    assert.equal(dialogos.mensagens.length, 1)
    assert.match(dialogos.mensagens[0], /foi salvo no SEI depois desta versão\. Restaurar apaga o que foi salvo no SEI depois\. Restaurar mesmo assim\?/)
    dialogos.mensagens.length = 0
    const a = await clicarEEsperar(p, 'Desfazer', 'Restauração desfeita.')
    assert.ok(a.vermelho.some(v => /foi salvo no SEI depois desta versão/.test(v)), 'o aviso vermelho sumiu depois do Desfazer: ' + JSON.stringify(a))
    // Sem escrever nada: uma pergunta só, a do SEI.
    dialogos.mensagens.length = 0
    await clicarEEsperar(p, 'Refazer', '✓ Versão salva restaurada.')
    assert.equal(dialogos.mensagens.length, 1)
    assert.equal(dialogos.mensagens[0], 'O documento foi salvo no SEI depois desta versão. Restaurar apaga o que foi salvo no SEI depois. Refazer mesmo assim?')
    // Escrevendo depois de desfazer: uma pergunta com as duas frases.
    await clicarEEsperar(p, 'Desfazer', 'Restauração desfeita.')
    await escrever(p, 'Escrito depois de desfazer.')
    dialogos.mensagens.length = 0
    await clicarEEsperar(p, 'Refazer', '✓ Versão salva restaurada.')
    assert.equal(dialogos.mensagens.length, 1)
    assert.equal(dialogos.mensagens[0], 'O documento foi salvo no SEI depois desta versão. Restaurar apaga o que foi salvo no SEI depois. O que você escreveu depois de desfazer sai do editor. Refazer mesmo assim?')
  } finally { await p.close() }
})

test('T649 – Restaurar: se o Desfazer falha, o aviso mostra o motivo, mantém o botão e o salvamento automático continua', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirComVersaoSalva(FRASE)
  responderPerguntas(p)
  try {
    await clicarEEsperar(p, 'Restaurar', '✓ Versão salva restaurada.')
    // O editor recusa a primeira montagem (a do Desfazer); a segunda, a de volta ao texto de agora, funciona.
    await p.evaluate(() => { const infra = window.infraEditor; const montar = infra.montar; let falhou = false; infra.montar = function (...a) { if (!falhou) { falhou = true; return Promise.reject(new Error('falha de teste')) } return montar.apply(this, a) } })
    await clicarAviso(p, 'salvamento-automatico', 'Desfazer')
    await esperar(p, async () => /^Não consegui desfazer\./.test((await estadoDoAviso(p)).estado || ''), 100)
    const a = await estadoDoAviso(p)
    assert.ok(/O editor não aceitou a cópia/.test(a.estado) && a.botoes[0] === 'Desfazer', comConsola(r, a))
    assert.ok((await textoTodo(p)).includes(FRASE), 'o texto mudou apesar da falha')
    // O salvamento automático não ficou parado: o que se escreve agora é guardado.
    await escrever(p, 'Escrito depois da falha.')
    await guardarAgora(p)
    await esperar(p, async () => JSON.stringify(await copiaGuardada()).includes('Escrito depois da falha.'), 60)
    // Nova tentativa funciona.
    await clicarEEsperar(p, 'Desfazer', 'Restauração desfeita.')
  } finally { await p.close() }
})

test('T203 – "Apagar todos os dados" com o editor aberto para o salvamento automático', { skip: faltam(DESPACHO) }, async () => {
  await configurar(r, { salvamentoAutomatico: true })
  let p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await escreverEGuardar(p, FRASE)
    // O mesmo que Configurações > Geral > "Apagar todos os dados da extensão" (configuracoes/index.js).
    await r.fundo.evaluate(() => chrome.storage.local.clear())
    await esperar(p, async () => /desligado/.test((await indicador(p))?.texto || ''), 40)
    const ind = await indicador(p)
    assert.ok(/^Salvamento automático desligado nas configurações/.test(ind.frase), comConsola(r, ind))
    // Escrever de novo não grava outra cópia.
    await escrever(p, 'Mais uma frase.')
    await guardarAgora(p)
    await p.waitForTimeout(1500)
    assert.strictEqual(await copiaGuardada(), null)
  } finally { await p.close() }
  await configurar(r, { salvamentoAutomatico: true })
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => /ligado/.test((await indicador(p))?.texto || ''), 60)
    assert.ok(!(await avisoCopia(p)), 'apareceu "Restaurar" depois de apagar os dados')
  } finally { await p.close() }
})

// ---------- Todos os estilos ----------

// Clica num parágrafo da seção (aria-label) e abre a lista de estilos (primeiro menu da barra). Devolve os itens:
// nome, negrito, fundo; e a nota do fim.
async function listaDeEstilos (pagina, secao) {
  await pagina.keyboard.press('Escape')
  await pagina.click(`.ck-editor__editable[aria-label="${secao}"] p >> nth=0`)
  await pagina.waitForTimeout(300)
  await pagina.click('.ck-toolbar .ck-dropdown > button >> nth=0')
  await pagina.waitForTimeout(600)
  return pagina.evaluate(() => {
    const painel = [...document.querySelectorAll('.ck-dropdown__panel')].find(x => x.checkVisibility())
    if (!painel) return null
    const itens = [...painel.querySelectorAll('.ck-list__item .ck-button__label')].map(l => {
      const cs = getComputedStyle(l.closest('button'))
      const cl = getComputedStyle(l)
      return { nome: l.textContent.trim(), negrito: Number(cl.fontWeight) >= 600 || Number(cs.fontWeight) >= 600, fundo: [cs.backgroundColor, cl.backgroundColor].find(c => c !== 'rgba(0, 0, 0, 0)') || '' }
    })
    return { itens, nota: (painel.querySelector('[data-extensao-ifto="nota-estilos"]') || {}).textContent || '' }
  })
}

test('T179 T180 T189 T205 – estilos de outros tipos com ★ só no texto principal; negrito e fundo cinza na lista', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    let lista = null
    await esperar(p, async () => { lista = await listaDeEstilos(p, 'Corpo'); return lista && lista.itens.some(i => i.nome.startsWith('★')) }, 15)
    const nomes = lista.itens.map(i => i.nome)
    const extras = nomes.filter(n => n.startsWith('★ '))
    const primeiro = nomes.findIndex(n => n.startsWith('★ '))
    // T179: depois dos estilos do Despacho, os outros com ★, em ordem alfabética, sem repetir, e a nota no fim.
    assert.ok(extras.length > 5 && nomes.slice(primeiro).every(n => n.startsWith('★ ')), comConsola(r, nomes))
    assert.deepStrictEqual(extras, [...extras].sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })))
    assert.strictEqual(new Set(nomes.map(n => n.replace('★ ', ''))).size, nomes.length, 'nome repetido')
    assert.ok(/^Estilos com ★ vêm da extensão/.test(lista.nota), lista.nota)
    // T189/T205: negrito e fundo cinza como no SEI.
    const item = nome => lista.itens.find(i => i.nome === '★ ' + nome)
    const CINZA = 'rgb(230, 230, 230)'
    for (const n of ['Item_nivel_1_Edital_titulo', 'Item_Nivel1', 'Texto_Fundo_Cinza_Negrito']) assert.ok(item(n) && item(n).fundo === CINZA && item(n).negrito, comConsola(r, item(n)))
    assert.ok(item('IFTO_Centralizado_Negrito_Maiusculo').negrito)
    // T179: escolher um estilo com ★ formata o parágrafo.
    await p.evaluate(() => { const b = [...document.querySelectorAll('.ck-dropdown__panel .ck-list__item button')].find(x => x.textContent.trim() === '★ Item_nivel_2_Edital'); b.click() })
    await esperar(p, async () => /class="Item_nivel_2_Edital"/.test((await conteudo(p)).txaEditor_839 || ''), 20)
    assert.ok(/class="Item_nivel_2_Edital"/.test((await conteudo(p)).txaEditor_839 || ''), 'o estilo não foi aplicado')
    // T180: no cabeçalho, só os estilos do próprio SEI.
    const cabecalho = await listaDeEstilos(p, 'Cabeçalho')
    assert.ok(cabecalho && cabecalho.itens.length && !cabecalho.itens.some(i => i.nome.startsWith('★')), comConsola(r, cabecalho && cabecalho.itens.map(i => i.nome)))
  } finally { await p.close() }
})

const DESPACHO_T266 = 'paginas-sei/Despacho-T266-antes.html' // Despacho sem linhas em branco perto de quem assina
const clicarSalvar = async pagina => {
  const antes = r.salvosEditor.length
  await pagina.evaluate(() => document.querySelector('button.salvar__buttonview').click())
  await esperar(pagina, () => r.salvosEditor.length > antes, 40)
  assert.ok(r.salvosEditor.length > antes, 'o Salvar não chegou ao SEI')
}

test('T266 – linhas antes e depois de quem assina: salvas, e o aviso não volta', { skip: faltam(DESPACHO_T266) }, async () => {
  await configurar(r, { salvamentoAutomatico: false })
  await seiSalvaEditor()
  r.seiGuarda = true
  let p = await abrirEditor(DESPACHO_T266, '3678216')
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'linhas-em-branco'), 40)
    const vazias = async () => ((await textoTodo(p)).match(/<p[^>]*>&nbsp;<\/p>/g) || []).length
    const antes = await vazias()
    const faltavam = ((await avisos(p)).find(a => a.nome === 'linhas-em-branco').texto.match(/Entre "|Antes de "/g) || []).length
    await clicarAviso(p, 'linhas-em-branco', 'Adicionar')
    await esperar(p, async () => /adicionada|já estão/.test((await avisos(p)).find(a => a.nome === 'linhas-em-branco').texto), 40)
    assert.strictEqual(await vazias(), antes + faltavam, comConsola(r, await avisos(p)))
    await clicarSalvar(p)
  } finally { await p.close() }
  p = await abrirEditor(DESPACHO_T266, '3678216')
  try {
    await p.waitForTimeout(2500)
    const lista = await avisos(p)
    assert.ok(!lista.some(a => a.nome === 'linhas-em-branco'), comConsola(r, lista.map(a => a.nome)))
  } finally { await p.close(); r.seiGuarda = false; guardadoNoSei.clear() }
})

// Aplica "★ Item_nivel_2_Edital" no parágrafo com "trecho", salva no SEI falso e abre o editor de novo. Devolve a página
// aberta de novo (a pessoa fecha) e se o parágrafo voltou com o estilo.
async function estiloDepoisDeAbrir (trecho, { escreverAntes = false, refazEspaco = false } = {}) {
  await configurar(r, { salvamentoAutomatico: false })
  await seiSalvaEditor()
  r.seiGuarda = true
  let p = await abrirEditor(DESPACHO, ID_DESPACHO)
  // O bloco <style> do CSS ★ pode estar dentro do parágrafo, antes do texto: sai antes de procurar o texto.
  const comEstilo = async () => (await conteudo(p)).txaEditor_839?.replace(/<style[\s\S]*?<\/style>/g, '').match(/<p[^>]*>[^<]*/g)?.some(x => x.includes(trecho) && /class="Item_nivel_2_Edital"/.test(x))
  try {
    if (escreverAntes) await escrever(p, trecho, 'txaEditor_839')
    await p.keyboard.press('Escape')
    await p.click(`.ck-editor__editable[aria-label="Corpo"] p:has-text("${trecho}")`)
    await p.click('.ck-toolbar .ck-dropdown > button >> nth=0')
    await esperar(p, () => p.evaluate(() => [...document.querySelectorAll('.ck-dropdown__panel .ck-list__item button')].some(x => x.textContent.trim() === '★ Item_nivel_2_Edital')), 20)
    await p.evaluate(() => [...document.querySelectorAll('.ck-dropdown__panel .ck-list__item button')].find(x => x.textContent.trim() === '★ Item_nivel_2_Edital').click())
    await esperar(p, comEstilo, 20)
    assert.ok(await comEstilo(), 'o estilo não foi aplicado')
    // A extensão põe o CSS do estilo ★ no texto 1 s depois da mudança (como a pessoa, salva um pouco depois): espera ele
    // aparecer (com tempo fixo, às vezes o Salvar ia antes e o CSS só entrava ao abrir de novo, ligando o Salvar).
    const comCss = async () => Object.values(await conteudo(p)).some(h => /extensao-ifto: estilos extras: [^*]*Item_nivel_2_Edital/.test(h || ''))
    await esperar(p, comCss, 40)
    assert.ok(await comCss(), comConsola(r, 'o CSS do estilo ★ não entrou no texto'))
    // v0.54.6: o espaçamento é refeito com a classe nova do parágrafo; espera o bloco novo antes de salvar.
    const espacoNovo = async () => Object.values(await conteudo(p)).some(h => /extensao-ifto: espacamento[^]*Item_nivel_2_Edital\+/.test(h || ''))
    if (refazEspaco) {
      await esperar(p, espacoNovo, 40)
      assert.ok(await espacoNovo(), comConsola(r, 'o espaçamento não foi refeito com o estilo novo'))
    }
    await clicarSalvar(p)
  } finally { await p.close() }
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  await esperar(p, comEstilo, 40)
  return { p, voltou: await comEstilo() }
}

test('T181 T188 T207 – parágrafo com estilo ★ continua depois de salvar e abrir de novo, sem pedir para salvar', { skip: faltam(DESPACHO) }, async () => {
  const TRECHO = 'Paragrafo simples do teste de estilos'
  const { p, voltou } = await estiloDepoisDeAbrir(TRECHO, { escreverAntes: true, refazEspaco: true })
  try {
    // T181/T188: o parágrafo continua com o estilo (com o CSS da extensão) e a lista mostra o nome.
    assert.ok(voltou, comConsola(r, 'estilo perdido ao abrir de novo'))
    const recuo = await p.evaluate(() => { const e = document.querySelector('.ck-editor__editable[aria-label="Corpo"] p.Item_nivel_2_Edital'); return e ? parseFloat(getComputedStyle(e).marginLeft) + parseFloat(getComputedStyle(e).textIndent) : 0 })
    assert.ok(recuo !== 0, 'parágrafo sem o recuo do estilo')
    await p.click(`.ck-editor__editable[aria-label="Corpo"] p:has-text("${TRECHO}")`)
    await p.waitForTimeout(300)
    const nome = await p.evaluate(() => document.querySelector('.ck-toolbar .ck-dropdown > button').textContent.trim())
    assert.ok(/Item_nivel_2_Edital/.test(nome), nome)
    // T207: devolver o estilo não conta como mudança: o Salvar fica desligado (o SEI não pergunta ao fechar).
    await esperar(p, async () => !(await botaoSalvar(p))[0].ligado, 20)
    assert.deepStrictEqual(await botaoSalvar(p), [{ ligado: false }], comConsola(r, await avisos(p)))
  } finally { await p.close(); r.seiGuarda = false; guardadoNoSei.clear() }
})

// O SEI entrega o texto com entidades (&aacute;, &#x2013;) e o bloco <style> do CSS ★ dentro do parágrafo: v0.43.2,
// textoSimples (comum/todos-os-estilos.js) decodifica as entidades e tira o bloco, e o parágrafo é achado.
test('T181 T188 – estilo ★ num parágrafo com acentos continua ao abrir de novo', { skip: faltam(DESPACHO) }, async () => {
  const { p, voltou } = await estiloDepoisDeAbrir('Encaminhamos o processo epigrafado')
  try { assert.ok(voltou, 'estilo perdido ao abrir de novo') } finally { await p.close(); r.seiGuarda = false; guardadoNoSei.clear() }
})

// ---------- Extensão recarregada (sempre o último teste deste arquivo) ----------

// Por último: recarrega a extensão (o fundo deste navegador deixa de existir).
// No Chromium, depois de recarregar, runtime.sendMessage dá erro na hora (não devolve promessa rejeitada): v0.43.2,
// pedirAoFundo pega esse erro também.
test('T212 – extensão recarregada com o editor aberto: "⚠ Feche e abra o editor de novo.", sem inglês e sem clique', { skip: faltam(DESPACHO) }, async () => {
  await configurar(r, { salvamentoAutomatico: true })
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => /ligado/.test((await indicador(p))?.texto || ''), 60)
    await r.fundo.evaluate(() => { setTimeout(() => chrome.runtime.reload(), 50) }).catch(() => {})
    await p.waitForTimeout(1500)
    await escrever(p, FRASE)
    await guardarAgora(p)
    await esperar(p, async () => /Feche/.test((await indicador(p))?.texto || ''), 60)
    const ind = await indicador(p)
    assert.strictEqual(ind && ind.texto, '⚠ Feche e abra o editor de novo.', comConsola(r, ind))
    let mensagem = ''
    p.once('dialog', d => { mensagem = d.message(); d.dismiss() })
    const cursor = await p.evaluate(() => { const t = document.querySelector('[data-extensao-ifto="copia"] > span'); t.click(); return t.style.cursor })
    await p.waitForTimeout(500)
    assert.strictEqual(mensagem, '', 'o clique abriu uma mensagem')
    assert.strictEqual(cursor, '', 'o texto parece clicável')
  } finally { await p.close() }
})
