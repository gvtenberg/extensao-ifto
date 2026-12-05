// Spec testes-no-navegador (etapa 3): árvore do processo no SEI (menu de cópia, nomes inteiros, lista para a direção,
// duplicar documento, Folha de Encaminhamento), com as páginas salvas abertas com a extensão no Chromium.
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, abrirSei, configurar, itensDaExtensao, faltam, SALVOS } = require('./ajudantes.js')

const GAC = 'paginas-sei/SEI - 23236.005567_2026-51.html'

// Abre uma página salva num navegador limpo. unidade: troca o nome da unidade aberta antes de a extensão ler
// (as funções da direção só valem em PAL/REI/IFTO e não há processo salvo dessa unidade com a árvore).
async function abrir (rel, opcoes = {}) {
  const r = await abrirNavegador()
  try { return await abrirComRede(r, rel, opcoes) } catch (erro) { await r.fechar(); throw erro }
}
// O mesmo, num navegador já aberto (com respostas próprias do SEI, responderAcao).
async function abrirComRede (r, rel, { config, unidade, acao } = {}) {
  if (config) await configurar(r, config)
  if (unidade) {
    await r.contexto.addInitScript(u => document.addEventListener('DOMContentLoaded', () => {
      const campo = window.top === window && document.getElementById('lnkInfraUnidade')
      if (campo) campo.textContent = u
    }, { once: true }), unidade)
  }
  const pagina = await abrirSei(r, rel, { acao })
  await pagina.waitForTimeout(2500)
  return { r, pagina, arvore: pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url())) }
}

// Espera uma condição por até "tempo" ms (o SEI anima o fechamento do menu).
async function ate (condicao, tempo = 1500) {
  const fim = Date.now() + tempo
  while (Date.now() < fim) { if (await condicao()) return true; await new Promise(res => setTimeout(res, 100)) }
  return false
}
const console_ = r => ' Console: ' + r.consola.join(' | ')

test('T191 – Menu de cópia: fecha com Esc, com clique fora e com clique no documento à direita', { skip: faltam(GAC) }, async () => {
  const { r, pagina, arvore } = await abrir(GAC)
  try {
    const id = '3678299' // documento da última pasta, aberta na árvore salva
    // A árvore salva tem o menu repetido: vale qualquer um visível.
    const aberto = () => arvore.$$eval('#serialtip [data-serialtip-target]', ms => ms.some(m => getComputedStyle(m).display !== 'none'))
    const abrirMenu = async () => {
      await arvore.click(`#anchorImg${id}`)
      assert.ok(await ate(aberto), 'o menu do ícone não abriu' + console_(r))
    }
    await abrirMenu()
    await pagina.keyboard.press('Escape')
    assert.ok(await ate(async () => !(await aberto())), 'Esc não fechou o menu' + console_(r))
    await abrirMenu()
    const caixa = await (await arvore.frameElement()).boundingBox()
    await pagina.mouse.click(caixa.x + caixa.width - 10, caixa.y + caixa.height - 10)
    assert.ok(await ate(async () => !(await aberto())), 'clique num espaço vazio da árvore não fechou o menu' + console_(r))
    await abrirMenu()
    const direita = await pagina.$('#ifrConteudoVisualizacao, #ifrVisualizacao')
    const lugar = await direita.boundingBox()
    await pagina.mouse.click(lugar.x + lugar.width / 2, lugar.y + 40)
    assert.ok(await ate(async () => !(await aberto())), 'clique no documento à direita não fechou o menu' + console_(r))
    assert.equal(await arvore.$('#divMsgClipboard'), null, 'algo foi copiado')
  } finally { await r.fechar() }
})

test('T314 – Nome inteiro do documento ao parar o mouse, também nos documentos de pasta aberta depois', { skip: faltam(GAC) }, async () => {
  const { r, pagina, arvore } = await abrir(GAC)
  try {
    // O nó do processo tem título do próprio SEI (o tipo do processo); os documentos têm o nome inteiro.
    const docs = await arvore.$$eval('a.infraArvoreNo[id^="anchor"]', as => as.filter(a => /^anchor\d+$/.test(a.id) && /\(\d+\)|\d{6,}$/.test(a.textContent.trim())).map(a => [a.textContent.trim(), a.title]))
    assert.ok(docs.length > 3, 'poucos documentos na árvore')
    for (const [nome, titulo] of docs) assert.equal(titulo, nome, 'documento sem o nome inteiro na caixinha')
    // Documento que chega depois (pasta aberta): o SEI põe na árvore sem título; a extensão completa.
    await arvore.evaluate(() => {
      const pasta = document.querySelector('[id^="divPASTA"]') || document.body
      const a = document.createElement('a')
      a.className = 'infraArvoreNo'
      a.id = 'anchor999999'
      a.textContent = 'Documento de nome bem comprido que a árvore corta (9999999)'
      pasta.append(a)
    })
    await pagina.waitForTimeout(800)
    assert.equal(await arvore.$eval('#anchor999999', a => a.title), 'Documento de nome bem comprido que a árvore corta (9999999)', 'documento da pasta aberta depois sem o nome inteiro' + console_(r))
  } finally { await r.fechar() }
})

// ---------- Lista para a direção ----------
// Processo da CGOC com 9 pastas fechadas e a pasta X aberta; a "Folha de Encaminhamento 281" pode ser assinada.
const PASTAS = 'paginas-sei/SEI - 23236.023830_2025-11.html'
const ARVORE_PASTAS = 'paginas-sei/SEI - 23236.023830_2025-11_files/controlador_gTSC.html'
const DIRECAO = 'PAL/REI/IFTO'
const janelaCom = (pagina, texto) => pagina.locator('[data-extensao-ifto="janela"]', { hasText: texto })
const botaoDaJanela = (pagina, janela, texto) => janelaCom(pagina, janela).locator('button', { hasText: texto })

// Responde no lugar do SEI os pedidos de uma "acao" (rotas novas valem antes das de ajudantes.js).
async function responderAcao (r, acao, responder) {
  await r.contexto.route(url => new URL(url).searchParams.get('acao') === acao, async rota => {
    const pedido = rota.request()
    r.pedidos.push({ metodo: pedido.method(), acao, url: pedido.url(), dados: pedido.postData() })
    await rota.fulfill({ status: 200, contentType: 'text/html; charset=iso-8859-1', body: Buffer.from(await responder(pedido), 'latin1') })
  })
}

// Pasta fechada aberta pela extensão (procedimento_paginar): o SEI devolve os nós dela. Aqui, um documento que pode
// ser assinado, feito a partir do nó da Folha 281 da árvore salva, com outro número e outra pasta.
function respostaDaPasta (pedido) {
  const pasta = (/hdnPastaAtual=PASTA(\d+)/.exec(pedido.postData() || '') || [])[1]
  if (!pasta) return ''
  const linhas = fs.readFileSync(path.join(SALVOS, ARVORE_PASTAS), 'latin1').split('\n').filter(l => /^Nos\[24\]/.test(l)).join('\n')
  return linhas.replace(/Nos\[24\]/g, 'Nos[1]').replace(/3678881/g, '39900' + pasta).replace(/PASTA10/g, 'PASTA' + pasta)
    .replace(/Folha de Encaminhamento 281 \(3400095\)/g, `Despacho ${pasta} (34999${pasta.padStart(2, '0')})`) + '\n'
}
// Quem assinou a Folha 281 (lido da página salva, para não pôr nomes no código).
const assinanteDaFolha = () => (/"A3678881"[^;]*?Assinado por:\\n([^\\]+)\\n/.exec(fs.readFileSync(path.join(SALVOS, ARVORE_PASTAS), 'latin1')) || [])[1]

// Texto das janelas abertas (para as mensagens dos testes).
const janelas = async pagina => (await itensDaExtensao(pagina)).filter(i => i.tipo === 'janela').map(i => i.texto).join(' || ')
// Clica no ícone do documento na árvore e numa opção da extensão no menu (o menu salvo vem repetido: a visível).
async function peloMenu (pagina, arvore, id, opcao, nome = 'lista-direcao') {
  await arvore.click(`#anchorImg${id}`)
  const escolha = arvore.locator(`#serialtip a[data-extensao-ifto="${nome}"]:visible`, { hasText: opcao }).first()
  await escolha.waitFor({ timeout: 8000 })
  // O menu do SEI fica perto da borda e anima: o clique vai direto no elemento.
  await escolha.evaluate(e => e.click())
  await pagina.waitForTimeout(800)
}
async function gravar (r, valores) { await r.fundo.evaluate(v => chrome.storage.local.set(v), valores) }
const lerLista = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('listaDirecao')).listaDirecao || { itens: [] })

test('T234 – Adicionar vários: só os que podem ser assinados, na ordem da árvore, também das pastas fechadas', { skip: faltam(PASTAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await responderAcao(r, 'procedimento_paginar', respostaDaPasta)
    const { pagina } = await abrirComRede(r, PASTAS, { unidade: DIRECAO })
    await pagina.locator('[data-extensao-ifto="barra"] button', { hasText: 'Lista para a direção' }).click()
    await botaoDaJanela(pagina, 'Lista para a direção', 'Adicionar vários').click()
    const janela = janelaCom(pagina, 'que podem ser assinados')
    assert.ok(await ate(async () => (await janela.count()) > 0, 8000), 'janela "Adicionar vários" sem a lista: ' + await janelas(pagina) + console_(r))
    const nomes = await janela.locator('label.escolha').allTextContents()
    // Pastas abertas pela extensão: as 2 fechadas logo antes da aberta (VIII e IX), na ordem da árvore.
    assert.deepEqual(nomes.map(n => n.trim()), ['Despacho 8 (3499908)', 'Despacho 9 (3499909)', 'Folha de Encaminhamento 281 (3400095)'], 'documentos da janela' + console_(r))
    await janela.locator('label.escolha', { hasText: 'Despacho 9' }).locator('input').check()
    await janela.locator('label.escolha', { hasText: 'Folha de Encaminhamento 281' }).locator('input').check()
    await janela.locator('button', { hasText: /^Adicionar$/ }).click()
    await pagina.waitForTimeout(800)
    const lista = await lerLista(r)
    assert.deepEqual(lista.itens.map(i => i.documento), ['3499909', '3400095'], 'itens da lista' + console_(r))
    assert.deepEqual(r.bloqueados, [], 'pedidos para fora do SEI')
  } finally { await r.fechar() }
})

test('T235 – Documento repetido não entra de novo; já enviado ou já assinado pergunta antes', { skip: faltam(PASTAS) }, async () => {
  const r = await abrirNavegador()
  try {
    const processo = '23236.023830/2025-11'
    const item = (documento, nome) => ({ processo, idProcesso: '3237278', documento, nome, soCiencia: true, comentario: '' })
    await configurar(r, { direcaoDiretorNome: assinanteDaFolha(), direcaoDiretorMatricula: '1' })
    await gravar(r, {
      listaDirecao: { itens: [item('3400024', 'Consulta Simples Nacional')], atribuicoes: {}, desfazer: [], copiada: false },
      listaDirecaoEnviadas: [{ em: new Date().toISOString(), itens: [item('3400025', 'Anexo Instrumento de Cobrança')] }]
    })
    const { pagina, arvore } = await abrirComRede(r, PASTAS, { unidade: DIRECAO })
    const perguntas = []
    pagina.on('dialog', d => { perguntas.push(d.message()); d.accept() })
    const adicionar = (id, opcao) => peloMenu(pagina, arvore, id, opcao)
    await adicionar('3678806', 'Adicionar só para ciência')
    assert.deepEqual(perguntas, [], 'perguntou sobre o documento que já está na lista')
    assert.ok((await janelas(pagina)).includes('já está na lista'), 'sem o aviso "já está na lista": ' + await janelas(pagina) + console_(r))
    await adicionar('3678807', 'Adicionar só para ciência')
    assert.ok(perguntas.some(p => /já foi na lista enviada/.test(p)), 'não perguntou sobre o documento já enviado: ' + perguntas.join(' / '))
    await adicionar('3678881', 'Adicionar à lista da direção')
    assert.ok(perguntas.some(p => /já assinado por/.test(p)), 'não perguntou sobre o documento já assinado: ' + perguntas.join(' / '))
    const lista = await lerLista(r)
    assert.deepEqual(lista.itens.map(i => i.documento).sort(), ['3400024', '3400025', '3400095'], 'itens da lista' + console_(r))
  } finally { await r.fechar() }
})

// Área de transferência do navegador de teste (a lista é copiada para colar no WhatsApp).
async function copiado (r, pagina) {
  await r.contexto.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'https://sei.ifto.edu.br' })
  return pagina.evaluate(() => navigator.clipboard.readText())
}

test('T237 – Já enviei, começar outra; Listas enviadas > Copiar de novo copia o mesmo texto', { skip: faltam(PASTAS) }, async () => {
  const r = await abrirNavegador()
  try {
    const processo = '23236.023830/2025-11'
    const item = (documento, nome) => ({ processo, idProcesso: '3237278', documento, nome, soCiencia: false, comentario: '' })
    await gravar(r, { listaDirecao: { itens: [item('3400095', 'Folha de Encaminhamento 281'), item('3400024', 'Consulta Simples Nacional')], atribuicoes: {}, desfazer: [], copiada: false } })
    const { pagina } = await abrirComRede(r, PASTAS, { unidade: DIRECAO })
    await pagina.locator('[data-extensao-ifto="barra"] button', { hasText: 'Lista para a direção' }).click()
    await botaoDaJanela(pagina, 'Lista para a direção', 'Copiar para o WhatsApp').click()
    await pagina.waitForTimeout(500)
    const texto = await copiado(r, pagina)
    assert.equal(texto, `${processo} - 3400095, 3400024`, 'texto copiado da lista' + console_(r))
    await botaoDaJanela(pagina, 'Lista para a direção', 'Já enviei, começar outra').click()
    await pagina.waitForTimeout(500)
    assert.deepEqual((await lerLista(r)).itens, [], 'a lista não ficou vazia')
    assert.ok((await janelas(pagina)).includes('Lista vazia'), 'o painel não mostra a lista vazia: ' + await janelas(pagina))
    await pagina.evaluate(() => navigator.clipboard.writeText(''))
    await botaoDaJanela(pagina, 'Lista para a direção', 'Listas enviadas (1)').click()
    const linha = await janelas(pagina)
    assert.match(linha, /\d{2}\/\d{2}\/\d{4},? \d{2}:\d{2} · 2 documentos/, 'lista enviada sem data, hora e quantidade: ' + linha)
    await botaoDaJanela(pagina, 'Lista para a direção', 'Copiar de novo').click()
    await pagina.waitForTimeout(500)
    assert.equal(await copiado(r, pagina), texto, 'o texto copiado de novo é diferente')
  } finally { await r.fechar() }
})

// ---------- Atribuir o processo a quem assina ----------
const ATRIBUIR = 'paginas-sei/SEI - Atribuir Processo.html'
const ID_PASTAS = '3237278'
const PROCESSO_PASTAS = '23236.023830/2025-11'
const lerSalvo = rel => fs.readFileSync(path.join(SALVOS, rel), 'latin1')
// Pessoas da lista "Atribuir para" da página salva ({ valor, matricula, nome }) e a matrícula de quem está no SEI,
// lidas na hora (sem nomes no código).
const pessoasSalvas = () => [...lerSalvo(ATRIBUIR).matchAll(/<option value="(\d+)"[^>]*>(\S+) - ([^<]+)<\/option>/g)].map(m => ({ valor: m[1], matricula: m[2], nome: m[3].trim() }))
const usuarioDaPagina = rel => (/id="lnkUsuarioSistema"[^>]*title="[^"]*\(([^()/]+)\//.exec(lerSalvo(rel)) || [])[1]

// Tela "Atribuir Processo" de mentira: a página salva, do processo aberto, com a pessoa de "estado.atual" marcada.
// O Salvar (POST) muda estado.atual e fica anotado em estado.enviados; nada vai ao SEI.
async function atribuicaoFalsa (r, atual) {
  const estado = { atual, enviados: [], lidas: 0 }
  await responderAcao(r, 'procedimento_atribuicao_cadastrar', pedido => {
    if (pedido.method() === 'POST') {
      const valor = new URLSearchParams(pedido.postData() || '').get('selAtribuicao')
      estado.enviados.push(valor)
      estado.atual = valor === 'null' ? null : valor
    } else estado.lidas++
    let html = lerSalvo(ATRIBUIR).replace(/<input[^>]*id="hdnIdProtocolo"[^>]*>/, campo => campo.replace(/value="\d+"/, `value="${ID_PASTAS}"`)).replace(/ selected="selected"/g, '')
    if (estado.atual) html = html.replace(`<option value="${estado.atual}"`, `<option value="${estado.atual}" selected="selected"`)
    return html
  })
  return estado
}
// Diretor, chefia (quem está no SEI) e uma terceira pessoa, todos da lista salva.
function papeis () {
  const pessoas = pessoasSalvas()
  const chefe = pessoas.find(p => p.matricula === usuarioDaPagina(PASTAS))
  const [diretor, outra] = pessoas.filter(p => p !== chefe)
  return { chefe, diretor, outra }
}
const comAtribuicao = ({ chefe, diretor }) => ({ direcaoAtribuir: true, direcaoChefeMatricula: chefe.matricula, direcaoChefeNome: chefe.nome, direcaoDiretorMatricula: diretor.matricula, direcaoDiretorNome: diretor.nome })
const faltamAtribuir = () => faltam(PASTAS, ATRIBUIR) || (papeis().chefe ? false : 'falta página: Atribuir Processo da mesma pessoa do processo salvo')
const dataDaqui = dias => new Date(Date.now() + dias * 864e5).toISOString().slice(0, 10)

test('T238 – Escolher quem assina: substituto com data final; data passada volta ao diretor', { skip: faltamAtribuir() }, async () => {
  const r = await abrirNavegador()
  try {
    const { chefe, diretor, outra } = papeis()
    await atribuicaoFalsa(r, chefe.valor)
    const { pagina } = await abrirComRede(r, PASTAS, { unidade: DIRECAO })
    await pagina.locator('[data-extensao-ifto="barra"] button', { hasText: 'Lista para a direção' }).click()
    await botaoDaJanela(pagina, 'Lista para a direção', 'Escolher quem assina').click()
    const janela = janelaCom(pagina, 'Chefia de gabinete')
    assert.ok(await ate(async () => (await janela.count()) > 0, 8000), 'janela sem as listas: ' + await janelas(pagina) + console_(r))
    const listas = janela.locator('select')
    await listas.nth(0).selectOption({ label: diretor.nome })
    await listas.nth(1).selectOption({ label: outra.nome })
    await janela.locator('input[type="date"]').nth(1).fill(dataDaqui(5))
    await listas.nth(2).selectOption({ label: chefe.nome })
    await janela.locator('button', { hasText: 'Gravar' }).click()
    await pagina.waitForTimeout(800)
    const c = await r.fundo.evaluate(async () => (await chrome.storage.local.get('configuracoes')).configuracoes)
    assert.deepEqual([c.direcaoDiretorNome, c.direcaoSubstitutoNome, c.direcaoChefeNome, c.direcaoSubstitutoFim], [diretor.nome, outra.nome, chefe.nome, dataDaqui(5)], 'configurações gravadas')
    const ate5 = dataDaqui(5).split('-').reverse().join('/')
    assert.ok((await janelas(pagina)).includes(`Assinando agora: ${outra.nome} (até ${ate5})`), 'painel sem o substituto e a data: ' + await janelas(pagina))
    await configurar(r, { direcaoSubstitutoFim: dataDaqui(-1) })
    assert.ok(await ate(async () => (await janelas(pagina)).includes(`Assinando agora: ${diretor.nome}`), 3000), 'com a data passada não vale o diretor: ' + await janelas(pagina))
  } finally { await r.fechar() }
})

test('T239 – Atribuir o processo a quem assina ao adicionar (Crítico)', { skip: faltamAtribuir() }, async () => {
  const r = await abrirNavegador()
  try {
    const quem = papeis()
    const estado = await atribuicaoFalsa(r, quem.chefe.valor)
    const { pagina, arvore } = await abrirComRede(r, PASTAS, { unidade: DIRECAO, config: comAtribuicao(quem) })
    await peloMenu(pagina, arvore, '3678881', 'Adicionar à lista da direção')
    assert.ok(await ate(async () => (await janelas(pagina)).includes(`Atribuído a ${quem.diretor.nome}`), 5000), 'painel sem "Atribuído a": ' + await janelas(pagina) + console_(r))
    assert.deepEqual(estado.enviados, [quem.diretor.valor], 'atribuição enviada ao SEI')
    assert.equal(estado.atual, quem.diretor.valor, 'o SEI não ficou com quem assina')
  } finally { await r.fechar() }
})

test('T240 – Processo com outra pessoa: pergunta; com Cancelar entra "Não atribuído" e o SEI não muda', { skip: faltamAtribuir() }, async () => {
  const r = await abrirNavegador()
  try {
    const quem = papeis()
    const estado = await atribuicaoFalsa(r, quem.outra.valor)
    const { pagina, arvore } = await abrirComRede(r, PASTAS, { unidade: DIRECAO, config: comAtribuicao(quem) })
    const perguntas = []
    pagina.on('dialog', d => { perguntas.push(d.message()); d.dismiss() })
    await peloMenu(pagina, arvore, '3678881', 'Adicionar à lista da direção')
    assert.ok(await ate(async () => (await janelas(pagina)).includes(`Não atribuído: continua com ${quem.outra.nome}`), 5000), 'painel sem "Não atribuído": ' + await janelas(pagina) + console_(r))
    assert.ok(perguntas.some(p => p.includes(`está com ${quem.outra.nome}`)), 'não perguntou antes: ' + perguntas.join(' / '))
    assert.deepEqual((await lerLista(r)).itens.map(i => i.documento), ['3400095'], 'o documento não entrou')
    await botaoDaJanela(pagina, 'Lista para a direção', 'Tentar de novo').click()
    await pagina.waitForTimeout(1000)
    assert.equal(perguntas.length, 2, '"Tentar de novo" não perguntou de novo: ' + perguntas.join(' / '))
    assert.deepEqual(estado.enviados, [], 'o SEI mudou')
  } finally { await r.fechar() }
})

test('T241 – Devolver a atribuição só com o clique (Crítico)', { skip: faltamAtribuir() }, async () => {
  const r = await abrirNavegador()
  try {
    const quem = papeis()
    const estado = await atribuicaoFalsa(r, quem.diretor.valor)
    await gravar(r, {
      listaDirecao: {
        itens: [{ processo: PROCESSO_PASTAS, idProcesso: ID_PASTAS, documento: '3400095', nome: 'Folha de Encaminhamento 281', soCiencia: false, comentario: '' }],
        atribuicoes: { [PROCESSO_PASTAS]: { matricula: quem.diretor.matricula, nome: quem.diretor.nome, anterior: { id: quem.chefe.valor, nome: quem.chefe.nome }, enviado: true, destinoId: quem.diretor.valor, situacao: 'atribuido', motivo: '' } },
        desfazer: [],
        copiada: false
      }
    })
    const { pagina } = await abrirComRede(r, PASTAS, { unidade: DIRECAO, config: comAtribuicao(quem) })
    await pagina.locator('[data-extensao-ifto="barra"] button', { hasText: 'Lista para a direção' }).click()
    await janelaCom(pagina, 'Lista para a direção').locator('button[title="Tirar da lista"]').click()
    const voltar = botaoDaJanela(pagina, 'Lista para a direção', `Voltar a atribuição para ${quem.chefe.nome}`)
    assert.ok(await ate(async () => (await voltar.count()) > 0, 3000), 'sem "Voltar a atribuição para…": ' + await janelas(pagina))
    assert.deepEqual(estado.enviados, [], 'mudou no SEI antes do clique')
    await voltar.click()
    assert.ok(await ate(async () => estado.enviados.length > 0, 5000), 'nada enviado depois do clique' + console_(r))
    assert.deepEqual(estado.enviados, [quem.chefe.valor], 'atribuição devolvida')
    assert.ok(await ate(async () => (await janelas(pagina)).includes(`Atribuição de volta para ${quem.chefe.nome}.`), 3000), 'sem o aviso: ' + await janelas(pagina))
  } finally { await r.fechar() }
})

test('T242 – Atribuição só pela chefia de gabinete registrada', { skip: faltamAtribuir() }, async () => {
  const r = await abrirNavegador()
  try {
    const quem = papeis()
    const estado = await atribuicaoFalsa(r, quem.chefe.valor)
    // Outra pessoa registrada como chefia: quem está no SEI não atribui.
    const { pagina, arvore } = await abrirComRede(r, PASTAS, { unidade: DIRECAO, config: { ...comAtribuicao(quem), direcaoChefeMatricula: quem.outra.matricula, direcaoChefeNome: quem.outra.nome } })
    await peloMenu(pagina, arvore, '3678881', 'Adicionar à lista da direção')
    await pagina.waitForTimeout(1000)
    assert.deepEqual((await lerLista(r)).itens.map(i => i.documento), ['3400095'], 'o documento não entrou' + console_(r))
    assert.deepEqual(estado.enviados, [], 'a atribuição mudou no SEI')
    assert.equal(estado.lidas, 0, 'leu a tela "Atribuir Processo" sem precisar')
  } finally { await r.fechar() }
})

// ---------- Duplicar documento do SEI ----------
// Despacho 71 (3392797) do processo 23236.023277/2026-90; formulario-documento.html é o cadastro dele.
const DESPACHO = 'paginas-sei/SEI - 23236.023277_2026-90.html'
const ESCOLHER_TIPO = 'paginas-sei/SEI-gerar-documento.html'
const CADASTRO = 'paginas-sei/formulario-documento.html'
const GERAR = 'paginas-sei/pagina-sei-adicionar-edital-gabinete.html'
// Respostas do SEI de mentira: Incluir Documento (tipos), cadastro do original e formulário do documento novo.
// O formulário salvo é de outro processo e tipo: troca para o processo aberto e o tipo Despacho (315).
// O Salvar (POST documento_gerar) fica anotado em "salvos"; nada vai ao SEI.
async function duplicacaoFalsa (r) {
  const salvos = []
  const formulario = () => lerSalvo(GERAR).replace(/<input[^>]*id="hdnIdSerie"[^>]*>/, c => c.replace(/value="\d*"/, 'value="315"'))
    .replace(/<input[^>]*id="hdnIdProcedimento"[^>]*>/, c => c.replace(/value="\d*"/, 'value="3669881"'))
  await responderAcao(r, 'documento_escolher_tipo', pedido => pedido.method() === 'POST' ? formulario() : lerSalvo(ESCOLHER_TIPO))
  await responderAcao(r, 'documento_alterar', () => lerSalvo(CADASTRO))
  await responderAcao(r, 'documento_gerar', pedido => {
    if (pedido.method() === 'POST' && /sbmCadastrar|btnSalvar|hdnFlagDocumentoCadastro/.test(pedido.postData() || '')) { salvos.push(new URLSearchParams(pedido.postData())); return '<!DOCTYPE html><html><body></body></html>' }
    return formulario()
  })
  return salvos
}
// Quadro do formulário aberto à direita (documento_gerar).
const quadroGerar = pagina => pagina.frames().find(q => /acao=documento_gerar/.test(q.url()))
// Lista do cadastro original: "id±nome¥id±nome" (sem repetidos).
// Valor de um campo (input) da página salva, pelo id.
const campoSalvo = (html, id) => ((new RegExp(`<input[^>]*id="${id}"[^>]*>`).exec(html) || [''])[0].match(/value="([^"]*)"/) || [])[1] || ''
// Página salva lida no charset dela (as listas do SEI usam "±" e "¥", que mudam entre latin1 e UTF-8).
const textoSalvo = rel => { const b = fs.readFileSync(path.join(SALVOS, rel)); const u = b.toString('utf8'); return u.includes('\uFFFD') ? b.toString('latin1') : u }
const listaDoCadastro = nome => [...new Set(campoSalvo(textoSalvo(CADASTRO), 'hdn' + nome).split('¥').filter(Boolean).map(i => i.split('±')[0]))]

test('T254 – Duplicar documento: dados do cadastro copiados, sem Número e sem Nome na Árvore', { skip: faltam(DESPACHO, ESCOLHER_TIPO, CADASTRO, GERAR) }, async () => {
  const r = await abrirNavegador()
  try {
    const salvos = await duplicacaoFalsa(r)
    const { pagina, arvore } = await abrirComRede(r, DESPACHO)
    await peloMenu(pagina, arvore, '3671153', 'Duplicar documento', 'duplicar-documento')
    assert.ok(await ate(async () => salvos.length > 0 || Boolean(quadroGerar(pagina) && await quadroGerar(pagina).$('[data-extensao-ifto]').catch(() => null)), 20000), 'nem salvou nem deixou o formulário com aviso: ' + await janelas(pagina) + console_(r) + ' Pedidos: ' + r.pedidos.map(p => p.metodo + ' ' + p.acao).join(', '))
    let campos
    if (salvos.length) campos = Object.fromEntries(salvos[0])
    else campos = await quadroGerar(pagina).evaluate(() => Object.fromEntries([...new FormData(document.getElementById('frmDocumentoCadastro'))].filter(([, v]) => typeof v === 'string')))
    const cadastro = textoSalvo(CADASTRO)
    const valor = id => campoSalvo(cadastro, id)
    assert.equal(campos.txtProtocoloDocumentoTextoBase, '3392797', 'o original não é o modelo')
    assert.equal(campos.txtDescricao || '', valor('txtDescricao'), 'descrição diferente da do original')
    for (const nome of ['Interessados', 'Destinatarios', 'Assuntos']) {
      const ids = (campos['hdn' + nome] || '').split('¥').filter(Boolean).map(i => i.split('±')[0])
      assert.deepEqual(ids, listaDoCadastro(nome), nome + ' diferentes dos do original (ou repetidos); salvo: ' + salvos.length)
    }
    assert.ok(!campos.txtNumero, 'Número copiado')
    assert.ok(!campos.txtNomeArvore, 'Nome na Árvore copiado')
  } finally { await r.fechar() }
})

test('T258 – Depois de duplicar, o "Incluir Documento" do SEI continua igual: sem modelo, Público marcado pela extensão', { skip: faltam(DESPACHO, ESCOLHER_TIPO, CADASTRO, GERAR) }, async () => {
  const r = await abrirNavegador()
  try {
    const salvos = await duplicacaoFalsa(r)
    const { pagina, arvore } = await abrirComRede(r, DESPACHO)
    await peloMenu(pagina, arvore, '3671153', 'Duplicar documento', 'duplicar-documento')
    assert.ok(await ate(async () => salvos.length > 0, 20000), 'a duplicação não chegou ao Salvar' + console_(r))
    // A pessoa usa o "Incluir Documento" do SEI com o mesmo tipo: o mesmo formulário, aberto à direita.
    await pagina.evaluate(() => {
      const dentro = document.getElementById('ifrConteudoVisualizacao').contentDocument.getElementById('ifrVisualizacao')
      dentro.contentWindow.location.href = '/sei/controlador.php?acao=documento_gerar&acao_origem=documento_escolher_tipo&id_procedimento=3669881&id_serie=315'
    })
    let quadro = null
    assert.ok(await ate(async () => { quadro = quadroGerar(pagina); return Boolean(quadro && await quadro.$('#optPublico').catch(() => null)) }, 8000), 'o formulário não abriu')
    assert.ok(await ate(() => quadro.$eval('#optPublico', e => e.checked).catch(() => false), 5000), 'Público não foi marcado pela extensão' + console_(r))
    const modelo = await quadro.evaluate(() => ({ marcado: document.getElementById('optProtocoloDocumentoTextoBase').checked, numero: document.getElementById('txtProtocoloDocumentoTextoBase').value, duplicado: document.documentElement.dataset.extensaoIftoDuplicado || '' }))
    assert.deepEqual(modelo, { marcado: false, numero: '', duplicado: '' }, 'o formulário veio com o modelo da duplicação')
    assert.equal(salvos.length, 1, 'salvou de novo sozinho')
  } finally { await r.fechar() }
})
