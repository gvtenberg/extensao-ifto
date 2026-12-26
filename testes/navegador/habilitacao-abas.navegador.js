// Spec consultas-em-paralelo (v0.66.5): qual aba fica na tela em "Consultar habilitação", com a página salva da Receita.
const test = require('node:test')
const assert = require('node:assert')
require('./ajudantes.js').liberarPermissoesOpcionais()
const { abrirNavegador, abrirSei, configurar, faltam, textoSalvo, comConsola } = require('./ajudantes.js')
const { esperarJanela, clicarNaJanela } = require('./pecas-grupo-c.js')
const { esperarBotao, clicarNaBarra } = require('./ajudantes-janelas.js')

const ABERTO = 'paginas-sei/SEI - 23236.005567_2026-51.html'
const FORMULARIO = 'habilitacao/Emissão de Comprovante de Inscrição e de Situação Cadastral.html'
const COMPROVANTE = 'habilitacao/Comprovante de Inscrição e Situação Cadastral.html'
const limpar = html => html.replace(/<script\b[\s\S]*?<\/script>|<iframe\b[\s\S]*?<\/iframe>/gi, '') // os quadros do captcha abririam a página de novo
const abaNaTela = r => r.fundo.evaluate(async () => new URL((await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0].url).hostname) // eslint-disable-line no-undef
async function ate (teste, quer) {
  let achado = null
  for (let vez = 0; vez < 40; vez++) { achado = await teste(); if (achado === quer) break; await new Promise(resolve => setTimeout(resolve, 250)) }
  return achado
}

test('T951 – A aba da Receita abre atrás, aparece quando precisa da pessoa e volta ao SEI no fim', { skip: faltam(ABERTO, FORMULARIO, COMPROVANTE) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { consultarHabilitacao: 'sempre' })
    const pagina = await abrirSei(r, ABERTO)
    // O Playwright não segura o primeiro endereço de uma aba que já nasce atrás: aqui ela nasce em branco e segue depois.
    await r.fundo.evaluate(() => {
      /* eslint-disable no-undef */
      const criar = chrome.tabs.create.bind(chrome.tabs)
      chrome.tabs.create = async dados => {
        const aba = await criar({ ...dados, url: 'about:blank' })
        await new Promise(resolve => setTimeout(resolve, 300))
        await chrome.tabs.update(aba.id, { url: dados.url })
        return aba
      }
    })
    let aberta = null
    await r.contexto.route(u => /receita/.test(u.hostname), async rota => {
      if (rota.request().resourceType() !== 'document') return rota.fulfill({ status: 404, body: '' })
      aberta = await abaNaTela(r)
      return rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: limpar(textoSalvo(FORMULARIO)) })
    })
    await esperarBotao(pagina, /^Consultar habilitação$/)
    await clicarNaBarra(pagina, /^Consultar habilitação$/)
    await esperarJanela(pagina, /CNPJ da empresa/)
    await pagina.evaluate(() => {
      const raiz = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot
      raiz.querySelector('input[type="text"]').value = '05.929.934/0001-26'
      for (const caixa of raiz.querySelectorAll('label.escolha input[data-id]')) caixa.checked = caixa.dataset.id === 'receita'
    })
    const novaAba = r.contexto.waitForEvent('page')
    await clicarNaJanela(pagina, 'Consultar')
    const receita = await novaAba
    assert.match(await ate(() => abaNaTela(r), 'solucoes.receita.fazenda.gov.br'), /receita/, comConsola(r, 'a aba não veio para a frente'))
    assert.match(aberta, /sei\.ifto/, 'a aba abriu na frente')
    const { janela } = await esperarJanela(pagina, /Na aba que abriu/)
    assert.ok(janela, 'sem o aviso do captcha')
    // A pessoa resolveu: a página troca o formulário pelo comprovante.
    await receita.evaluate(html => { document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML }, limpar(textoSalvo(COMPROVANTE)))
    assert.match(await ate(() => abaNaTela(r), 'sei.ifto.edu.br'), /sei\.ifto/, comConsola(r, 'não voltou ao SEI'))
    assert.ok(receita.isClosed())
  } finally { await r.fechar() }
})
