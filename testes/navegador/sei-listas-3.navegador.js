// Spec testes-no-navegador (etapa 5): Ordens Bancárias, janela do CNPJ selecionado, configurações e regras das janelas.
// Páginas do SEI salvas, abertas com a extensão no Chromium; nada sai para a internet.
/* global chrome, getComputedStyle, getSelection */
const test = require('node:test')
const assert = require('node:assert')
const path = require('path')
const { abrirNavegador, abrirSei, processoAberto, botoesDaBarra, configurar, faltam, comConsola, esperar, responderAcao, lerSalvo, SALVOS, SEI } = require('./ajudantes.js')
const { clicarNaBarra, esperarJanelaComTexto, clicarNaJanelaComTexto } = require('./ajudantes-janelas.js')

const CONTROLE = 'paginas-sei/SEI - Controle de Processos.html'
const PASTA_OB = 'documentos-externos-sei'
const OBS = ['627', '630', '638', '638 (2)', '667', '669', '670', '671', '671 (2)', '672', '673']
const arquivoOb = n => {
  const fs = require('fs')
  const [num, copia] = n.split(' ')
  const nome = fs.readdirSync(path.join(SALVOS, PASTA_OB)).find(f => f.startsWith('OB 2026OB000' + num + ' ') && (copia ? f.includes(copia) : !/\(\d\)/.test(f)))
  return path.join(PASTA_OB, nome || 'OB ' + n + '.pdf')
}
const SEM_OBS = (() => { try { return faltam(CONTROLE, ...OBS.map(arquivoOb)) } catch (e) { return 'falta página: ' + PASTA_OB } })()

// Janelas da extensão na página principal (shadow DOM): título, texto, botões visíveis (apagado?) e caixas.
async function janelasAbertas (pagina) {
  return pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"], [data-extensao-ifto="quadro"]')].map(q => {
    const raiz = q.shadowRoot || q
    const ler = n => n.nodeType === 3 ? n.data : n.nodeName === 'STYLE' || n.hidden ? '' : [...(n.shadowRoot || n).childNodes].map(ler).join(' ')
    const caixa = raiz.querySelector('.janela').getBoundingClientRect()
    return {
      titulo: q.dataset.titulo || '',
      texto: ler(raiz).replace(/\s+/g, ' ').trim(),
      botoes: [...raiz.querySelectorAll('.botoes button')].filter(b => b.checkVisibility()).map(b => ({ texto: b.textContent.replace(/\s+/g, ' ').trim(), apagado: b.disabled })),
      caixas: [...raiz.querySelectorAll('label.escolha')].map(l => ({ texto: l.textContent.replace(/\s+/g, ' ').trim(), marcada: l.querySelector('input').checked })),
      lugar: { x: caixa.x, y: caixa.y, largura: caixa.width, altura: caixa.height }
    }
  }))
}
function esperarJanela (pagina, padrao, tempo = 15000) { return esperarJanelaComTexto(pagina, padrao, tempo, janelasAbertas) }
function clicarNaJanela (pagina, texto) { return clicarNaJanelaComTexto(pagina, texto, janelasAbertas) }
async function esperarBotao (pagina, padrao, tempo = 10000) {
  const fim = Date.now() + tempo
  let lista = []
  while (Date.now() < fim) {
    lista = await botoesDaBarra(pagina)
    if (lista.some(b => padrao.test(b))) return lista
    await pagina.waitForTimeout(250)
  }
  return lista
}

// ---------- Ordens Bancárias ----------

const listaOb = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('ordensBancarias')).ordensBancarias || null)
// Clica em "Escolher arquivos" e entrega os PDFs pelo seletor de arquivos do navegador.
async function escolherObs (pagina, nomes) {
  const [seletor] = await Promise.all([pagina.waitForEvent('filechooser'), clicarNaJanela(pagina, 'Escolher arquivos')])
  await seletor.setFiles(nomes.map(n => path.join(SALVOS, arquivoOb(n))))
}
async function abrirOrdens (r, rel = CONTROLE) {
  const pagina = await abrirSei(r, rel, { acao: 'procedimento_controlar' })
  const barra = await esperarBotao(pagina, /^Ordens Bancárias$/)
  assert.ok(barra.includes('Ordens Bancárias'), comConsola(r, { barra }))
  await clicarNaBarra(pagina, /^Ordens Bancárias$/)
  const { janela } = await esperarJanela(pagina, /Arraste para cá os PDFs/)
  assert.ok(janela, comConsola(r, 'janela das Ordens Bancárias não abriu'))
  return pagina
}

// Caixa de uma OB na lista (n-ésima linha com caixa).
const marcarOb = (pagina, n) => pagina.evaluate(n => document.querySelector('[data-extensao-ifto="janela"]').shadowRoot.querySelectorAll('label.escolha input')[n].click(), n)

test('T435, T455 – Ordens Bancárias: 11 PDFs lidos, uma linha por OB com caixa, cópias desmarcadas, "Começar (9)", janela móvel e botões na tela', { skip: SEM_OBS }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { ordensBancarias: 'sempre' })
    const pagina = await abrirOrdens(r)
    // T455: "Cancelar" e "Começar" já na abertura, abaixo da barra IFTO.
    const vazia = (await janelasAbertas(pagina))[0]
    assert.deepEqual(vazia.botoes.map(b => b.texto), ['Cancelar', 'Começar'], 'botões na abertura')
    const barra = await pagina.evaluate(() => Math.max(...[...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.getBoundingClientRect().bottom)))
    assert.ok(vazia.lugar.y >= barra - 1, 'a janela cobre a barra IFTO: ' + JSON.stringify({ barra, lugar: vazia.lugar }))
    await escolherObs(pagina, OBS)
    let { janela, janelas } = await esperarJanela(pagina, /Começar \(\d+\)/, 30000)
    assert.ok(janela, comConsola(r, janelas))
    for (const nome of ['C M S MATOS - NF 1299', 'BANCO DO BRASIL - NF 008.724.752', 'REF PAGAMENTO 11ª PARCELA']) assert.ok(janela.texto.includes('Nome na árvore: ' + nome), 'sem o nome ' + nome + ': ' + janela.texto)
    assert.ok(janela.texto.includes('OB 627 · 23236.019425/2022-48 C M S MATOS · NF 1299 · R$ 152.481,30'), janela.texto)
    assert.equal(janela.caixas.length, 11, 'uma caixa por OB')
    assert.deepEqual(janela.caixas.filter(c => !c.marcada).map(c => c.texto), ['OB 638 · 23236.015833/2025-73', 'OB 671 · 23236.021969/2024-31'], 'só as cópias desmarcadas')
    assert.equal((janela.texto.match(/Mesma OB do arquivo/g) || []).length, 2, 'aviso das cópias')
    assert.equal(janela.botoes.at(-1).texto, 'Começar (9)')
    // v0.44.0 (D2): as OBs do mesmo processo ficam juntas; a cópia é achada pela caixa desmarcada.
    await marcarOb(pagina, janela.caixas.findIndex(c => !c.marcada))
    ;({ janela } = await esperarJanela(pagina, /Começar \(10\)/))
    assert.ok(janela, 'marcar a cópia não deu "Começar (10)"')
    await marcarOb(pagina, 0)
    ;({ janela } = await esperarJanela(pagina, /Começar \(9\)/))
    assert.ok(janela, 'desmarcar uma OB não diminuiu o número')
    assert.ok(r.consola.some(l => l.includes('arquivo lido: "OB 2026OB000627')), comConsola(r, 'linha do console'))
    // T455: lista longa rola; título e botões ficam na tela (900 px de altura).
    const caixa = await pagina.evaluate(() => {
      const raiz = document.querySelector('[data-extensao-ifto="janela"]').shadowRoot
      const t = raiz.querySelector('.topo').getBoundingClientRect()
      const b = raiz.querySelector('.botoes').getBoundingClientRect()
      const corpo = raiz.querySelector('.corpo')
      return { topo: t.top, x: t.left + 60, y: t.top + t.height / 2, botoes: b.bottom, rola: corpo.scrollHeight > corpo.clientHeight }
    })
    assert.ok(caixa.topo >= 0 && caixa.botoes <= 900 && caixa.rola, 'título ou botões fora da tela: ' + JSON.stringify(caixa))
    // Arrasta pelo título.
    await pagina.mouse.move(caixa.x, caixa.y)
    await pagina.mouse.down()
    await pagina.mouse.move(caixa.x - 200, caixa.y + 20, { steps: 5 })
    await pagina.mouse.up()
    const depois = (await janelasAbertas(pagina))[0].lugar
    assert.ok(Math.abs(depois.x - (janela.lugar.x - 200)) < 30, 'a janela não arrastou pelo título: ' + JSON.stringify({ antes: janela.lugar, depois }))
  } finally { await r.fechar() }
})

test('T436 – Ordens Bancárias: "Automática" esconde o botão na CGOC, "Sempre ligada" mostra; o × apaga a lista', { skip: SEM_OBS }, async () => {
  const r = await abrirNavegador()
  try {
    let pagina = await abrirSei(r, CONTROLE, { acao: 'procedimento_controlar' })
    await pagina.waitForTimeout(2500)
    assert.ok(!(await botoesDaBarra(pagina)).includes('Ordens Bancárias'), comConsola(r, 'botão na CGOC com "Automática"'))
    await configurar(r, { ordensBancarias: 'sempre' })
    pagina = await abrirOrdens(r)
    await escolherObs(pagina, ['627', '630'])
    await esperarJanela(pagina, /Começar \(2\)/, 30000)
    assert.ok(await listaOb(r), 'a lista não foi guardada')
    await clicarNaJanela(pagina, '×')
    await esperar(pagina, async () => !(await listaOb(r)))
    assert.equal(await listaOb(r), null, 'o × não apagou a lista guardada')
    await clicarNaBarra(pagina, /^Ordens Bancárias$/)
    const { janela } = await esperarJanela(pagina, /Arraste para cá/)
    assert.ok(janela && !/OB 627/.test(janela.texto) && janela.botoes.at(-1).texto === 'Começar' && janela.botoes.at(-1).apagado, 'a janela não abriu vazia: ' + JSON.stringify(janela))
  } finally { await r.fechar() }
})

// Pesquisa rápida do SEI falsa: o número do processo leva à página salva dele (redireciona como o SEI).
const PROCESSOS = {
  '23236.019425/2022-48': 'paginas-sei/SEI - 23236.019425_2022-48-aberto-cgoc.html',
  '23236.003685/2025-44': 'paginas-sei/SEI - 23236.003685_2025-44.html',
  '23236.021969/2024-31': processoAberto('paginas-sei/SEI - 23236.021969_2024-31.html'),
  '23236.012601/2024-82': processoAberto('paginas-sei/SEI - 23236.012601_2024-82.html')
}
const VAZIO_CEF = 'paginas-sei/documento-externo-criado-por-outra-unidade.html'
async function pesquisaFalsa (r, mapa = PROCESSOS) {
  r.pesquisas = []
  await r.contexto.route(u => new URL(u).searchParams.get('acao') === 'protocolo_pesquisa_rapida', rota => {
    const texto = new URLSearchParams(rota.request().postData() || '').get('txtPesquisaRapida')
    r.pesquisas.push(texto)
    const rel = mapa[texto]
    if (!rel) return rota.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>Nenhum resultado</body></html>' })
    return rota.fulfill({ status: 302, headers: { location: `${SEI}/sei/controlador.php?acao=procedimento_trabalhar&salvo=${encodeURIComponent(rel)}` } })
  })
}

test('T437, T438, T440, T456, T458, T460, T486 – Ordens Bancárias: cada processo abre e é conferido sem incluir; avisos; OB já no processo; resumo', { skip: SEM_OBS || faltam(...Object.values(PROCESSOS), VAZIO_CEF) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { ordensBancarias: 'sempre' })
    await pesquisaFalsa(r)
    // Documento vazio da NF 1301 (3400572): o SEI mostra que a CEF o criou (aberto na CGOC).
    await responderAcao(r, 'documento_alterar_recebido', () => lerSalvo(VAZIO_CEF))
    const pagina = await abrirOrdens(r)
    await escolherObs(pagina, ['627', '670', '672'])
    await esperarJanela(pagina, /Começar \(3\)/, 30000)
    await clicarNaJanela(pagina, 'Começar (3)')
    // T437/T440: o processo abre pela pesquisa rápida; a NF 1299 já tem Ordem Bancária com arquivo.
    let { janela, janelas } = await esperarJanela(pagina, /OB 1 de 3.*(Vou|Não há|não está|já está no processo|Já há uma Ordem Bancária)/, 30000)
    assert.ok(janela, comConsola(r, janelas))
    assert.deepEqual(r.pesquisas, ['23236.019425/2022-48'], 'pesquisa rápida do processo')
    // v0.44.0 (D6): a OB já está no processo: sem pergunta; "Incluir mesmo assim"; não é a última do processo (sem "Concluir").
    assert.match(janela.texto, /Já há uma Ordem Bancária da NF 1299 no processo \(\d+\)\. Confira; se for outra OB/)
    assert.deepEqual(janela.botoes.map(b => b.texto), ['Anterior', 'Próximo'])
    await pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="janela"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent === 'Incluir mesmo assim').click())
    ;({ janela, janelas } = await esperarJanela(pagina, /OB 1 de 3.*(Vou|Não há)/, 10000))
    assert.ok(janela, comConsola(r, janelas))
    // T458: Anterior à esquerda, ação no meio, Próximo à direita.
    assert.deepEqual(janela.botoes.map(b => b.texto), ['Anterior', 'Incluir', 'Próximo'])
    // T438: o vazio 3400572 é da CEF: documento novo.
    await clicarNaJanela(pagina, 'Próximo')
    ;({ janela, janelas } = await esperarJanela(pagina, /OB 2 de 3.*(Vou|Não há|não está)/, 30000))
    assert.ok(janela, comConsola(r, janelas))
    assert.ok(janela.texto.includes('O documento vazio 3400572 foi criado por outra unidade; vou criar um novo. Peça à unidade que o criou para excluí-lo.'), comConsola(r, janela.texto))
    assert.match(janela.texto, /vou criar um documento externo "Ordem Bancária"/)
    await clicarNaJanela(pagina, 'Próximo')
    ;({ janela, janelas } = await esperarJanela(pagina, /OB 3 de 3.*(Vou|Não há|não está)/, 30000))
    assert.ok(janela, comConsola(r, janelas))
    assert.deepEqual(r.pesquisas, ['23236.019425/2022-48', '23236.012601/2024-82'], 'só abre de novo quando o processo muda')
    // T458: na última OB, "Ver o resumo" no lugar de "Próximo".
    assert.equal(janela.botoes.at(-1).texto, 'Ver o resumo')
    assert.equal(janela.botoes[0].texto, 'Anterior')
    await clicarNaJanela(pagina, 'Ver o resumo')
    ;({ janela, janelas } = await esperarJanela(pagina, /incluídas/, 10000))
    assert.ok(janela, comConsola(r, janelas))
    // T456/T460: contagem, processo como link e o resultado ao lado de cada OB.
    const resumo = await pagina.evaluate(() => {
      const raiz = document.querySelector('[data-extensao-ifto="janela"]').shadowRoot
      return [...raiz.querySelectorAll('section.cartao')].map(s => ({ link: (s.querySelector('h2 a') || {}).textContent, linhas: [...s.querySelectorAll('li')].map(l => l.textContent) }))
    })
    assert.match(janela.texto, /0 de 3 incluídas · 3 sem inclusão/)
    assert.equal(resumo[0].link, '23236.019425/2022-48')
    assert.deepEqual(resumo[0].linhas, ['OB 627 · Pulada', 'OB 670 · Pulada'], JSON.stringify(resumo))
    assert.ok(r.consola.some(l => l.includes('Ordens Bancárias: conferência:')), comConsola(r, 'linha da conferência'))
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && !/procedimento_paginar/.test(p.acao)), [], 'gravou no SEI sem incluir')
  } finally { await r.fechar() }
})

test('T437, T456, T458, T486 – Ordens Bancárias: processo fechado na unidade mostra o aviso e só "Reabrir e incluir" no meio', { skip: SEM_OBS || faltam('paginas-sei/SEI - 23236.019425_2022-48.html') }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { ordensBancarias: 'sempre' })
    await pesquisaFalsa(r, { '23236.019425/2022-48': 'paginas-sei/SEI - 23236.019425_2022-48.html' })
    const pagina = await abrirOrdens(r)
    await escolherObs(pagina, ['627', '672'])
    await esperarJanela(pagina, /Começar \(2\)/, 30000)
    await clicarNaJanela(pagina, 'Começar (2)')
    const { janela, janelas } = await esperarJanela(pagina, /OB 1 de 2.*(Vou|Não há|não está|Não encontrei)/, 30000)
    assert.ok(janela, comConsola(r, janelas))
    assert.match(janela.texto, /O processo não está aberto nesta unidade\./, comConsola(r, janela.texto))
    assert.deepEqual(janela.botoes.map(b => b.texto), ['Anterior', 'Reabrir e incluir', 'Próximo'])
  } finally { await r.fechar() }
})

// ---------- Configurações e janela do ícone (páginas da própria extensão) ----------

async function abrirPaginaDaExtensao (r, caminho) {
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  await pagina.goto(`chrome-extension://${r.extensaoId}/${caminho}`, { waitUntil: 'load' })
  await pagina.waitForTimeout(500)
  return pagina
}
const configuracoesGravadas = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('configuracoes')).configuracoes)
// Cor, borda e fonte calculadas de um elemento.
const estilo = (pagina, seletor) => pagina.$eval(seletor, e => { const c = getComputedStyle(e); return { fundo: c.backgroundColor, borda: c.borderTopColor, bordaLargura: c.borderTopWidth, cor: c.color, fonte: c.fontFamily, sublinhado: c.textDecorationLine } })
const VERDE = 'rgb(30, 94, 51)'
const VERDE_CLARO = 'rgb(231, 242, 234)'
const BRANCO = 'rgb(255, 255, 255)'
const VERMELHO_TEXTO = 'rgb(155, 28, 28)'

test('T310, T320, T402, T412, T449, T453 – Configurações: textos do SICAF, pessoas e cargos, cópia em Geral, sem "timbre", botões', async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirPaginaDaExtensao(r, 'configuracoes/index.html')
    const sicaf = await pagina.$eval('#sicaf', e => e.innerText)
    assert.ok(sicaf.includes('Selecionar automaticamente o certificado SerproID no login do Gov.br'), 'texto do Gov.br: ' + sicaf.slice(0, 300))
    // T598: rodapé com a versão do manifest.
    assert.match(await pagina.$eval('#rodape', e => e.textContent), new RegExp('^Guntemberg Oliveira · CGOC IFTO Campus Palmas · v' + require('../../manifest.json').version.replace(/\./g, '\\.') + ' · 2026$'))
    // T320: a lista de pessoas e cargos aparece escrita como foi gravada (v0.55.1: não vem mais preenchida).
    const cargos = await pagina.$eval('[data-config="cargosPorUnidade"]', e => e.value)
    assert.match(cargos, /^PAL\/REI\/IFTO = Maria Exemplo Souza = Diretora-Geral do Campus Palmas$/m)
    // T402/T449: o menu não tem "Cópia das configurações"; o quadro fica em Geral, antes de "Dados da extensão".
    const menu = await pagina.$$eval('nav a', as => as.map(a => a.textContent.trim()))
    assert.ok(!menu.some(m => /Cópia/.test(m)), 'menu: ' + menu.join(', '))
    const geral = await pagina.$$eval('#geral h3, #geral h4', hs => hs.map(h => h.textContent.trim()))
    const copia = geral.indexOf('Cópia das configurações')
    assert.ok(copia >= 0 && copia < geral.indexOf('Dados da extensão'), 'ordem em Geral: ' + geral.join(', '))
    assert.deepEqual(geral.slice(copia + 1, copia + 3), ['Baixar cópia', 'Carregar cópia'])
    // T412: em nenhum lugar "timbre"; a opção se chama "Cabeçalho (unidades do Campus Palmas)".
    const tudo = await pagina.evaluate(() => document.body.innerText)
    assert.ok(!/timbre/i.test(tudo), 'ainda aparece "timbre"')
    assert.equal(await pagina.$eval('#conferirCabecalho + span', e => e.firstChild.textContent.trim()), 'Cabeçalho (unidades do Campus Palmas)')
    // T449/T453: "Apagar todos os dados" branco com contorno vermelho; botão comum verde-claro com contorno verde; principal verde.
    const apagar = await estilo(pagina, '#apagarDados')
    assert.deepEqual([apagar.fundo, apagar.borda, apagar.cor], [BRANCO, VERMELHO_TEXTO, VERMELHO_TEXTO], 'Apagar todos os dados')
    const principal = await estilo(pagina, '#baixarCopia')
    assert.deepEqual([principal.fundo, principal.cor], [VERDE, BRANCO], 'botão principal')
    const comum = await estilo(pagina, '.botao:not(.principal):not(.perigo):not(.discreto)')
    assert.deepEqual([comum.fundo, comum.borda], [VERDE_CLARO, VERDE], 'botão comum')
  } finally { await r.fechar() }
})

test('T441, T453, T449 – Janela do ícone e Configurações: fonte IBM Plex Sans, contorno verde no Tab, "Procurar atualização" como link', async () => {
  const r = await abrirNavegador()
  try {
    const janela = await abrirPaginaDaExtensao(r, 'janela/index.html')
    assert.match((await estilo(janela, 'body')).fonte, /^"IBM Plex Sans"/)
    assert.ok(await janela.evaluate(() => document.fonts.check('14px "IBM Plex Sans"')), 'fonte IBM Plex Sans não carregou')
    const config = await estilo(janela, '#abrir-configuracoes')
    assert.deepEqual([config.fundo, config.borda], [VERDE_CLARO, VERDE], '"Configurações" é botão comum (sem verde cheio)')
    const link = await estilo(janela, '#procurar-atualizacao')
    assert.equal(link.sublinhado, 'underline', '"Procurar atualização" como link')
    for (const pagina of [janela, await abrirPaginaDaExtensao(r, 'configuracoes/index.html')]) {
      assert.match((await estilo(pagina, 'body')).fonte, /^"IBM Plex Sans"/)
      await pagina.keyboard.press('Tab')
      const foco = await pagina.evaluate(() => { const e = document.activeElement; const c = getComputedStyle(e); return { tag: e.tagName, contorno: c.outlineColor, estilo: c.outlineStyle } })
      assert.deepEqual([foco.contorno, foco.estilo], [VERDE, 'solid'], 'contorno do Tab: ' + JSON.stringify(foco))
    }
  } finally { await r.fechar() }
})

const caixasCnpj = pagina => pagina.evaluate(() => ({
  aviso: !document.getElementById('avisoDocumentosCnpj').hidden,
  marcadas: [...document.querySelectorAll('[data-documento-cnpj]')].filter(c => c.checked).map(c => c.dataset.documentoCnpj)
}))

test('T350, T342 – Configurações antes da primeira visita ao SEI: caixas do CNPJ vazias com aviso; marcar grava; o SEI da CGOC acerta sozinho', { skip: faltam(CONTROLE) }, async () => {
  const r = await abrirNavegador()
  try {
    // Extensão atualizada: sem escolha gravada (instalação nova grava "nenhum").
    await configurar(r, { documentosCnpj: '' })
    let pagina = await abrirPaginaDaExtensao(r, 'configuracoes/index.html')
    assert.deepEqual(await caixasCnpj(pagina), { aviso: true, marcadas: [] }, 'antes do SEI')
    await pagina.$eval('[data-documento-cnpj="sicaf"]', c => c.click())
    await esperar(pagina, async () => (await configuracoesGravadas(r)).documentosCnpj === 'sicaf')
    assert.equal((await configuracoesGravadas(r)).documentosCnpj, 'sicaf', 'marcar não gravou só o que está na tela')
    assert.equal((await caixasCnpj(pagina)).aviso, false, 'o aviso não sumiu')
    // Sem escolha de novo e a página aberta: abrir o SEI na CGOC acerta as caixas.
    await configurar(r, { documentosCnpj: '' })
    await pagina.close()
    pagina = await abrirPaginaDaExtensao(r, 'configuracoes/index.html')
    assert.equal((await caixasCnpj(pagina)).aviso, true)
    await abrirSei(r, CONTROLE, { acao: 'procedimento_controlar' })
    await esperar(pagina, async () => !(await caixasCnpj(pagina)).aviso)
    const depois = await caixasCnpj(pagina)
    assert.equal(depois.aviso, false, comConsola(r, 'o aviso não sumiu depois do SEI'))
    assert.deepEqual(depois.marcadas, ['sicaf', 'simples'], comConsola(r, depois))
  } finally { await r.fechar() }
})

// ---------- Janela do CNPJ selecionado no ateste ----------

// Seleciona o primeiro CNPJ (ou o texto pedido) no quadro do documento aberto e clica no botão da extensão ao lado.
async function selecionarCnpj (r, pagina, quer = /\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/, clicar = true) {
  const fim = Date.now() + 15000
  let quadro = null
  while (!quadro && Date.now() < fim) {
    for (const q of pagina.frames()) if (await q.evaluate(f => new RegExp(f).test(document.body ? document.body.innerText : ''), quer.source).catch(() => false) && !(await q.$('#ifrVisualizacao').catch(() => null))) quadro = q
    if (!quadro) await pagina.waitForTimeout(250)
  }
  assert.ok(quadro, 'documento com CNPJ não encontrado')
  const cnpj = await quadro.evaluate(fonte => {
    const re = new RegExp(fonte)
    const andar = document.createTreeWalker(document.body, 4)
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      const m = re.exec(n.data)
      if (!m) continue
      const faixa = document.createRange()
      faixa.setStart(n, m.index)
      faixa.setEnd(n, m.index + m[0].length)
      getSelection().removeAllRanges()
      getSelection().addRange(faixa)
      return m[0]
    }
    return null
  }, quer.source)
  assert.ok(cnpj, 'CNPJ não encontrado no texto do documento')
  if (!clicar) return { cnpj, quadro }
  let clicou = false
  for (let i = 0; i < 40 && !clicou; i++) {
    clicou = await quadro.evaluate(() => { const h = document.querySelector('[data-extensao-ifto="cnpj-selecionado"]'); const b = h && h.shadowRoot.querySelector('button'); if (b) b.click(); return b ? b.textContent : false })
    if (!clicou) await pagina.waitForTimeout(150)
  }
  assert.ok(clicou, comConsola(r, 'sem o botão ao lado do CNPJ ' + cnpj))
  return { cnpj, botao: clicou, quadro }
}

const PROC_SANEATINS = processoAberto('paginas-sei/SEI - 23236.012601_2024-82.html')
const ATESTE_SANEATINS = 'paginas-sei/SEI - 23236.012601_2024-82_files/controlador_data/controlador_WrrR.html'
// A árvore do SEI recarrega a área da direita ao abrir, e o teste não tem essas respostas: depois disso, o documento
// salvo (ateste) é posto à direita, no endereço que o SEI usaria (com o id_documento).
async function documentoADireita (pagina, rel, idDocumento) {
  await pagina.waitForTimeout(1500)
  await pagina.evaluate(u => {
    const direita = document.getElementById('ifrConteudoVisualizacao').contentDocument
    const quadro = direita.getElementById('ifrVisualizacao') || direita.body.appendChild(direita.createElement('iframe'))
    quadro.src = u
  }, `${SEI}/sei/controlador.php?acao=documento_visualizar&id_documento=${idDocumento}&salvo=${encodeURIComponent(rel)}`)
  await pagina.waitForTimeout(1000)
}
test('T348 – CNPJ no ateste: empresa do ateste, SICAF e Simples desmarcados com "já tem", TCU marcado', { skip: faltam(PROC_SANEATINS, ATESTE_SANEATINS) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { documentosCnpj: 'sicaf,simples,tcu' })
    const pagina = await abrirSei(r, PROC_SANEATINS)
    await documentoADireita(pagina, ATESTE_SANEATINS, '3677796')
    const sel = await selecionarCnpj(r, pagina)
    const { janela, janelas } = await esperarJanela(pagina, /CNPJ/, 20000)
    assert.ok(janela, comConsola(r, janelas))
    assert.equal(sel.botao.replace(/^IFTO\s*/, ''), 'Incluir documentos', 'botão ao lado do CNPJ com três documentos')
    assert.match(janela.texto, /Empresa: COMPANHIA DE SANEAMENTO DO TOCANTINS - SANEATINS/)
    assert.deepEqual(janela.caixas.map(c => [c.texto, c.marcada]), [
      ['SICAF – já tem: Sicaf COMPANHIA DE SANEAMENTO DO TOCANTINS - SANEATINS (3400115)', false],
      ['Simples Nacional – já tem: Consulta Simples Nacional COMPANHIA DE SANEAMENTO DO (3400116)', false],
      ['Consulta TCU (novo documento externo)', true],
      ['Folha de Encaminhamento', false]
    ], comConsola(r, janela.caixas))
  } finally { await r.fechar() }
})

// Texto do botão ao lado do CNPJ selecionado (null = nenhum botão), sem clicar.
async function botaoAoLado (pagina, quadro) {
  await quadro.evaluate(() => { const s = getSelection(); const f = s.getRangeAt(0).cloneRange(); s.removeAllRanges(); s.addRange(f) })
  await pagina.waitForTimeout(800)
  return quadro.evaluate(() => { const h = document.querySelector('[data-extensao-ifto="cnpj-selecionado"]'); return h ? h.shadowRoot.querySelector('button').textContent.replace(/^IFTO\s*/, '').trim() : null })
}
test('T342 – Botão ao lado do CNPJ conforme as configurações: só SICAF, dois documentos, nenhum', { skip: faltam(PROC_SANEATINS, ATESTE_SANEATINS) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { documentosCnpj: 'sicaf,simples' })
    const pagina = await abrirSei(r, PROC_SANEATINS)
    await documentoADireita(pagina, ATESTE_SANEATINS, '3677796')
    const { quadro } = await selecionarCnpj(r, pagina, /25\.089\.509\/0001-83/, false)
    assert.equal(await botaoAoLado(pagina, quadro), 'Incluir documentos')
    await configurar(r, { documentosCnpj: 'sicaf' })
    assert.equal(await botaoAoLado(pagina, quadro), 'Incluir SICAF')
    await configurar(r, { documentosCnpj: 'nenhum' })
    assert.equal(await botaoAoLado(pagina, quadro), null, 'botão com nada marcado')
  } finally { await r.fechar() }
})

// ---------- Janela das notas sem SICAF e regras das janelas ----------

const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
// O ateste e as faturas que o SEI devolveria (o mesmo processo do sei-sicaf.navegador.js).
const ARQUIVOS_FATURAS = {
  'Ateste Fatura Serviços 3388648': 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html',
  'Fatura nº 2094': 'notas-fiscais/Fatura_2094.pdf',
  'Fatura nº 2126': 'notas-fiscais/Fatura_2126.pdf'
}
const SEM_FATURAS = faltam(DUAS_FATURAS, ...Object.values(ARQUIVOS_FATURAS))
async function janelaDasNotas (r) {
  const pagina = await abrirSei(r, DUAS_FATURAS, { arquivos: ARQUIVOS_FATURAS })
  const barra = await esperarBotao(pagina, /– Buscar$/, 15000)
  assert.ok(barra.some(b => /– Buscar$/.test(b)), comConsola(r, barra))
  await clicarNaBarra(pagina, /– Buscar$/)
  const { janela, janelas } = await esperarJanela(pagina, /Incluir no processo:/)
  assert.ok(janela, comConsola(r, janelas))
  return { pagina, janela }
}
async function marcarCaixa (pagina, nome) {
  await pagina.evaluate(nome => {
    const raiz = document.querySelector('[data-extensao-ifto="janela"]').shadowRoot
    ;[...raiz.querySelectorAll('label.escolha')].find(l => l.textContent.trim().startsWith(nome)).querySelector('input').click()
  }, nome)
  return (await janelasAbertas(pagina)).find(j => /Incluir no processo:/.test(j.texto))
}

test('T321, T340, T370 – Janela das notas: caixas SICAF, Simples e Instrumento marcadas, TCU desmarcada; o botão acompanha e fica cinza sem caixa', { skip: SEM_FATURAS }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina, janela } = await janelaDasNotas(r)
    assert.deepEqual(janela.caixas.map(c => [c.texto.split(' (')[0].split(' – ')[0], c.marcada]), [['SICAF', true], ['Simples Nacional', true], ['Consulta TCU', false], ['Instrumento de Cobrança', true]], JSON.stringify(janela.caixas))
    let j = await marcarCaixa(pagina, 'SICAF')
    j = await marcarCaixa(pagina, 'Simples Nacional')
    assert.equal(j.botoes.at(-1).texto, 'Incluir Instrumento de Cobrança de 1 empresa (2 notas)')
    j = await marcarCaixa(pagina, 'Instrumento de Cobrança')
    assert.ok(j.botoes.at(-1).apagado, 'sem caixa marcada, o botão não ficou cinza: ' + JSON.stringify(j.botoes))
    assert.equal(j.botoes.at(-1).texto, 'Ligue pelo menos um documento')
    // T370: caixas simples (sem os botões grandes) e notas em lista simples.
    const estilos = await pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="janela"]').shadowRoot.querySelectorAll('label.escolha input')].map(c => c.type))
    assert.deepEqual(estilos, ['checkbox', 'checkbox', 'checkbox', 'checkbox'])
  } finally { await r.fechar() }
})

test('T340 – Janela das notas: a escolha das caixas fica guardada para o processo ("Guardado para este processo")', { skip: SEM_FATURAS }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina } = await janelaDasNotas(r)
    await marcarCaixa(pagina, 'SICAF')
    const j = await marcarCaixa(pagina, 'Consulta TCU')
    assert.ok(!/Guardado para este processo/.test(j.texto), '"Guardado" antes de guardar')
    await clicarNaJanela(pagina, j.botoes.at(-1).texto)
    // Os sites ficam bloqueados: a busca para na pergunta dos sites; a escolha já foi guardada no clique.
    await esperar(pagina, async () => Object.keys((await configuracoesGravadas(r)).caixasPorProcesso || {}).length > 0)
    const guardadas = (await configuracoesGravadas(r)).caixasPorProcesso
    assert.ok(guardadas && Object.keys(guardadas).length === 1, comConsola(r, guardadas))
    await pagina.close()
    const { janela } = await janelaDasNotas(r)
    assert.deepEqual(janela.caixas.map(c => [c.texto.split(' (')[0].split(' – ')[0], c.marcada]), [['SICAF', false], ['Simples Nacional', true], ['Consulta TCU', true], ['Instrumento de Cobrança', true]], JSON.stringify(janela.caixas))
    assert.match(janela.texto, /Guardado para este processo/)
  } finally { await r.fechar() }
})

// v0.60.11: uma janela por vez (antes, a segunda abria ao lado ou abaixo da primeira).
test('T450 – Só uma janela da extensão na tela, à direita: a segunda esconde a primeira, que volta quando ela fecha', { skip: SEM_FATURAS }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { ordensBancarias: 'sempre' })
    const { pagina } = await janelaDasNotas(r)
    await clicarNaBarra(pagina, /^Ordens Bancárias$/, { tudo: true }) // a barra se recolhe com a janela das notas aberta
    await esperarJanela(pagina, /Arraste para cá/)
    await pagina.waitForTimeout(500)
    const visiveis = () => pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].map(j => {
      const janela = j.shadowRoot.querySelector('.janela')
      return { visivel: getComputedStyle(janela).visibility !== 'hidden', direita: janela.getBoundingClientRect().right }
    }))
    let [notas, ordens] = await visiveis()
    assert.deepEqual([notas.visivel, ordens.visivel], [false, true])
    assert.ok(ordens.direita > 1400 - 60, 'a janela não está à direita: ' + JSON.stringify(ordens))
    await pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelector('.fechar').click())
    await pagina.waitForTimeout(300)
    ;[notas, ordens] = await visiveis()
    assert.deepEqual([notas.visivel, ordens], [true, undefined])
  } finally { await r.fechar() }
})

// v0.60.21 (spec melhorias-pequenas-sei, D13): "Anterior" e "Próximo" no resumo, pelas OBs incluídas.
const obDoResumo = (ob, processo, estado, idDocumento = '') => ({ arquivo: ob + '.pdf', base64: '', nome: 'EMPRESA ' + ob, nota: '', erro: '', estado, resultado: estado === 'incluida' ? 'criada' : 'já estava', idDocumento, dados: { ob: '2026OB000' + ob, processo, favorecido: 'EMPRESA LTDA', nf: ob, valor: 'R$ 1,00' } })
const RESUMO = () => ({ fase: 'resumo', posicao: 0, abrindo: '', itens: [obDoResumo('627', '23236.019425/2022-48', 'incluida', '3643012'), obDoResumo('670', '23236.019425/2022-48', 'jaNoProcesso'), obDoResumo('672', '23236.012601/2024-82', 'incluida', '3680202')] })
const guardarResumo = (r, estado) => r.fundo.evaluate(e => chrome.storage.local.set({ ordensBancarias: e }), estado)
const resumoNaTela = pagina => pagina.evaluate(() => {
  const raiz = document.querySelector('[data-extensao-ifto="janela"]')?.shadowRoot
  if (!raiz) return null
  const botoes = [...raiz.querySelectorAll('.navegar button')]
  return { contador: raiz.querySelector('.navegar span')?.textContent || '', botoes: botoes.map(b => ({ texto: b.textContent, apagado: b.disabled })), atual: raiz.querySelector('li.atual')?.textContent || '', aviso: raiz.querySelector('.aviso.vermelho')?.textContent || '' }
}).catch(() => null) // a pesquisa rápida recarrega a página
const navegar = (pagina, texto) => pagina.evaluate(t => [...document.querySelector('[data-extensao-ifto="janela"]').shadowRoot.querySelectorAll('.navegar button')].find(b => b.textContent.includes(t)).click(), texto)
const aDireita = pagina => { const quadro = pagina.frame('ifrConteudoVisualizacao'); return quadro ? new URL(quadro.url()).searchParams.get('id_documento') : null }
const SEM_RESUMO = SEM_OBS || faltam(...Object.values(PROCESSOS))

test('T737 – Resumo das Ordens Bancárias: "Próximo" e "Anterior" abrem o processo e o documento das incluídas, sem sair do resumo, mesmo recarregando a página', { skip: SEM_RESUMO }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { ordensBancarias: 'sempre' })
    await pesquisaFalsa(r)
    await guardarResumo(r, RESUMO())
    const pagina = await abrirSei(r, CONTROLE, { acao: 'procedimento_controlar' })
    await esperar(pagina, async () => (await resumoNaTela(pagina))?.contador === '2 incluídas', 60)
    let tela = await resumoNaTela(pagina)
    assert.deepEqual(tela.botoes.map(b => b.apagado), [true, false], comConsola(r, tela))
    assert.deepEqual(r.pesquisas, [], 'nada abre sozinho')
    await navegar(pagina, 'Próximo')
    await esperar(pagina, async () => aDireita(pagina) === '3643012' && (await resumoNaTela(pagina))?.botoes[1].apagado === false, 150)
    tela = await resumoNaTela(pagina)
    assert.equal(aDireita(pagina), '3643012', comConsola(r, tela))
    assert.equal(tela.contador, '1 de 2')
    assert.match(tela.atual, /OB 627/)
    assert.equal((await listaOb(r)).abrirNoResumo, undefined, 'a marca ficou')
    await navegar(pagina, 'Próximo') // outro processo: a página recarrega
    await esperar(pagina, async () => aDireita(pagina) === '3680202' && (await resumoNaTela(pagina))?.botoes[0].apagado === false, 150)
    tela = await resumoNaTela(pagina)
    assert.equal(aDireita(pagina), '3680202', comConsola(r, tela))
    assert.equal(tela.contador, '2 de 2')
    assert.match(tela.atual, /OB 672/)
    assert.equal(tela.botoes[1].apagado, true, '"Próximo" na última')
    assert.deepEqual(r.pesquisas, ['23236.019425/2022-48', '23236.012601/2024-82'])
    assert.equal((await listaOb(r)).posicao, 0, '"Voltar" continua onde estava')
    // Recarregar depois: não abre de novo.
    await pagina.reload()
    await esperar(pagina, async () => (await resumoNaTela(pagina))?.contador === '2 de 2', 60)
    await pagina.waitForTimeout(2000)
    assert.equal(r.pesquisas.length, 2, 'abriu sozinho ao recarregar')
  } finally { await r.fechar() }
})

test('T737 – Resumo: documento que não está no processo dá aviso e dá para seguir; sem a opção, ou com uma incluída só, não há botões', { skip: SEM_RESUMO }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { ordensBancarias: 'sempre' })
    await pesquisaFalsa(r)
    const estado = RESUMO()
    estado.itens[0].idDocumento = '99999999'
    await guardarResumo(r, estado)
    const pagina = await abrirSei(r, CONTROLE, { acao: 'procedimento_controlar' })
    await esperar(pagina, async () => (await resumoNaTela(pagina))?.botoes.length === 2, 60)
    await navegar(pagina, 'Próximo')
    await esperar(pagina, async () => Boolean((await resumoNaTela(pagina))?.aviso), 200)
    const tela = await resumoNaTela(pagina)
    assert.match(tela.aviso, /23236\.019425\/2022-48/, comConsola(r, tela))
    assert.equal(tela.botoes[1].apagado, false, comConsola(r, tela))

    await configurar(r, { conferirIncluidos: false })
    await guardarResumo(r, RESUMO())
    await pagina.reload()
    await esperar(pagina, async () => (await resumoNaTela(pagina)) !== null, 60)
    assert.equal((await resumoNaTela(pagina)).botoes.length, 0, 'botões com a opção desligada')

    await configurar(r, { conferirIncluidos: true })
    const uma = RESUMO()
    uma.itens.pop()
    await guardarResumo(r, uma)
    await pagina.reload()
    await esperar(pagina, async () => (await resumoNaTela(pagina)) !== null, 60)
    assert.equal((await resumoNaTela(pagina)).botoes.length, 0, 'botões com uma incluída só')
  } finally { await r.fechar() }
})
