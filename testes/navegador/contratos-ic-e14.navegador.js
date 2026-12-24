// Cadastro do Instrumento de Cobrança no Contratos.gov.br falso (peças em ic-e4-comum.js).
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const { FALTA, ANO, campusNe, comCadastro, NO_QUADRO, esperarLista, doBloco, comConsola } = require('./ic-e4-comum.js')
test('T635 – Janela do cadastro lista os empenhos do campus dos 3 anos com o saldo: com saldo (mais antigo primeiro), "saldo não lido", 0,00 em cinza; outra unidade não aparece; duas páginas; lista não lida; fechar a janela não apaga a espera do PDF', { skip: FALTA }, async () => {
  // Os cenários rodam ao mesmo tempo (cada um com o seu navegador).
  const cenarios = []
  const lista = [campusNe(11, ANO, 13), campusNe(12, ANO - 1, 40), campusNe(13, ANO, 5), { id: 14, descricao: `${ANO}NE000099 - (UG 158131) - 13.019.295/0002-70 - 15/01/${ANO}` }, campusNe(15, ANO - 2, 1)]
  const saldos = { 11: '100,00', 12: '300,00', 13: '0,00' } // a nota é maior: dividida entre os dois (v0.59.1)
  cenarios.push(comCadastro({ empenhos: lista, preparar: r => { r.estado.saldoPorId = saldos; r.estado.saldoVazioIds = ['15'] } }, async ({ aba }) => {
    const linhas = await esperarLista(aba, l => l.length >= 4)
    assert.deepEqual(linhas.map(l => l.texto), [`${ANO - 1}NE40 · R$ 300,00 · em uso`, `${ANO}NE13 · R$ 100,00 · em uso`, `${ANO - 2}NE1 · saldo não lido`, `${ANO}NE5 · R$ 0,00`])
    assert.deepEqual(linhas.map(l => l.cinza), [false, false, false, true])
  }))
  // Duas páginas da lista: os empenhos das duas entram.
  cenarios.push(comCadastro({ empenhos: [campusNe(21, ANO, 7)], preparar: r => { r.estado.paginasEmpenhos = [[campusNe(21, ANO, 7)], [campusNe(22, ANO, 8)]]; r.estado.saldoPorId = { 21: '10,00', 22: '20,00' } } }, async ({ aba }) => {
    const linhas = await esperarLista(aba, l => l.length >= 2)
    assert.deepEqual(linhas.map(l => l.texto.split(' ·')[0]).sort(), [`${ANO}NE7`, `${ANO}NE8`])
  }))
  // Lista não lida: o cadastro continua preenchido e a janela diz o motivo.
  cenarios.push(comCadastro({ empenhos: [campusNe(31, ANO, 7)], preparar: r => { r.estado.listaFalha = true } }, async ({ aba, q }) => {
    assert.match(q.texto, /Cadastro preenchido/)
    const texto = await (async () => { for (let i = 0; i < 100; i++) { const t = await doBloco(aba); if (/Não consegui ler os empenhos do contrato\./.test(t)) return t; await aba.waitForTimeout(200) } return await doBloco(aba) })()
    assert.match(texto, /Não consegui ler os empenhos do contrato\./, texto)
  }))
  // Fechar a janela durante a leitura: a leitura para e o recado de espera do PDF continua guardado.
  cenarios.push(comCadastro({ empenhos: [campusNe(41, ANO, 7), campusNe(42, ANO - 1, 3)], preparar: r => { r.estado.atrasoNaLeitura = 4000 } }, async ({ r, aba }) => {
    for (let i = 0; i < 100 && !r.estado.leituras.length; i++) await aba.waitForTimeout(100)
    assert.ok(r.estado.leituras.length, 'a leitura da lista não começou')
    await aba.evaluate(seletor => [...document.querySelector(seletor).shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Fechar').click(), NO_QUADRO)
    await aba.waitForTimeout(6000)
    const guardado = await r.fundo.evaluate(async () => (await chrome.storage.local.get('icEsperaSalvar')).icEsperaSalvar || null)
    assert.ok(guardado, 'fechar a janela apagou a espera do PDF (icEsperaSalvar)')
    assert.ok(r.consola.some(l => /leitura e troca de empenho paradas/.test(l)), comConsola(r, 'linha de parada'))
  }))
  await Promise.all(cenarios)
})
