// Testes do navegador (peças em sei-listas-2-comum.js; divididos para rodar em paralelo).
/* global document */
const test = require('node:test')
const assert = require('node:assert')
const { ABERTO, abrirDaExtensao, lerGuardado, marcada, gruposVisiveis, VERSAO_NOVA, clicarNaBarra, PASTAS, NA_DIRECAO, FOLHA, abrirNaDirecao, opcoesDoMenu, escolherNoMenu, retangulos, cobre, menuDoCnpj, abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam } = require('./sei-listas-2-comum.js')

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
