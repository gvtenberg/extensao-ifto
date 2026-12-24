// v0.59.1 (spec empenho-mais-antigo-com-saldo): a nota dividida entre empenhos (peças em ic-e4-comum.js).
const test = require('node:test')
const assert = require('node:assert')
const { FALTA, ANO, campusNe, comCadastro, valores, NO_QUADRO } = require('./ic-e4-comum.js')

const antigo = campusNe(1, ANO - 1, 45)
const medio = campusNe(3, ANO - 1, 46)
const novo = campusNe(2, ANO, 12)
const BOTAO = '[bp-field-name="contratofaturasempenhos"] .add-repeatable-element-button'
const linhas = async aba => { const v = await valores(aba); return [0, 1, 2].filter(i => v[`contratofaturasempenhos[${i}][valorref]`]).map(i => [(v[`contratofaturasempenhos[${i}][empenho]`] || '').replace(/ - .*/, ''), v[`contratofaturasempenhos[${i}][valorref]`]]) }
const curto = (ano, numero) => `${ano}NE${String(numero).padStart(6, '0')}`
// Cliques no botão de linha do empenho: "aoSegundo" roda no lugar do clique ou antes dele.
const noSegundoClique = aoSegundo => r => r.contexto.addInitScript(({ seletor, codigo }) => {
  if (!/instrumento-cobranca\/create/.test(location.href)) return
  let cliques = 0
  document.addEventListener('click', evento => {
    if (!evento.target.closest(seletor) || ++cliques < 2) return
    if (codigo === 'nada') evento.stopImmediatePropagation()
    else { const h = document.querySelector('[data-extensao-ifto="preencher-ic"]'); [...h.shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Fechar').click() }
  }, true)
}, { seletor: BOTAO, codigo: aoSegundo })

test('T679 – Instrumento de Cobrança: a nota dividida entre empenhos, somando no centavo', { skip: FALTA }, async () => {
  await Promise.all([
    comCadastro({ vezes: 700, empenhos: [novo, antigo], preparar: r => { r.estado.saldoPorId = { 1: '10.000,00', 2: '99.999,00' } } }, async ({ aba, q }) => {
      assert.deepEqual(await linhas(aba), [[curto(ANO - 1, 45), '10.000,00'], [curto(ANO, 12), '32.705,02']], q.texto)
      assert.match(q.texto, new RegExp(`Nota dividida: ${ANO - 1}NE45 R\\$ 10\\.000,00 e ${ANO}NE12 R\\$ 32\\.705,02\\. Confira`), q.texto)
      assert.doesNotMatch(q.texto, /menor que o valor da nota/, q.texto)
    }),
    comCadastro({ vezes: 900, empenhos: [novo, medio, antigo], preparar: r => { r.estado.saldoPorId = { 1: '10.000,00', 3: '20.000,00', 2: '99.999,00' } } }, async ({ aba, q }) => {
      assert.deepEqual(await linhas(aba), [[curto(ANO - 1, 45), '10.000,00'], [curto(ANO - 1, 46), '20.000,00'], [curto(ANO, 12), '12.705,02']], q.texto)
    }),
    // O site mostra outro saldo na primeira linha: preenchida de novo com a nova escolha.
    comCadastro({ vezes: 900, empenhos: [novo, antigo], preparar: r => { r.estado.saldoPorId = { 1: '10.000,00', 2: '99.999,00' }; r.estado.saldoDoSite = { '1/3197': '5.000,00' }; r.estado.siteAtualiza = true } }, async ({ aba, q }) => {
      assert.deepEqual(await linhas(aba), [[curto(ANO - 1, 45), '5.000,00'], [curto(ANO, 12), '37.705,02']], q.texto)
    })
  ])
})

test('T680 – Nota dividida sem saldo que baste, janela fechada entre linhas e linha que o site não cria', { skip: FALTA }, async () => {
  const saldos = r => { r.estado.saldoPorId = { 1: '10.000,00', 2: '5.000,00' } }
  await Promise.all([
    comCadastro({ vezes: 700, empenhos: [novo, antigo], preparar: saldos }, async ({ aba, q }) => {
      assert.deepEqual(await linhas(aba), [[curto(ANO - 1, 45), '10.000,00'], [curto(ANO, 12), '32.705,02']], q.texto)
      assert.match(q.texto, new RegExp(`Faltam R\\$ 27\\.705,02 de saldo: deixei no ${ANO}NE12`), q.texto)
    }),
    comCadastro({ vezes: 700, empenhos: [novo, antigo], preparar: async r => { saldos(r); await noSegundoClique('nada')(r) } }, async ({ aba, q }) => {
      assert.match(q.texto, /o site não criou a linha 2 do empenho: faltam R\$ 32\.705,02/, q.texto)
      assert.equal((await linhas(aba)).length, 1)
    }),
    // Fechar entre as linhas para o preenchimento; ao criar, a conferência pergunta porque as linhas não somam a nota.
    comCadastro({ semFim: true, empenhos: [novo, antigo], preparar: async r => { saldos(r); await noSegundoClique('fechar')(r) } }, async ({ aba }) => {
      await aba.waitForTimeout(20000)
      assert.equal(await aba.evaluate(s => Boolean(document.querySelector(s)), NO_QUADRO), false, 'a janela não fechou')
      assert.equal((await linhas(aba)).length, 1)
      const perguntas = []
      aba.on('dialog', d => { perguntas.push(d.message()); d.dismiss() })
      await aba.evaluate(() => document.querySelector('form#crudForm, form[method="post"]').requestSubmit())
      await aba.waitForTimeout(1500)
      assert.match(perguntas[0] || '', /Valor do Empenho: R\$ 10\.000,00/, perguntas.join(' | '))
    })
  ])
})
