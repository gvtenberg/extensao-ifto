// Grupo C (etapa 5, parte 2): janelas e quadros (ajuste ao tamanho da tela, duas janelas iguais, lista de assinaturas, caixa de avisos).
/* global chrome, getComputedStyle, Event */
const test = require('node:test')
const assert = require('node:assert')
const path = require('path')
const { abrirNavegador, abrirSei, configurar, faltam, comConsola, esperar, SALVOS } = require('./ajudantes.js')
const { janelasAbertas, esperarJanela, clicarNaJanela, esperarBotao, clicarNaBarra } = require('./pecas-grupo-c.js')

const CONTROLE = 'paginas-sei/SEI - Controle de Processos.html'
const OBS = ['OB 2026OB000627 - C M S MATOS LTDA.pdf', 'OB 2026OB000630 - TELECOMUNICACOES BRASILIA LTDA.pdf', 'OB 2026OB000667 - BANCO DO BRASIL SA.pdf', 'OB 2026OB000669 - PRIMASOFT INFORMATICA LTDA.pdf']
const SEM_OBS = faltam(CONTROLE, ...OBS.map(o => 'documentos-externos-sei/' + o))

test('T461 – Janela das Ordens Bancárias se ajusta quando a altura da tela diminui: título e botões ficam na tela, sem cobrir a barra IFTO (com pouca altura a janela vai para o lado dela)', { skip: SEM_OBS }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { ordensBancarias: 'sempre' })
    const pagina = await abrirSei(r, CONTROLE, { acao: 'procedimento_controlar' })
    await esperarBotao(pagina, /^Ordens Bancárias$/)
    await clicarNaBarra(pagina, /^Ordens Bancárias$/)
    await esperarJanela(pagina, /Arraste para cá os PDFs/)
    const [seletor] = await Promise.all([pagina.waitForEvent('filechooser'), clicarNaJanela(pagina, 'Escolher arquivos')])
    await seletor.setFiles(OBS.map(o => path.join(SALVOS, 'documentos-externos-sei', o)))
    await esperarJanela(pagina, /Começar \(\d+\)/, 30000)
    const medir = () => pagina.evaluate(() => {
      const raiz = document.querySelector('[data-extensao-ifto="janela"]').shadowRoot
      const barra = Math.max(...[...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.getBoundingClientRect().bottom))
      // Os dois quadros fixos (a barra IFTO e a janela): se um cobre parte do outro.
      const quadro = raizDe => [...document.querySelector(raizDe).shadowRoot.children].find(f => f.tagName !== 'STYLE' && getComputedStyle(f).position === 'fixed').getBoundingClientRect()
      const [b, j] = [quadro('[data-extensao-ifto="barra"]'), quadro('[data-extensao-ifto="janela"]')]
      const sobrepoe = b.left < j.right && j.left < b.right && b.top < j.bottom && j.top < b.bottom
      return { sobrepoe, barra, topo: raiz.querySelector('.topo').getBoundingClientRect().top, botoes: raiz.querySelector('.botoes').getBoundingClientRect().bottom, alturaTela: innerHeight }
    })
    for (const altura of [900, 520, 420]) {
      await pagina.setViewportSize({ width: 1400, height: altura })
      await pagina.waitForTimeout(1200)
      const m = await medir()
      assert.ok(!m.sobrepoe, `a janela cobre a barra IFTO com altura ${altura}: ` + JSON.stringify(m))
      if (altura === 900) assert.ok(m.topo >= m.barra - 1, 'a janela cobre a barra IFTO: ' + JSON.stringify(m))
      assert.ok(m.topo >= 0, `título fora da tela com altura ${altura}: ` + JSON.stringify(m))
      assert.ok(m.botoes <= m.alturaTela + 1, `botões fora da tela com altura ${altura}: ` + JSON.stringify(m))
    }
    assert.ok(r.consola.some(l => /janela ajustada ao espaço livre da tela/.test(l)), comConsola(r, 'linha do ajuste'))
  } finally { await r.fechar() }
})

// ---------- Lista de assinaturas (Direção-geral) ----------
const DIRECAO = 'paginas-sei/SEI - 23236.022473_2026-47.html'
const LISTA = '23236.023277/2026-90 - 3392797 assinar o despacho\n23236.021417/2026-95 - 3383423 dar ciência'
const listaGuardada = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('listaAssinaturas')).listaAssinaturas || null)
const painelAberto = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="lista-assinaturas"]')
  const p = h && h.shadowRoot.querySelector('.painel')
  return Boolean(p && h.style.display !== 'none' && !p.classList.contains('fechado'))
})
const noPainel = (pagina, texto) => pagina.evaluate(texto => {
  const p = document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot
  const b = [...p.querySelectorAll('button')].find(b => b.checkVisibility() && b.textContent.trim() === texto)
  if (!b) throw new Error('botão não encontrado no painel: ' + texto)
  b.click()
}, texto)
const abrirPelaBarra = async pagina => {
  await esperarBotao(pagina, /^Lista de assinaturas$/)
  await clicarNaBarra(pagina, /^Lista de assinaturas$/)
  await pagina.waitForTimeout(400)
}

test('T451 – Lista de assinaturas: texto de ajuda escuro; × do "Colar lista" faz o mesmo que "Cancelar"; × da lista aberta pergunta antes de apagar', { skip: faltam(DIRECAO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { listaAssinaturas: 'sempre' })
    await r.contexto.route(u => new URL(u).searchParams.get('acao') === 'protocolo_pesquisa_rapida', rota => rota.fulfill({ status: 204, body: '' }))
    const pagina = await abrirSei(r, DIRECAO)
    const perguntas = []
    let responder = false
    pagina.on('dialog', d => { perguntas.push(d.message()); responder ? d.accept() : d.dismiss() })
    await abrirPelaBarra(pagina)
    assert.ok(await painelAberto(pagina), 'o painel "Colar lista" não abriu')
    // Texto de ajuda escuro e legível (cor com luminosidade baixa).
    const cor = await pagina.evaluate(() => getComputedStyle(document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot.querySelector('.apoio')).color)
    const [vermelho, verde, azul] = cor.match(/\d+/g).map(Number)
    assert.ok(0.299 * vermelho + 0.587 * verde + 0.114 * azul < 120, 'texto de ajuda claro demais: ' + cor)
    await noPainel(pagina, '×')
    await pagina.waitForTimeout(300)
    assert.ok(!(await painelAberto(pagina)), 'o × do "Colar lista" não fechou')
    assert.equal(await listaGuardada(r), null)
    // Cola uma lista e começa.
    await abrirPelaBarra(pagina)
    await pagina.evaluate(texto => {
      const raiz = document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot
      const caixa = raiz.querySelector('textarea')
      caixa.value = texto
      caixa.dispatchEvent(new Event('input'))
      ;[...raiz.querySelectorAll('button')].find(b => b.textContent === 'Conferir e começar').click()
    }, LISTA)
    await esperar(pagina, async () => Boolean(await listaGuardada(r)))
    assert.ok(await listaGuardada(r), 'a lista não foi guardada')
    // Com a lista aberta o × pergunta; "Cancelar" na pergunta mantém a lista.
    await noPainel(pagina, '×')
    await pagina.waitForTimeout(500)
    assert.deepEqual(perguntas, ['Apagar a lista de assinaturas deste navegador?'])
    assert.ok(await listaGuardada(r), 'apagou sem confirmar')
    responder = true
    await noPainel(pagina, '×')
    await esperar(pagina, async () => !(await listaGuardada(r)))
    assert.equal(await listaGuardada(r), null, 'confirmou e a lista continuou guardada')
  } finally { await r.fechar() }
})
