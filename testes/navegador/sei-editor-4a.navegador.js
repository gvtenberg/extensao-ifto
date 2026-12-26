// Editor do SEI com a extensão: ver diferenças, menu de cópia, avisos na página do documento, lista de assinaturas e
// Ateste com o mês errado (peças em sei-editor-4-comum.js; dividido de sei-editor-4 para rodar em paralelo).
/* global chrome, Event, innerHeight, innerWidth, getComputedStyle */
const { test, before, after } = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, configurar, botoesDaBarra, copiado, ate, faltam, SEI, comConsola, esperar, lerSalvo, respostaHtml } = require('./ajudantes.js')
const { usarNavegador, abrirEditor, CGOC, ASSINADO, avisosDaPagina, PORTARIA, MES, ANO, HOJE_ESCRITO, esperarAvisosDaPagina, avisoDe, MESES } = require('./sei-editor-4-comum.js')
const { prepararEditor: prepararEditorB } = require('./sei-editor-1-comum.js')
const { DESPACHO, ID_DESPACHO, avisos, clicarAviso, escrever, indicador, guardarAgora, seiSalvaEditor } = require('./sei-editor-2-comum.js')

let r
before(async () => { r = await abrirNavegador(); usarNavegador(r); await prepararEditorB(r) })
after(async () => { if (r) await r.fechar() })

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
