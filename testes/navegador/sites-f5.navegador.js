// Grupo F (spec testes-no-navegador): lista de assinaturas com intervalo, conferência dos arquivos do projeto e listas simples
// das janelas. Páginas do SEI salvas; nada é salvo no SEI.
const test = require('node:test')
const assert = require('node:assert')
const { execFileSync } = require('node:child_process')
const path = require('node:path')
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, comConsola, esperar, seiFalso, soltar, esperarJanela } = require('./ajudantes.js')

const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const ARVORE_ARQUIVOS = 'paginas-sei/SEI - 23236.005567_2026-51.html'

const clicarNaBarra = (pagina, padrao) => pagina.evaluate(fonte => {
  const b = [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(b => b.checkVisibility() && new RegExp(fonte).test(b.textContent.replace(/\s+/g, ' ').trim()))
  if (b) b.click()
  return Boolean(b)
}, padrao.source)
const listaGuardada = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('listaAssinaturas')).listaAssinaturas || null)

// T471: o intervalo "<número> a <número>" traz o ateste feito no SEI (3388648, sem número SEI entre parênteses na árvore).
test('T471 – Intervalo na lista de assinaturas: o ateste feito no SEI dentro do intervalo entra na lista como um item', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { listaAssinaturas: 'sempre' })
    let pagina = await abrirSei(r, DUAS_FATURAS)
    await esperar(pagina, async () => (await botoesDaBarra(pagina)).includes('Lista de assinaturas'), 80)
    assert.ok(await clicarNaBarra(pagina, /^Lista de assinaturas$/), 'sem o botão da lista')
    await pagina.waitForTimeout(300)
    await pagina.evaluate(texto => {
      const raiz = document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot
      const caixa = raiz.querySelector('textarea')
      caixa.value = texto
      caixa.dispatchEvent(new Event('input'))
      ;[...raiz.querySelectorAll('button')].find(b => b.textContent === 'Conferir e começar').click()
    }, '23236.000808/2025-95 - 3365992 a 3388648')
    await esperar(pagina, async () => Boolean(await listaGuardada(r)), 40)
    // Ao abrir o processo do item, o intervalo vira os documentos feitos no SEI.
    pagina = await abrirSei(r, DUAS_FATURAS)
    let lista = null
    for (let i = 0; i < 24; i++) { lista = await listaGuardada(r); if (lista && lista.itens[0] && !lista.itens[0].ate) break; await pagina.waitForTimeout(250) }
    assert.deepEqual(lista.itens.map(i => i.documento), ['3388648'], comConsola(r, lista.itens))
  } finally { await r.fechar() }
})

// T527: a conferência dos arquivos do projeto (a parte "console" do npm run conferir; o web-ext lint não é tocado aqui).
test('T527 – Conferência: todo arquivo de sites/ e fundo/ escreve ao menos uma linha no console, sem erro', async () => {
  const raiz = path.join(__dirname, '..', '..')
  const saida = execFileSync('node', ['scripts/conferir-registro.js'], { cwd: raiz, encoding: 'utf8' })
  assert.match(saida, /Todo arquivo de sites\/ e fundo\/ escreve ao menos uma linha no console\./, saida)
})

// T443: notas e arquivos em lista simples (um embaixo do outro, separados só por uma linha fina, sem moldura).
// A lista de peças do Compras IFTO usa o mesmo desenho; aqui são conferidas as janelas das notas e dos arquivos arrastados.
const estiloDosCartoes = pagina => pagina.evaluate(() => {
  const q = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
  return [...q.shadowRoot.querySelectorAll('.cartao')].map(c => {
    const e = getComputedStyle(c)
    return { esq: e.borderLeftWidth, dir: e.borderRightWidth, cima: e.borderTopWidth, baixo: e.borderBottomWidth, raio: e.borderTopLeftRadius, sombra: e.boxShadow, topo: c.getBoundingClientRect().top, base: c.getBoundingClientRect().bottom }
  })
})
const semMoldura = cartoes => cartoes.every(c => c.esq === '0px' && c.dir === '0px' && ['0px', '1px'].includes(c.cima) && ['0px', '1px'].includes(c.baixo) && c.raio === '0px' && c.sombra === 'none')
const umEmbaixoDoOutro = cartoes => cartoes.every((c, i) => i === 0 || c.topo >= cartoes[i - 1].base - 1)

test('T443 – Notas e arquivos arrastados em lista simples: um embaixo do outro, só uma linha fina entre eles, sem moldura; clicar na linha da nota marca e desmarca', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await seiFalso(r)
    const pagina = await abrirSei(r, DUAS_FATURAS, { arquivos: { 'Ateste Fatura Serviços 3388648': 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html', 'Fatura nº 2094': 'notas-fiscais/Fatura_2094.pdf', 'Fatura nº 2126': 'notas-fiscais/Fatura_2126.pdf' } })
    await esperar(pagina, async () => (await botoesDaBarra(pagina)).some(b => /– Buscar$/.test(b)), 80)
    await clicarNaBarra(pagina, /– Buscar$/)
    assert.ok(await esperarJanela(pagina, j => /Buscar SICAF e Simples/.test(j.texto) && /Nota 2094/.test(j.texto), 80), comConsola(r, 'janela das notas'))
    const notas = await estiloDosCartoes(pagina)
    assert.equal(notas.length, 2, 'duas notas')
    assert.ok(semMoldura(notas), 'moldura em volta das notas: ' + JSON.stringify(notas))
    assert.ok(umEmbaixoDoOutro(notas), 'notas lado a lado: ' + JSON.stringify(notas))
    // Clique na linha (no título da nota): desmarca; de novo: marca.
    const marcada = () => pagina.evaluate(() => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('.cartao')][0].querySelector('input.marcar').checked)
    assert.equal(await marcada(), true)
    const clicarNaLinha = () => pagina.evaluate(() => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('.cartao')][0].querySelector('h2').click())
    await clicarNaLinha()
    assert.equal(await marcada(), false, 'o clique na linha não desmarcou')
    await clicarNaLinha()
    assert.equal(await marcada(), true, 'o clique na linha não marcou de novo')
    // Janela de arrastar arquivos.
    const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
    await soltar(arvore, [{ nome: 'Nota Fiscal 123.pdf' }, { nome: 'outro arquivo.pdf' }])
    assert.ok(await esperarJanela(pagina, j => j.cartoes.length === 2), comConsola(r, 'janela dos arquivos'))
    const arquivos = await estiloDosCartoes(pagina)
    assert.ok(semMoldura(arquivos) && umEmbaixoDoOutro(arquivos), 'lista dos arquivos: ' + JSON.stringify(arquivos))
  } finally { await r.fechar() }
})

// T443, terceira janela do cartão: a lista de peças do Compras IFTO (duas peças) no mesmo desenho.
test('T443 – Peças do Compras IFTO em lista simples: uma embaixo da outra, só uma linha fina entre elas, sem moldura', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { comprasIfto: 'sempre' })
    const peca = fase => ({ id: '1-' + fase, titulo: fase + ' – Pregão 90001/2026', fase, processo: '90001/2026', nup: '23236.000808/2025-95', html: '<p>Texto</p>', chegou: Date.now() })
    await r.fundo.evaluate(p => chrome.storage.local.set({ pecasCompras: p }), [peca('Termo de Referência'), peca('Edital')]) // eslint-disable-line no-undef
    const pagina = await abrirSei(r, DUAS_FATURAS)
    await esperar(pagina, async () => (await botoesDaBarra(pagina)).some(b => /peças? do Compras IFTO/.test(b)), 80)
    await clicarNaBarra(pagina, /peças? do Compras IFTO/)
    assert.ok(await esperarJanela(pagina, j => /Escolha a peça/.test(j.texto) && j.cartoes.length === 2, 80), comConsola(r, 'lista de peças'))
    const pecas = await estiloDosCartoes(pagina)
    assert.equal(pecas.length, 2, 'duas peças')
    assert.ok(semMoldura(pecas), 'moldura em volta das peças: ' + JSON.stringify(pecas))
    assert.ok(umEmbaixoDoOutro(pecas), 'peças lado a lado: ' + JSON.stringify(pecas))
  } finally { await r.fechar() }
})

// T472: roda no Chromium do Playwright (o mesmo motor do Chrome), não no Chrome do usuário.
test('T472 – Nota fiscal em PDF lida no Chromium: a janela das notas não mostra "Não consegui ler a nota" (CNPJ e valor conferidos)', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirSei(r, DUAS_FATURAS, { arquivos: { 'Ateste Fatura Serviços 3388648': 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html', 'Fatura nº 2094': 'notas-fiscais/Fatura_2094.pdf', 'Fatura nº 2126': 'notas-fiscais/Fatura_2126.pdf' } })
    await esperar(pagina, async () => (await botoesDaBarra(pagina)).some(b => /– Buscar$/.test(b)), 80)
    await clicarNaBarra(pagina, /– Buscar$/)
    const j = await esperarJanela(pagina, j => /Nota 2094/.test(j.texto) && /Nota 2126/.test(j.texto), 80)
    assert.ok(j, comConsola(r, 'janela das notas'))
    assert.ok(!/Não consegui ler a nota/.test(j.texto), 'a nota não foi lida: ' + j.texto.slice(-600))
    assert.ok(r.consola.some(l => /PDF lido: \d+ caracteres/.test(l)), comConsola(r, 'sem linha de PDF lido'))
  } finally { await r.fechar() }
})
