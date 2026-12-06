// Grupo F (spec testes-no-navegador): lista para a direção (× durante a leitura, diagnóstico) e diagnóstico das outras telas.
// Peças copiadas de sei-arvore.navegador.js e sites-f3.navegador.js.
/* global chrome, getComputedStyle */
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, abrirSei, configurar, faltam, botoesDaBarra, SALVOS, ate, responderAcao, comConsola } = require('./ajudantes.js')

const PASTAS = 'paginas-sei/SEI - 23236.023830_2025-11.html'
const ARVORE_PASTAS = 'paginas-sei/SEI - 23236.023830_2025-11_files/controlador_gTSC.html'
const DIRECAO = 'PAL/REI/IFTO'
const janelaCom = (pagina, texto) => pagina.locator('[data-extensao-ifto="janela"]', { hasText: texto })
const botaoDaJanela = (pagina, janela, texto) => janelaCom(pagina, janela).locator('button', { hasText: texto })
function respostaDaPasta (pedido) {
  const pasta = (/hdnPastaAtual=PASTA(\d+)/.exec(pedido.postData() || '') || [])[1]
  if (!pasta) return ''
  const linhas = fs.readFileSync(path.join(SALVOS, ARVORE_PASTAS), 'latin1').split('\n').filter(l => /^Nos\[24\]/.test(l)).join('\n')
  return linhas.replace(/Nos\[24\]/g, 'Nos[1]').replace(/3678881/g, '39900' + pasta).replace(/PASTA10/g, 'PASTA' + pasta)
    .replace(/Folha de Encaminhamento 281 \(3400095\)/g, `Despacho ${pasta} (34999${pasta.padStart(2, '0')})`) + '\n'
}
async function abrirComRede (r, rel, { config, unidade } = {}) {
  if (config) await configurar(r, config)
  if (unidade) {
    await r.contexto.addInitScript(u => document.addEventListener('DOMContentLoaded', () => {
      const campo = window.top === window && document.getElementById('lnkInfraUnidade')
      if (campo) campo.textContent = u
    }, { once: true }), unidade)
  }
  const pagina = await abrirSei(r, rel)
  await pagina.waitForTimeout(2500)
  return { pagina }
}
const lerLista = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('listaDirecao')).listaDirecao || { itens: [] })
const linhasDoDiagnostico = r => r.fundo.evaluate(async () => ((await chrome.storage.session.get('diagnostico')).diagnostico || []).map(l => l.hora + ' ' + l.site + ' ' + l.texto))
const SEM = faltam(PASTAS)

const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const ARQ = { 'Ateste Fatura Serviços 3388648': 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html', 'Fatura nº 2094': 'notas-fiscais/Fatura_2094.pdf', 'Fatura nº 2126': 'notas-fiscais/Fatura_2126.pdf' }
const CONTRATO = { id: '144271', processo: '23236.000808/2025-95', tipoLista: 'PRESTAÇÃO DE SERVIÇOS', contrato: '00011/2025', cnpj: '', fornecedor: 'CORP TRAVEL VIAGENS E TURISMO CORPORATIVO LTDA' }
const clicarNaBarra = (pagina, texto) => pagina.evaluate(t => { const b = [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(b => b.checkVisibility() && b.textContent.replace(/\s+/g, ' ').trim() === t); b.click() }, texto)

// Diagnóstico como a pessoa copia: pelo botão da janela do ícone (o texto copiado é anotado, sem a área de transferência).
async function copiarDiagnostico (r) {
  const pag = await r.contexto.newPage()
  try {
    await pag.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.copiadoPeloBotao = t } } }) })
    await pag.goto(`chrome-extension://${r.extensaoId}/janela/index.html`)
    await pag.waitForTimeout(500)
    await pag.locator('#copiar-diagnostico').click()
    await pag.waitForTimeout(400)
    return await pag.evaluate(() => window.copiadoPeloBotao)
  } finally { await pag.close() }
}
const semDadosPessoais = texto => !/\d{3}\.\d{3}\.\d{3}-\d{2}|senha\s*[:=]\s*\S/i.test(texto)

test('Diagnóstico das outras telas: versão e navegador, linhas "Arrastar arquivos:" e do SICAF no SEI, sem senha nem CPF (parte do T540: a linha "Instrumento de Cobrança:" só vem do cadastro no Contratos.gov.br)', { skip: faltam(DUAS_FATURAS, ARQ['Fatura nº 2094']) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true, contratosIc: [CONTRATO], diagnostico: true })
    const pagina = await abrirSei(r, DUAS_FATURAS, { arquivos: ARQ })
    await ate(async () => pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].length > 3), 15000)
    await pagina.waitForTimeout(3000)
    const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
    await arvore.evaluate(() => {
      const d = new DataTransfer(); d.items.add(new File([new Uint8Array(2000)], 'Nota Fiscal 1.pdf', { type: 'application/pdf' }))
      document.body.dispatchEvent(new DragEvent('dragover', { dataTransfer: d, bubbles: true, cancelable: true }))
      document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true }))
    })
    await pagina.waitForTimeout(1500)
    let texto = ''
    for (let i = 0; i < 15 && !/Arrastar arquivos:/.test(texto); i++) { texto = await copiarDiagnostico(r); await pagina.waitForTimeout(400) }
    assert.match(texto.split('\n')[0], /^Extensão IFTO \d+\.\d+\.\d+ – (Chrome|Firefox)$/)
    for (const assunto of ['Arrastar arquivos', 'SICAF no SEI']) assert.match(texto, new RegExp(`^\\d\\d:\\d\\d:\\d\\d \\S+ ${assunto}: `, 'm'), `sem linha "${assunto}": ` + texto.slice(0, 800))
    assert.ok(semDadosPessoais(texto), 'senha ou CPF')
  } finally { await r.fechar() }
})

test('Diagnóstico da lista de assinaturas e da barra (parte do T526: sem assinar, sem documento externo novo, sem busca no SICAF)', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { listaAssinaturas: 'sempre', diagnostico: true })
    const pagina = await abrirSei(r, DUAS_FATURAS)
    await ate(async () => (await botoesDaBarra(pagina)).includes('Lista de assinaturas'), 15000)
    // Fecha a barra (linha "barra da extensão") e usa o botão da lista mesmo escondido.
    await pagina.evaluate(() => { const r = document.querySelector('[data-extensao-ifto="barra"]').shadowRoot; r.querySelector('.topo button:last-child').click(); [...r.querySelectorAll('.botoes button')].find(b => b.textContent.trim() === 'Lista de assinaturas').click() })
    await ate(async () => pagina.evaluate(() => Boolean(document.querySelector('[data-extensao-ifto="lista-assinaturas"]'))), 5000)
    await pagina.waitForTimeout(300)
    await pagina.evaluate(() => {
      const raiz = document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot
      const c = raiz.querySelector('textarea'); c.value = '23236.000808/2025-95 - 3365992 a 3388648'; c.dispatchEvent(new Event('input'))
      ;[...raiz.querySelectorAll('button')].find(b => b.textContent === 'Conferir e começar').click()
    })
    let texto = ''
    for (let i = 0; i < 15 && !/barra da extensão:/.test(texto); i++) { texto = await copiarDiagnostico(r); await pagina.waitForTimeout(300) }
    assert.match(texto, /^\S+ \S+ lista de assinaturas: /m, 'sem linha da lista: ' + texto.slice(0, 600))
    assert.match(texto, /barra da extensão: /)
    assert.ok(semDadosPessoais(texto))
  } finally { await r.fechar() }
})

// T386 (c): o × da janela "Adicionar vários" enquanto lê as pastas: a lista não aparece depois.
test('× em "Adicionar vários" durante a leitura: nenhuma lista aparece depois (parte do T386, item c)', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    await r.contexto.route(u => new URL(u).searchParams.get('acao') === 'procedimento_paginar', async rota => { await new Promise(resolve => setTimeout(resolve, 1500)); await rota.fulfill({ status: 200, contentType: 'text/html; charset=iso-8859-1', body: Buffer.from(respostaDaPasta(rota.request()), 'latin1') }) })
    const { pagina } = await abrirComRede(r, PASTAS, { unidade: DIRECAO })
    await pagina.locator('[data-extensao-ifto="barra"] button', { hasText: 'Lista para a direção' }).click()
    await botaoDaJanela(pagina, 'Lista para a direção', 'Adicionar vários').click()
    await pagina.waitForTimeout(300)
    const fechou = await pagina.evaluate(() => { const j = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); const x = j && j.shadowRoot.querySelector('.fechar'); if (x) x.click(); return Boolean(x) })
    assert.ok(fechou, comConsola(r, 'sem janela para fechar'))
    await pagina.waitForTimeout(6000)
    assert.equal(await janelaCom(pagina, 'que podem ser assinados').count(), 0, 'a lista apareceu depois do ×')
  } finally { await r.fechar() }
})

test('Diagnóstico da lista da direção (parte do T524: linha "lista da direção" com o processo; "documento aberto" e "leitura de PDF" sem número de documento nas linhas)', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { diagnostico: true })
    await responderAcao(r, 'procedimento_paginar', respostaDaPasta)
    const { pagina } = await abrirComRede(r, PASTAS, { unidade: DIRECAO })
    await pagina.locator('[data-extensao-ifto="barra"] button', { hasText: 'Lista para a direção' }).click()
    await botaoDaJanela(pagina, 'Lista para a direção', 'Adicionar vários').click()
    const janela = janelaCom(pagina, 'que podem ser assinados')
    await ate(async () => (await janela.count()) > 0, 8000)
    await janela.locator('label.escolha', { hasText: 'Despacho 9' }).locator('input').check()
    await janela.locator('button', { hasText: /^Adicionar$/ }).click()
    await pagina.waitForTimeout(1500)
    const texto = await copiarDiagnostico(r)
    assert.match(texto, /lista da direção: adicionando 1 documento\(s\) do processo 23236\.023830\/2025-11/, texto)
    assert.match(texto, /documento aberto: /)
    assert.ok(semDadosPessoais(texto))
  } finally { await r.fechar() }
})

// ---------- T473 (no Chromium do Playwright, não no Chrome do usuário): PDF solto num documento em branco de pasta fechada ----------
const BRANCO = 'paginas-sei/documento-externo-branco.html'
const EM_BRANCO = '3670301'
const { seiFalso, soltar, esperarJanela, naJanela, documentoAberto, esperar } = require('./ajudantes.js')
test('T473 – Documento em branco numa pasta fechada: ao soltar o PDF a pasta abre sozinha e o documento aparece à direita (Chromium do Playwright)', { skip: faltam(BRANCO, 'paginas-sei/pagina-consultar-alterar-documento-externo.html', 'paginas-sei/SEI-registrar-documento-externo.html') }, async () => {
  const r = await abrirNavegador()
  try {
    await seiFalso(r)
    const pagina = await abrirSei(r, BRANCO)
    await pagina.waitForTimeout(2000)
    const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
    await arvore.click('#anchor' + EM_BRANCO)
    await pagina.waitForTimeout(1500)
    // Fecha a pasta que contém o documento (como na árvore do SEI com a pasta recolhida).
    const pasta = await arvore.evaluate(id => { const d = document.getElementById('anchor' + id).closest('div.infraArvore'); d.style.display = 'none'; return d.id }, EM_BRANCO)
    assert.ok(pasta, 'não achei a pasta do documento')
    const aberta = () => arvore.evaluate(p => getComputedStyle(document.getElementById(p)).display !== 'none', pasta)
    assert.equal(await aberta(), false)
    await soltar(pagina.frame('ifrConteudoVisualizacao'), [{ nome: 'nota.pdf' }])
    assert.ok(await esperarJanela(pagina, 'Anexar arquivo ao documento'), comConsola(r, 'janela de anexar'))
    await naJanela(pagina, { clicar: 'Anexar' })
    await esperar(pagina, () => r.consola.some(l => /abrir o documento incluído: \d+ aberto/.test(l)), 80)
    assert.equal(await aberta(), true, 'a pasta não abriu sozinha: ' + comConsola(r, 'console'))
    assert.equal(documentoAberto(pagina), EM_BRANCO, 'o documento não ficou aberto à direita')
  } finally { await r.fechar() }
})

// ---------- T386 (b): × logo depois de "Duplicar documento" (documento interno; o externo não tem página salva) ----------
const DESPACHO = 'paginas-sei/SEI - 23236.023277_2026-90.html'
const ESCOLHER_TIPO = 'paginas-sei/SEI-gerar-documento.html'
const CADASTRO = 'paginas-sei/formulario-documento.html'
const GERAR = 'paginas-sei/pagina-sei-adicionar-edital-gabinete.html'
test('× logo depois de "Duplicar documento": o documento novo não é criado nem a página de alterar abre sozinha (parte do T386, item b, com documento interno)', { skip: faltam(DESPACHO, ESCOLHER_TIPO, CADASTRO, GERAR) }, async () => {
  const { lerSalvo } = require('./ajudantes.js')
  const r = await abrirNavegador()
  try {
    const salvos = []
    const formulario = () => lerSalvo(GERAR).replace(/<input[^>]*id="hdnIdSerie"[^>]*>/, c => c.replace(/value="\d*"/, 'value="315"')).replace(/<input[^>]*id="hdnIdProcedimento"[^>]*>/, c => c.replace(/value="\d*"/, 'value="3669881"'))
    // O cadastro do original demora um pouco: dá tempo de clicar no × antes de o documento novo ser criado.
    await responderAcao(r, 'documento_escolher_tipo', async pedido => { await new Promise(resolve => setTimeout(resolve, 1500)); return pedido.method() === 'POST' ? formulario() : lerSalvo(ESCOLHER_TIPO) })
    await responderAcao(r, 'documento_alterar', () => lerSalvo(CADASTRO))
    await responderAcao(r, 'documento_gerar', pedido => { if (pedido.method() === 'POST' && /hdnFlagDocumentoCadastro/.test(pedido.postData() || '')) { salvos.push(1); return '<!DOCTYPE html><html><body></body></html>' } return formulario() })
    const { pagina } = await abrirComRede(r, DESPACHO)
    const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
    await arvore.click('#anchorImg3671153')
    const escolha = arvore.locator('#serialtip a[data-extensao-ifto="duplicar-documento"]:visible', { hasText: 'Duplicar documento' }).first()
    await escolha.waitFor({ timeout: 8000 })
    await escolha.evaluate(e => e.click())
    await pagina.waitForTimeout(300)
    const fechou = await pagina.evaluate(() => { const j = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); const x = j && j.shadowRoot.querySelector('.fechar'); if (x) x.click(); return Boolean(x) })
    assert.ok(fechou, comConsola(r, 'a janela do Duplicar não abriu'))
    await pagina.waitForTimeout(6000)
    assert.deepEqual(salvos, [], 'o documento novo foi criado depois do ×')
    assert.ok(!pagina.frames().some(q => /acao=documento_(gerar|alterar)/.test(q.url())), 'uma página do SEI abriu sozinha depois do ×: ' + pagina.frames().map(q => q.url().slice(0, 100)).join(' | '))
  } finally { await r.fechar() }
})
