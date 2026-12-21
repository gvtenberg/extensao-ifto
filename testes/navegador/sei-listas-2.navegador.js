// Spec testes-no-navegador (etapa 5): configurações da extensão, janela do ícone, extensão desativada no SEI,
// janelas das listas e do SICAF no SEI. Páginas da extensão (chrome-extension://) e páginas do SEI salvas.
/* global chrome, document, getSelection, getComputedStyle, Option */
const fs = require('fs')
const test = require('node:test')
const assert = require('node:assert')
const { menuDoCnpj, abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, hoje, comConsola, seiFalso, soltar, lerJanela, NOVO_EXTERNO, ESCOLHER, respostaHtml, lerSalvo, SEI } = require('./ajudantes.js')

const ABERTO = 'paginas-sei/SEI - 23236.005567_2026-51.html' // processo aberto na GAC (nenhuma função na Automática)

// Abre uma página da própria extensão (configuracoes/index.html, janela/index.html). Confirmações (confirm) aceitas.
async function abrirDaExtensao (r, caminho, { aceitar = true } = {}) {
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  pagina.on('dialog', d => { r.dialogos = [...(r.dialogos || []), d.message()]; return aceitar ? d.accept() : d.dismiss() })
  await pagina.goto(`chrome-extension://${r.extensaoId}/${caminho}`, { waitUntil: 'load' })
  await pagina.waitForTimeout(400)
  return pagina
}
const lerGuardado = (r, chave) => r.fundo.evaluate(async chave => (await chrome.storage.local.get(chave))[chave], chave)
const marcada = (pagina, id) => pagina.evaluate(id => document.getElementById(id).checked, id)
// Grupos visíveis das configurações (só um por vez).
const gruposVisiveis = pagina => pagina.evaluate(() => [...document.querySelectorAll('main > .grupo[id]')].filter(g => g.checkVisibility()).map(g => g.id))

test('T130 T216 T288 – Configurações: menu ao lado mostra um grupo por vez; conferir ligado; Dicas em passos; cartão da AGU', async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirDaExtensao(r, 'configuracoes/index.html')
    for (const id of ['geral', 'documentos', 'unidades', 'direcao', 'sicaf', 'financeiro', 'compras', 'dicas', 'ajuda']) {
      await pagina.click(`nav a[href="#${id}"]`)
      await pagina.waitForTimeout(100)
      assert.deepEqual(await gruposVisiveis(pagina), [id], 'clique em #' + id + ' não mostrou só esse grupo')
    }
    await pagina.click('nav a[href="#documentos"]')
    for (const id of ['conferirProcesso', 'conferirCabecalho', 'conferirRodape', 'conferirData']) assert.equal(await marcada(pagina, id), true, id + ' não vem ligado')
    // T216: dica do PDF no Firefox com 4 passos; a da senha também em passos.
    await pagina.click('nav a[href="#dicas"]')
    const dicas = await pagina.evaluate(() => [...document.querySelectorAll('#dicas .cartao')].map(c => ({ texto: c.textContent, passos: c.querySelectorAll('ol li').length })))
    const pdf = dicas.find(d => /PDF no Firefox como no Chrome/.test(d.texto))
    assert.equal(pdf && pdf.passos, 4, 'dica do PDF sem 4 passos: ' + JSON.stringify(dicas.map(d => d.passos)))
    assert.ok(dicas.find(d => /senha do SEI/.test(d.texto)).passos >= 2, 'dica da senha sem passos numerados')
    // T288: cartão "Remover Formatação da AGU" com as três escolhas; Automática marcada.
    await pagina.click('nav a[href="#compras"]')
    const agu = await pagina.evaluate(() => [...document.querySelectorAll('input[name="formatacaoAgu"]')].map(e => ({ valor: e.value, marcada: e.checked, texto: e.closest('label').textContent.trim() })))
    assert.deepEqual(agu.map(a => a.valor), ['automatica', 'sempre', 'desligada'], 'escolhas da AGU')
    assert.match(agu[0].texto, /Automática \(só na CCL\)/)
    assert.equal(agu.find(a => a.marcada).valor, 'automatica', 'Automática não vem marcada')
    // Escolha já feita continua marcada ao voltar ao grupo e ao abrir a página de novo.
    await pagina.check('input[name="formatacaoAgu"][value="sempre"]')
    await pagina.waitForTimeout(300)
    await pagina.reload()
    await pagina.waitForTimeout(400)
    assert.equal(await pagina.evaluate(() => document.querySelector('input[name="formatacaoAgu"]:checked').value), 'sempre', 'a escolha não ficou guardada')
  } finally { await r.fechar() }
})

test('T131 – Minhas unidades: duas unidades ficam guardadas; "Remover unidade" pede confirmação', async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirDaExtensao(r, 'configuracoes/index.html#unidades')
    const dados = [
      { sigla: 'CGOC/PAL/REI/IFTO', telefone: '63 3236-4000', email: 'cgoc@ifto.edu.br', linhas: 'Diretoria de Administração\nCoordenação de Orçamento' },
      { sigla: 'CCL/PAL/REI/IFTO', telefone: '63 3236-4001', email: 'ccl@ifto.edu.br', linhas: 'Coordenação de Licitação' }
    ]
    for (const [n, u] of dados.entries()) {
      await pagina.click('#novaUnidade')
      const bloco = pagina.locator('#listaUnidades > *').nth(n)
      for (const [campo, valor] of Object.entries(u)) {
        await bloco.locator(`[data-campo="${campo}"]`).fill(valor)
        await bloco.locator(`[data-campo="${campo}"]`).dispatchEvent('change')
      }
    }
    await pagina.waitForTimeout(400)
    await pagina.reload()
    await pagina.waitForTimeout(500)
    const lidas = await pagina.evaluate(() => [...document.querySelectorAll('#listaUnidades > *')].map(b => Object.fromEntries([...b.querySelectorAll('[data-campo]')].map(c => [c.dataset.campo, c.value]))))
    assert.deepEqual(lidas.map(u => u.sigla), dados.map(u => u.sigla), 'unidades depois de abrir de novo')
    assert.equal(lidas[0].telefone, dados[0].telefone)
    assert.equal(lidas[1].email, dados[1].email)
    assert.equal(lidas[0].linhas, dados[0].linhas)
    await pagina.locator('#listaUnidades > *').nth(1).locator('[data-acao="remover"]').click()
    await pagina.waitForTimeout(400)
    assert.ok((r.dialogos || []).some(d => /Remover a unidade CCL\/PAL\/REI\/IFTO\?/.test(d)), 'sem pedido de confirmação: ' + JSON.stringify(r.dialogos))
    const guardadas = (await lerGuardado(r, 'configuracoes')).unidades
    assert.deepEqual(guardadas.map(u => u.sigla), ['CGOC/PAL/REI/IFTO'], 'unidade não saiu')
  } finally { await r.fechar() }
})

test('T174 T175 – Baixar cópia das configurações e carregar de volta; arquivo errado avisa e nada muda', async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirDaExtensao(r, 'configuracoes/index.html')
    // Duas opções mudadas antes de baixar a cópia.
    await pagina.click('nav a[href="#documentos"]')
    await pagina.uncheck('#conferirData')
    await pagina.click('nav a[href="#compras"]')
    await pagina.check('input[name="comprasIfto"][value="sempre"]')
    await pagina.waitForTimeout(300)
    await pagina.click('nav a[href="#geral"]')
    const [baixado] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#baixarCopia')])
    assert.match(baixado.suggestedFilename(), /^configuracoes-extensao-ifto-\d{4}-\d{2}-\d{2}\.json$/, 'nome do arquivo')
    const arquivo = await baixado.path()
    // Muda as duas de novo e carrega a cópia: voltam como estavam.
    await pagina.click('nav a[href="#documentos"]')
    await pagina.check('#conferirData')
    await pagina.click('nav a[href="#compras"]')
    await pagina.check('input[name="comprasIfto"][value="desligada"]')
    await pagina.waitForTimeout(300)
    await pagina.click('nav a[href="#geral"]')
    const recarregou = pagina.waitForEvent('load')
    await pagina.setInputFiles('#arquivoCopia', arquivo)
    await recarregou
    await pagina.waitForTimeout(500)
    assert.ok((r.dialogos || []).some(d => /Trocar as suas configurações pelas desta cópia/.test(d)), 'sem confirmação antes de carregar')
    assert.equal(await marcada(pagina, 'conferirData'), false, 'conferirData não voltou')
    assert.equal(await pagina.evaluate(() => document.querySelector('input[name="comprasIfto"]:checked').value), 'sempre', 'comprasIfto não voltou')
    // T175: um PDF qualquer.
    const antes = JSON.stringify(await lerGuardado(r, 'configuracoes'))
    await pagina.setInputFiles('#arquivoCopia', { name: 'nota.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 qualquer') })
    await pagina.waitForTimeout(500)
    const erro = await pagina.evaluate(() => { const e = document.getElementById('copiaErro'); return e.hidden ? '' : e.textContent })
    assert.match(erro, /^Este arquivo não é uma cópia das configurações da extensão/, 'aviso do arquivo errado')
    assert.equal(JSON.stringify(await lerGuardado(r, 'configuracoes')), antes, 'arquivo errado mudou as configurações')
    assert.ok(fs.existsSync(arquivo))
  } finally { await r.fechar() }
})

test('T201 T204 – Voltar às configurações padrão: escolhas do início, outros dados ficam; a outra aba recarrega sozinha', async () => {
  const r = await abrirNavegador()
  try {
    await r.fundo.evaluate(() => chrome.storage.local.set({ listaDirecaoTeste: 'fica' }))
    const primeira = await abrirDaExtensao(r, 'configuracoes/index.html#documentos')
    await primeira.uncheck('#conferirData')
    await primeira.waitForTimeout(300)
    const segunda = await abrirDaExtensao(r, 'configuracoes/index.html#documentos')
    assert.equal(await marcada(segunda, 'conferirData'), false)
    const recarregou = segunda.waitForEvent('load')
    await primeira.click('nav a[href="#geral"]')
    await primeira.click('#voltarPadrao')
    await recarregou
    await segunda.waitForTimeout(500)
    assert.equal(await marcada(primeira, 'conferirData'), true, 'a primeira aba não voltou ao padrão')
    assert.equal(await marcada(segunda, 'conferirData'), true, 'a segunda aba não recarregou com o padrão')
    // Mudar algo na segunda aba não traz de volta a escolha antiga.
    await segunda.check('input[name="externoNivel"][value="restrito"]')
    await segunda.waitForTimeout(300)
    const guardadas = await lerGuardado(r, 'configuracoes')
    assert.equal(guardadas.conferirData, true, 'a segunda aba gravou de novo a escolha antiga')
    assert.equal(await lerGuardado(r, 'listaDirecaoTeste'), 'fica', 'voltar ao padrão apagou outros dados')
  } finally { await r.fechar() }
})

test('T202 – Apagar todos os dados da extensão: configurações do início e versões salvas apagadas', async () => {
  const r = await abrirNavegador()
  try {
    // Versão salva de um documento (salvamento automático) e uma escolha mudada.
    await r.fundo.evaluate(() => chrome.storage.local.set({ 'copiaEditor:123': { html: '<p>x</p>' } }))
    await configurar(r, { conferirData: false })
    const pagina = await abrirDaExtensao(r, 'configuracoes/index.html')
    const recarregou = pagina.waitForEvent('load')
    await pagina.click('#apagarDados')
    await recarregou
    await pagina.waitForTimeout(500)
    assert.ok((r.dialogos || []).some(d => /Apagar todos os dados da extensão/.test(d)), 'sem confirmação')
    assert.equal(await lerGuardado(r, 'copiaEditor:123'), undefined, 'a versão salva continua')
    await pagina.click('nav a[href="#documentos"]')
    assert.equal(await marcada(pagina, 'conferirData'), true, 'as configurações não voltaram às do início')
  } finally { await r.fechar() }
})

// v0.28.0: SEI numa versão não testada. A extensão lê a versão do script "js/sei.js?…"; o processo salvo não o tem:
// põe um (que não roda) antes de a extensão ler.
const VERSAO_NOVA = `document.addEventListener('DOMContentLoaded', () => {
  const s = document.querySelector('script[src^="js/sei.js?"]') || document.head.appendChild(Object.assign(document.createElement('script'), { type: 'text/x-teste' }))
  s.setAttribute('src', 'js/sei.js?5.1.0')
}, { capture: true, once: true })`

test('T177 T178 – Desativar a extensão no SEI pelo ícone: nada da extensão no SEI; "Ativar de novo" nas Configurações traz de volta', { skip: faltam(ABERTO) }, async () => {
  const r = await abrirNavegador()
  try {
    await r.contexto.addInitScript(VERSAO_NOVA)
    await configurar(r, { listaAssinaturas: 'sempre' })
    let sei = await abrirSei(r, ABERTO)
    await sei.waitForTimeout(2500)
    // Desde a v0.55.5 a barra se recolhe sozinha enquanto há janela da extensão aberta (aqui, a pergunta da versão nova do SEI):
    // a pessoa responde "Continuar usando" e a barra abre de novo.
    await sei.evaluate(() => document.querySelector('[data-extensao-ifto="aviso-versao-sei"]').shadowRoot.querySelector('button[value="continuar"]').click())
    await sei.waitForTimeout(800)
    assert.ok((await botoesDaBarra(sei)).includes('Lista de assinaturas'), 'sem a barra antes de desativar. Console: ' + r.consola.join(' | '))
    const icone = await abrirDaExtensao(r, 'janela/index.html')
    await icone.click('#desativar-sei')
    await icone.waitForTimeout(400)
    const estado = await icone.evaluate(() => ({ texto: document.getElementById('sei').textContent, ativar: document.getElementById('ativar-sei').checkVisibility() }))
    assert.match(estado.texto, /A extensão está desativada no SEI/, 'texto do ícone')
    assert.equal(estado.ativar, true, 'sem o botão "Ativar de novo"')
    sei = await abrirSei(r, ABERTO)
    await sei.waitForTimeout(2500)
    // A caixa da barra fica na página, vazia e escondida (sem botão); nada mais da extensão.
    assert.deepEqual(await botoesDaBarra(sei), [], 'botões na barra com a extensão desativada')
    const sobras = await sei.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto]')].map(e => e.dataset.extensaoIfto).filter(t => t !== 'barra'))
    assert.deepEqual(sobras, [], 'função da extensão no SEI desativado. Console: ' + r.consola.join(' | '))
    // T178: Configurações › Geral › "Ativar de novo".
    const config = await abrirDaExtensao(r, 'configuracoes/index.html')
    await config.click('#ativar-sei')
    await config.waitForTimeout(400)
    assert.match(await config.textContent('#estado-sei'), /^Extensão ligada no SEI/, 'cartão depois de ativar')
    sei = await abrirSei(r, ABERTO)
    await sei.waitForTimeout(2500)
    assert.ok((await botoesDaBarra(sei)).includes('Lista de assinaturas'), 'a barra não voltou. Console: ' + r.consola.join(' | '))
  } finally { await r.fechar() }
})

test('T168 – Documento externo novo com os valores das configurações: Digitalizado com Cópia Simples, Restrito com a hipótese', { skip: faltam(NOVO_EXTERNO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { externoNivel: 'restrito', externoHipoteseLegal: 'Informação Pessoal', externoFormato: 'digitalizado', externoConferencia: 'Cópia Simples' })
    // A página salva é UTF-8, mas diz ISO-8859-1: servida pelo charset dos bytes (senão "Cópia" vira "CÃ³pia").
    await r.contexto.route(u => u.searchParams.get('teste') === 'T168', rota => rota.fulfill(respostaHtml(lerSalvo(NOVO_EXTERNO))))
    const pagina = await r.contexto.newPage()
    pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
    await pagina.goto(SEI + '/sei/controlador.php?acao=documento_receber&teste=T168')
    // A lista de hipóteses chega do SEI (AJAX) depois de marcar Restrito: o teste faz o papel do SEI.
    await pagina.waitForTimeout(800)
    await pagina.evaluate(() => {
      const lista = document.getElementById('selHipoteseLegal')
      for (const [v, t] of [['1', 'Controle Interno (Art. 26, § 3º, da Lei nº 10.180/2001)'], ['34', 'Informação Pessoal (Art. 31 da Lei nº 12.527/2011)']]) lista.add(new Option(t, v))
    })
    await pagina.waitForTimeout(1000)
    const f = await pagina.evaluate(() => {
      const texto = id => { const l = document.getElementById(id); return l.value && l.value !== 'null' ? l.options[l.selectedIndex].textContent.trim() : '' }
      return {
        data: document.getElementById('txtDataElaboracao').value,
        digitalizado: document.getElementById('optDigitalizado').checked,
        conferencia: texto('selTipoConferencia'),
        restrito: document.getElementById('optRestrito').checked,
        hipotese: texto('selHipoteseLegal'),
        avisos: [...document.querySelectorAll('[data-extensao-ifto]')].map(a => a.textContent)
      }
    })
    assert.equal(f.data, hoje(), comConsola(r, f))
    assert.ok(f.digitalizado && f.restrito, 'Digitalizado ou Restrito não marcado: ' + comConsola(r, f))
    assert.equal(f.conferencia, 'Cópia Simples')
    assert.match(f.hipotese, /^Informação Pessoal/, 'hipótese legal: ' + comConsola(r, f))
    assert.ok(f.avisos.some(a => /^Preenchido pela extensão: confira/.test(a)), 'sem o aviso: ' + comConsola(r, f))
    assert.ok(!r.pedidos.some(p => p.metodo === 'POST'), 'algo foi salvo: ' + JSON.stringify(r.pedidos.filter(p => p.metodo === 'POST')))
  } finally { await r.fechar() }
})

test('T302 – Arquivo do SICAF arrastado para a árvore: tipo Sicaf e Nome na Árvore com o CNPJ', { skip: faltam(ABERTO, ESCOLHER, NOVO_EXTERNO) }, async () => {
  const r = await abrirNavegador()
  try {
    await seiFalso(r)
    const pagina = await abrirSei(r, ABERTO)
    await pagina.waitForTimeout(2000)
    const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
    await soltar(arvore, ['consultarSituacaoFornecedor_07783734000133_2026-11-26.pdf'])
    let janela = null
    for (let i = 0; i < 40 && !(janela && janela.cartoes.length); i++) { await pagina.waitForTimeout(150); janela = await lerJanela(pagina) }
    assert.ok(janela && janela.cartoes.length === 1, 'sem a lista do arquivo: ' + comConsola(r, janela))
    assert.equal(janela.cartoes[0].tipo, 'Sicaf', comConsola(r, janela.cartoes[0]))
    assert.equal(janela.cartoes[0].nomeArvore, '07.783.734/0001-33')
  } finally { await r.fechar() }
})

// Seleciona um CNPJ num texto posto na página (como a pessoa faria com o mouse) e devolve o botão que aparece ao lado.
async function selecionarCnpj (pagina, cnpj = '07.783.734/0001-33') {
  await pagina.evaluate(cnpj => {
    const s = document.createElement('p')
    s.id = 'cnpj-teste'
    s.textContent = cnpj
    Object.assign(s.style, { position: 'fixed', top: '300px', left: '300px', background: '#fff', zIndex: 5 })
    document.body.append(s)
    const faixa = document.createRange()
    faixa.selectNodeContents(s)
    getSelection().removeAllRanges()
    getSelection().addRange(faixa)
  }, cnpj)
  await pagina.waitForTimeout(800)
  return pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="cnpj-selecionado"]')].map(h => [...h.shadowRoot.querySelectorAll('button')].map(b => b.textContent.replace(/\s+/g, ' ').trim()).join(' | ')))
}
const NOTAS_CGOC = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html' // CGOC, notas sem SICAF

test('T158 – SICAF nas configurações: só "Automática" e "Desligada", cada uma explica para quem serve; fora da CGOC não há botão "Incluir SICAF" na barra', { skip: faltam(ABERTO) }, async () => {
  const r = await abrirNavegador()
  try {
    const config = await abrirDaExtensao(r, 'configuracoes/index.html#sicaf')
    const textos = await config.evaluate(() => [...document.querySelectorAll('input[name="incluirSicaf"]')].map(e => e.closest('label').textContent.replace(/\s+/g, ' ').trim()))
    assert.equal(textos.length, 2, JSON.stringify(textos))
    assert.match(textos[0], /^Automática – indicada para a CGOC/)
    assert.match(textos[1], /^Desligada – /)
    // v0.55.0: sem "Sempre ligada" e sem o botão da barra; a janela abre pelo menu do CNPJ.
    await configurar(r, { documentosCnpj: '' })
    const pagina = await abrirSei(r, ABERTO) // GAC: não é a CGOC
    await pagina.waitForTimeout(2000)
    assert.ok(!(await botoesDaBarra(pagina)).includes('Incluir SICAF'), 'apareceu "Incluir SICAF" na barra')
  } finally { await r.fechar() }
})

// v0.40.0: o botão ao selecionar o CNPJ segue "Ao selecionar um CNPJ no SEI, mostrar", não esta opção (fica de fora).
test('T159 – "Desligada" na CGOC: nem o aviso das notas, nem "Incluir SICAF" na barra', { skip: faltam(NOTAS_CGOC) }, async () => {
  const r = await abrirNavegador()
  try {
    // Automática (padrão) primeiro: a mesma página mostra os botões, então a falta deles com Desligada vale.
    let pagina = await abrirSei(r, NOTAS_CGOC)
    await pagina.waitForTimeout(3000)
    assert.ok((await botoesDaBarra(pagina)).some(b => /Buscar$/.test(b)), 'sem o botão das notas na Automática. Console: ' + r.consola.join(' | '))
    await configurar(r, { incluirSicaf: 'desligada' })
    pagina = await abrirSei(r, NOTAS_CGOC)
    await pagina.waitForTimeout(3000)
    assert.deepEqual((await botoesDaBarra(pagina)).filter(b => /SICAF|Buscar/.test(b)), [], 'botão do SICAF na barra com Desligada')
  } finally { await r.fechar() }
})

// Clica num botão visível da barra da extensão pelo texto.
async function clicarNaBarra (pagina, texto) {
  for (let i = 0; i < 40 && !(await botoesDaBarra(pagina)).includes(texto); i++) await pagina.waitForTimeout(250)
  await pagina.locator('[data-extensao-ifto="barra"] .botoes button', { hasText: texto }).first().click()
}

test('T297 – CNPJ com máscara enquanto digita; com o número errado a janela avisa e não busca', { skip: faltam(NOTAS_CGOC) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { documentosCnpj: 'sicaf' })
    const pagina = await abrirSei(r, NOTAS_CGOC)
    await pagina.waitForTimeout(1500)
    await menuDoCnpj(r, '') // v0.55.0: a janela do CNPJ abre pelo menu, sem o botão da barra
    const campo = pagina.locator('[data-extensao-ifto="janela"] input[type="text"]').first()
    await campo.waitFor({ timeout: 8000 })
    const aviso = () => pagina.evaluate(() => { const a = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelector('p.aviso'); return a.hidden ? '' : a.textContent })
    await campo.pressSequentially('07783734000133')
    assert.equal(await campo.inputValue(), '07.783.734/0001-33', 'máscara do CNPJ')
    assert.equal(await aviso(), 'CNPJ válido.')
    await campo.fill('')
    await campo.pressSequentially('07783734000134')
    assert.equal(await campo.inputValue(), '07.783.734/0001-34')
    assert.match(await aviso(), /^CNPJ com número errado/, 'sem aviso do CNPJ errado')
    await pagina.locator('[data-extensao-ifto="janela"] button', { hasText: /^Incluir$/ }).click()
    await pagina.waitForTimeout(1000)
    const tarefa = await lerGuardado(r, 'sicafTarefa')
    assert.equal(tarefa, undefined, 'a busca começou com o CNPJ errado: ' + comConsola(r, tarefa))
    assert.deepEqual(r.bloqueados.filter(u => /compras|sicaf|simples/i.test(u)), [], 'pedido ao SICAF com o CNPJ errado')
  } finally { await r.fechar() }
})

const ARQUIVOS_FATURAS = {
  'Ateste Fatura Serviços 3388648': 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html',
  'Fatura nº 2094': 'notas-fiscais/Fatura_2094.pdf',
  'Fatura nº 2126': 'notas-fiscais/Fatura_2126.pdf'
}
// Cartões das notas na janela das notas: caixa à esquerda do título, título, botões, apagada/riscada, altura.
const cartoesDasNotas = pagina => pagina.evaluate(() => {
  const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
  const raiz = h.shadowRoot
  return {
    largura: raiz.querySelector('.janela, [role="dialog"]') ? raiz.querySelector('.janela, [role="dialog"]').getBoundingClientRect().width : null,
    cartoes: [...raiz.querySelectorAll('.cartao')].filter(c => c.querySelector('input.marcar')).map(c => {
      const linha = c.querySelector('.linha')
      const h2 = c.querySelector('h2')
      return {
        caixaPrimeiro: linha.firstElementChild.matches('input.marcar'),
        caixaAEsquerda: c.querySelector('input.marcar').getBoundingClientRect().right <= h2.getBoundingClientRect().left,
        marcada: c.querySelector('input.marcar').checked,
        titulo: h2.textContent,
        botoes: [...c.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()),
        opacidade: Number(getComputedStyle(c).opacity),
        riscado: /line-through/.test(getComputedStyle(h2).textDecorationLine + getComputedStyle(c).textDecorationLine),
        altura: c.getBoundingClientRect().height
      }
    })
  }
})

test('T160 T186 T206 – Janela das notas: caixa à esquerda do nome, linhas baixas; clique na nota desmarca (apagada e riscada) e marca de novo', { skip: faltam(NOTAS_CGOC, ...Object.values(ARQUIVOS_FATURAS)) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirSei(r, NOTAS_CGOC, { arquivos: ARQUIVOS_FATURAS })
    for (let i = 0; i < 60 && !(await botoesDaBarra(pagina)).some(b => /– Buscar$/.test(b)); i++) await pagina.waitForTimeout(250)
    const botao = (await botoesDaBarra(pagina)).find(b => /– Buscar$/.test(b))
    assert.ok(botao, 'sem o botão das notas. Console: ' + r.consola.join(' | '))
    await clicarNaBarra(pagina, botao)
    let j = null
    for (let i = 0; i < 60 && !(j && j.cartoes.length); i++) { await pagina.waitForTimeout(250); j = await cartoesDasNotas(pagina).catch(() => null) }
    assert.ok(j && j.cartoes.length === 2, 'janela sem as duas notas: ' + comConsola(r, j))
    for (const c of j.cartoes) {
      assert.ok(c.caixaPrimeiro && c.caixaAEsquerda, 'caixa de marcar não está à esquerda do nome: ' + JSON.stringify(c))
      assert.match(c.titulo, /^Nota \d+ – \S/, 'título da nota')
      // v0.49.0 (ateste-nao-confiavel): o campo do número SEI da nota de empenho traz o botão "Informar nº SEI" (processo sem a nota de empenho).
      // Botões à vista: "Usar" e "Usar mesmo assim" só aparecem depois de "Informar nº SEI" (v0.55.6; a linha fica baixa).
      assert.deepEqual(c.botoes, ['Ver a nota', 'Informar nº SEI'])
      assert.ok(c.marcada && c.opacidade === 1 && !c.riscado, 'nota começa desmarcada ou apagada')
      // Linhas baixas: umas 10 cabem sem rolar.
      assert.ok(c.altura <= 110, 'linha da nota alta demais: ' + c.altura) // v0.49.0: 60 antes; o aviso da nota de empenho (D4) soma uma linha (só quando o PDF não está no processo)
    }
    // Clique no meio da nota (no nome): desmarca, apagada e riscada; outro clique marca de novo.
    const nome = pagina.locator('[data-extensao-ifto="janela"] .cartao h2').first()
    await nome.click()
    const desmarcada = (await cartoesDasNotas(pagina)).cartoes[0]
    assert.ok(!desmarcada.marcada && desmarcada.opacidade < 1 && desmarcada.riscado, 'nota desmarcada: ' + JSON.stringify(desmarcada))
    assert.ok((await cartoesDasNotas(pagina)).cartoes[1].marcada, 'a outra nota mudou')
    await nome.click()
    const marcada = (await cartoesDasNotas(pagina)).cartoes[0]
    assert.ok(marcada.marcada && marcada.opacidade === 1 && !marcada.riscado, 'nota não voltou: ' + JSON.stringify(marcada))
    // T206: janela estreita (420 px em 05/12/2026).
    assert.ok(j.largura && j.largura <= 440, 'janela das notas larga demais: ' + j.largura)
  } finally { await r.fechar() }
})

// Lista para a direção: só vale na PAL/REI/IFTO; o processo salvo é de outra unidade: o nome da unidade aberta é trocado
// antes de a extensão ler (como em sei-arvore.navegador.js).
const PASTAS = 'paginas-sei/SEI - 23236.023830_2025-11.html'
const NA_DIRECAO = `document.addEventListener('DOMContentLoaded', () => {
  const campo = window.top === window && document.getElementById('lnkInfraUnidade')
  if (campo) campo.textContent = 'PAL/REI/IFTO'
}, { once: true })`
const FOLHA = '3678881' // Folha de Encaminhamento 281: feita no SEI, pode ser assinada
const CONSULTA = '3678806' // Consulta Simples Nacional: PDF, só para ciência
async function abrirNaDirecao (r) {
  const pagina = await abrirSei(r, PASTAS)
  await pagina.waitForTimeout(2500)
  return { pagina, arvore: pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url())) }
}
// Opções da extensão no menu do ícone de um documento, sem a etiqueta IFTO (o menu salvo vem repetido: só as visíveis).
async function opcoesDoMenu (pagina, arvore, id) {
  await arvore.click(`#anchorImg${id}`)
  await pagina.waitForTimeout(600)
  return arvore.$$eval('#serialtip a[data-extensao-ifto]', as => as.filter(a => a.checkVisibility()).map(a => a.textContent.trim().replace(/^IFTO\s*/, '')))
}
async function escolherNoMenu (pagina, arvore, id, texto) {
  await arvore.click(`#anchorImg${id}`)
  const escolha = arvore.locator('#serialtip a[data-extensao-ifto="lista-direcao"]:visible', { hasText: texto }).first()
  await escolha.waitFor({ timeout: 8000 })
  await escolha.evaluate(e => e.click())
  await pagina.waitForTimeout(800)
}

test('T232 T233 – Adicionar à lista da direção e só para ciência: painel abre, botão conta, comentário "ciência"', { skip: faltam(PASTAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await r.contexto.addInitScript(NA_DIRECAO)
    const { pagina, arvore } = await abrirNaDirecao(r)
    const menu = await opcoesDoMenu(pagina, arvore, FOLHA)
    assert.ok(menu.includes('Adicionar à lista da direção'), 'sem a opção no menu: ' + comConsola(r, menu))
    await escolherNoMenu(pagina, arvore, FOLHA, 'Adicionar à lista da direção')
    const painel = await lerJanela(pagina)
    assert.ok(painel && /Lista para a direção/.test(painel.titulo + painel.texto), 'o painel "Lista para a direção" não abriu: ' + comConsola(r, painel))
    assert.match(painel.texto, /Folha de Encaminhamento 281/)
    // Com o painel aberto a barra está recolhida (v0.55.5): confere os botões dela mesmo assim.
    assert.ok((await botoesDaBarra(pagina, { tudo: true })).some(b => /^Lista para a direção \(?1\)?$/.test(b)), 'botão sem a quantidade: ' + (await botoesDaBarra(pagina, { tudo: true })).join(', '))
    // T233: documento que a unidade não assina (PDF).
    assert.ok((await opcoesDoMenu(pagina, arvore, CONSULTA)).includes('Adicionar só para ciência'), 'sem "Adicionar só para ciência"')
    await escolherNoMenu(pagina, arvore, CONSULTA, 'Adicionar só para ciência')
    const lista = await lerGuardado(r, 'listaDirecao')
    const item = lista.itens.find(i => i.documento === '3400024')
    assert.ok(item && /ciência/.test(item.comentario), 'item sem "ciência": ' + comConsola(r, lista.itens))
  } finally { await r.fechar() }
})

test('T243 – Lista para a direção desligada ou noutra unidade: botão e opções somem; ligada de novo, a lista continua', { skip: faltam(PASTAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await r.contexto.addInitScript(NA_DIRECAO)
    let { pagina, arvore } = await abrirNaDirecao(r)
    await escolherNoMenu(pagina, arvore, FOLHA, 'Adicionar à lista da direção')
    assert.equal((await lerGuardado(r, 'listaDirecao')).itens.length, 1)
    await configurar(r, { listaDirecao: false })
    ;({ pagina, arvore } = await abrirNaDirecao(r))
    assert.deepEqual((await botoesDaBarra(pagina)).filter(b => /direção/.test(b)), [], 'botão da lista com a opção desligada')
    assert.deepEqual((await opcoesDoMenu(pagina, arvore, FOLHA)).filter(o => /direção|ciência/.test(o)), [], 'opções do menu com a opção desligada')
    await configurar(r, { listaDirecao: true })
    ;({ pagina, arvore } = await abrirNaDirecao(r))
    assert.ok((await botoesDaBarra(pagina)).some(b => /^Lista para a direção/.test(b)), 'o botão não voltou')
    assert.equal((await lerGuardado(r, 'listaDirecao')).itens.length, 1, 'a lista não ficou guardada')
  } finally { await r.fechar() }
  // Outra unidade (a do processo salvo): nada da lista.
  const r2 = await abrirNavegador()
  try {
    const { pagina, arvore } = await abrirNaDirecao(r2)
    assert.deepEqual((await botoesDaBarra(pagina)).filter(b => /direção/.test(b)), [], 'botão da lista noutra unidade')
    assert.deepEqual((await opcoesDoMenu(pagina, arvore, FOLHA)).filter(o => /direção|ciência/.test(o)), [], 'opções do menu noutra unidade')
  } finally { await r2.fechar() }
})

// Retângulo da janela da extensão (o elemento fixo dentro do shadow DOM) e dos botões do SEI no quadro da direita,
// em coordenadas da página principal.
const retangulos = (pagina, tipo) => pagina.evaluate(tipo => {
  const caixa = e => { const b = e.getBoundingClientRect(); return { top: b.top, left: b.left, right: b.right, bottom: b.bottom } }
  const h = [...document.querySelectorAll(`[data-extensao-ifto="${tipo}"]`)].pop()
  const janela = h && [...h.shadowRoot.querySelectorAll('*')].find(e => getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().width > 50)
  const quadro = document.getElementById('ifrConteudoVisualizacao')
  const fora = quadro ? quadro.getBoundingClientRect() : { top: 0, left: 0 }
  const doc = quadro && quadro.contentDocument
  const botoes = doc ? [...doc.querySelectorAll('#divArvoreAcoes a, #divArvoreAcoes img')].filter(b => b.getBoundingClientRect().width).map(b => { const c = caixa(b); return { top: c.top + fora.top, bottom: c.bottom + fora.top, left: c.left + fora.left, right: c.right + fora.left } }) : []
  return { janela: janela && caixa(janela), botoes, titulo: janela && caixa(janela.firstElementChild) }
}, tipo)
const cobre = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

test('T301 – Lista de assinaturas e janela do SICAF abrem abaixo da barra de botões do SEI, sem cobrir nenhum botão; dá para arrastar', { skip: faltam(ABERTO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { listaAssinaturas: 'sempre' })
    const pagina = await abrirSei(r, ABERTO)
    await pagina.waitForTimeout(2500)
    await clicarNaBarra(pagina, 'Lista de assinaturas')
    await pagina.waitForTimeout(600)
    const { janela, botoes, titulo } = await retangulos(pagina, 'lista-assinaturas')
    assert.ok(janela, 'a lista de assinaturas não abriu. Console: ' + r.consola.join(' | '))
    assert.ok(botoes.length > 3, 'sem os botões do SEI no quadro da direita: ' + botoes.length)
    const fimDosBotoes = Math.max(...botoes.map(b => b.bottom))
    assert.ok(janela.top >= fimDosBotoes - 1, `a janela começa (${janela.top}) acima do fim dos botões do SEI (${fimDosBotoes})`)
    assert.deepEqual(botoes.filter(b => cobre(janela, b)), [], 'a janela cobre botões do SEI')
    // Arrastar pelo título.
    const x = titulo.left + 40
    const y = titulo.top + 8
    await pagina.mouse.move(x, y)
    await pagina.mouse.down()
    await pagina.mouse.move(x - 150, y + 100, { steps: 5 })
    await pagina.mouse.up()
    const depois = (await retangulos(pagina, 'lista-assinaturas')).janela
    assert.ok(Math.abs(depois.left - (janela.left - 150)) < 3 && Math.abs(depois.top - (janela.top + 100)) < 3, 'a janela não foi arrastada: ' + JSON.stringify({ janela, depois }))
    // A janela do SICAF (menu do CNPJ), noutra página do mesmo processo.
    await configurar(r, { listaAssinaturas: 'automatica', documentosCnpj: 'sicaf' })
    await pagina.close() // o menu do CNPJ age na primeira aba do SEI
    const outra = await abrirSei(r, ABERTO)
    await outra.waitForTimeout(2500)
    await menuDoCnpj(r, '')
    await outra.waitForTimeout(600)
    const sicaf = await retangulos(outra, 'janela')
    assert.ok(sicaf.janela, 'a janela do SICAF não abriu. Console: ' + r.consola.join(' | '))
    assert.ok(sicaf.janela.top >= Math.max(...sicaf.botoes.map(b => b.bottom)) - 1, 'a janela do SICAF começa acima do fim dos botões do SEI')
    assert.deepEqual(sicaf.botoes.filter(b => cobre(sicaf.janela, b)), [], 'a janela do SICAF cobre botões do SEI')
  } finally { await r.fechar() }
})

// Quadro da direita do processo (arvore_visualizar) feito pelo teste: a barra com "Assinar Documento" e "Editar
// Conteúdo" (anotam o clique em vez de agir) e o documento salvo no quadro ifrArvoreHtml.
const CAPA_ERRADA = 'paginas-sei/SEI_IFTO - 3392584 - Capa de Processo.htm' // processo errado no texto, não assinado
const ASSINADO = 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html' // já assinado
const quadroDaArvore = (doc, quadro = 'ifrArvoreHtml') => `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>
<div id="divArvoreAcoes"><a href="#" onclick="window.cliques.push('assinar'); return false"><img title="Assinar Documento" alt="Assinar"></a>
<a href="#" onclick="editarConteudo(); return false">Editar Conteúdo</a></div>
<script>window.cliques = []; function editarConteudo () { window.cliques.push('editar') }</script>
<iframe id="${quadro}" style="width:900px;height:500px" src="controlador.php?acao=documento_visualizar&amp;salvo=${encodeURIComponent(doc)}"></iframe>
</body></html>`
// acao bloco_navegar: janela do documento aberta pelo número dentro do Bloco de assinatura (quadro ifrSeiConteudo).
async function abrirArvoreCom (r, doc, acao = 'arvore_visualizar') {
  const quadro = acao === 'bloco_navegar' ? 'ifrSeiConteudo' : 'ifrArvoreHtml'
  await r.contexto.route(u => u.searchParams.get('acao') === acao && u.searchParams.get('teste') === doc, rota => rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: quadroDaArvore(doc, quadro) }))
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  await pagina.goto(`${SEI}/sei/controlador.php?acao=${acao}&teste=${encodeURIComponent(doc)}`)
  await pagina.waitForTimeout(2000)
  return pagina
}
const pergunta = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="janela-assinar"]')
  return h ? { texto: h.shadowRoot.textContent, botoes: [...h.shadowRoot.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()) } : null
})
const clicarNaPergunta = (pagina, texto) => pagina.evaluate(texto => [...document.querySelector('[data-extensao-ifto="janela-assinar"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === texto).click(), texto)

test('T136 T229 T230 – "Assinar Documento" na árvore: possíveis divergências antes de assinar; "Não" abre o editor, "Assinar mesmo assim" assina; assinado não pergunta', { skip: faltam(CAPA_ERRADA, ASSINADO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirArvoreCom(r, CAPA_ERRADA)
    const assinar = pagina.locator('img[title="Assinar Documento"]')
    await assinar.click()
    await pagina.waitForTimeout(500)
    const p = await pergunta(pagina)
    assert.ok(p, 'sem a pergunta antes de assinar. Console: ' + r.consola.join(' | '))
    // T229: "possível divergência", sem "errado", com cada uma listada.
    assert.match(p.texto, /Este documento tem uma possível divergência\. Assinar mesmo assim\?/)
    assert.match(p.texto, /Número do processo: o documento está no processo 23236\.023326\/2026-94, mas o texto diz 23236\.016968\/2026-37\./)
    assert.ok(!/errad/i.test(p.texto), 'a pergunta diz "errado": ' + p.texto)
    assert.deepEqual(p.botoes.filter(b => /^(Assinar mesmo assim|Não, corrigir antes)$/.test(b)), ['Assinar mesmo assim', 'Não, corrigir antes'])
    await clicarNaPergunta(pagina, 'Não, corrigir antes')
    await pagina.waitForTimeout(400)
    assert.deepEqual(await pagina.evaluate(() => window.cliques), ['editar'], '"Não" assinou ou não abriu o editor')
    await assinar.click()
    await pagina.waitForTimeout(500)
    assert.ok(await pergunta(pagina), 'a pergunta não voltou no segundo clique')
    await clicarNaPergunta(pagina, 'Assinar mesmo assim')
    await pagina.waitForTimeout(400)
    assert.deepEqual(await pagina.evaluate(() => window.cliques), ['editar', 'assinar'], '"Assinar mesmo assim" não seguiu para a assinatura do SEI')
    // T230: documento já assinado por alguém: assina direto, sem pergunta.
    const assinado = await abrirArvoreCom(r, ASSINADO)
    await assinado.locator('img[title="Assinar Documento"]').click()
    await assinado.waitForTimeout(500)
    assert.equal(await pergunta(assinado), null, 'pergunta num documento já assinado')
    assert.deepEqual(await assinado.evaluate(() => window.cliques), ['assinar'])
  } finally { await r.fechar() }
})

// Bloco de assinatura 173213 (um documento, 3533633). O SEI devolve o documento pelo link da lista: o teste responde
// com a Capa de processo errado (ou com um documento sem divergência) e a lista do bloco pela página salva.
const BLOCOS = 'paginas-sei/SEI - Blocos de Assinatura.html'
const DOCS_BLOCO = 'paginas-sei/SEI - Documentos do Bloco de Assinatura 173213.html'
async function blocoCom (r, doc) {
  await r.contexto.route(u => u.searchParams.get('acao') === 'documento_visualizar' && u.searchParams.get('id_documento') === '3533633', rota => rota.fulfill(respostaHtml(lerSalvo(doc))))
  await r.contexto.route(u => u.searchParams.get('acao') === 'rel_bloco_protocolo_listar' && !u.searchParams.get('salvo') && u.searchParams.get('id_bloco') === '173213', rota => rota.fulfill(respostaHtml(lerSalvo(DOCS_BLOCO))))
}
// O "assinar" do SEI (acaoAssinar, acaoAssinaturaMultipla) só anota, no mundo da página.
const anotarAssinar = pagina => pagina.evaluate(() => { window.cliques = []; window.acaoAssinar = id => window.cliques.push(id); window.acaoAssinaturaMultipla = () => window.cliques.push('varios') })

test('T145 T146 T477 – Bloco de assinatura: ícone e botão "Assinar" perguntam com a lista dos documentos com divergência; "Não", Esc e × não assinam; bloco sem divergência assina direto', { skip: faltam(BLOCOS, DOCS_BLOCO, CAPA_ERRADA, ASSINADO) }, async () => {
  const r = await abrirNavegador()
  try {
    await blocoCom(r, CAPA_ERRADA)
    // T146: dentro do bloco, ícone da linha e botão "Assinar" com o documento marcado.
    const dentro = await abrirSei(r, DOCS_BLOCO, { acao: 'rel_bloco_protocolo_listar' })
    await dentro.waitForTimeout(1500)
    await anotarAssinar(dentro)
    await dentro.locator('a[onclick*="acaoAssinar(\'3533633-173213\')"]').first().click()
    let p = null
    for (let i = 0; i < 30 && !p; i++) { await dentro.waitForTimeout(200); p = await pergunta(dentro) }
    assert.ok(p, 'sem a pergunta no ícone do documento. Console: ' + r.consola.join(' | '))
    assert.match(p.texto, /Este documento do bloco tem possíveis divergências\. Assinar mesmo assim\?/)
    assert.match(p.texto, /Documento \d+: Número do processo: o documento está no processo 23236\.023326\/2026-94, mas o texto diz 23236\.016968\/2026-37\./)
    // T477: o Esc e o × só fecham a pergunta, sem assinar.
    await dentro.keyboard.press('Escape')
    await dentro.waitForTimeout(300)
    assert.equal(await pergunta(dentro), null, 'o Esc não fechou a pergunta')
    assert.deepEqual(await dentro.evaluate(() => window.cliques), [], 'o Esc assinou')
    await dentro.locator('a[onclick*="acaoAssinar(\'3533633-173213\')"]').first().click()
    p = null
    for (let i = 0; i < 30 && !p; i++) { await dentro.waitForTimeout(200); p = await pergunta(dentro) }
    assert.ok(p, 'a pergunta não voltou depois do Esc')
    await clicarNaPergunta(dentro, '×')
    await dentro.waitForTimeout(300)
    assert.equal(await pergunta(dentro), null, 'o × não fechou a pergunta')
    assert.deepEqual(await dentro.evaluate(() => window.cliques), [], 'o × assinou')
    await dentro.locator('a[onclick*="acaoAssinar(\'3533633-173213\')"]').first().click()
    p = null
    for (let i = 0; i < 30 && !p; i++) { await dentro.waitForTimeout(200); p = await pergunta(dentro) }
    assert.ok(p, 'a pergunta não voltou depois do ×')
    await clicarNaPergunta(dentro, 'Não, corrigir antes')
    await dentro.waitForTimeout(300)
    assert.deepEqual(await dentro.evaluate(() => window.cliques), [], '"Não" assinou')
    await dentro.evaluate(() => { document.getElementById('chkInfraItem0').checked = true }) // o SEI põe um rótulo por cima da caixa
    await dentro.click('#btnAssinar')
    p = null
    for (let i = 0; i < 30 && !p; i++) { await dentro.waitForTimeout(200); p = await pergunta(dentro) }
    assert.ok(p, 'sem a pergunta no botão "Assinar"')
    await clicarNaPergunta(dentro, 'Assinar mesmo assim')
    await dentro.waitForTimeout(300)
    assert.deepEqual(await dentro.evaluate(() => window.cliques), ['varios'], '"Assinar mesmo assim" não abriu a assinatura do SEI')
    // T145: na lista de blocos, ícone "Assinar Documentos do Bloco".
    const lista = await abrirSei(r, BLOCOS, { acao: 'bloco_assinatura_listar' })
    await lista.waitForTimeout(1500)
    await anotarAssinar(lista)
    await lista.locator('a[onclick*="acaoAssinar(\'173213\')"]').first().click()
    p = null
    for (let i = 0; i < 40 && !p; i++) { await lista.waitForTimeout(200); p = await pergunta(lista) }
    assert.ok(p, 'sem a pergunta na lista de blocos. Console: ' + r.consola.join(' | '))
    assert.match(p.texto, /Número do processo: o documento está no processo 23236\.023326\/2026-94/)
    await clicarNaPergunta(lista, 'Não, corrigir antes')
    await lista.waitForTimeout(300)
    assert.deepEqual(await lista.evaluate(() => window.cliques), [], '"Não" assinou o bloco')
  } finally { await r.fechar() }
  // Bloco sem divergência (documento já assinado por alguém): a assinatura abre direto.
  const r2 = await abrirNavegador()
  try {
    await blocoCom(r2, ASSINADO)
    const lista = await abrirSei(r2, BLOCOS, { acao: 'bloco_assinatura_listar' })
    await lista.waitForTimeout(1500)
    await anotarAssinar(lista)
    await lista.locator('a[onclick*="acaoAssinar(\'173213\')"]').first().click()
    await lista.waitForTimeout(2500)
    assert.equal(await pergunta(lista), null, 'pergunta num bloco sem divergência')
    assert.deepEqual(await lista.evaluate(() => window.cliques), ['173213'], 'o bloco sem divergência não foi para a assinatura')
  } finally { await r2.fechar() }
})

test('T147 – Janela do documento aberta pelo número no bloco: "Assinar Documento" pergunta antes; "Não" não assina', { skip: faltam(CAPA_ERRADA) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirArvoreCom(r, CAPA_ERRADA, 'bloco_navegar')
    await pagina.locator('img[title="Assinar Documento"]').click()
    await pagina.waitForTimeout(500)
    const p = await pergunta(pagina)
    assert.ok(p, 'sem a pergunta. Console: ' + r.consola.join(' | '))
    assert.match(p.texto, /Número do processo: o documento está no processo 23236\.023326\/2026-94, mas o texto diz 23236\.016968\/2026-37\./)
    await clicarNaPergunta(pagina, 'Não, corrigir antes')
    await pagina.waitForTimeout(300)
    assert.equal(await pergunta(pagina), null, 'a pergunta não fechou')
    assert.ok(!(await pagina.evaluate(() => window.cliques)).includes('assinar'), '"Não" assinou')
  } finally { await r.fechar() }
})

// v0.38.0 (#355): o documento externo também é duplicado (sem o arquivo); o "E:" do T257 diz que não aparece nele.
test('T257 – "Duplicar documento" antes das opções da lista da direção, que continuam; desligada, some', { skip: faltam(PASTAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await r.contexto.addInitScript(NA_DIRECAO)
    let { pagina, arvore } = await abrirNaDirecao(r)
    const feito = await opcoesDoMenu(pagina, arvore, FOLHA)
    assert.deepEqual(feito.slice(0, 2), ['Duplicar documento', 'Adicionar à lista da direção'], 'menu do documento feito no SEI: ' + comConsola(r, feito))
    await pagina.keyboard.press('Escape')
    const externo = await opcoesDoMenu(pagina, arvore, CONSULTA)
    assert.deepEqual(externo.slice(0, 2), ['Duplicar documento', 'Adicionar só para ciência'], 'menu do documento externo: ' + JSON.stringify(externo))
    await configurar(r, { duplicarDocumento: false })
    ;({ pagina, arvore } = await abrirNaDirecao(r))
    const desligada = await opcoesDoMenu(pagina, arvore, FOLHA)
    assert.ok(!desligada.includes('Duplicar documento') && desligada.includes('Adicionar à lista da direção'), 'menu com a opção desligada: ' + JSON.stringify(desligada))
  } finally { await r.fechar() }
})

// Botões do painel da lista de assinaturas (shadow DOM).
const botoesDaLista = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="lista-assinaturas"]')
  return h ? [...h.shadowRoot.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()) : []
})

test('T273 – Lista de assinaturas: botões de sempre para assinar, ciência, intervalo e já feito', { skip: faltam(ABERTO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { listaAssinaturas: 'sempre' })
    // Processo de outro número: a extensão não mexe no item (intervalo) ao abrir a página.
    const processo = '23236.000001/2026-00'
    const casos = [
      [{ processo, documento: '3384598' }, 'Assinar e próximo', 'Marcar feito e ir ao próximo'],
      [{ processo, documento: '3384598', ciencia: true }, 'Dar ciência e próximo', 'Marcar feito e ir ao próximo'],
      [{ processo, documento: '3383754', ate: '3383903' }, 'Conferir de novo', null],
      [{ processo, documento: '3384598', feito: true }, 'Assinar e próximo', 'Desmarcar feito']
    ]
    for (const [item, principal, link] of casos) {
      await r.fundo.evaluate(itens => chrome.storage.local.set({ listaAssinaturas: { itens, posicao: 0 } }), [item, { processo, documento: '3384645' }])
      const pagina = await abrirSei(r, ABERTO)
      await pagina.waitForTimeout(2000)
      const botoes = await botoesDaLista(pagina)
      assert.ok(botoes.includes(principal), `item ${JSON.stringify(item)} sem "${principal}": ` + comConsola(r, botoes))
      if (link) assert.ok(botoes.includes(link), `item ${JSON.stringify(item)} sem "${link}": ` + JSON.stringify(botoes))
      await pagina.close()
    }
  } finally { await r.fechar() }
})

// v0.54.6 (revisão de código): a página aberta não desfaz o que outra aba gravou nas configurações.
test('T577 – Configurações abertas: o que o SEI grava com a página aberta (ex.: "Todos os estilos") não é desfeito ao mudar outra opção', async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirDaExtensao(r, 'configuracoes/index.html')
    const antes = await r.fundo.evaluate(async () => (await chrome.storage.local.get('configuracoes')).configuracoes || {})
    const outro = !antes.todosOsEstilos
    // Outra aba (o editor do SEI) grava uma opção com a página aberta.
    await r.fundo.evaluate(async valor => { const { configuracoes } = await chrome.storage.local.get('configuracoes'); await chrome.storage.local.set({ configuracoes: { ...(configuracoes || {}), todosOsEstilos: valor } }) }, outro)
    await pagina.waitForTimeout(300)
    await pagina.click('nav a[href="#documentos"]')
    const antesDaCaixa = await marcada(pagina, 'conferirData')
    await pagina.click('label:has(#conferirData), #conferirData')
    await pagina.waitForTimeout(500)
    const guardado = await lerGuardado(r, 'configuracoes')
    assert.equal(guardado.conferirData, !antesDaCaixa, 'a opção mudada nesta página não ficou guardada')
    assert.equal(guardado.todosOsEstilos, outro, 'a página desfez o que a outra aba gravou')
  } finally { await r.fechar() }
})
