// Testes do navegador (peças em sei-listas-2-comum.js; divididos para rodar em paralelo).
/* global chrome, document */
const test = require('node:test')
const assert = require('node:assert')
const { ABERTO, lerGuardado, NOTAS_CGOC, PASTAS, NA_DIRECAO, FOLHA, CONSULTA, abrirNaDirecao, opcoesDoMenu, escolherNoMenu, CAPA_ERRADA, ASSINADO, pergunta, clicarNaPergunta, BLOCOS, DOCS_BLOCO, blocoCom, anotarAssinar, botoesDaLista, abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, comConsola, lerJanela } = require('./sei-listas-2-comum.js')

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

// v0.38.0 (#355): o documento externo também é duplicado (sem o arquivo); o "E:" do T257 diz que não aparece nele.
test('T257 – "Duplicar documento" antes das opções da lista da direção, que continuam; desligada, some', { skip: faltam(PASTAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await r.contexto.addInitScript(NA_DIRECAO)
    let { pagina, arvore } = await abrirNaDirecao(r)
    const feito = await opcoesDoMenu(pagina, arvore, FOLHA)
    assert.deepEqual(feito.slice(0, 3), ['Duplicar documento', 'Baixar em HTML', 'Adicionar à lista da direção'], 'menu do documento feito no SEI: ' + comConsola(r, feito))
    await pagina.keyboard.press('Escape')
    const externo = await opcoesDoMenu(pagina, arvore, CONSULTA)
    assert.deepEqual(externo.slice(0, 2), ['Duplicar documento', 'Adicionar só para ciência'], 'menu do documento externo: ' + JSON.stringify(externo))
    await configurar(r, { duplicarDocumento: false })
    ;({ pagina, arvore } = await abrirNaDirecao(r))
    const desligada = await opcoesDoMenu(pagina, arvore, FOLHA)
    assert.ok(!desligada.includes('Duplicar documento') && desligada.includes('Adicionar à lista da direção'), 'menu com a opção desligada: ' + JSON.stringify(desligada))
  } finally { await r.fechar() }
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
