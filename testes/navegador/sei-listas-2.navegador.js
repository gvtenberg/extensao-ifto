// Testes do navegador (peças em sei-listas-2-comum.js; divididos para rodar em paralelo).
/* global chrome, document, Option */
const test = require('node:test')
const assert = require('node:assert')
const { ABERTO, abrirDaExtensao, lerGuardado, marcada, NOTAS_CGOC, clicarNaBarra, ARQUIVOS_FATURAS, cartoesDasNotas, CAPA_ERRADA, ASSINADO, abrirArvoreCom, pergunta, clicarNaPergunta, fs, menuDoCnpj, abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, hoje, comConsola, seiFalso, soltar, lerJanela, NOVO_EXTERNO, ESCOLHER, respostaHtml, lerSalvo, SEI } = require('./sei-listas-2-comum.js')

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
      assert.ok(c.altura <= 150, 'linha da nota alta demais: ' + c.altura) // v0.49.0: 60 antes; o aviso da nota de empenho (D4) soma uma linha; v0.64.0: o da data do ateste, mais duas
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
