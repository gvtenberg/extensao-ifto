// Editor do SEI 5 com a extensão: margens das tabelas e quantidade de linhas a inserir
// (peças em sei-editor-1-comum.js; dividido de sei-editor-1 para rodar em paralelo).
/* global chrome, Event */
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, configurar, faltam, comConsola, esperar } = require('./ajudantes.js')
const { usarNavegador, prepararEditor, antesDeCada, esperarEspacamento, PASTA_EDITOR, abrirEditor, secoes, desfazer } = require('./sei-editor-1-comum.js')

let r
test.before(async () => {
  r = await abrirNavegador()
  usarNavegador(r)
  await prepararEditor(r)
})
test.after(async () => { if (r) await r.fechar() })
test.beforeEach(antesDeCada)

const SOLICITACAO = 'paginas-sei/SEI_IFTO - 3399442 - Solicitação de nota de empenho.htm' // tabela com recuo 28 px

// ---------- Tabelas: "Propriedades da tabela" ----------

// Põe o cursor na primeira tabela e abre "Propriedades da tabela" (botão da barra da tabela). Devolve o formulário lido.
// Põe o cursor na primeira célula da linha pedida (ou da linha "ate", selecionando as linhas entre as duas) da
// primeira tabela do documento; a barra da tabela aparece.
const cursorNaTabela = (pagina, linha = 0, ate = null) => pagina.evaluate(([de, para]) => {
  const e = window.infraEditor.editor
  const celula = i => window.primeiraTabela().getChild(i).getChild(0)
  e.editing.view.focus()
  if (para === null) e.model.change(w => w.setSelection(celula(de).getChild(0), 0))
  else e.plugins.get('TableSelection').setCellSelection(celula(de), celula(para))
  e.editing.view.scrollToTheSelection({ alignToTop: true, forceScroll: true, viewportOffset: 250 })
}, [linha, ate])
async function abrirPropriedades (pagina) {
  const achar = () => pagina.evaluate(() => {
    const botao = [...document.querySelectorAll('.ck-balloon-panel button')].find(b => b.checkVisibility() && /Propriedades da tabela/.test(b.textContent))
    if (botao) botao.click()
    return Boolean(botao)
  })
  const comMargens = () => pagina.locator('.ck-table-properties-form [data-extensao-ifto="margens"]').isVisible()
  // Com o computador cheio o editor às vezes perde o cursor e a barra da tabela não aparece: põe o cursor novamente.
  await esperarEspacamento(pagina) // ele fecha a barra da tabela
  for (let vez = 0; vez < 5; vez++) {
    await cursorNaTabela(pagina)
    await esperar(pagina, achar, 20)
    await esperar(pagina, comMargens, 20)
    if (await comMargens()) break
  }
  return lerPropriedades(pagina)
}
// Botões de Alinhamento, na ordem: à esquerda, centralizar, à direita e o da extensão.
const ALINHAMENTO = /^(Alinhar tabela|Centralizar tabela|Alinhar com o texto)/
const lerPropriedades = pagina => pagina.evaluate(re => {
  const ALINHAMENTO = new RegExp(re)
  const f = document.querySelector('.ck-table-properties-form')
  if (!f || !f.querySelector('[data-extensao-ifto="margens"]')) return null
  const botoes = [...f.querySelectorAll('button')].filter(b => ALINHAMENTO.test(b.textContent))
  return {
    campos: Object.fromEntries([...f.querySelectorAll('input[data-lado]')].map(c => [c.dataset.lado, c.value])),
    dicas: [...f.querySelectorAll('input[data-lado]')].map(c => c.title),
    marcados: botoes.map((b, i) => b.classList.contains('ck-on') ? i : -1).filter(i => i >= 0),
    botoes: botoes.length
  }
}, ALINHAMENTO.source)
const alinhar = (pagina, i) => pagina.evaluate(([n, re]) => [...document.querySelector('.ck-table-properties-form').querySelectorAll('button')].filter(b => new RegExp(re).test(b.textContent))[n].click(), [i, ALINHAMENTO.source])
const escrever = (pagina, lado, valor) => pagina.evaluate(([l, v]) => { const c = document.querySelector(`.ck-table-properties-form input[data-lado="${l}"]`); c.value = v; c.dispatchEvent(new Event('input')) }, [lado, valor])
const ok = pagina => pagina.evaluate(() => document.querySelector('.ck-table-properties-form .ck-table-form__action-row .ck-button-save').click())
const tabela = pagina => pagina.evaluate(() => {
  const item = window.primeiraTabela()
  return { recuo: item.getAttribute('recuo') || null, alinhamento: item.getAttribute('tableAlignment') || null, largura: item.getAttribute('tableWidth'), estilos: (item.getAttribute('htmlTableAttributes') || {}).styles || {} }
})

test('T125 – T126 – Margens da tabela: quatro campos com as margens de hoje e o padrão na dica; mudar só a Esquerda para 40 move só ela, e a janela reaberta mostra 40', { skip: faltam(SOLICITACAO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, SOLICITACAO)
  const form = await abrirPropriedades(pagina)
  assert.ok(form, comConsola(r, 'a janela Propriedades da tabela não abriu com os campos de margem'))
  assert.deepEqual(Object.keys(form.campos), ['acima', 'direita', 'abaixo', 'esquerda'])
  // Acima e abaixo: o campo mostra o que o editor desenha (o CSS do SEI zera a margem da tabela no editor: 0), não
  // os 10 px guardados no texto; ver o teste "todo" abaixo.
  assert.equal(form.campos.esquerda, '28', JSON.stringify(form))
  assert.ok(form.dicas.every(d => /Padrão: \d+/.test(d)), form.dicas.join(' | '))
  const antes = await tabela(pagina)
  await escrever(pagina, 'esquerda', '40')
  await ok(pagina)
  const depois = await tabela(pagina)
  assert.equal(depois.recuo, '40px', JSON.stringify(depois))
  assert.equal(depois.alinhamento, 'left')
  assert.equal(depois.estilos['margin-top'], antes.estilos['margin-top'])
  assert.equal(depois.estilos['margin-bottom'], antes.estilos['margin-bottom'])
  assert.equal(depois.largura, antes.largura)
  const reaberta = await abrirPropriedades(pagina)
  assert.equal(reaberta.campos.esquerda, '40', JSON.stringify(reaberta))
  await pagina.close()
})

test('T121 – T127 – T128 – "Alinhar com o texto" (quarto botão): campos 10, 0, 10 e 28; só um botão de Alinhamento marcado por vez; no fim à esquerda', { skip: faltam(SOLICITACAO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, SOLICITACAO)
  let form = await abrirPropriedades(pagina)
  assert.ok(form && form.botoes === 4, comConsola(r, form))
  // T128: à esquerda, Alinhar com o texto, Centralizar, à esquerda.
  for (const [botao, esperado] of [[0, 0], [3, 3], [1, 1], [0, 0]]) {
    await alinhar(pagina, botao)
    form = await lerPropriedades(pagina)
    assert.deepEqual(form.marcados, [esperado], `clique no botão ${botao}: marcados ${form.marcados}`)
  }
  await ok(pagina)
  assert.equal((await tabela(pagina)).alinhamento, 'left')
  // T121/T127: centralizada → Alinhar com o texto → OK.
  await abrirPropriedades(pagina)
  await alinhar(pagina, 1)
  await ok(pagina)
  form = await abrirPropriedades(pagina)
  await alinhar(pagina, 3)
  form = await lerPropriedades(pagina)
  assert.deepEqual(form.campos, { acima: '10', direita: '0', abaixo: '10', esquerda: '28' })
  await ok(pagina)
  const t = await tabela(pagina)
  assert.equal(t.recuo, '28px', JSON.stringify(t))
  assert.equal(t.alinhamento, 'left')
  const salvo = Object.values(await secoes(pagina)).find(h => /<table/.test(h))
  assert.match(salvo, /margin-left:28px|margin:10px (0|auto)(px)? 10px 28px/, 'o texto salvo não tem o recuo de 28 px: ' + (salvo.match(/<figure[^>]*>|<table[^>]*>/) || [])[0])
  await pagina.close()
})

test('T120 – Margens no formato antigo coladas num campo: 28 px à esquerda, 10 acima e abaixo; a largura não muda', { skip: faltam(SOLICITACAO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, SOLICITACAO)
  await abrirPropriedades(pagina)
  await alinhar(pagina, 1)
  await ok(pagina)
  await abrirPropriedades(pagina)
  const antes = await tabela(pagina)
  await escrever(pagina, 'acima', 'margin:10px auto 10px 28px;width:604px')
  const form = await lerPropriedades(pagina)
  assert.equal(form.campos.esquerda, '28', JSON.stringify(form))
  assert.equal(form.campos.acima, '10')
  await ok(pagina)
  const t = await tabela(pagina)
  assert.equal(t.recuo, '28px', JSON.stringify(t))
  assert.equal(t.estilos['margin-top'], '10px')
  assert.equal(t.estilos['margin-bottom'], '10px')
  assert.equal(t.largura, antes.largura)
  await pagina.close()
})

// ---------- Quantidade de linhas a inserir (spec linhas-da-tabela) ----------

const ACIMA = 'Inserir linha acima'
const ABAIXO = 'Inserir linha abaixo'
// Linhas da primeira tabela: de cada célula, a coluna, o texto, os atributos de célula e o estilo do 1º parágrafo.
const linhasDaTabela = pagina => pagina.evaluate(() => {
  const e = window.infraEditor.editor
  const utils = e.plugins.get('TableUtils')
  return [...window.primeiraTabela().getChildren()].filter(l => l.is('element', 'tableRow')).map(l => [...l.getChildren()].map(c => ({
    coluna: utils.getCellLocation(c).column,
    texto: [...e.model.createRangeIn(c)].map(v => v.item.is('$textProxy') ? v.item.data : '').join(''),
    atributos: Object.fromEntries([...c.getAttributes()].filter(([k]) => k.startsWith('tableCell'))),
    estilo: c.getChild(0).getAttribute('estilo') || null
  })))
})
const textosDasLinhas = linhas => linhas.map(l => l.map(c => c.texto).join('|'))
const semTexto = linha => linha.map(({ coluna, atributos, estilo }) => ({ coluna, atributos, estilo }))
const vazia = linha => linha.every(c => c.texto === '')
// Cor de fundo e borda na linha toda, uma cor por célula (para se ver de qual coluna veio a cópia): nenhuma célula
// da tabela salva tem atributo de célula.
const colorir = (pagina, linha, tom) => pagina.evaluate(([i, t]) => {
  const linhaDaTabela = window.primeiraTabela().getChild(i)
  window.infraEditor.editor.model.change(w => [...linhaDaTabela.getChildren()].forEach((celula, c) => {
    w.setAttribute('tableCellBackgroundColor', `#${t}${c}0`, celula)
    w.setAttribute('tableCellBorderColor', '#cc0000', celula)
  }))
}, [linha, tom])

const botaoDaBarra = pagina => pagina.locator('.ck-balloon-panel_visible .ck-toolbar .ck-dropdown > button', { hasText: 'Linha' })
const painelDaLinha = pagina => pagina.locator('.ck-balloon-panel_visible .ck-dropdown__panel-visible')
const opcao = (pagina, nome) => painelDaLinha(pagina).locator('li', { has: pagina.locator('button', { hasText: nome }) })
const campo = (pagina, nome) => opcao(pagina, nome).locator('input')
const aviso = (pagina, nome) => opcao(pagina, nome).locator('[data-extensao-ifto="aviso-linhas"]')
async function abrirMenuLinha (pagina) {
  await botaoDaBarra(pagina).click()
  await painelDaLinha(pagina).locator('button', { hasText: ABAIXO }).waitFor()
}
const menuAberto = pagina => painelDaLinha(pagina).count()
const focoNoTexto = pagina => pagina.evaluate(() => Boolean(document.activeElement.closest('.ck-editor__editable')))
const ctrlZ = pagina => pagina.keyboard.press('Control+z')
// Abre o editor da Solicitação com o cursor na linha pedida e o campo já pronto.
async function abrirNaLinha (linha, opcoes = {}) {
  await configurar(r, { quantidadeDeLinhas: true, ...opcoes })
  const pagina = await abrirEditor(r, SOLICITACAO)
  // O editor do SEI devolve o foco ao texto 500 ms depois de montar (fecharia o menu aberto antes disso).
  await pagina.waitForTimeout(1000)
  await esperarEspacamento(pagina)
  const antes = await linhasDaTabela(pagina)
  assert.ok(antes.length >= 4, 'a tabela salva tem poucas linhas: ' + antes.length)
  // A extensão prepara o menu pouco depois de o editor abrir.
  if (opcoes.quantidadeDeLinhas !== false) await esperar(pagina, () => pagina.evaluate(() => Boolean((window.infraEditor.editor.__extensaoIftoTabelas || {}).linhas)))
  for (let vez = 0; vez < 5 && !await botaoDaBarra(pagina).isVisible(); vez++) {
    await cursorNaTabela(pagina, linha)
    await esperar(pagina, () => botaoDaBarra(pagina).isVisible(), 20)
  }
  await abrirMenuLinha(pagina)
  if (opcoes.quantidadeDeLinhas !== false) await esperar(pagina, () => campo(pagina, ABAIXO).count())
  return { pagina, antes }
}
// Insere pelo campo (quantidade null: sem mexer nele) e devolve as linhas.
async function inserir (pagina, nome, quantidade = null) {
  if (!await menuAberto(pagina)) await abrirMenuLinha(pagina)
  if (quantidade !== null) await campo(pagina, nome).fill(quantidade)
  await opcao(pagina, nome).locator('button').click()
  return linhasDaTabela(pagina)
}

test('T860 – Linhas na tabela: 5 abaixo e 3 acima no lugar certo, um Ctrl+Z para cada; sem mexer no campo, 1; duas linhas selecionadas', { skip: faltam(SOLICITACAO, PASTA_EDITOR) }, async () => {
  const { pagina, antes } = await abrirNaLinha(1)
  const originais = textosDasLinhas(antes)
  const em = (posicao, n) => [...originais.slice(0, posicao), ...Array(n).fill(antes[1].map(() => '').join('|')), ...originais.slice(posicao)]
  for (const [nome, quantidade, posicao, n] of [[ABAIXO, '5', 2, 5], [ACIMA, '3', 1, 3], [ABAIXO, null, 2, 1], [ACIMA, null, 1, 1]]) {
    const depois = await inserir(pagina, nome, quantidade)
    assert.deepEqual(textosDasLinhas(depois), em(posicao, n), comConsola(r, `${nome} ${quantidade}`))
    assert.equal(await menuAberto(pagina), 0, 'o menu continuou aberto')
    assert.ok(await focoNoTexto(pagina), 'o foco não voltou ao texto')
    await ctrlZ(pagina)
    assert.deepEqual(textosDasLinhas(await linhasDaTabela(pagina)), originais, 'um Ctrl+Z não tirou as linhas')
    await cursorNaTabela(pagina, 1)
  }
  for (const [nome, posicao] of [[ACIMA, 1], [ABAIXO, 3]]) {
    await cursorNaTabela(pagina, 1, 2)
    const depois = textosDasLinhas(await inserir(pagina, nome, '2'))
    assert.equal(depois.length, originais.length + 2, comConsola(r, depois))
    assert.deepEqual([...depois.slice(0, posicao), ...depois.slice(posicao + 2)], originais, comConsola(r, depois))
    await ctrlZ(pagina)
  }
  assert.ok(r.consola.some(t => /tabelas: 5 linha\(s\) inserida\(s\) abaixo/.test(t)), comConsola(r, 'sem a linha no console'))
  await pagina.close()
})

test('T861 – Linhas na tabela: as de baixo saem com o mesmo estilo e a mesma formatação de célula do comando do SEI', { skip: faltam(SOLICITACAO, PASTA_EDITOR) }, async () => {
  const { pagina } = await abrirNaLinha(1)
  await pagina.keyboard.press('Escape')
  await colorir(pagina, 1, 'a')
  await cursorNaTabela(pagina, 1)
  await pagina.evaluate(() => window.infraEditor.editor.execute('insertTableRowBelow'))
  const doSei = semTexto((await linhasDaTabela(pagina))[2])
  assert.equal(doSei[0].atributos.tableCellBackgroundColor, '#a00', JSON.stringify(doSei))
  await desfazer(pagina)
  await cursorNaTabela(pagina, 1)
  const depois = await inserir(pagina, ABAIXO, '3')
  for (const linha of depois.slice(2, 5)) assert.deepEqual(semTexto(linha), doSei, comConsola(r, linha))
  await pagina.close()
})

test('T862 – Linhas na tabela: campo dentro do menu; com o cursor nele a barra continua aberta e a célula escolhida; setas não fecham; Enter insere', { skip: faltam(SOLICITACAO, PASTA_EDITOR) }, async () => {
  const { pagina, antes } = await abrirNaLinha(1)
  const painel = await painelDaLinha(pagina).boundingBox()
  for (const nome of [ACIMA, ABAIXO]) {
    const caixa = await campo(pagina, nome).boundingBox()
    const botao = await opcao(pagina, nome).locator('button').boundingBox()
    assert.ok(caixa.x >= botao.x + botao.width - 1 && caixa.x + caixa.width <= painel.x + painel.width + 1 && caixa.width < 60, 'campo fora do lugar: ' + JSON.stringify({ caixa, botao, painel }))
    assert.equal(await campo(pagina, nome).inputValue(), '1')
    assert.equal(await campo(pagina, nome).getAttribute('title'), 'Quantidade de linhas (1 a 50)')
    assert.equal(await campo(pagina, nome).getAttribute('inputmode'), 'numeric')
  }
  await campo(pagina, ABAIXO).click()
  assert.deepEqual(await campo(pagina, ABAIXO).evaluate(c => [c.selectionStart, c.selectionEnd, document.activeElement === c]), [0, 1, true], 'o clique não selecionou o número')
  for (const tecla of ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Space']) await pagina.keyboard.press(tecla)
  await pagina.waitForTimeout(300)
  assert.equal(await menuAberto(pagina), 1, 'o menu fechou com o cursor no campo')
  assert.ok(await botaoDaBarra(pagina).isVisible(), 'a barra da tabela fechou')
  assert.equal(await campo(pagina, ABAIXO).evaluate(c => document.activeElement === c), true, 'o foco saiu do campo')
  assert.equal(await pagina.evaluate(() => window.infraEditor.editor.model.document.selection.getFirstPosition().findAncestor('tableRow').index), 1, 'a célula escolhida mudou')
  assert.deepEqual(await linhasDaTabela(pagina), antes, 'clicar no campo inseriu linha')
  await campo(pagina, ABAIXO).fill('4')
  await campo(pagina, ABAIXO).press('Enter')
  assert.equal((await linhasDaTabela(pagina)).length, antes.length + 4, comConsola(r, 'Enter não inseriu'))
  assert.equal(await menuAberto(pagina), 0)
  assert.ok(await focoNoTexto(pagina))
  await pagina.close()
})

test('T863 – Linhas na tabela: só dígitos; vazio vale 1; 0 e 51 não inserem e avisam abaixo da opção; o menu reaberto mostra 1', { skip: faltam(SOLICITACAO, PASTA_EDITOR) }, async () => {
  const { pagina, antes } = await abrirNaLinha(1)
  await campo(pagina, ACIMA).click()
  await pagina.keyboard.type('a-1,.b2 e')
  assert.equal(await campo(pagina, ACIMA).inputValue(), '12')
  for (const valor of ['0', '51']) {
    const depois = await inserir(pagina, ABAIXO, valor)
    assert.deepEqual(depois, antes, 'inseriu com ' + valor)
    assert.equal(await menuAberto(pagina), 1, 'o menu fechou')
    assert.equal(await aviso(pagina, ABAIXO).textContent(), 'Use de 1 a 50.')
    assert.ok(await aviso(pagina, ABAIXO).isVisible())
    assert.ok(!await aviso(pagina, ACIMA).isVisible())
    const texto = await aviso(pagina, ABAIXO).boundingBox()
    const botao = await opcao(pagina, ABAIXO).locator('button').boundingBox()
    assert.ok(texto.y >= botao.y + botao.height - 1, 'o aviso não ficou abaixo da opção: ' + JSON.stringify({ texto, botao }))
    await campo(pagina, ABAIXO).fill('2')
    assert.ok(!await aviso(pagina, ABAIXO).isVisible(), 'o aviso não sumiu ao escrever')
  }
  await campo(pagina, ABAIXO).fill('0')
  await campo(pagina, ABAIXO).press('Enter')
  assert.ok(await aviso(pagina, ABAIXO).isVisible())
  await botaoDaBarra(pagina).click()
  await abrirMenuLinha(pagina)
  assert.equal(await campo(pagina, ABAIXO).inputValue(), '1')
  assert.equal(await campo(pagina, ACIMA).inputValue(), '1')
  assert.ok(!await aviso(pagina, ABAIXO).isVisible())
  assert.equal((await inserir(pagina, ABAIXO, '')).length, antes.length + 1, 'campo vazio não inseriu 1')
  await pagina.close()
})

test('T864 – Linhas na tabela: opção desativada pelo SEI desativa o campo dela; a outra continua', { skip: faltam(SOLICITACAO, PASTA_EDITOR) }, async () => {
  const { pagina } = await abrirNaLinha(1)
  await pagina.evaluate(() => window.infraEditor.editor.commands.get('insertTableRowBelow').forceDisabled('teste'))
  await pagina.waitForTimeout(200)
  assert.ok(await campo(pagina, ABAIXO).isDisabled(), 'o campo de "abaixo" continua ligado')
  assert.ok(await campo(pagina, ACIMA).isEnabled())
  await pagina.close()
})

test('T865 – Linhas na tabela: opção desligada não põe campo; ligada sozinha (sem as outras opções de tabela) põe', { skip: faltam(SOLICITACAO, PASTA_EDITOR) }, async () => {
  let { pagina, antes } = await abrirNaLinha(1, { quantidadeDeLinhas: false })
  await pagina.waitForTimeout(1500)
  assert.equal(await painelDaLinha(pagina).locator('input').count(), 0)
  await opcao(pagina, ABAIXO).locator('button').click()
  assert.equal((await linhasDaTabela(pagina)).length, antes.length + 1)
  await pagina.close()
  ;({ pagina } = await abrirNaLinha(1, { moverTabelas: false, margensTabela: false }))
  assert.equal(await campo(pagina, ABAIXO).count(), 1, comConsola(r, 'sem o campo'))
  await pagina.close()
  await configurar(r, { quantidadeDeLinhas: true, moverTabelas: true, margensTabela: true })
  // A caixa da página de configurações: marcada de início e gravada ao desmarcar.
  const opcoes = await r.contexto.newPage()
  await opcoes.goto(`chrome-extension://${r.extensaoId}/configuracoes/index.html`)
  const caixa = opcoes.locator('#quantidadeDeLinhas')
  await esperar(opcoes, () => caixa.isChecked())
  assert.ok(await caixa.isChecked())
  await caixa.evaluate(c => c.click())
  const gravada = () => r.fundo.evaluate(async () => (await chrome.storage.local.get('configuracoes')).configuracoes.quantidadeDeLinhas)
  await esperar(opcoes, async () => await gravada() === false)
  assert.equal(await gravada(), false, 'desmarcar não gravou')
  await opcoes.close()
  await configurar(r, { quantidadeDeLinhas: true })
})

// Formatação que cobre cada coluna da linha (a célula mesclada vale para todas as colunas e linhas que ocupa).
const formatacao = (pagina, linha) => pagina.evaluate(i => {
  const utils = window.infraEditor.editor.plugins.get('TableUtils')
  return Object.fromEntries([...utils.createTableWalker(window.primeiraTabela(), { row: i, includeAllSlots: true })].map(({ column, cell }) => [column, {
    atributos: Object.fromEntries([...cell.getAttributes()].filter(([k]) => k.startsWith('tableCell')).sort()),
    estilo: cell.getChild(0).getAttribute('estilo') || null
  }]))
}, linha)
// Cada célula da linha nova tem a formatação que cobre a coluna dela na linha de origem.
async function conferirCopia (pagina, novas, origem) {
  const daOrigem = await formatacao(pagina, origem)
  const linhas = await linhasDaTabela(pagina)
  for (const i of novas) {
    assert.ok(vazia(linhas[i]), `a linha ${i} não é nova`)
    for (const { coluna, atributos, estilo } of linhas[i]) assert.deepEqual({ atributos, estilo }, daOrigem[coluna], comConsola(r, `linha ${i}, coluna ${coluna}`))
  }
}
// Põe o cursor na linha pedida (depois de colorir, o menu é fechado e o cursor posto novamente).
async function irParaLinha (pagina, linha, ate = null) {
  if (await menuAberto(pagina)) await botaoDaBarra(pagina).click()
  await cursorNaTabela(pagina, linha, ate)
}

test('T866 – Linhas na tabela: "acima" e "abaixo" copiam o estilo e a formatação da linha do cursor, com 1 e com 3 linhas e com duas linhas selecionadas', { skip: faltam(SOLICITACAO, PASTA_EDITOR) }, async () => {
  const { pagina } = await abrirNaLinha(1)
  await irParaLinha(pagina, 1)
  await colorir(pagina, 1, 'a')
  await colorir(pagina, 2, 'b')
  const n = (await linhasDaTabela(pagina)).length
  for (const [nome, quantidade, novas, origem] of [[ACIMA, '1', [1], 2], [ACIMA, '3', [1, 2, 3], 4], [ABAIXO, '1', [2], 1], [ABAIXO, '3', [2, 3, 4], 1]]) {
    await irParaLinha(pagina, 1)
    await inserir(pagina, nome, quantidade)
    assert.equal((await linhasDaTabela(pagina)).length, n + novas.length)
    await conferirCopia(pagina, novas, origem)
    await ctrlZ(pagina)
    assert.equal((await linhasDaTabela(pagina)).length, n, 'um Ctrl+Z não desfez')
  }
  for (const [nome, novas, origem] of [[ACIMA, [1, 2], 3], [ABAIXO, [3, 4], 2]]) {
    await irParaLinha(pagina, 1, 2)
    await inserir(pagina, nome, '2')
    await conferirCopia(pagina, novas, origem)
    await ctrlZ(pagina)
  }
  await pagina.close()
})

test('T867 – Linhas na tabela: com células mescladas, cada célula nova copia a formatação da sua coluna', { skip: faltam(SOLICITACAO, PASTA_EDITOR) }, async () => {
  const { pagina } = await abrirNaLinha(1)
  await irParaLinha(pagina, 1)
  // Célula mesclada em duas linhas (1 e 2, primeira coluna); a última linha salva já tem uma em 5 colunas.
  await pagina.evaluate(() => window.infraEditor.editor.execute('mergeTableCellDown'))
  const n = (await linhasDaTabela(pagina)).length
  assert.ok((await linhasDaTabela(pagina))[2].length < (await linhasDaTabela(pagina))[1].length, 'não mesclou as linhas')
  await colorir(pagina, 1, 'a')
  await colorir(pagina, 2, 'b')
  await colorir(pagina, n - 1, 'c')
  for (const [linha, nome, novas, origem] of [[2, ABAIXO, [3, 4], 2], [n - 1, ABAIXO, [n, n + 1], n - 1], [n - 1, ACIMA, [n - 1, n], n + 1]]) {
    await irParaLinha(pagina, linha)
    // Na linha 2 a célula mesclada começa acima: o cursor fica na segunda coluna.
    await inserir(pagina, nome, '2')
    await conferirCopia(pagina, novas, origem)
    await ctrlZ(pagina)
  }
  await pagina.close()
})

test('T868 – Linhas na tabela: opção desligada, "acima" continua como no SEI (sem copiar a formatação)', { skip: faltam(SOLICITACAO, PASTA_EDITOR) }, async () => {
  const { pagina } = await abrirNaLinha(1, { quantidadeDeLinhas: false })
  await irParaLinha(pagina, 1)
  await colorir(pagina, 1, 'a')
  await irParaLinha(pagina, 1)
  await abrirMenuLinha(pagina)
  const depois = await inserir(pagina, ACIMA)
  assert.ok(depois[1].every(c => !c.atributos.tableCellBackgroundColor), JSON.stringify(depois[1]))
  await pagina.close()
  await configurar(r, { quantidadeDeLinhas: true })
})
