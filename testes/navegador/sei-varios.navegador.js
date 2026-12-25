// Spec melhorias-pequenas-sei (etapas 5 a 7): vários documentos de uma vez, escolhidos na árvore do processo.
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, abrirSei, configurar, faltam, SALVOS, ate, responderAcao, comConsola } = require('./ajudantes.js')

// Processo com 9 pastas fechadas e a pasta X aberta.
const PASTAS = 'paginas-sei/SEI - 23236.023830_2025-11.html'
const ARVORE_PASTAS = 'paginas-sei/SEI - 23236.023830_2025-11_files/controlador_gTSC.html'
const PROCESSO = '3237278'
const SEM = faltam(PASTAS)

// O SEI devolve uma pasta: um documento feito a partir do nó da Folha 281, com outro número e outra pasta.
function respostaDaPasta (pedido) {
  const pasta = (/hdnPastaAtual=PASTA(\d+)/.exec(pedido.postData() || '') || [])[1]
  if (!pasta || pasta === '8') return ''
  const linhas = fs.readFileSync(path.join(SALVOS, ARVORE_PASTAS), 'latin1').split('\n').filter(l => /^Nos\[24\]/.test(l)).join('\n')
  return linhas.replace(/Nos\[24\]/g, 'Nos[1]').replace(/3678881/g, '39900' + pasta).replace(/PASTA10/g, 'PASTA' + pasta)
    .replace(/Folha de Encaminhamento 281 \(3400095\)/g, `Despacho ${pasta} (34999${pasta.padStart(2, '0')})`) + '\n'
}
// A pessoa abre a pasta: o SEI mostra o <div> e põe o documento dentro.
const abrirPasta = (arvore, numero) => arvore.evaluate(n => {
  const div = document.getElementById('divPASTA' + n)
  div.style.display = 'block'
  div.innerHTML = `<a id="anchorImg39900${n}"><img width="16" height="16"></a><a id="anchor39900${n}" class="infraArvoreNo">Despacho ${n}</a>`
}, numero)

async function abrirEscolha (r, opcao, nome) {
  await responderAcao(r, 'procedimento_paginar', respostaDaPasta)
  await r.contexto.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    const campo = window.top === window && document.getElementById('lnkInfraUnidade')
    if (campo) campo.textContent = 'PAL/REI/IFTO'
  }, { once: true }))
  const pagina = await abrirSei(r, PASTAS)
  await pagina.waitForTimeout(2500)
  const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
  await arvore.click(`#anchorImg${PROCESSO}`)
  const escolha = arvore.locator(`#serialtip a[data-extensao-ifto="${nome}"]:visible`, { hasText: opcao }).first()
  await escolha.waitFor({ timeout: 8000 })
  await escolha.evaluate(e => e.click())
  await pagina.waitForTimeout(600)
  // A árvore salva vem desenhada duas vezes (a da tela gravada e a que o script do SEI monta): vale a primeira.
  const caixa = id => arvore.locator(`#anchorImg${id}`).first().locator('xpath=preceding-sibling::input[1]')
  const daPasta = numero => caixa('PASTA' + numero)
  const janela = pagina.locator('[data-extensao-ifto="janela"]', { hasText: 'marcado' })
  return { pagina, arvore, caixa, daPasta, janela }
}
const estado = elemento => elemento.evaluate(e => [e.checked, e.indeterminate, e.disabled])

test('T744 – Escolha na árvore: pasta fechada sem caixas; aberta durante a escolha ganha caixas; a caixa da pasta marca todos', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina, arvore, caixa, daPasta, janela } = await abrirEscolha(r, 'Adicionar vários à lista da direção', 'lista-direcao-varios')
    assert.ok(await ate(async () => (await caixa('3678881').count()) > 0, 8000), comConsola(r, 'sem caixas'))
    assert.equal(await daPasta(7).count(), 0, 'pasta fechada com caixa')
    assert.equal(await daPasta(10).count(), 1, 'pasta aberta sem caixa')
    await abrirPasta(arvore, 7)
    assert.ok(await ate(async () => (await caixa('399007').count()) > 0 && (await caixa('399007').isEnabled()), 8000), comConsola(r, 'sem caixa na pasta aberta depois'))
    assert.equal(await caixa('399007').isChecked(), false)
    await daPasta(7).check()
    assert.equal(await caixa('399007').isChecked(), true, 'a caixa da pasta não marcou o documento')
    await caixa('399007').uncheck()
    assert.deepEqual(await estado(daPasta(7)), [false, false, false])
    await daPasta(10).check()
    await caixa('3678881').uncheck()
    // ("em parte" é conferido no T747: aqui só um documento desta pasta pode ser assinado)
    assert.deepEqual(await estado(daPasta(10)), [false, false, false])
    await caixa('399007').check()
    // Pasta fechada de novo: continua marcado e contado; sem caixa da pasta.
    const contagem = janela.locator('p', { hasText: 'marcado' })
    const antes = await contagem.textContent()
    assert.equal(antes, '1 marcado')
    await arvore.evaluate(() => { document.getElementById('divPASTA7').style.display = 'none' })
    assert.ok(await ate(async () => (await daPasta(7).count()) === 0, 5000), 'caixa na pasta fechada')
    assert.equal(await contagem.textContent(), antes, 'a contagem mudou ao fechar a pasta')
    // Pasta que o SEI não responde: caixas desligadas, com o motivo.
    await abrirPasta(arvore, 8)
    assert.ok(await ate(async () => (await caixa('399008').getAttribute('title')) === 'O SEI não respondeu sobre esta pasta.', 8000), comConsola(r, 'sem o motivo'))
    assert.equal(await caixa('399008').isDisabled(), true)
    await caixa('399007').press('Escape')
    assert.ok(await ate(async () => (await arvore.locator('input[data-extensao-ifto-escolha]').count()) === 0, 5000), 'Esc não tirou as caixas')
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && !/procedimento_paginar/.test(p.acao)), [], 'gravou no SEI')
  } finally { await r.fechar() }
})

test('T745 – Escolha na árvore: árvore recarregada volta com as caixas e o que estava marcado', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina, caixa, janela } = await abrirEscolha(r, 'Adicionar vários à lista da direção', 'lista-direcao-varios')
    await caixa('3678881').check()
    await pagina.evaluate(() => { const quadro = document.getElementById('ifrArvore'); quadro.contentWindow.location.reload() })
    await pagina.waitForTimeout(3000)
    const nova = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
    const marcada = nova.locator('#anchorImg3678881').first().locator('xpath=preceding-sibling::input[1]')
    assert.ok(await ate(async () => (await marcada.count()) > 0 && (await marcada.isChecked()), 8000), comConsola(r, 'as caixas não voltaram marcadas'))
    assert.equal(await janela.locator('p', { hasText: 'marcado' }).textContent(), '1 marcado')
  } finally { await r.fechar() }
})

test('T746 – Lista desligada: o menu do processo não tem "Adicionar vários"; o do documento não tem mais', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { listaDirecao: false })
    const pagina = await abrirSei(r, PASTAS)
    await pagina.waitForTimeout(2500)
    const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
    for (const id of [PROCESSO, '3678881']) {
      await arvore.click(`#anchorImg${id}`)
      await pagina.waitForTimeout(1500)
      assert.equal(await arvore.locator('#serialtip a', { hasText: 'Adicionar vários' }).count(), 0, 'menu de ' + id)
      await pagina.keyboard.press('Escape')
    }
  } finally { await r.fechar() }
})

test('T749 – Baixar vários sem a permissão de downloads: avisa e oferece as configurações; nada é pedido ao SEI', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    const { caixa, janela, pagina } = await abrirEscolha(r, 'Baixar vários documentos', 'baixar-varios')
    assert.ok(await ate(async () => (await caixa('3678881').count()) > 0, 8000), comConsola(r, 'sem caixas'))
    await caixa('3678881').check()
    const semPasta = () => r.pedidos.filter(p => p.acao && p.acao !== 'procedimento_paginar').length
    const antes = semPasta()
    await janela.locator('button', { hasText: 'Baixar 1 documento' }).click()
    const aviso = pagina.locator('[data-extensao-ifto="janela"]', { hasText: 'Falta permitir os downloads.' })
    assert.ok(await ate(async () => (await aviso.count()) > 0, 8000), comConsola(r, 'sem o aviso'))
    assert.equal(await aviso.locator('button', { hasText: 'Abrir configurações' }).count(), 1)
    assert.equal(semPasta(), antes, 'pediu algo ao SEI')
  } finally { await r.fechar() }
})

test('T750 – "Baixar vários" desligado nas configurações: a opção não aparece no menu do processo', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { baixarVarios: false })
    const pagina = await abrirSei(r, PASTAS)
    await pagina.waitForTimeout(2500)
    const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
    await arvore.click(`#anchorImg${PROCESSO}`)
    await pagina.waitForTimeout(1500)
    assert.equal(await arvore.locator('#serialtip a[data-extensao-ifto="baixar-varios"]').count(), 0)
  } finally { await r.fechar() }
})
