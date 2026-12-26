// Spec testes-no-navegador (etapa 5): lista de assinaturas ("Assinar e próximo"), página de configurações e janela
// do ícone. Páginas do SEI salvas, abertas com a extensão no Chromium; a pesquisa rápida do SEI é pega pelo teste.
/* global chrome, KeyboardEvent, location */
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, configurar, esperarEmQuadro, faltam, comConsola, esperar, botoesDaBarra, lerSalvo, respostaHtml, SEI } = require('./ajudantes.js')
const { arvoreComAssinaturas } = require('./sei-listas-2-comum.js')

// Processo da CGOC com o Despacho 3392797 aberto à direita (tem "Assinar Documento" na barra do SEI).
const DESPACHO = 'paginas-sei/Despacho-3392797-arvore.html'
// Processo com um documento de outra unidade aberto: o SEI mostra "Ciência", mas não "Assinar Documento".
const OUTRA_UNIDADE = 'paginas-sei/processo-documento-outra-unidade.html'
// Processo salvo na Direção-geral (PAL/REI/IFTO): lista de assinaturas em "Automática".
const DIRECAO = 'paginas-sei/SEI - 23236.022473_2026-47.html'
// Página com o script do SEI 5.0.4 (versão testada).
const COM_VERSAO = 'paginas-sei/formulario-documento.html'
// Quadro da janela de assinatura do SEI (o mesmo do T09 em sei-geral).
const ASSINAR = 'paginas-sei/SEI_IFTO - 3388682 - Ateste Fatura Serviços_files/controlador_OuJc.htm'

// A árvore salva abre o documento pelo endereço real (arvore_visualizar sem "salvo"), que o ajudante responde
// vazio: aqui ele recebe o quadro salvo do documento (com a barra de botões do SEI).
const DOCUMENTO_DO_DESPACHO = 'paginas-sei/Despacho-3392797-arvore_files/controlador_002_drzH.html'
async function servirDocumento (r, rel) {
  await r.contexto.route(u => { const q = new URL(u).searchParams; return q.get('acao') === 'arvore_visualizar' && !q.get('salvo') }, rota =>
    rota.fulfill({ status: 200, contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(SEI + '/sei/controlador.php?acao=arvore_visualizar&salvo=' + encodeURIComponent(rel))})</script>` }))
}

const listaGuardada = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('listaAssinaturas')).listaAssinaturas || null)
const guardarLista = (r, lista) => r.fundo.evaluate(l => chrome.storage.local.set({ listaAssinaturas: l }), lista)

// Pesquisa rápida do SEI (abrir o item): anota o texto pesquisado e responde 204, para a página ficar onde está
// (a página salva já é o processo do item). Anota só depois de responder: recarregar com a pesquisa no meio dá ERR_ABORTED.
async function pegarPesquisa (r) {
  r.pesquisas = []
  await r.contexto.route(u => new URL(u).searchParams.get('acao') === 'protocolo_pesquisa_rapida', async rota => {
    const texto = new URLSearchParams(rota.request().postData() || '').get('txtPesquisaRapida')
    await rota.fulfill({ status: 204, body: '' })
    r.pesquisas.push(texto)
  })
}

// Painel da lista (shadow DOM): classe, título, contador, texto, botões visíveis e caixa na tela.
const lerPainel = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="lista-assinaturas"]')
  const p = h && h.shadowRoot.querySelector('.painel')
  if (!p || h.style.display === 'none' || p.classList.contains('fechado')) return null
  const c = p.getBoundingClientRect()
  const item = p.querySelector('.item')
  return {
    classe: p.className,
    titulo: (p.querySelector('.cabecalho strong') || {}).textContent,
    contador: (p.querySelector('.contador') || {}).textContent,
    texto: p.textContent,
    botoes: [...p.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()),
    ciencia: Boolean(item && item.classList.contains('ciencia')),
    lista: [...p.querySelectorAll('ol.lista li')].map(li => li.textContent),
    caixa: { left: Math.round(c.left), top: Math.round(c.top), right: Math.round(c.right) }
  }
})
// Clica no botão do painel que começa com o texto (ou no item n da lista completa).
const noPainel = (pagina, texto) => pagina.evaluate(texto => {
  const p = document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot
  const b = [...p.querySelectorAll('button')].find(b => b.checkVisibility() && b.textContent.trim().startsWith(texto))
  if (!b) throw new Error('botão não encontrado no painel: ' + texto)
  b.click()
}, texto)
// Botão do SEI na barra do documento aberto (quadro da direita): anota o clique em window.clicados e não deixa o
// SEI agir (a janela de senha e o OK da ciência são do SEI, com a pessoa). Devolve o quadro.
async function vigiarBotaoDoSei (pagina, titulo) {
  const achado = await esperarEmQuadro(pagina, `#divArvoreAcoes a > img[title="${titulo}"]`)
  assert.ok(achado, 'botão do SEI não encontrado na página salva: ' + titulo)
  await achado.quadro.evaluate(titulo => {
    window.clicados = []
    document.querySelector(`#divArvoreAcoes a > img[title="${titulo}"]`).parentElement.addEventListener('click', e => { window.clicados.push(titulo); e.preventDefault(); e.stopImmediatePropagation() }, true)
  }, titulo)
  return achado.quadro
}
const esperarPainel = async (pagina, condicao) => { let p = null; await esperar(pagina, async () => { p = await lerPainel(pagina); return p && condicao(p) }); return p }

// Abre a página, clica em "Lista de assinaturas" na barra, cola o texto e clica em "Conferir e começar".
async function colar (r, pagina, texto) {
  await esperar(pagina, async () => (await botoesDaBarra(pagina)).includes('Lista de assinaturas'))
  await pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(b => b.textContent.trim() === 'Lista de assinaturas').click())
  await pagina.waitForTimeout(300)
  await pagina.evaluate(texto => {
    const raiz = document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot
    const caixa = raiz.querySelector('textarea')
    caixa.value = texto
    caixa.dispatchEvent(new Event('input'))
    ;[...raiz.querySelectorAll('button')].find(b => b.textContent === 'Conferir e começar').click()
  }, texto)
  await esperar(pagina, async () => Boolean(await listaGuardada(r)))
  return listaGuardada(r)
}
async function abrirComLista (r, rel, config = { listaAssinaturas: 'sempre' }) {
  await configurar(r, config)
  await pegarPesquisa(r)
  const pagina = await abrirSei(r, rel)
  pagina.on('dialog', d => d.accept())
  return pagina
}
const LISTA = '23236.023277/2026-90 - 3392797 assinar o despacho\n23236.021417/2026-95 - 3383423 dar ciência\n23236.011766/2026-07\n23236.011767/2026-71\n3383812'

test('T13 – Colar a lista: painel com "1/5", processo, documento e comentário; "Próximo ▶" pesquisa o item certo no SEI', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirComLista(r, DESPACHO)
    const lista = await colar(r, pagina, LISTA)
    assert.equal(lista.itens.length, 5, comConsola(r, lista))
    let p = await esperarPainel(pagina, p => /^1\/5/.test(p.contador))
    assert.ok(p, 'painel não abriu: ' + comConsola(r, await lerPainel(pagina)))
    assert.ok(/23236\.023277\/2026-90/.test(p.texto) && /3392797/.test(p.texto) && /assinar o despacho/.test(p.texto), 'processo, documento ou comentário faltando: ' + p.texto)
    assert.ok(p.caixa.left > 1400 / 2, 'painel não está à direita: ' + JSON.stringify(p.caixa))
    await esperar(pagina, async () => r.pesquisas.length > 0)
    assert.equal(r.pesquisas[0], '3392797', 'o primeiro item não abriu o documento')
    // Cada "Próximo ▶" pesquisa o documento do item (ou o processo, quando a linha não tem documento).
    for (const esperado of ['3383423', '23236.011766/2026-07']) {
      await noPainel(pagina, 'Próximo')
      await esperar(pagina, async () => r.pesquisas.includes(esperado))
    }
    assert.deepEqual(r.pesquisas.slice(0, 3), ['3392797', '3383423', '23236.011766/2026-07'], comConsola(r, r.pesquisas))
    p = await esperarPainel(pagina, p => /^3\/5/.test(p.contador))
    assert.ok(p && /Sem documento: abre o processo/.test(p.texto), 'item sem documento: ' + (p && p.texto))
  } finally { await r.fechar() }
})

test('T17, T18 – Feito e próximo, lista completa com ✓, ciência em destaque, minimizar e atalhos Alt+→ / Alt+←', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirComLista(r, DESPACHO)
    await colar(r, pagina, LISTA)
    // Item de ciência: etiqueta "Só dar ciência" (desde a v0.43.0 sem o azul: mesmo estilo das outras janelas).
    await noPainel(pagina, 'Próximo')
    let p = await esperarPainel(pagina, p => /^2\/5/.test(p.contador))
    assert.ok(p.ciencia && /Só dar ciência/.test(p.texto) && p.botoes.includes('Dar ciência e próximo'), 'item de ciência sem destaque: ' + JSON.stringify(p))
    // Itens sem documento: "✓ Feito e próximo" (sem "Assinar").
    await noPainel(pagina, 'Próximo')
    p = await esperarPainel(pagina, p => /^3\/5/.test(p.contador))
    assert.ok(!p.botoes.some(b => /Assinar/.test(b)), 'item sem documento mostra Assinar: ' + p.botoes)
    await noPainel(pagina, '✓ Feito e próximo')
    p = await esperarPainel(pagina, p => /^4\/5/.test(p.contador))
    await noPainel(pagina, '✓ Feito e próximo')
    p = await esperarPainel(pagina, p => /^5\/5/.test(p.contador))
    assert.equal(p.contador, '5/5 · 2 feitos', comConsola(r, p))
    await noPainel(pagina, '▼ Mostrar a lista completa (5)')
    p = await esperarPainel(pagina, p => p.lista.length === 5)
    assert.ok(p.botoes.includes('▲ Esconder a lista completa'), p.botoes.join(' | '))
    assert.deepEqual(p.lista.map(l => l[0]), ['•', '•', '✓', '✓', '•'], 'feitos sem ✓ na lista: ' + p.lista)
    // Clique num item da lista: abre esse item.
    await pagina.evaluate(() => document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot.querySelectorAll('ol.lista li button')[0].click())
    p = await esperarPainel(pagina, p => /^1\/5/.test(p.contador))
    assert.ok(p, 'o clique na lista não abriu o item 1')
    // Minimizar: sobra a barrinha com o contador; "▢" abre de novo.
    await pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot.querySelectorAll('button')].find(b => b.title === 'Minimizar').click())
    p = await esperarPainel(pagina, p => /minimizado/.test(p.classe))
    assert.ok(p && /^1\/5/.test(p.contador) && !/Próximo ▶/.test(p.texto), 'minimizado: ' + JSON.stringify(p))
    await pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent === '▢').click())
    p = await esperarPainel(pagina, p => !/minimizado/.test(p.classe))
    assert.ok(p, 'não voltou do minimizado')
    // Atalhos: na página e com o foco dentro de um quadro do SEI (a árvore).
    const tecla = (q, key) => q.evaluate(key => document.dispatchEvent(new KeyboardEvent('keydown', { key, altKey: true, bubbles: true, cancelable: true })), key)
    await tecla(pagina, 'ArrowRight')
    p = await esperarPainel(pagina, p => /^2\/5/.test(p.contador))
    assert.ok(p, 'Alt+→ não passou ao próximo')
    await tecla(pagina.frame('ifrArvore'), 'ArrowLeft')
    p = await esperarPainel(pagina, p => /^1\/5/.test(p.contador))
    assert.ok(p, 'Alt+← no quadro da árvore não voltou: ' + comConsola(r, await lerPainel(pagina)))
  } finally { await r.fechar() }
})

test('T15 – Painel arrastado fica no lugar e no item ao abrir o SEI de novo; "Lugar padrão" o devolve', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    let pagina = await abrirComLista(r, DESPACHO)
    await colar(r, pagina, LISTA)
    const antes = await esperarPainel(pagina, p => /^1\/5/.test(p.contador))
    // Arrasta pelo título.
    const x = antes.caixa.left + 60
    const y = antes.caixa.top + 12
    await pagina.mouse.move(x, y)
    await pagina.mouse.down()
    await pagina.mouse.move(x - 400, y + 150, { steps: 8 })
    await pagina.mouse.up()
    await esperar(pagina, async () => Boolean((await listaGuardada(r)).painel))
    await noPainel(pagina, 'Próximo')
    await noPainel(pagina, 'Próximo')
    await esperar(pagina, async () => (await listaGuardada(r)).posicao === 2)
    const movido = (await lerPainel(pagina)).caixa
    assert.ok(movido.left < antes.caixa.left - 300, 'o painel não mudou de lugar: ' + JSON.stringify(movido))
    // Navegador fechado e aberto de novo = outra página do SEI com o mesmo storage.
    await pagina.close()
    pagina = await abrirSei(r, DESPACHO)
    const depois = await esperarPainel(pagina, p => /^3\/5/.test(p.contador))
    assert.ok(depois, 'não voltou no item 3: ' + comConsola(r, await lerPainel(pagina)))
    assert.ok(Math.abs(depois.caixa.left - movido.left) <= 2 && Math.abs(depois.caixa.top - movido.top) <= 2, 'não voltou no mesmo lugar: ' + JSON.stringify([movido, depois.caixa]))
    await noPainel(pagina, 'Lugar padrão')
    await pagina.waitForTimeout(300)
    const padrao = (await lerPainel(pagina)).caixa
    // Lugar padrão: à direita (a altura muda com as outras janelas abertas, que ele não cobre).
    assert.ok(padrao.left > 1400 / 2 && Math.abs(padrao.right - antes.caixa.right) <= 20, '"Lugar padrão" não devolveu o painel à direita: ' + JSON.stringify([antes.caixa, padrao]))
  } finally { await r.fechar() }
})

test('T20, T23, T24 – "Assinar e próximo": clica em "Assinar Documento" do SEI; na janela do SEI assina com a senha preenchida; sem assinar, espera e "Cancelar a espera"', { skip: faltam(DESPACHO, ASSINAR) }, async () => {
  const r = await abrirNavegador()
  try {
    await servirDocumento(r, DOCUMENTO_DO_DESPACHO)
    const assinaturas = await arvoreComAssinaturas(r)
    // A data do documento salvo não é a de hoje: com as conferências ligadas, a extensão pararia o clique para perguntar
    // "Assinar mesmo assim?" (sites/sei/assinar-conferir.js) sempre que o documento já tivesse terminado de abrir.
    const pagina = await abrirComLista(r, DESPACHO, { listaAssinaturas: 'sempre', conferirData: false, conferirProcesso: false, conferirCargo: false })
    await colar(r, pagina, '23236.023277/2026-90 - 3392797\n23236.023277/2026-90 - 3391581')
    await esperarPainel(pagina, p => /^1\/2/.test(p.contador))
    // Nada é assinado pela extensão aqui: ela só clica no botão do SEI (que abre a janela da senha).
    const quadro = await vigiarBotaoDoSei(pagina, 'Assinar Documento')
    await noPainel(pagina, 'Assinar e próximo')
    await esperar(pagina, async () => (await quadro.evaluate(() => window.clicados.length)) > 0)
    assert.deepEqual(await quadro.evaluate(() => window.clicados), ['Assinar Documento'], comConsola(r, 'não clicou em "Assinar Documento" do SEI'))
    let p = await esperarPainel(pagina, p => /Aguardando a assinatura/.test(p.texto))
    assert.ok(p, 'sem "Aguardando a assinatura…": ' + comConsola(r, await lerPainel(pagina)))
    // T24: senha errada ou janela fechada: o SEI não recarrega a árvore como depois de assinar; o painel não avança.
    const recarregou = pagina.waitForEvent('framenavigated', f => f.name() === 'ifrArvore')
    await pagina.frame('ifrArvore').evaluate(() => location.reload())
    await recarregou
    await pagina.frame('ifrArvore').waitForLoadState('load')
    await pagina.waitForTimeout(1500)
    p = await lerPainel(pagina)
    assert.ok(/^1\/2/.test(p.contador) && /Aguardando a assinatura/.test(p.texto), 'avançou sem assinar: ' + JSON.stringify(p))
    await noPainel(pagina, 'Cancelar a espera')
    p = await esperarPainel(pagina, p => !/Aguardando/.test(p.texto))
    assert.ok(p && !(await listaGuardada(r)).pendente, '"Cancelar a espera" não voltou ao normal')

    // T23: janela de assinatura do SEI com a senha preenchida (o Firefox preenche): a extensão clica em "Assinar".
    await noPainel(pagina, 'Assinar e próximo')
    await esperar(pagina, async () => Boolean((await listaGuardada(r)).pendente))
    const janela = await abrirSei(r, ASSINAR, { acao: 'documento_assinar' })
    await janela.fill('#pwdSenha', 'senha-de-teste')
    await esperar(janela, async () => r.pedidos.some(q => q.metodo === 'POST' && q.acao === 'documento_assinar'), 60)
    assert.ok(r.pedidos.some(q => q.metodo === 'POST' && q.acao === 'documento_assinar'), comConsola(r, 'não assinou com a senha preenchida'))
    assert.equal((await listaGuardada(r)).pendente.enviado, true, 'não marcou a assinatura como enviada')
    await janela.close()
    assinaturas.push('3671153')
    // O SEI recarrega a árvore depois de assinar: o item fica ✓ e o painel abre o próximo.
    await pagina.frame('ifrArvore').evaluate(() => location.reload())
    p = await esperarPainel(pagina, p => /^2\/2/.test(p.contador))
    assert.ok(p && p.contador === '2/2 · 1 feito', 'não avançou depois de assinar: ' + comConsola(r, p))
    assert.equal((await listaGuardada(r)).itens[0].feito, true, 'item assinado sem ✓')
  } finally { await r.fechar() }
})

test('T25, T41 – Documento de outra unidade: "Dar ciência e próximo" clica em "Ciência" do SEI e avança com ✓; "Assinar e próximo" não assina e pede "Próximo"', { skip: faltam(OUTRA_UNIDADE) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirComLista(r, OUTRA_UNIDADE)
    await colar(r, pagina, '23236.022745/2026-17 - 3665790 dar ciência\n23236.022745/2026-17 - 3665790\n23236.022745/2026-17 - 3383049')
    await esperarPainel(pagina, p => /^1\/3/.test(p.contador))
    const quadro = await vigiarBotaoDoSei(pagina, 'Ciência')
    await noPainel(pagina, 'Dar ciência e próximo')
    await esperar(pagina, async () => (await quadro.evaluate(() => window.clicados.length)) > 0)
    assert.deepEqual(await quadro.evaluate(() => window.clicados), ['Ciência'], comConsola(r, 'não clicou em "Ciência"'))
    // Depois do OK do SEI, a árvore recarrega: o item fica ✓ e o painel abre o próximo.
    await pagina.frame('ifrArvore').evaluate(() => location.reload())
    let p = await esperarPainel(pagina, p => /^2\/3/.test(p.contador))
    assert.ok(p && p.contador === '2/3 · 1 feito', 'não avançou depois da ciência: ' + comConsola(r, await lerPainel(pagina)))
    // T41: documento de outro setor fora de bloco: o SEI não mostra "Assinar Documento"; a extensão não assina.
    await noPainel(pagina, 'Assinar e próximo')
    p = await esperarPainel(pagina, p => /não é possível assinar aqui/.test(p.texto))
    assert.ok(p && /clique em "Próximo"/.test(p.texto), 'sem o aviso de documento de outro setor: ' + comConsola(r, await lerPainel(pagina)))
    assert.ok(!(await listaGuardada(r)).pendente && /^2\/3/.test(p.contador), 'ficou esperando assinatura ou avançou')
    assert.ok(!r.pedidos.some(q => q.acao === 'documento_assinar'), 'pedido de assinatura enviado')
  } finally { await r.fechar() }
})

test('T39, T41 – Intervalo "processo - 3391581-3392797": a linha vira um item por documento feito no SEI (externos ficam de fora)', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirComLista(r, DESPACHO)
    await colar(r, pagina, '23236.023277/2026-90 - 3391581-3392797\n23236.011766/2026-07')
    await esperar(pagina, async () => r.pesquisas.length > 0)
    assert.equal(r.pesquisas[0], '23236.023277/2026-90', 'o intervalo não abriu o processo')
    // O SEI abre o processo pesquisado (aqui: a mesma página salva, de novo).
    await pagina.reload({ waitUntil: 'domcontentloaded' })
    let lista = null
    await esperar(pagina, async () => { lista = await listaGuardada(r); return lista.itens.length > 2 })
    assert.deepEqual(lista.itens.map(i => i.documento), ['3391581', '3392797', ''], comConsola(r, lista.itens))
    const p = await esperarPainel(pagina, p => /^1\/3/.test(p.contador))
    assert.ok(p && p.botoes.includes('Assinar e próximo'), 'sem "Assinar e próximo" no item do intervalo: ' + JSON.stringify(p))
  } finally { await r.fechar() }
})

test('T40 – Intervalo sem o processo ("3391581 a 3392797"): abre o primeiro documento e vira os documentos do processo dele', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirComLista(r, DESPACHO)
    await colar(r, pagina, '3391581 a 3392797')
    await esperar(pagina, async () => r.pesquisas.length > 0)
    assert.equal(r.pesquisas[0], '3391581', 'não abriu o primeiro documento')
    // O SEI abre o processo pesquisado (aqui: a mesma página salva, de novo).
    await pagina.reload({ waitUntil: 'domcontentloaded' })
    let lista = null
    await esperar(pagina, async () => { lista = await listaGuardada(r); return lista.itens.length > 1 })
    assert.deepEqual(lista.itens.map(i => i.documento), ['3391581', '3392797'], comConsola(r, lista.itens))
  } finally { await r.fechar() }
})

// T139: pergunta "Assinar mesmo assim?" ao separar o intervalo em documentos (spec teste-pergunta-lista-assinaturas).
// O documento 3392797 (id 3671153) responde com uma capa de outro processo: sempre divergente.
const CAPA_ERRADA = 'paginas-sei/SEI_IFTO - 3392584 - Capa de Processo.htm'
const perguntaDaLista = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="janela-assinar"]')
  return h ? { texto: h.shadowRoot.textContent, botoes: [...h.shadowRoot.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()) } : null
})
const clicarNaPerguntaDaLista = (pagina, texto) => pagina.evaluate(texto => [...document.querySelector('[data-extensao-ifto="janela-assinar"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === texto).click(), texto)
const aceitosGuardados = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('assinarAceitos')).assinarAceitos || null)

// Cada caso abre um navegador novo: o intervalo só é separado uma vez por lista.
async function comPerguntaDaLista (fn) {
  const r = await abrirNavegador()
  try {
    await r.contexto.route(u => u.searchParams.get('acao') === 'documento_visualizar' && u.searchParams.get('id_documento') === '3671153', rota => rota.fulfill(respostaHtml(lerSalvo(CAPA_ERRADA))))
    const pagina = await abrirComLista(r, DESPACHO)
    await colar(r, pagina, '23236.023277/2026-90 - 3391581-3392797')
    await esperar(pagina, async () => r.pesquisas.length > 0)
    // O SEI abre o processo pesquisado (aqui: a mesma página salva, de novo).
    await pagina.reload({ waitUntil: 'domcontentloaded' })
    let p = null
    await esperar(pagina, async () => { p = await perguntaDaLista(pagina); return Boolean(p) }, 200)
    assert.ok(p, 'sem a pergunta da lista. Console: ' + r.consola.filter(l => !/janela ajustada/.test(l)).join(' | '))
    await fn(r, pagina, p)
  } finally { await r.fechar() }
}
const fechouSemAceitar = async (r, pagina, motivo) => {
  await esperar(pagina, async () => !(await perguntaDaLista(pagina)))
  assert.equal(await perguntaDaLista(pagina), null, motivo + ' não fechou a pergunta')
  assert.equal(await aceitosGuardados(r), null, motivo + ' aceitou o documento')
}

test('T139 – Pergunta da lista: lista só o documento divergente; Esc, × e "Não, corrigir antes" só fecham', { skip: faltam(DESPACHO, CAPA_ERRADA) }, async () => {
  await comPerguntaDaLista(async (r, pagina, p) => {
    assert.match(p.texto, /Este documento da lista tem possíveis divergências\. Assinar mesmo assim\?/)
    assert.match(p.texto, /3392797/, 'a pergunta não cita o documento divergente')
    assert.ok(!/3391581/.test(p.texto), 'a pergunta cita o documento certo: ' + p.texto)
    await pagina.keyboard.press('Escape')
    await fechouSemAceitar(r, pagina, 'o Esc')
  })
  await comPerguntaDaLista(async (r, pagina) => {
    await clicarNaPerguntaDaLista(pagina, '×')
    await fechouSemAceitar(r, pagina, 'o ×')
  })
  await comPerguntaDaLista(async (r, pagina) => {
    await clicarNaPerguntaDaLista(pagina, 'Não, corrigir antes')
    await fechouSemAceitar(r, pagina, '"Não, corrigir antes"')
  })
})

test('T139 – Pergunta da lista: "Assinar mesmo assim" guarda o documento como aceito hoje', { skip: faltam(DESPACHO, CAPA_ERRADA) }, async () => {
  await comPerguntaDaLista(async (r, pagina) => {
    await clicarNaPerguntaDaLista(pagina, 'Assinar mesmo assim')
    let aceitos = null
    await esperar(pagina, async () => { aceitos = await aceitosGuardados(r); return Boolean(aceitos) })
    const hoje = await pagina.evaluate(() => new Date().toLocaleDateString('sv-SE'))
    assert.deepEqual(aceitos, { dia: hoje, numeros: ['3392797'] }, 'deve aceitar só o documento divergente, para hoje')
  })
})

test('T45 – Direção-geral (Automática): painel da lista continua na tela ao abrir o processo e depois do F5', { skip: faltam(DIRECAO) }, async () => {
  const r = await abrirNavegador()
  try {
    const lista = await abrirComLista(r, DIRECAO, { listaAssinaturas: 'automatica' })
    await colar(r, lista, LISTA)
    await esperar(lista, async () => r.pesquisas.length > 0)
    // O SEI abre o processo pesquisado: outra página (a mesma salva), sem clicar no ícone da extensão.
    await lista.close()
    const pagina = await abrirSei(r, DIRECAO)
    let p = await esperarPainel(pagina, p => /^1\/5/.test(p.contador))
    assert.ok(p, 'painel sumiu ao abrir o processo: ' + comConsola(r, await lerPainel(pagina)))
    await pagina.reload({ waitUntil: 'load' })
    p = await esperarPainel(pagina, p => /^1\/5/.test(p.contador))
    assert.ok(p, 'painel sumiu depois do F5: ' + comConsola(r, await lerPainel(pagina)))
  } finally { await r.fechar() }
})

// ---------- Configurações e janela do ícone (páginas da própria extensão) ----------
const abrirExtensao = async (r, caminho) => {
  const pagina = await r.contexto.newPage()
  await pagina.goto(`chrome-extension://${r.extensaoId}/${caminho}`)
  await pagina.waitForTimeout(500)
  return pagina
}
// Escolhe a opção da lista de assinaturas (o grupo "Direção-geral" fica escondido até ser aberto pelo menu).
const escolher = (pagina, valor) => pagina.evaluate(v => document.querySelector(`input[name="listaAssinaturas"][value="${v}"]`).click(), valor)
const configuracoesGuardadas = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('configuracoes')).configuracoes)

test('T19 – Opção "Lista de assinaturas" nas configurações: Desligada some, Sempre ligada aparece em outra unidade; a escolha fica guardada', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    const opcoes = await abrirExtensao(r, 'configuracoes/index.html')
    // Processo salvo na CGOC (não é a Direção-geral): em "Automática" a lista não aparece.
    let sei = await abrirSei(r, DESPACHO)
    await sei.waitForTimeout(2500)
    assert.ok(!(await botoesDaBarra(sei)).includes('Lista de assinaturas'), 'lista na CGOC com Automática')
    await escolher(opcoes, 'sempre')
    await esperar(opcoes, async () => (await configuracoesGuardadas(r)).listaAssinaturas === 'sempre')
    await sei.reload({ waitUntil: 'load' })
    await esperar(sei, async () => (await botoesDaBarra(sei)).includes('Lista de assinaturas'))
    assert.ok((await botoesDaBarra(sei)).includes('Lista de assinaturas'), comConsola(r, 'sem a lista com Sempre ligada'))
    // Com uma lista guardada, "Desligada" esconde o painel.
    await guardarLista(r, { itens: [{ processo: '23236.023277/2026-90', documento: '3392797' }], posicao: 0 })
    await esperarPainel(sei, p => /^1\/1/.test(p.contador))
    await escolher(opcoes, 'desligada')
    await esperar(opcoes, async () => (await configuracoesGuardadas(r)).listaAssinaturas === 'desligada')
    await sei.close()
    sei = await abrirSei(r, DESPACHO)
    await sei.waitForTimeout(2500)
    assert.equal(await lerPainel(sei), null, 'painel com a lista Desligada')
    assert.ok(!(await botoesDaBarra(sei)).includes('Lista de assinaturas'), 'botão com a lista Desligada')
    // Reabrir as configurações: a escolha continua marcada.
    const de = await abrirExtensao(r, 'configuracoes/index.html')
    assert.ok(await de.isChecked('input[name="listaAssinaturas"][value="desligada"]'), 'a escolha não ficou marcada')
  } finally { await r.fechar() }
})

test('T32, T42, T69, T86 – Configurações: Geral primeiro, unidades com Automática/Sempre ligada/Desligada, página larga, Dicas e "Erros e sugestões"', async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirExtensao(r, 'configuracoes/index.html')
    const v = await pagina.evaluate(() => {
      const secao = id => document.getElementById(id)
      const opcoes = nome => [...document.querySelectorAll(`input[name="${nome}"]`)].map(i => i.closest('label').textContent.trim().split(/[\s(–]+/).slice(0, 2).join(' '))
      const links = id => [...secao(id).querySelectorAll('a')].map(a => ({ href: a.href, alvo: a.target, texto: a.textContent }))
      const main = document.querySelector('main')
      return {
        grupos: [...document.querySelectorAll('main > section > h2')].map(h => h.textContent),
        lista: opcoes('listaAssinaturas'),
        sicaf: opcoes('incluirSicaf'),
        largura: Math.round(main.getBoundingClientRect().width),
        cortado: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        dicas: secao('dicas').textContent,
        dicasLinks: links('dicas'),
        ajuda: secao('ajuda').textContent,
        ajudaLinks: links('ajuda')
      }
    })
    assert.equal(v.grupos[0], 'Geral', 'Geral não é o primeiro: ' + v.grupos)
    assert.ok(v.grupos.some(g => /Direção-geral/.test(g)) && v.grupos.some(g => /SICAF/.test(g)), 'faltam os grupos das unidades: ' + v.grupos)
    assert.deepEqual(v.lista.map(t => t.split(' ')[0]), ['Automática', 'Sempre', 'Desligada'], JSON.stringify(v.lista))
    // v0.55.0: o SICAF não tem mais "Sempre ligada" (a janela abre pelo menu do CNPJ).
    assert.deepEqual(v.sicaf.map(t => t.split(' ')[0]), ['Automática', 'Desligada'], JSON.stringify(v.sicaf))
    // T69: a página usa boa parte da tela (janela de 1400 px), sem rolagem para o lado.
    assert.ok(v.largura >= 700 && !v.cortado, 'página estreita ou cortada: ' + JSON.stringify({ largura: v.largura, cortado: v.cortado }))
    // T86: dicas da senha do SEI e de diminuir PDF, com links que abrem em outra aba.
    assert.match(v.dicas, /Só a senha do SEI/)
    for (const site of [/ilovepdf\.com/, /pdf24\.org/]) assert.ok(v.dicasLinks.some(l => site.test(l.href) && l.alvo === '_blank'), 'link da dica: ' + JSON.stringify(v.dicasLinks))
    // T42: procurar a CGOC; "abrir um pedido" abre a página de pedidos numa nova aba.
    assert.match(v.ajuda, /Erros e sugestões de melhoria/)
    assert.match(v.ajuda, /CGOC/)
    const pedido = v.ajudaLinks.find(l => l.texto === 'abrir um pedido')
    assert.ok(pedido && /\/issues\/new$/.test(pedido.href) && pedido.alvo === '_blank', 'link "abrir um pedido": ' + JSON.stringify(v.ajudaLinks))
  } finally { await r.fechar() }
})

test('T03, T21, T77 – Janela do ícone: nome e versão, abre as Configurações; sem "SEI reconhecido"; textos da atualização sem termos técnicos', { skip: faltam(COM_VERSAO) }, async () => {
  const r = await abrirNavegador()
  try {
    const versao = await r.fundo.evaluate(() => chrome.runtime.getManifest().version)
    // A página de versões responde no lugar da internet (nenhum pedido sai do teste).
    await r.contexto.route(u => new URL(u).host === 'api.github.com', rota => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ tag_name: 'v99.0.0', html_url: 'https://github.com/x/y/releases/tag/v99.0.0', assets: [{ name: 'extensao-ifto-99.0.0.xpi', browser_download_url: 'https://github.com/x.xpi' }] }) }))
    // Página do SEI com a versão no endereço do script (js/sei.js?5.0.4…): o SEI fica reconhecido.
    await (await abrirSei(r, COM_VERSAO, { acao: 'procedimento_trabalhar' })).waitForTimeout(1500)
    const janela = await abrirExtensao(r, 'janela/index.html')
    const ler = () => janela.evaluate(() => ({ texto: document.body.innerText, aviso: document.getElementById('sei').hidden ? '' : document.getElementById('sei').textContent }))
    let j = await ler()
    assert.match(j.texto, /Extensão IFTO Palmas/)
    assert.ok(j.texto.includes('Versão ' + versao), 'sem a versão: ' + j.texto)
    // T77: SEI aberto na versão testada: nenhuma mensagem sobre o SEI.
    assert.ok(!/reconhecid/i.test(j.texto) && j.aviso === '', 'mensagem do SEI na janela: ' + j.texto)
    // T21: "Procurar atualização" fala só do que acontece.
    await janela.click('#procurar-atualizacao')
    await esperar(janela, async () => /Versão 99\.0\.0 disponível/.test((await ler()).texto))
    j = await ler()
    assert.match(j.texto, /Versão 99\.0\.0 disponível/, j.texto)
    assert.ok(!/GitHub|Actions|código|release|API/i.test(j.texto), 'texto de programador: ' + j.texto)
    // T03: "Configurações" abre a página das configurações numa aba.
    const [aba] = await Promise.all([r.contexto.waitForEvent('page'), janela.click('#abrir-configuracoes')])
    await aba.waitForLoadState()
    assert.match(aba.url(), /configuracoes\/index\.html/)
  } finally { await r.fechar() }
})

// ---------- SICAF da nota fiscal "Desligada" ----------
const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
// Seleciona um texto posto na página principal do processo; devolve o texto do botão que a extensão mostra (ou '').
async function selecionar (pagina, texto) {
  await pagina.evaluate(texto => {
    let s = document.getElementById('teste-selecao')
    if (!s) { s = document.createElement('p'); s.id = 'teste-selecao'; Object.assign(s.style, { position: 'fixed', top: '300px', left: '300px', background: '#fff', zIndex: 5 }); document.body.append(s) }
    s.textContent = texto
    const faixa = document.createRange()
    faixa.selectNodeContents(s)
    window.getSelection().removeAllRanges()
    window.getSelection().addRange(faixa)
  }, texto)
  await pagina.waitForTimeout(800)
  return pagina.evaluate(() => { const h = document.querySelector('[data-extensao-ifto="cnpj-selecionado"]'); return h ? h.shadowRoot.textContent.replace(/\s+/g, ' ').trim() : '' })
}

test('T62 – SICAF da nota fiscal "Desligada": nenhum botão ao selecionar o CNPJ, nem aviso de notas sem SICAF, nem "Incluir SICAF"', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    // Controle: na CGOC, em "Automática" (sem escolha gravada dos documentos do CNPJ, como quem atualizou), o CNPJ
    // selecionado mostra o botão (e um texto que não é CNPJ, não).
    await configurar(r, { documentosCnpj: '' })
    let pagina = await abrirSei(r, DUAS_FATURAS)
    await pagina.waitForTimeout(2000)
    assert.equal(await selecionar(pagina, 'texto qualquer 123'), '', 'botão num texto que não é CNPJ')
    assert.match(await selecionar(pagina, '07.783.734/0001-33'), /Incluir/, comConsola(r, 'sem botão na CGOC em Automática'))
    await pagina.close()
    // v0.40.0: o botão do CNPJ segue as caixas "Ao selecionar um CNPJ" (instalação nova: nenhuma marcada).
    await configurar(r, { incluirSicaf: 'desligada', documentosCnpj: 'nenhum' })
    pagina = await abrirSei(r, DUAS_FATURAS)
    await pagina.waitForTimeout(5000)
    assert.equal(await selecionar(pagina, '07.783.734/0001-33'), '', 'botão do CNPJ com a opção Desligada')
    const barra = await botoesDaBarra(pagina)
    assert.ok(!barra.some(b => /SICAF|Simples/i.test(b)), 'botão do SICAF na barra com a opção Desligada: ' + barra.join(', '))
  } finally { await r.fechar() }
})
