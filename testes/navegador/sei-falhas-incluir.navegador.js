// Falhas do SEI ao incluir documentos: o que a pessoa vê quando o SEI dá erro, a sessão termina, a conexão cai ou a página
// recarrega no meio. Nunca "Pronto" ou "Incluídos" do que não entrou, o motivo aparece e nada é gravado duas vezes.
// Tudo com páginas salvas e o SEI de mentira. Enviar empenhos e assinar: outro arquivo.
const { test, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const { abrirNavegador, abrirSei, abrirSeiPronto, configurar, faltam, fingirPermissao, seiFalso, soltar, lerJanela, esperarJanela, naJanela, ate, comConsola, ESCOLHER, NOVO_EXTERNO, ALTERAR_EXTERNO } = require('./ajudantes.js')
const { seiFalsoDeCopias, duplicar, resumo, CAPA, DESPACHO_71, SEM_COPIAS, DUAS_FATURAS, FORMULARIO, peca, seiFalsoDoEditor, abrirListaDePecas, abriu, incluirPrimeira, falharEm, LOGIN, ERRO_DO_SEI } = require('./sei-incluir-comum.js')
const { esperarBotao, clicarNaJanela, comecarBusca, entregar, menuDoCnpj, esperarJanela: esperarTexto } = require('./sei-listas-b-ajuda.js')

const BRANCO = 'paginas-sei/documento-externo-branco.html' // processo aberto na CGOC, com Anexos em branco
const EM_BRANCO = '3670301' // "Minuta Termo de Convênio", externo em branco
const SEM_PDF = 'paginas-sei/SEI - 23236.003379_2026-99.html' // Sicaf 3412490 e Consulta 3412491 sem o PDF
const pular = { skip: faltam(BRANCO, ESCOLHER, NOVO_EXTERNO, ALTERAR_EXTERNO, LOGIN) }
const SESSAO = /A sessão do SEI terminou\./
const SEM_CONEXAO = /Não consegui falar com o SEI: ele pode estar fora do ar, ou a internet caiu\./

let r
beforeEach(async () => { r = await abrirNavegador() })
afterEach(async () => { if (r) await r.fechar() })

const arvoreDe = pagina => pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
const quantos = (passos, passo) => passos.filter(outro => outro.startsWith(passo + ' ')).length
// Mensagens rápidas ("Pronto…", "Incluídos: …") que a página mostrou desde que abriu, mesmo as que já sumiram.
const guardarMensagens = () => r.contexto.addInitScript(() => {
  if (window.top !== window) return
  window.mensagens = []
  new MutationObserver(() => {
    for (const m of document.querySelectorAll('[data-extensao-ifto="mensagem"]')) if (!window.mensagens.includes(m.dataset.texto)) window.mensagens.push(m.dataset.texto)
  }).observe(document, { childList: true, subtree: true })
})
const mensagens = pagina => pagina.evaluate(() => window.mensagens)

// Solta os arquivos na árvore do processo. falhas: ver falharEm.
async function arrastar (nomes, falhas) {
  await guardarMensagens()
  await seiFalso(r)
  const passos = await falharEm(r, falhas)
  const pagina = await abrirSeiPronto(r, BRANCO)
  await soltar(arvoreDe(pagina), nomes)
  return { pagina, passos }
}
// Arrasta, clica em "Incluir" e espera o resumo do fim (a janela com só o botão Fechar).
async function arrastarEIncluir (nomes, falhas) {
  const { pagina, passos } = await arrastar(nomes, falhas)
  assert.ok(await esperarJanela(pagina, j => j.cartoes.length === nomes.length, 80), comConsola(r, 'a lista não abriu'))
  await naJanela(pagina, { clicar: 'Incluir' })
  const fim = await esperarJanela(pagina, j => /Incluídos: |Nenhum documento foi incluído/.test(j.texto), 100)
  assert.ok(fim && /Incluídos: |Nenhum documento foi incluído/.test(fim.texto), comConsola(r, { fim, mensagens: await mensagens(pagina) }))
  return { pagina, passos, texto: fim.texto }
}

// ---------- Um arquivo arrastado: a falha em cada passo ----------
const UM = [
  ['o envio do arquivo dá erro 500', { 'arquivo 1': 'erro500' }, /O SEI não recebeu o arquivo \(erro 500\)\./, 0],
  ['o envio do arquivo devolve a página de erro', { 'arquivo 1': 'paginaDeErro' }, new RegExp(ERRO_DO_SEI), 0],
  ['a sessão termina no envio do arquivo', { 'arquivo 1': 'login' }, SESSAO, 0],
  ['a conexão cai no envio do arquivo', { 'arquivo 1': 'semRede' }, SEM_CONEXAO, 0],
  ['o Salvar dá erro 500', { 'salvar 1': 'erro500' }, /O SEI não respondeu \(erro 500\)\./, 1],
  ['o Salvar devolve a página de erro', { 'salvar 1': 'paginaDeErro' }, new RegExp(ERRO_DO_SEI), 1],
  ['a sessão termina no Salvar', { 'salvar 1': 'login' }, SESSAO, 1],
  ['a conexão cai no Salvar', { 'salvar 1': 'semRede' }, SEM_CONEXAO, 1]
]
for (const [quando, falhas, motivo, salvar] of UM) {
  test(`T958 – Arquivo arrastado, ${quando}: diz o motivo, nada é dado como incluído nem enviado outra vez`, pular, async () => {
    const { pagina, passos, texto } = await arrastarEIncluir(['Nota Fiscal 11.pdf'], falhas)
    assert.match(texto, motivo, comConsola(r, texto))
    assert.match(texto, /Nenhum documento foi incluído\./)
    assert.doesNotMatch(texto, /Pronto/)
    assert.deepEqual(await mensagens(pagina), [])
    assert.deepEqual([quantos(passos, 'arquivo'), quantos(passos, 'salvar')], [1, salvar], passos.join(', '))
  })
}

test('T958 – Arrastar com a sessão já terminada: diz para conferir a sessão, nada é enviado, e "Tentar novamente" abre a lista depois de entrar', pular, async () => {
  const falhas = { 'abrir 1': 'login' }
  const { pagina, passos } = await arrastar(['Nota Fiscal 11.pdf'], falhas)
  const aviso = await esperarJanela(pagina, j => /sessão/.test(j.texto), 80)
  assert.match(aviso.texto, /O SEI não abriu "Incluir Documento"\. Confira se a sessão do SEI ainda está aberta\./, comConsola(r, aviso))
  assert.deepEqual(passos, ['abrir 1'])
  await naJanela(pagina, { clicar: 'Tentar novamente' })
  assert.ok(await ate(async () => (await lerJanela(pagina))?.cartoes.length === 1, 10000), comConsola(r, await lerJanela(pagina)))
  assert.deepEqual([r.enviados, r.salvos], [[], []])
})

// ---------- O segundo de três ----------
const TRES = ['Nota Fiscal 11.pdf', 'Nota Fiscal 12.pdf', 'Nota Fiscal 13.pdf']
for (const [quando, falhas, motivo, enviados] of [
  ['o Salvar do segundo dá erro 500', { 'salvar 2': 'erro500' }, /erro 500/, 2],
  ['a sessão termina no Salvar do segundo', { 'salvar 2': 'login' }, SESSAO, 2],
  // "abrir 1" lê a lista de tipos; o 2 é do primeiro arquivo e o 3, do segundo.
  ['a sessão termina ao abrir o segundo', { 'abrir 3': 'login' }, /Confira se a sessão do SEI ainda está aberta\./, 1],
  ['o SEI recusa o arquivo do segundo', { 'arquivo 2': 'paginaDeErro' }, new RegExp(ERRO_DO_SEI), 2]
]) {
  test(`T958 – Três arquivos, ${quando}: só o primeiro aparece como incluído e o terceiro não é enviado`, pular, async () => {
    const { pagina, texto } = await arrastarEIncluir(TRES, falhas)
    assert.match(texto, motivo, comConsola(r, texto))
    assert.match(texto, /Incluídos: Nota fiscal 11\./)
    assert.doesNotMatch(texto, /Nota fiscal 1[23]|Pronto/)
    assert.equal(r.salvos.length, 1, comConsola(r, r.salvos.map(s => s.txtNomeArvore)))
    assert.deepEqual(await mensagens(pagina), [])
    await pagina.waitForTimeout(1000) // nada continua por trás depois do aviso
    assert.equal(r.salvos.length, 1)
    assert.ok(!r.enviados.includes('Nota Fiscal 13.pdf') && r.enviados.length <= enviados, r.enviados.join(', '))
  })
}

test('T958 – Página recarregada no segundo de três: a inclusão para ali, não recomeça sozinha e nada é dado como pronto', pular, async () => {
  const { pagina } = await arrastar(TRES, {})
  assert.ok(await esperarJanela(pagina, j => j.cartoes.length === 3, 80), comConsola(r, 'a lista não abriu'))
  r.demora = 1200
  await naJanela(pagina, { clicar: 'Incluir' })
  assert.ok(await ate(() => r.enviados.length === 2, 20000), comConsola(r, r.enviados))
  await pagina.reload({ waitUntil: 'load' })
  assert.ok(await ate(() => pagina.evaluate(() => Boolean(document.querySelector('[data-extensao-ifto="barra"]'))), 15000), 'a página não voltou')
  await pagina.waitForTimeout(3000) // o dobro da demora do Salvar: o terceiro já teria ido
  assert.ok(r.salvos.length <= 2, comConsola(r, r.salvos.map(s => s.txtNomeArvore)))
  assert.deepEqual(r.enviados, TRES.slice(0, 2))
  assert.equal(await lerJanela(pagina), null)
  assert.deepEqual(await mensagens(pagina), [])
})

test('T958 – Janela fechada no "×" no segundo de três: o que já foi enviado termina e o terceiro não entra', pular, async () => {
  const { pagina } = await arrastar(TRES, {})
  assert.ok(await esperarJanela(pagina, j => j.cartoes.length === 3, 80), comConsola(r, 'a lista não abriu'))
  r.demora = 1000
  await naJanela(pagina, { clicar: 'Incluir' })
  assert.ok(await ate(() => r.enviados.length === 2, 20000), comConsola(r, r.enviados))
  await naJanela(pagina, { clicar: '×' })
  assert.ok(await ate(() => r.consola.some(l => /inclusão parada ao fechar a janela/.test(l)), 10000), comConsola(r, r.salvos.length))
  await pagina.waitForTimeout(1500)
  assert.deepEqual([r.salvos.length, r.enviados], [2, TRES.slice(0, 2)])
  assert.deepEqual(await mensagens(pagina), [])
})

// ---------- Documento em branco que já existe ----------
for (const [quando, falhas, motivo] of [
  ['o envio do arquivo dá erro 500', { 'arquivo 1': 'erro500' }, /O SEI não recebeu o arquivo \(erro 500\)\./],
  ['a sessão termina ao abrir o cadastro', { 'cadastro 1': 'login' }, SESSAO],
  ['a sessão termina no Salvar', { 'salvar 1': 'login' }, SESSAO],
  ['o Salvar devolve a página de erro', { 'salvar 1': 'paginaDeErro' }, new RegExp(ERRO_DO_SEI)]
]) {
  test(`T958 – Arquivo no documento em branco, ${quando}: diz o motivo sem "Pronto", e "Tentar novamente" anexa uma vez só`, pular, async () => {
    await guardarMensagens()
    await seiFalso(r)
    await falharEm(r, falhas)
    const pagina = await abrirSeiPronto(r, BRANCO)
    await arvoreDe(pagina).click('#anchor' + EM_BRANCO)
    const direita = () => pagina.frame('ifrConteudoVisualizacao')
    assert.ok(await ate(async () => (await soltar(direita(), ['nota.pdf'], { soltar: false }).catch(() => ({}))).tomou, 10000), comConsola(r, 'o documento em branco não abriu'))
    await soltar(direita(), ['nota.pdf'])
    assert.ok(await esperarJanela(pagina, 'Anexar arquivo ao documento'), comConsola(r, 'a janela não abriu'))
    await naJanela(pagina, { clicar: 'Anexar' })
    const aviso = await esperarJanela(pagina, j => j.botoes.some(b => b.texto === 'Tentar novamente'), 80)
    assert.match(aviso?.texto || '', motivo, comConsola(r, { aviso, mensagens: await mensagens(pagina) }))
    assert.deepEqual([r.salvos.length, await mensagens(pagina)], [0, []])
    await naJanela(pagina, { clicar: 'Tentar novamente' })
    assert.ok(await esperarJanela(pagina, j => j.botoes.some(b => b.texto === 'Anexar')), comConsola(r, 'não voltou à confirmação'))
    await naJanela(pagina, { clicar: 'Anexar' })
    assert.ok(await ate(async () => (await mensagens(pagina)).some(m => /^Pronto: "nota\.pdf" foi anexado/.test(m)), 15000), comConsola(r, await lerJanela(pagina)))
    assert.equal(r.salvos.length, 1)
    assert.equal(r.salvos[0].hdnAnexos.split('¥').length, 1, r.salvos[0].hdnAnexos)
  })
}

test('T958 – Sicaf e Consulta em branco do processo, a sessão termina no Salvar da Consulta: só o Sicaf aparece como incluído', { skip: faltam(SEM_PDF, ALTERAR_EXTERNO, LOGIN) }, async () => {
  await guardarMensagens()
  await fingirPermissao(r)
  await seiFalso(r)
  await falharEm(r, { 'salvar 2': 'login' })
  await configurar(r, { documentosCnpj: 'sicaf,simples' })
  const pagina = await abrirSei(r, SEM_PDF)
  await esperarBotao(pagina, /Sem PDF/)
  await menuDoCnpj(r, '06.003.551/0001-95', 'Empresa: QUALIVIDROS DISTRIBUIDORA LTDA\nCNPJ: 06.003.551/0001-95\nNúmero da nota fiscal: 000.037.203\nValor da nota fiscal: R$ 1.894,53\n')
  await abriu(r, pagina, /SICAF \(documento vazio 3412490\)/)
  const tarefa = await comecarBusca(r, pagina, 'Incluir')
  await entregar(r, [{ cnpj: '06003551000195', sicaf: 'ok', simples: 'ok', nome: 'QUALIVIDROS DISTRIBUIDORA LTDA' }], tarefa.idAbaSei)
  await abriu(r, pagina, /Será incluído/)
  await clicarNaJanela(pagina, 'Incluir no processo (2)')
  await clicarNaJanela(pagina, 'Incluir mesmo assim') // o PDF do teste não é o SICAF desta empresa
  const { janela, janelas } = await esperarTexto(pagina, /Incluídos: /)
  assert.ok(janela, comConsola(r, { janelas, mensagens: await mensagens(pagina) }))
  assert.match(janela.texto, SESSAO)
  assert.match(janela.texto, /Incluídos: Sicaf QUALIVIDROS DISTRIBUIDORA LTDA\./)
  assert.doesNotMatch(janela.texto, /Pronto|Consulta/)
  assert.deepEqual([r.salvos.length, await mensagens(pagina)], [1, []])
})

// ---------- Duplicar documento externo ----------
for (const [quando, falhas, motivo] of [
  ['a sessão termina no Salvar', { 'salvar 1': 'login' }, SESSAO],
  ['o Salvar devolve a página de erro', { 'salvar 1': 'paginaDeErro' }, new RegExp(ERRO_DO_SEI)],
  ['o Salvar dá erro 500', { 'salvar 1': 'erro500' }, /O SEI não respondeu \(erro 500\)\./],
  ['a sessão já tinha terminado', { 'cadastro 1': 'login' }, /O SEI não abriu o cadastro de Minuta Termo de Conv/]
]) {
  test(`T958 – Duplicar documento externo, ${quando}: diz o motivo e não diz que a cópia foi criada`, pular, async () => {
    await guardarMensagens()
    await seiFalso(r)
    const passos = await falharEm(r, falhas)
    const pagina = await abrirSeiPronto(r, BRANCO)
    const arvore = arvoreDe(pagina)
    await arvore.click('#anchorImg' + EM_BRANCO)
    const opcao = arvore.locator('#serialtip a[data-extensao-ifto="duplicar-documento"]:visible').first()
    await opcao.waitFor({ timeout: 8000 })
    await opcao.evaluate(e => e.click())
    const aviso = await esperarJanela(pagina, j => motivo.test(j.texto), 80)
    assert.match(aviso?.texto || '', motivo, comConsola(r, { aviso, mensagens: await mensagens(pagina) }))
    assert.deepEqual(await mensagens(pagina), [])
    assert.deepEqual([r.salvos.length, quantos(passos, 'salvar')], [0, falhas['salvar 1'] ? 1 : 0])
  })
}

// ---------- Duplicar vários (documentos feitos no SEI) ----------
test('T958 – Duplicar vários, a sessão termina no Salvar do primeiro: para, diz o motivo e não envia o segundo', { skip: SEM_COPIAS || faltam(LOGIN) }, async () => {
  await seiFalsoDeCopias(r, [])
  const passos = await falharEm(r, { 'salvar 1': 'login' })
  const { janela } = await duplicar(r, [CAPA, DESPACHO_71])
  await resumo(r, janela, '0 cópias criadas, de 2 (parado).')
  assert.equal(await janela.getByText(SESSAO).count(), 1, comConsola(r, 'sem o motivo'))
  assert.equal(quantos(passos, 'salvar'), 1)
})

for (const [quando, falha] of [['dá erro 500', 'erro500'], ['devolve a página de erro', 'paginaDeErro'], ['fica sem resposta', 'semRede']]) {
  test(`T958 – Duplicar vários, o Salvar do segundo ${quando}: conta só a primeira cópia e pede para conferir a outra`, { skip: SEM_COPIAS }, async () => {
    const salvos = await seiFalsoDeCopias(r, [])
    const passos = await falharEm(r, { 'salvar 2': falha })
    const { janela } = await duplicar(r, [CAPA, DESPACHO_71])
    await resumo(r, janela, '1 cópia criada, de 2.')
    assert.equal(await janela.getByText(/Despacho.*: Não sei se o SEI criou a cópia\. Confira no processo antes de tentar de novo\./).count(), 1, comConsola(r, 'sem o aviso de dúvida'))
    assert.deepEqual([salvos.length, quantos(passos, 'salvar')], [1, 2])
  })
}

// ---------- Peça do Compras IFTO: criar o documento ----------
for (const [quando, falhas, motivo] of [
  ['a sessão termina no Salvar', { 'salvar 1': 'login' }, SESSAO],
  ['o Salvar devolve a página de erro', { 'salvar 1': 'paginaDeErro' }, new RegExp(ERRO_DO_SEI)],
  ['o Salvar dá erro 500', { 'salvar 1': 'erro500' }, /O SEI não respondeu \(erro 500\)\./],
  ['a conexão cai no Salvar', { 'salvar 1': 'semRede' }, SEM_CONEXAO],
  // "abrir 1" lê os tipos para a janela de confirmação.
  ['a sessão termina depois da confirmação', { 'abrir 2': 'login' }, /Confira se a sessão do SEI ainda está aberta\./]
]) {
  test(`T958 – Peça do Compras IFTO, ${quando}: diz que não foi criado e por quê, e a peça continua na lista`, { skip: faltam(DUAS_FATURAS, FORMULARIO, ESCOLHER, LOGIN) }, async () => {
    await seiFalsoDoEditor(r)
    const passos = await falharEm(r, falhas)
    const pagina = await abrirListaDePecas(r, [peca('Termo de Referência')])
    await incluirPrimeira(pagina)
    await abriu(r, pagina, /Tipo de documento no SEI/)
    await clicarNaJanela(pagina, 'Criar e salvar')
    const { janela, janelas } = await esperarTexto(pagina, /O documento não foi criado: |Documento criado/, 30000)
    assert.match(janela?.texto || '', /O documento não foi criado: .*A peça continua na lista\./, comConsola(r, janelas))
    assert.match(janela.texto, motivo)
    assert.deepEqual([r.criados.length, quantos(passos, 'salvar')], [0, falhas['salvar 1'] ? 1 : 0])
    // eslint-disable-next-line no-undef
    const guardado = await r.fundo.evaluate(() => chrome.storage.local.get(['pecasCompras', 'comprasCriados']))
    assert.deepEqual([guardado.pecasCompras.length, (guardado.comprasCriados || []).length], [1, 0], 'a peça saiu da lista ou ficou anotada como criada')
  })
}
