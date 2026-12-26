// Cadastro do Instrumento de Cobrança quando o preenchimento não termina e a pessoa salva antes (peças em ic-e4-comum.js).
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const { FALTA, ANO, campusNe, comCadastro, NO_QUADRO, comConsola } = require('./ic-e4-comum.js')

const doQuadro = aba => aba.evaluate(seletor => (((document.querySelector(seletor) || {}).shadowRoot || document).querySelector('.janela') || { textContent: '' }).textContent.replace(/\s+/g, ' '), NO_QUADRO)
const guardado = (r, chave) => r.fundo.evaluate(async c => (await chrome.storage.local.get(c))[c], chave)
async function ate (aba, teste, vezes = 100) {
  let valor = await teste()
  for (let i = 0; i < vezes && !valor; i++) { await aba.waitForTimeout(200); valor = await teste() }
  return valor
}

test('T711 – Preenchimento parado: a janela mostra o passo e avisa a demora; salvando à mão, a espera do PDF já está guardada e a nota não volta a preencher outro cadastro', { skip: FALTA }, async () => {
  // O pedido de preenchimento nunca responde (como no travamento).
  const preparar = r => r.fundo.evaluate(() => { self.naPaginaIc = () => new Promise(resolver => { self.pedidoParado = resolver }) })
  await comCadastro({ empenhos: [campusNe(11, ANO, 13)], preparar, semFim: true, pausasReais: true }, async ({ r, aba }) => {
    assert.ok(await ate(aba, async () => /Passo: preenchendo as abas\./.test(await doQuadro(aba))), comConsola(r, await doQuadro(aba)))
    const esperas = await ate(aba, () => guardado(r, 'icEsperaSalvar'))
    assert.ok(esperas && Object.values(esperas)[0].numero, comConsola(r, 'sem a espera do PDF antes do fim do preenchimento'))
    await aba.evaluate(() => document.dispatchEvent(new CustomEvent('extensao-ifto-ic-passo', { detail: 'empenho e saldo' })))
    assert.match(await doQuadro(aba), /Passo: empenho e saldo\./)
    assert.ok(await ate(aba, async () => /Este passo está demorando/.test(await doQuadro(aba)), 350), comConsola(r, await doQuadro(aba)))
    // A pessoa termina à mão e clica em criar.
    assert.equal((await guardado(r, 'icPreencher')).length, 1)
    aba.on('dialog', caixa => caixa.accept())
    await aba.evaluate(() => document.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    assert.ok(await ate(aba, async () => (await guardado(r, 'icPreencher')).length === 0), comConsola(r, 'os dados da nota continuaram guardados'))
    assert.ok(await guardado(r, 'icSubmetido'), comConsola(r, 'o salvamento não foi anotado'))
  })
})
