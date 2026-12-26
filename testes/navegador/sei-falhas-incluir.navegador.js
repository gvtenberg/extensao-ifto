// Falhas do SEI ao incluir documentos: o que a pessoa vê quando o SEI dá erro, a sessão termina, a conexão cai ou a página
// recarrega no meio. Nunca "Pronto" ou "Incluídos" do que não entrou, o motivo aparece e nada é gravado duas vezes.
// Tudo com páginas salvas e o SEI de mentira. Enviar empenhos e assinar: outro arquivo.
const { test, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const { abrirNavegador, abrirSei, abrirSeiPronto, configurar, faltam, fingirPermissao, seiFalso, soltar, lerJanela, esperarJanela, naJanela, ate, comConsola, lerSalvo, respostaHtml, responderAcao, ESCOLHER, NOVO_EXTERNO, ALTERAR_EXTERNO } = require('./ajudantes.js')
const { seiFalsoDeCopias, arvoreRelida, duplicar, resumo, CAPA, DESPACHO_71, SEM_COPIAS, DUAS_FATURAS, FORMULARIO, peca, seiFalsoDoEditor, abrirListaDePecas, abriu, incluirPrimeira, falharEm, FALHAS, LOGIN, ERRO_DO_SEI } = require('./sei-incluir-comum.js')
const { esperarBotao, clicarNaJanela, comecarBusca, entregar, menuDoCnpj, esperarJanela: esperarTexto } = require('./sei-listas-b-ajuda.js')

const BRANCO = 'paginas-sei/documento-externo-branco.html' // processo aberto na CGOC, com Anexos em branco
const ARVORE_BRANCO = 'paginas-sei/documento-externo-branco_files/controlador_KJlu.html'
const EM_BRANCO = '3670301' // "Minuta Termo de Convênio", externo em branco
const SEM_PDF = 'paginas-sei/SEI - 23236.003379_2026-99.html' // Sicaf 3412490 e Consulta 3412491 sem o PDF
const pular = { skip: faltam(BRANCO, ARVORE_BRANCO, ESCOLHER, NOVO_EXTERNO, ALTERAR_EXTERNO, LOGIN) }
const SESSAO = /A sessão do SEI terminou\./
const NAO_SEI = /Não sei se o SEI incluiu o documento\. Confira no processo antes de tentar novamente\./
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
  const FIM = /Incluídos: |Nenhum documento foi incluído|Não sei se/
  const fim = await esperarJanela(pagina, j => FIM.test(j.texto), 100)
  assert.ok(fim && FIM.test(fim.texto), comConsola(r, { fim, mensagens: await mensagens(pagina) }))
  return { pagina, passos, texto: fim.texto }
}

const TRES = ['Nota Fiscal 11.pdf', 'Nota Fiscal 12.pdf', 'Nota Fiscal 13.pdf']

// ---------- Um arquivo arrastado: a falha em cada passo ----------
const UM = [
  ['o envio do arquivo dá erro 500', { 'arquivo 1': 'erro500' }, /O SEI não recebeu o arquivo \(erro 500\)\./, 0],
  ['o envio do arquivo devolve a página de erro', { 'arquivo 1': 'paginaDeErro' }, new RegExp(ERRO_DO_SEI), 0],
  ['a sessão termina no envio do arquivo', { 'arquivo 1': 'login' }, SESSAO, 0],
  ['a conexão cai no envio do arquivo', { 'arquivo 1': 'semRede' }, SEM_CONEXAO, 0],
  ['o Salvar devolve a página de erro', { 'salvar 1': 'paginaDeErro' }, new RegExp(ERRO_DO_SEI), 1],
  ['a sessão termina no Salvar', { 'salvar 1': 'login' }, SESSAO, 1]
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

// O Salvar sem resposta: o SEI pode ter criado o documento. noSei: o que a árvore passa a ter a mais.
const NOVO = { id: '9000001', nome: 'Nota fiscal 11 (3999991)' }
const ANEXO = '3670548' // externo com arquivo na árvore salva, molde dos novos
const semResposta = (falha, criados, noSei) => rota => { criados.push(...noSei); return FALHAS[falha](rota) }
for (const [quando, falha, noSei] of [
  ['dá erro 500 e o documento não está na árvore', 'erro500', []],
  ['fica sem resposta e o documento não está na árvore', 'semRede', []],
  ['fica sem resposta e a árvore tem dois documentos novos', 'semRede', [NOVO, { ...NOVO, id: '9000002' }]],
  ['fica sem resposta e o único novo é de outro tipo', 'semRede', [{ ...NOVO, nome: 'Despacho 11 (3999991)' }]],
  ['devolve uma página desconhecida', 'manutencao', []]
]) {
  test(`T958 – Arquivo arrastado, o Salvar ${quando}: diz que não sabe e pede para conferir, sem enviar outra vez`, pular, async () => {
    const criados = []
    await arvoreRelida(r, ARVORE_BRANCO, ANEXO, criados)
    const { pagina, passos, texto } = await arrastarEIncluir(['Nota Fiscal 11.pdf'], { 'salvar 1': semResposta(falha, criados, noSei) })
    assert.match(texto, NAO_SEI, comConsola(r, texto))
    assert.doesNotMatch(texto, /Pronto|Incluídos|Nenhum documento/)
    assert.deepEqual([await mensagens(pagina), quantos(passos, 'salvar')], [[], 1], passos.join(', '))
  })
}

for (const falha of ['erro500', 'semRede', 'paginaDeErro', 'manutencao']) {
  test(`T958 – Três arquivos, o Salvar do segundo falha (${falha}), mas o documento está na árvore: conta como incluído e o terceiro entra`, pular, async () => {
    const criados = []
    await arvoreRelida(r, ARVORE_BRANCO, ANEXO, criados)
    const { pagina, passos } = await arrastar(TRES, { 'salvar 2': semResposta(falha, criados, [{ ...NOVO, nome: 'Nota fiscal 12 (3999991)' }]) })
    assert.ok(await esperarJanela(pagina, j => j.cartoes.length === 3, 80), comConsola(r, 'a lista não abriu'))
    await naJanela(pagina, { clicar: 'Incluir' })
    assert.ok(await ate(async () => (await mensagens(pagina)).some(m => /^Incluídos: Nota fiscal 11, Nota fiscal 12 e Nota fiscal 13\.$/.test(m)), 25000), comConsola(r, { janela: await lerJanela(pagina), mensagens: await mensagens(pagina) }))
    assert.deepEqual([quantos(passos, 'arquivo'), quantos(passos, 'salvar')], [3, 3], passos.join(', '))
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
for (const [quando, falhas, motivo, enviados] of [
  ['o Salvar do segundo dá erro 500', { 'salvar 2': 'erro500' }, NAO_SEI, 2],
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
const COM_ARQUIVO = rota => rota.fulfill(respostaHtml(lerSalvo(ALTERAR_EXTERNO)))
for (const [quando, falhas, motivo] of [
  ['o envio do arquivo dá erro 500', { 'arquivo 1': 'erro500' }, /O SEI não recebeu o arquivo \(erro 500\)\./],
  ['a sessão termina ao abrir o cadastro', { 'cadastro 1': 'login' }, SESSAO],
  ['a sessão termina no Salvar', { 'salvar 1': 'login' }, SESSAO],
  ['o Salvar devolve a página de erro', { 'salvar 1': 'paginaDeErro' }, new RegExp(ERRO_DO_SEI)],
  ['o Salvar fica sem resposta e o arquivo não entrou', { 'salvar 1': 'semRede' }, /Não sei se o SEI salvou o documento 3391978\. Confira no processo antes de tentar novamente\./],
  ['o Salvar devolve uma página desconhecida', { 'salvar 1': 'manutencao' }, /Não sei se o SEI salvou o documento 3391978\./],
  // O cadastro lido na segunda vez já traz um arquivo.
  ['o Salvar devolve uma página desconhecida, mas o arquivo entrou', { 'salvar 1': 'manutencao', 'cadastro 2': COM_ARQUIVO }, null],
  ['o Salvar fica sem resposta e o arquivo entrou', { 'salvar 1': 'semRede', 'cadastro 2': COM_ARQUIVO }, /Não sei se o SEI salvou o documento 3391978\./]
]) {
  const entrou = Boolean(falhas['cadastro 2'])
  test(`T958 – Arquivo no documento em branco, ${quando}: ${motivo ? `diz o motivo sem "Pronto", e "Tentar novamente" ${entrou ? 'não repete o arquivo' : 'anexa uma vez só'}` : 'a extensão confere no cadastro e diz "Pronto"'}`, pular, async () => {
    await guardarMensagens()
    await seiFalso(r)
    const passos = await falharEm(r, falhas)
    const pagina = await abrirSeiPronto(r, BRANCO)
    await arvoreDe(pagina).click('#anchor' + EM_BRANCO)
    const direita = () => pagina.frame('ifrConteudoVisualizacao')
    assert.ok(await ate(async () => (await soltar(direita(), ['nota.pdf'], { soltar: false }).catch(() => ({}))).tomou, 10000), comConsola(r, 'o documento em branco não abriu'))
    await soltar(direita(), ['nota.pdf'])
    assert.ok(await esperarJanela(pagina, 'Anexar arquivo ao documento'), comConsola(r, 'a janela não abriu'))
    await naJanela(pagina, { clicar: 'Anexar' })
    if (!motivo) {
      assert.ok(await ate(async () => (await mensagens(pagina)).some(m => /^Pronto: "nota\.pdf" foi anexado/.test(m)), 15000), comConsola(r, await lerJanela(pagina)))
      assert.equal(quantos(passos, 'salvar'), 1)
      return
    }
    const aviso = await esperarJanela(pagina, j => j.botoes.some(b => b.texto === 'Tentar novamente'), 80)
    assert.match(aviso?.texto || '', motivo, comConsola(r, { aviso, mensagens: await mensagens(pagina) }))
    assert.deepEqual([r.salvos.length, await mensagens(pagina)], [0, []])
    await naJanela(pagina, { clicar: 'Tentar novamente' })
    assert.ok(await esperarJanela(pagina, j => j.botoes.some(b => b.texto === 'Anexar')), comConsola(r, 'não voltou à confirmação'))
    await naJanela(pagina, { clicar: 'Anexar' })
    if (entrou) {
      assert.ok(await esperarJanela(pagina, j => /O documento 3391978 já tem um arquivo\. Confira no processo\./.test(j.texto), 80), comConsola(r, await lerJanela(pagina)))
      assert.deepEqual([quantos(passos, 'arquivo'), quantos(passos, 'salvar'), await mensagens(pagina)], [1, 1, []], passos.join(', '))
      return
    }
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
  ['o Salvar dá erro 500', { 'salvar 1': 'erro500' }, /Não sei se o SEI criou a cópia\. Confira no processo antes de tentar novamente\./],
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
    assert.equal(await janela.getByText(/Despacho.*: Não sei se o SEI criou a cópia\. Confira no processo antes de tentar novamente\./).count(), 1, comConsola(r, 'sem o aviso de dúvida'))
    assert.deepEqual([salvos.length, quantos(passos, 'salvar')], [1, 2])
  })
}

test('T958 – Duplicar vários, o Salvar da cópia de um externo fica sem resposta: pede para conferir e não cria as seguintes', { skip: SEM_COPIAS || faltam(ALTERAR_EXTERNO, NOVO_EXTERNO) }, async () => {
  const salvos = await seiFalsoDeCopias(r, [])
  const externo = rota => rota.fulfill(respostaHtml(lerSalvo(NOVO_EXTERNO)))
  const passos = await falharEm(r, { 'cadastro 1': COM_ARQUIVO, 'tipo 1': externo, 'tipo 2': externo, 'salvar 1': 'semRede' })
  const { janela } = await duplicar(r, [EM_BRANCO, DESPACHO_71])
  await resumo(r, janela, '0 cópias criadas, de 2.')
  assert.equal(await janela.getByText(/Minuta.*: Não sei se o SEI criou a cópia\./).count(), 1, comConsola(r, 'sem o aviso de dúvida'))
  assert.equal(await janela.getByText(/Despacho 71.*: Não foi criado: antes, confira no processo a cópia de Minuta/).count(), 1, comConsola(r, 'sem o motivo da segunda'))
  assert.deepEqual([salvos.length, quantos(passos, 'salvar')], [0, 1], passos.join(', '))
})

// ---------- Peça do Compras IFTO: criar o documento ----------
const ARVORE_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs_files/controlador_b7R5.html'
const NAO_SEI_PECA = /Não sei se o SEI criou o documento\. Confira no processo antes de tentar novamente\./
for (const [quando, falhas, motivo] of [
  ['a sessão termina no Salvar', { 'salvar 1': 'login' }, SESSAO],
  ['o Salvar devolve a página de erro', { 'salvar 1': 'paginaDeErro' }, new RegExp(ERRO_DO_SEI)],
  ['o Salvar dá erro 500', { 'salvar 1': 'erro500' }, NAO_SEI_PECA],
  ['a conexão cai no Salvar', { 'salvar 1': 'semRede' }, NAO_SEI_PECA],
  ['o Salvar devolve uma página desconhecida', { 'salvar 1': 'manutencao' }, NAO_SEI_PECA],
  // "abrir 1" lê os tipos para a janela de confirmação.
  ['a sessão termina depois da confirmação', { 'abrir 2': 'login' }, /Confira se a sessão do SEI ainda está aberta\./]
]) {
  test(`T958 – Peça do Compras IFTO, ${quando}: ${motivo === NAO_SEI_PECA ? 'diz que não sabe' : 'diz que não foi criado e por quê'}, e a peça continua na lista`, { skip: faltam(DUAS_FATURAS, FORMULARIO, ESCOLHER, LOGIN) }, async () => {
    await seiFalsoDoEditor(r)
    const passos = await falharEm(r, falhas)
    const pagina = await abrirListaDePecas(r, [peca('Termo de Referência')])
    await incluirPrimeira(pagina)
    await abriu(r, pagina, /Tipo de documento no SEI/)
    await clicarNaJanela(pagina, 'Criar e salvar')
    const { janela, janelas } = await esperarTexto(pagina, /O documento não foi criado: |Documento criado|Não sei se/, 30000)
    assert.match(janela?.texto || '', /A peça continua na lista\./, comConsola(r, janelas))
    assert.equal(/O documento não foi criado: /.test(janela.texto), motivo !== NAO_SEI_PECA, janela.texto)
    assert.match(janela.texto, motivo)
    assert.deepEqual([r.criados.length, quantos(passos, 'salvar')], [0, falhas['salvar 1'] ? 1 : 0])
    // eslint-disable-next-line no-undef
    const guardado = await r.fundo.evaluate(() => chrome.storage.local.get(['pecasCompras', 'comprasCriados']))
    assert.deepEqual([guardado.pecasCompras.length, (guardado.comprasCriados || []).length], [1, 0], 'a peça saiu da lista ou ficou anotada como criada')
  })
}

// nome: o do documento a mais na árvore. O de outro tipo é de um colega: não serve.
for (const [quando, falha, nome] of [
  ['a conexão cai no Salvar, mas o documento está na árvore', 'semRede', 'Termo de Referencia 9000'],
  ['o Salvar devolve a página de erro, mas o documento está na árvore', 'paginaDeErro', 'Termo de Referencia 9000'],
  ['o Salvar devolve uma página desconhecida e o único novo é de outro tipo', 'manutencao', 'Despacho 9000']
]) {
  test(`T958 – Peça do Compras IFTO, ${quando}: ${falha === 'manutencao' ? 'não escreve nele e diz que não sabe' : 'conta como criado, sem criar outro'}`, { skip: faltam(DUAS_FATURAS, FORMULARIO, ESCOLHER, ARVORE_FATURAS) }, async () => {
    await seiFalsoDoEditor(r)
    let criou = false
    const passos = await falharEm(r, { 'salvar 1': rota => { criou = true; return FALHAS[falha](rota) } })
    await responderAcao(r, 'procedimento_visualizar', () => {
      const html = lerSalvo(ARVORE_FATURAS)
      const [linha] = /^\s*Nos\[\d+\]\s*=\s*new infraArvoreNo\("DOCUMENTO","3666780".*$/m.exec(html)
      const nova = linha.replace(/Nos\[\d+\]/, 'Nos[901]').replace(/3666780/g, '9000001').replace(/Ateste Fatura Servi.os 3388648/g, nome)
      return criou ? html.replace(linha, linha + '\n' + nova) : html
    })
    const pagina = await abrirListaDePecas(r, [peca('Termo de Referência')])
    await incluirPrimeira(pagina)
    await abriu(r, pagina, /Tipo de documento no SEI/)
    await clicarNaJanela(pagina, 'Criar e salvar')
    const { janela, janelas } = await esperarTexto(pagina, /O documento não foi criado: |Documento criado|Não sei se/, 30000)
    assert.match(janela?.texto || '', falha === 'manutencao' ? NAO_SEI_PECA : /Documento criado: Termo de Referencia 9000/, comConsola(r, janelas))
    assert.equal(quantos(passos, 'salvar'), 1)
  })
}
