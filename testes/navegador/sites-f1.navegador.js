// Grupo F (spec testes-no-navegador): barra IFTO, processo novo, menu do CNPJ fora da CGOC e aviso da formatação da AGU
// em "Automática". Páginas do SEI salvas; nada é salvo no SEI.
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, abrirSei, seiFalso, abrirEndereco, botoesDaBarra, configurar, faltam, SALVOS, SEI, comConsola, esperar, lerSalvo, respostaHtml, esperarJanela, lerJanela, naJanela } = require('./ajudantes.js')

const ABERTO_OUTRA_UNIDADE = 'paginas-sei/SEI - 23236.005567_2026-51.html' // aberto em GAC/DAP/PAL/REI/IFTO
const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html' // CGOC, aberto
const FECHADO = 'paginas-sei/SEI - 23236.019425_2022-48.html' // fechado na unidade
const FOLHA_PENDENTE = 'paginas-sei/processo-folha-pendente.html'
const PROCESSO_NOVO = 'paginas-sei/Novo-processo-sei.html'

// ---------- T470: processo novo ----------
test('T470 – Iniciar Processo: "Público" já vem marcado e aparece o aviso amarelo para conferir antes de salvar', { skip: faltam(PROCESSO_NOVO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirSei(r, PROCESSO_NOVO, { acao: 'procedimento_gerar_relacionado' })
    let quadro = null
    await esperar(pagina, async () => { quadro = pagina.frames().find(f => /optPublico|procedimento_gerar/.test(f.url())) || pagina.mainFrame(); return quadro.evaluate(() => document.getElementById('optPublico') && document.getElementById('optPublico').checked).catch(() => false) }, 60)
    const nivel = await quadro.evaluate(() => [...document.querySelectorAll('input[name="rdoNivelAcesso"]:checked')].map(e => e.id))
    assert.deepEqual(nivel, ['optPublico'], comConsola(r, nivel))
    const aviso = await esperarAviso(pagina)
    assert.ok(aviso && /confira/i.test(aviso.texto), 'sem o aviso para conferir: ' + JSON.stringify(aviso))
    assert.equal(r.pedidos.filter(p => p.metodo === 'POST').length, 0, 'a extensão salvou algo')
  } finally { await r.fechar() }
})
async function esperarAviso (pagina) {
  let achado = null
  await esperar(pagina, async () => {
    for (const q of pagina.frames()) {
      achado = await q.evaluate(() => {
        const h = [...document.querySelectorAll('[data-extensao-ifto]')].find(e => /confira/i.test((e.shadowRoot || e).textContent))
        return h ? { texto: (h.shadowRoot || h).textContent.replace(/\s+/g, ' ').trim() } : null
      }).catch(() => null)
      if (achado) return true
    }
    return false
  }, 60)
  return achado
}

// ---------- barra (T474, T475) ----------
const estadoDaBarra = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="barra"]')
  const barra = h.shadowRoot.querySelector('.barra')
  const c = barra.getBoundingClientRect()
  const botao = txt => [...h.shadowRoot.querySelectorAll('.topo button')].find(b => b.textContent.trim() === txt)
  const t = h.shadowRoot.querySelector('.topo').getBoundingClientRect()
  return { x: c.x, y: c.y, alto: c.height, fechada: barra.classList.contains('fechada'), recolhida: barra.classList.contains('recolhida'), visivel: barra.checkVisibility(), topo: { x: t.x, y: t.y, w: t.width, h: t.height }, min: Boolean(botao('–')), fechar: Boolean(botao('×')), botoesVisiveis: [...h.shadowRoot.querySelectorAll('.botoes button')].filter(b => b.checkVisibility()).length }
})
const clicarNoTopo = (pagina, txt) => pagina.evaluate(t => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.topo button')].find(b => b.textContent.trim() === t).click(), txt)

test('T474 – Barra IFTO: arrasta pelo topo e fica onde soltou; "–" deixa só o topo (de novo abre); "×" fecha até recarregar', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirSei(r, DUAS_FATURAS)
    await esperar(pagina, async () => (await botoesDaBarra(pagina)).length > 0, 60)
    const antes = await estadoDaBarra(pagina)
    assert.ok(antes.min && antes.fechar, 'a barra não tem "–" e "×"')
    // Arrastar pela marca "IFTO" (início do topo) para a esquerda e para baixo.
    const x = antes.topo.x + 12
    const y = antes.topo.y + antes.topo.h / 2
    await pagina.mouse.move(x, y)
    await pagina.mouse.down()
    await pagina.mouse.move(x - 300, y + 150, { steps: 8 })
    await pagina.mouse.up()
    await pagina.waitForTimeout(400)
    const movida = await estadoDaBarra(pagina)
    assert.ok(Math.abs(movida.x - (antes.x - 300)) < 25 && Math.abs(movida.y - (antes.y + 150)) < 25, 'a barra não foi para onde soltou: ' + JSON.stringify({ antes, movida }))
    // Continua lá depois de uma pausa.
    await pagina.waitForTimeout(800)
    const depois = await estadoDaBarra(pagina)
    assert.ok(Math.abs(depois.x - movida.x) < 2 && Math.abs(depois.y - movida.y) < 2, 'a barra saiu do lugar sozinha')
    await clicarNoTopo(pagina, '–')
    const min = await estadoDaBarra(pagina)
    assert.ok(min.recolhida && min.botoesVisiveis === 0 && min.alto < movida.alto, 'o "–" não deixou só o topo: ' + JSON.stringify(min))
    await clicarNoTopo(pagina, '–')
    const aberta = await estadoDaBarra(pagina)
    assert.ok(!aberta.recolhida && aberta.botoesVisiveis > 0, 'clicar de novo não abriu: ' + JSON.stringify(aberta))
    await clicarNoTopo(pagina, '×')
    const fechada = await estadoDaBarra(pagina)
    assert.ok(fechada.fechada && !fechada.visivel, 'o "×" não fechou: ' + JSON.stringify(fechada))
    assert.ok(r.consola.some(l => /barra.*fechada pela pessoa/.test(l)), comConsola(r, 'sem linha do console da barra fechada'))
    await pagina.reload({ waitUntil: 'load' })
    await esperar(pagina, async () => (await botoesDaBarra(pagina)).length > 0, 60)
    assert.ok((await botoesDaBarra(pagina)).length > 0, 'a barra não voltou ao recarregar')
  } finally { await r.fechar() }
})

test('T475 – Botão "Folha de Encaminhamento" na barra: processo aberto na unidade (CGOC) sim; fechado na unidade não', { skip: faltam(FOLHA_PENDENTE, FECHADO) }, async () => {
  const r = await abrirNavegador()
  try {
    const aberto = await abrirSei(r, FOLHA_PENDENTE)
    await esperar(aberto, async () => (await botoesDaBarra(aberto)).includes('Folha de Encaminhamento'), 60)
    const lista = await botoesDaBarra(aberto)
    assert.ok(lista.includes('Folha de Encaminhamento'), 'sem o botão no processo aberto: ' + lista.join(', '))
    const fechado = await abrirSei(r, FECHADO)
    await fechado.waitForTimeout(3500)
    const l2 = await botoesDaBarra(fechado)
    assert.ok(!l2.includes('Folha de Encaminhamento'), 'botão no processo fechado: ' + l2.join(', '))
  } finally { await r.fechar() }
})

// ---------- T478: CNPJ selecionado fora da CGOC ----------
// Mesmo caminho do clique no menu (o teste não abre o menu do botão direito): o fundo leva o CNPJ para a aba do SEI.
async function menuDoCnpj (r, texto) {
  await r.fundo.evaluate(async texto => {
    const achado = ExtensaoIFTO.sicaf.cnpjDaSelecao(texto)
    const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' })
    // eslint-disable-next-line no-undef
    await levarParaOSei({ tipo: 'sicafCnpj', cnpj: achado ? achado.cnpj : null, valido: Boolean(achado && achado.valido), texto, origem: 'menu', endereco: aba.url, textoDoDocumento: '' }, aba)
  }, texto)
}

test('T478 – Fora da CGOC com SICAF Automática e nenhum documento marcado: sem "Incluir SICAF"; o menu do CNPJ abre a janela dizendo que nada está marcado, com "Abrir configurações"', { skip: faltam(ABERTO_OUTRA_UNIDADE) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { incluirSicaf: 'automatica', documentosCnpj: '' })
    const pagina = await abrirSei(r, ABERTO_OUTRA_UNIDADE)
    await pagina.waitForTimeout(3000)
    const lista = await botoesDaBarra(pagina)
    assert.ok(!lista.includes('Incluir SICAF'), 'apareceu "Incluir SICAF": ' + lista.join(', '))
    await menuDoCnpj(r, '05.929.934/0001-26')
    const j = await esperarJanela(pagina, j => /Incluir documentos do CNPJ/.test(j.titulo))
    assert.ok(j && /nenhum documento/i.test(j.texto), comConsola(r, j))
    assert.ok(j.botoes.some(b => b.texto === 'Abrir configurações'), 'sem "Abrir configurações": ' + JSON.stringify(j.botoes))
  } finally { await r.fechar() }
})

// ---------- T483: janela móvel sobre o quadro do documento ----------
test('T483 – Janela do CNPJ com o formulário de documento externo aberto no processo: arrastar pelo título leva a janela para onde soltar', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { incluirSicaf: 'sempre', documentosCnpj: 'sicaf,simples' })
    await seiFalso(r)
    const pagina = await abrirSei(r, DUAS_FATURAS)
    await pagina.waitForTimeout(2000)
    // O quadro da direita passa a mostrar o Incluir Documento (como no SEI, depois de "Externo" o formulário vem no mesmo quadro).
    await pagina.frame('ifrConteudoVisualizacao').goto(`${SEI}/sei/controlador.php?acao=documento_escolher_tipo&id_procedimento=1`)
    await menuDoCnpj(r, '05.929.934/0001-26')
    assert.ok(await esperarJanela(pagina, j => /Incluir documentos do CNPJ/.test(j.titulo)), comConsola(r, 'janela do CNPJ não abriu'))
    await pagina.waitForTimeout(500)
    const lugar = () => pagina.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); const t = h.shadowRoot.querySelector('.topo').getBoundingClientRect(); return { x: t.x, y: t.y, tx: t.x + 30, ty: t.y + t.height / 2 } })
    const antes = await lugar()
    await pagina.mouse.move(antes.tx, antes.ty)
    await pagina.mouse.down()
    await pagina.mouse.move(antes.tx - 200, antes.ty + 120, { steps: 8 })
    await pagina.mouse.up()
    await pagina.waitForTimeout(400)
    const depois = await lugar()
    assert.ok(Math.abs(depois.x - (antes.x - 200)) < 30 && Math.abs(depois.y - (antes.y + 120)) < 30, 'a janela não foi para onde soltou: ' + JSON.stringify({ antes, depois }))
  } finally { await r.fechar() }
})
