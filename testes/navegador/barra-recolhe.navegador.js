// v0.55.2: a barra de botões recolhe sozinha com uma janela da extensão aberta e volta quando a janela fecha.
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, configurar, faltam } = require('./ajudantes.js')
const { clicarNaBarra, esperarBotao } = require('./ajudantes-janelas.js')

const ABERTO = 'paginas-sei/SEI - 23236.005567_2026-51.html'
const JANELAS = '[data-extensao-ifto]:not([data-extensao-ifto="barra"])'
const estado = pagina => pagina.evaluate(fonte => {
  const barra = document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelector('.barra')
  const janelas = [...document.querySelectorAll(fonte)].filter(q => q.shadowRoot && q.shadowRoot.querySelector('button.fechar'))
  return { recolhida: barra.classList.contains('recolhida'), janelas: janelas.length }
}, JANELAS)

test('T601 – Barra recolhe sozinha com janela aberta e abre ao fechar a janela', { skip: faltam(ABERTO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { consultarHabilitacao: 'sempre' })
    const pagina = await abrirSei(r, ABERTO, { acao: 'procedimento_trabalhar' })
    const { achado } = await esperarBotao(pagina, /Consultar habilitação/)
    assert.ok(achado, 'sem o botão "Consultar habilitação"')
    assert.equal((await estado(pagina)).recolhida, false, 'a barra já começou recolhida')
    await clicarNaBarra(pagina, /Consultar habilitação/)
    await pagina.waitForTimeout(1500)
    const aberta = await estado(pagina)
    assert.ok(aberta.janelas > 0, 'a janela não abriu. Console: ' + r.consola.join(' | '))
    assert.equal(aberta.recolhida, true, 'a barra não recolheu com a janela aberta. Console: ' + r.consola.join(' | '))
    await pagina.evaluate(fonte => [...document.querySelectorAll(fonte)].find(q => q.shadowRoot && q.shadowRoot.querySelector('button.fechar')).shadowRoot.querySelector('button.fechar').click(), JANELAS)
    await pagina.waitForTimeout(1000)
    const fechada = await estado(pagina)
    assert.equal(fechada.janelas, 0, 'a janela não fechou')
    assert.equal(fechada.recolhida, false, 'a barra não voltou ao fechar a janela')
  } finally { await r.fechar() }
})
