// Grupo C (etapa 5, parte 2): Ordens Bancárias pela janela da barra (incluir no documento vazio, em documento novo, todas, reabrir).
// SEI falso: a pesquisa rápida leva à página salva do processo; Incluir Documento, envio do arquivo e Salvar são respondidos
// pelo teste (seiFalso) e anotados em r.salvos / r.enviados. Nada sai do navegador.
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const path = require('path')
const { abrirNavegador, abrirSei, processoAberto, configurar, faltam, comConsola, esperar, responderAcao, lerSalvo, linkDoSalvo, respostaHtml, seiFalso, hoje, SALVOS, SEI } = require('./ajudantes.js')
const { janelasAbertas, esperarJanela, clicarNaJanela, esperarBotao, clicarNaBarra } = require('./pecas-grupo-c.js')

const CONTROLE = 'paginas-sei/SEI - Controle de Processos.html'
const PASTA_OB = 'documentos-externos-sei'
const OBS = ['627', '630', '638', '638 (2)', '667', '669', '670', '671', '671 (2)', '672', '673']
const arquivoOb = n => {
  const [num, copia] = n.split(' ')
  const nome = require('fs').readdirSync(path.join(SALVOS, PASTA_OB)).find(f => f.startsWith('OB 2026OB000' + num + ' ') && (copia ? f.includes(copia) : !/\(\d\)/.test(f)))
  return path.join(PASTA_OB, nome || 'OB ' + n + '.pdf')
}
const SEM_OBS = (() => { try { return faltam(CONTROLE, ...OBS.map(arquivoOb)) } catch (e) { return 'falta página: ' + PASTA_OB } })()
const PROCESSOS = {
  '23236.019425/2022-48': 'paginas-sei/SEI - 23236.019425_2022-48-aberto-cgoc.html',
  '23236.003685/2025-44': 'paginas-sei/SEI - 23236.003685_2025-44.html',
  '23236.021969/2024-31': processoAberto('paginas-sei/SEI - 23236.021969_2024-31.html'),
  '23236.012601/2024-82': processoAberto('paginas-sei/SEI - 23236.012601_2024-82.html')
}
const VAZIO_CEF = 'paginas-sei/documento-externo-criado-por-outra-unidade.html'
const SEM_PAGINAS = faltam(...Object.values(PROCESSOS), VAZIO_CEF)
const listaOb = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('ordensBancarias')).ordensBancarias || null)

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
// Pesquisa rápida do SEI falsa: o número do processo leva à página salva dele (redireciona como o SEI).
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
// O documento vazio 3400572 da NF 1301 criado pela própria unidade (110000225): a página salva é da CEF (110000228).
// A página salva é a de Consultar; a extensão abre a de Alterar, que salva nela mesma.
const VAZIO_DA_UNIDADE = () => lerSalvo(VAZIO_CEF).replaceAll('acao=documento_consultar_recebido', 'acao=documento_alterar_recebido').replace(/(id="hdnIdUnidadeGeradoraProtocolo"[^>]*value=")110000228/, '$1110000225')

test('T439 – Ordens Bancárias: a OB 627 (NF 1299, já com OB no processo) nasce como documento novo, data de hoje, Nato-digital e Público', { skip: SEM_OBS || SEM_PAGINAS }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { ordensBancarias: 'sempre' })
    await pesquisaFalsa(r)
    await seiFalso(r, { processo: 3636010 })
    await responderAcao(r, 'documento_alterar_recebido', p => p.method() === 'GET' ? VAZIO_DA_UNIDADE() : linkDoSalvo(p))
    const pagina = await abrirOrdens(r)
    await escolherObs(pagina, ['627'])
    await esperarJanela(pagina, /Começar \(1\)/, 30000)
    await clicarNaJanela(pagina, 'Começar (1)')
    let { janela, janelas } = await esperarJanela(pagina, /OB 1 de 1.*(Vou|Não há|não está|já está no processo|Já há uma Ordem Bancária)/, 30000)
    assert.ok(janela, comConsola(r, janelas))
    // OB 627 (NF 1299): já tem OB com arquivo no processo; "Incluir mesmo assim" cria o documento novo.
    await clicarNaJanela(pagina, 'Incluir mesmo assim')
    ;({ janela, janelas } = await esperarJanela(pagina, /OB 1 de 1.*Não há documento vazio/, 30000))
    assert.ok(janela, comConsola(r, janelas))
    await clicarNaJanela(pagina, 'Incluir')
    ;({ janela, janelas } = await esperarJanela(pagina, /Pronto: criada/, 30000))
    assert.ok(janela, comConsola(r, janelas))
    assert.equal(r.salvos.length, 1, 'um documento novo salvo: ' + JSON.stringify(r.salvos))
    const nova = r.salvos[0]
    assert.equal(nova.txtNomeArvore, 'C M S MATOS - NF 1299')
    assert.equal(nova.txtDataElaboracao, hoje(), 'data de hoje')
    assert.equal(nova.rdoFormato, 'N', 'Nato-digital')
    assert.equal(nova.rdoNivelAcesso, '0', 'Público')
  } finally { await r.fechar() }
})

test('T439 – Ordens Bancárias: a OB 670 (NF 1301) vai para o documento vazio da unidade; nome e data dele não mudam', { skip: SEM_OBS || SEM_PAGINAS }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { ordensBancarias: 'sempre' })
    await pesquisaFalsa(r)
    await seiFalso(r, { processo: 3636010 })
    await responderAcao(r, 'documento_alterar_recebido', p => p.method() === 'GET' ? VAZIO_DA_UNIDADE() : linkDoSalvo(p))
    const pagina = await abrirOrdens(r)
    await escolherObs(pagina, ['670'])
    await esperarJanela(pagina, /Começar \(1\)/, 30000)
    await clicarNaJanela(pagina, 'Começar (1)')
    let { janela, janelas } = await esperarJanela(pagina, /OB 1 de 1.*Vou pôr o PDF no documento vazio 3400572/, 30000)
    assert.ok(janela, comConsola(r, janelas))
    assert.match(janela.texto, /o nome e a data dele ficam como estão/)
    await clicarNaJanela(pagina, 'Incluir')
    ;({ janela, janelas } = await esperarJanela(pagina, /Pronto: incluída no documento vazio 3400572/, 30000))
    assert.ok(janela, comConsola(r, janelas))
    assert.deepEqual(r.enviados, ['OB 2026OB000670 - C M S MATOS LTDA.pdf'])
    assert.deepEqual(r.salvos, [], 'não criou documento novo')
    const alterar = r.pedidos.find(p => p.metodo === 'POST' && /recebido/.test(p.acao))
    assert.ok(alterar && /txtDataElaboracao=27%2F11%2F2026/.test(alterar.dados) && /txtNomeArvore=C\+M\+S\+MATOS\+-\+NF\+1301/.test(alterar.dados), 'nome e data do vazio mudaram: ' + (alterar && alterar.dados))
    assert.ok(await listaOb(r), 'a lista ficou guardada até o resumo')
  } finally { await r.fechar() }
})

test('T487 – "Incluir todas": abre cada processo sozinha, inclui e conclui; a OB que já estava no processo não entra e o resumo oferece "Abrir o processo" e "Incluir"', { skip: SEM_OBS || SEM_PAGINAS }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { ordensBancarias: 'sempre', ordensBancariasSemConfirmar: true })
    await pesquisaFalsa(r)
    await seiFalso(r, { processo: 3636010 })
    r.concluidos = []
    await responderAcao(r, 'procedimento_concluir', p => { r.concluidos.push(new URL(p.url()).searchParams.get('id_procedimento')); return '<html><body></body></html>' })
    await responderAcao(r, 'documento_alterar_recebido', p => p.method() === 'GET' ? VAZIO_DA_UNIDADE() : linkDoSalvo(p))
    const pagina = await abrirOrdens(r)
    await escolherObs(pagina, ['627', '672'])
    await esperarJanela(pagina, /Incluir todas \(2\)/, 30000)
    await pagina.evaluate(() => document.querySelector('[data-extensao-ifto="janela"]').shadowRoot.querySelectorAll('label.escolha')[0] && [...document.querySelector('[data-extensao-ifto="janela"]').shadowRoot.querySelectorAll('label.escolha')].find(l => /Concluir os processos/.test(l.textContent)).querySelector('input').click())
    await clicarNaJanela(pagina, 'Incluir todas (2)')
    const { janela, janelas } = await esperarJanela(pagina, /incluídas/, 60000)
    assert.ok(janela, comConsola(r, janelas))
    assert.deepEqual(r.pesquisas, ['23236.019425/2022-48', '23236.012601/2024-82'], 'abriu cada processo sozinha')
    assert.match(janela.texto, /OB 627 · Já estava no processo Já há uma Ordem Bancária da NF 1299 no processo \(3366159\)\./)
    assert.ok(['Abrir o processo', 'Incluir'].every(t => janela.botoes.some(b => b.texto === t)), 'botões da OB que já estava: ' + janela.botoes.map(b => b.texto))
    // v0.59.0: o documento vazio "Ordem Bancária FATURA 28942859" (3401344) é reconhecido; antes nascia um segundo documento.
    assert.match(janela.texto, /OB 672 · incluída no documento vazio 3401344/)
    assert.equal(r.enviados.length, 1, 'só a OB 672 entrou: ' + r.enviados.join(', '))
    assert.match(r.enviados[0], /OB000672/)
    assert.deepEqual(r.salvos, [], 'não criou documento novo')
    assert.equal(r.concluidos.length, 1, 'concluiu o processo da OB que entrou (e só ele): ' + JSON.stringify(r.concluidos))
    // "Incluir" do resumo põe a OB 627 no processo.
    await clicarNaJanela(pagina, 'Incluir')
    await esperar(pagina, async () => r.salvos.length === 1, 100)
    assert.deepEqual(r.salvos.map(s => s.txtNomeArvore), ['C M S MATOS - NF 1299'])
    await pagina.waitForTimeout(1500)
    assert.deepEqual(r.concluidos, ['2627266', '1898415'], 'cada processo é concluído depois da sua OB (o da OB 627 só depois de "Incluir")')
  } finally { await r.fechar() }
})

// ---------- T457: processo fechado na unidade: reabrir pelo botão e concluir depois da última OB ----------
const FECHADO = 'paginas-sei/SEI - 23236.019425_2022-48.html'
const ARVORE_FECHADA = 'paginas-sei/SEI - 23236.019425_2022-48_files/controlador_XRNK.html'
const REABRIR = '<a href="controlador.php?acao=procedimento_reabrir&acao_origem=arvore_visualizar&id_procedimento=1898415&infra_sistema=100000100&infra_unidade_atual=110000225&infra_hash=x" tabindex="1"><img src="svg/x.svg" alt="Reabrir Processo" title="Reabrir Processo"/></a>'
const ARVORE_ABERTA = 'paginas-sei/SEI - 23236.019425_2022-48-aberto-cgoc_files/controlador_b5AF.html'
test('T457 – Ordem Bancária: "Reabrir e incluir" reabre o processo pelo SEI; "Concluir e ver o resumo" conclui depois da última OB e o resumo diz "Processo concluído nesta unidade."', { skip: SEM_OBS || faltam(FECHADO, ARVORE_FECHADA, ARVORE_ABERTA, VAZIO_CEF) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { ordensBancarias: 'sempre', ordensBancariasConcluir: true })
    await pesquisaFalsa(r, { '23236.019425/2022-48': FECHADO })
    await seiFalso(r, { processo: 1898415 })
    r.situacao = 'fechado'
    // A árvore do processo muda quando o SEI reabre e quando conclui (a extensão lê a árvore de novo depois de cada ação).
    await r.contexto.route(u => new URL(u).searchParams.get('acao') === 'procedimento_visualizar', rota => rota.fulfill(respostaHtml(r.situacao === 'aberto' ? lerSalvo(ARVORE_ABERTA) : lerSalvo(ARVORE_FECHADA).replace("Nos[0].acoes = '", "Nos[0].acoes = '" + REABRIR)))) // a página salva só tem o link de reabrir numa variável do quadro da direita
    await responderAcao(r, 'procedimento_reabrir', () => { r.situacao = 'aberto'; return '<html><body></body></html>' })
    await responderAcao(r, 'procedimento_concluir', () => { r.situacao = 'fechado'; return '<html><body></body></html>' })
    await responderAcao(r, 'documento_alterar_recebido', p => p.method() === 'GET' ? VAZIO_DA_UNIDADE() : linkDoSalvo(p))
    const pagina = await abrirOrdens(r)
    pagina.on('dialog', d => d.accept())
    await escolherObs(pagina, ['627', '670'])
    await esperarJanela(pagina, /Começar \(2\)/, 30000)
    await clicarNaJanela(pagina, 'Começar (2)')
    let { janela, janelas } = await esperarJanela(pagina, /OB 1 de 2.*processo não está aberto/, 30000)
    assert.ok(janela, comConsola(r, janelas))
    await clicarNaJanela(pagina, 'Reabrir e incluir')
    ;({ janela, janelas } = await esperarJanela(pagina, /OB 1 de 2.*Já há uma Ordem Bancária da NF/, 30000))
    assert.ok(janela, comConsola(r, janelas))
    assert.equal(r.situacao, 'aberto', 'o SEI não reabriu')
    await clicarNaJanela(pagina, 'Incluir mesmo assim')
    ;({ janela, janelas } = await esperarJanela(pagina, /Não há documento vazio/, 30000))
    assert.ok(janela, comConsola(r, janelas))
    // Primeira OB: o processo continua aberto (não é a última do processo).
    await clicarNaJanela(pagina, 'Incluir')
    ;({ janela, janelas } = await esperarJanela(pagina, /Pronto: criada/, 30000))
    assert.ok(janela, comConsola(r, janelas))
    assert.equal(r.situacao, 'aberto', 'concluiu antes da última OB')
    await pagina.waitForTimeout(3000)
    await clicarNaJanela(pagina, 'Próximo')
    ;({ janela, janelas } = await esperarJanela(pagina, /OB 2 de 2.*Vou pôr o PDF no documento vazio/, 30000))
    assert.ok(janela, comConsola(r, janelas))
    assert.ok(!janela.botoes.some(b => /Concluir/.test(b.texto)), 'concluir antes de incluir a última OB')
    await clicarNaJanela(pagina, 'Incluir')
    ;({ janela, janelas } = await esperarJanela(pagina, /Pronto: incluída no documento vazio 3400572/, 30000))
    assert.ok(janela, comConsola(r, janelas))
    assert.deepEqual(r.enviados.length, 2, 'as duas OBs foram enviadas')
    // Depois da última OB do processo: "Concluir e ver o resumo" (v0.44.0 trocou o "Incluir e concluir processo").
    assert.ok(janela.botoes.some(b => b.texto === 'Concluir e ver o resumo'), JSON.stringify(janela.botoes))
    await pagina.waitForTimeout(2000)
    await clicarNaJanela(pagina, 'Concluir e ver o resumo')
    ;({ janela, janelas } = await esperarJanela(pagina, /incluídas/, 30000))
    assert.ok(janela, comConsola(r, janelas))
    assert.match(janela.texto, /Processo concluído nesta unidade\./)
    assert.match(janela.texto, /2 de 2 incluídas/)
    assert.equal(r.situacao, 'fechado', 'o processo não foi concluído no SEI')
  } finally { await r.fechar() }
})
