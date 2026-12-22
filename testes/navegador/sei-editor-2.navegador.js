// Testes do navegador (peças em sei-editor-2-comum.js; divididos para rodar em paralelo).
/* global infraEditor */
const { test, before, after } = require('node:test')
const assert = require('node:assert')
const { usarNavegador, DESPACHO, ID_DESPACHO, guardadoNoSei, abrirEditor, avisos, janelaAvisos, clicarAviso, clicarNaJanela, conteudo, textoTodo, seiSalvaEditor, listaDeEstilos, DESPACHO_T266, clicarSalvar, abrirNavegador, configurar, faltam, comConsola, esperar, hoje, cicloDeCorrigir, exigirCiclo } = require('./sei-editor-2-comum.js')
let r
before(async () => { r = await abrirNavegador(); usarNavegador(r) })
after(async () => { if (r) await r.fechar() })

// ---------- Avisos do documento ----------

test('T654 – itálico de "Campus": Colocar, Desfazer e Refazer; o texto do editor confere a cada passo', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'conferir-italico'), 40)
    exigirCiclo(await cicloDeCorrigir(p, 'conferir-italico'), await avisos(p))
  } finally { await p.close() }
})

test('T247 T269 T270 – itálico de "Campus", janela de avisos vira ícone com número e o × do ícone', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'conferir-italico'), 40)
    const lista = await avisos(p)
    const italico = lista.find(a => a.nome === 'conferir-italico')
    assert.ok(italico && /sem itálico em 1 lugar/.test(italico.texto), comConsola(r, lista))
    // T247: o botão põe itálico em todos; Ctrl+Z (desfazer do editor) volta.
    await clicarAviso(p, 'conferir-italico', 'Colocar')
    await esperar(p, async () => /<i>Campus<\/i>|<em>Campus/.test(await textoTodo(p)), 30)
    assert.ok(/<i>Campus<\/i>|<em>Campus/.test(await textoTodo(p)), comConsola(r, await avisos(p)))
    await p.evaluate(() => infraEditor.editor.execute('undo'))
    assert.ok(!/<i>Campus<\/i>|<em>Campus/.test(await textoTodo(p)), 'Ctrl+Z não desfez o itálico')
    // T269: o × da janela a fecha e fica o ícone com o número do que há a corrigir; o clique no ícone abre a janela.
    const abertos = (await avisos(p)).length
    await clicarNaJanela(p, '.topo .fechar')
    let j = await janelaAvisos(p)
    assert.ok(j && !j.caixa && j.icone && Number(j.numero) > 0 && Number(j.numero) <= abertos, comConsola(r, j))
    await clicarNaJanela(p, '.icone .abrir')
    j = await janelaAvisos(p)
    assert.ok(j.caixa && !j.icone, comConsola(r, j))
    // T269: fechar um aviso só mostra "Mostrar 1 fechado"; o clique traz de volta.
    await p.evaluate(() => document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelector('.aviso-item .botoes-item .fechar').click())
    const reabrir = await p.evaluate(() => document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelector('.reabrir').textContent)
    assert.strictEqual(reabrir, 'Mostrar 1 fechado')
    await clicarNaJanela(p, '.reabrir')
    assert.ok((await avisos(p)).every(a => !a.fechado))
    // T270: o × do ícone tira o ícone sem abrir a janela.
    await clicarNaJanela(p, '.topo .fechar')
    await clicarNaJanela(p, '.icone .fechar')
    j = await janelaAvisos(p)
    assert.ok(j && !j.visivel && !j.caixa, comConsola(r, j))
  } finally { await p.close() }
})

test('T270 – ícone sem número quando só há o aviso do espaço ("Desfazer")', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'espacamento'), 40)
    // Fecha cada aviso que pede correção; fica só o do espaço (informação com "Desfazer").
    await p.evaluate(() => { for (const i of document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelectorAll('.aviso-item')) if (i.dataset.nome !== 'espacamento') i.remove() })
    await clicarNaJanela(p, '.topo .fechar')
    const j = await janelaAvisos(p)
    assert.ok(j.icone && j.numero === '', comConsola(r, j))
    await clicarNaJanela(p, '.icone .abrir')
    const lista = await avisos(p)
    assert.ok(lista.some(a => a.nome === 'espacamento' && a.botoes.some(b => /^Desfazer/.test(b))), comConsola(r, lista))
  } finally { await p.close() }
})

test('T184 T222 T250 – espaço automático entre as partes e linhas em branco perto de quem assina só com o clique', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'espacamento') && (await avisos(p)).some(a => a.nome === 'linhas-em-branco'), 40)
    const lista = await avisos(p)
    const espaco = lista.find(a => a.nome === 'espacamento')
    // T184/T222: espaço depois do timbre (antes do número), depois do Assunto (antes do destinatário) e em volta da assinatura.
    assert.ok(espaco && /DESPACHO Nº/.test(espaco.texto) && /Ao Senhor/.test(espaco.texto) && /NOME DO SERVIDOR/.test(espaco.texto), comConsola(r, lista))
    const bloco = await textoTodo(p)
    assert.ok(/extensao-ifto: espacamento/.test(bloco), 'bloco do espaço não está no editor')
    // T250: os dois lugares aparecem no aviso e nada muda antes do clique.
    const linhas = lista.find(a => a.nome === 'linhas-em-branco')
    assert.ok(/NOME DO SERVIDOR/.test(linhas.texto) && /Cargo\/função/.test(linhas.texto), comConsola(r, linhas))
    const antes = (await textoTodo(p)).match(/<p[^>]*>&nbsp;<\/p>/g)?.length || 0
    await clicarAviso(p, 'linhas-em-branco', 'Adicionar')
    await esperar(p, async () => /adicionada/.test((await avisos(p)).find(a => a.nome === 'linhas-em-branco').texto), 40)
    const depois = (await textoTodo(p)).match(/<p[^>]*>&nbsp;<\/p>/g)?.length || 0
    assert.strictEqual(depois, antes + 2, comConsola(r, await avisos(p)))
    // v0.57.1: "Desfazer" tira as linhas e "Refazer" põe de volta.
    const linhasVazias = async () => (await textoTodo(p)).match(/<p[^>]*>&nbsp;<\/p>/g)?.length || 0
    await clicarAviso(p, 'linhas-em-branco', 'Desfazer')
    await esperar(p, async () => (await linhasVazias()) === antes, 40)
    await clicarAviso(p, 'linhas-em-branco', 'Refazer')
    await esperar(p, async () => (await linhasVazias()) === antes + 2, 40)
    assert.strictEqual(r.pedidos.filter(x => x.metodo === 'POST').length, 0, 'algo foi enviado ao SEI')
  } finally { await p.close() }
})

test('T228 – "Corrigir data" troca só a data do fim pela de hoje', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'data-documento'), 40)
    const aviso = (await avisos(p)).find(a => a.nome === 'data-documento')
    assert.ok(aviso && /19 de novembro de 2026/.test(aviso.texto), comConsola(r, await avisos(p)))
    const antes = await textoTodo(p)
    await clicarAviso(p, 'data-documento', 'Corrigir')
    const [d, m, a] = hoje().split('/')
    const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
    const nova = `${d} de ${meses[m - 1]} de ${a}`
    await esperar(p, async () => /Data corrigida|Não consegui/.test((await avisos(p)).find(a => a.nome === 'data-documento').texto), 40)
    const fim = (await avisos(p)).find(a => a.nome === 'data-documento')
    const depois = await textoTodo(p)
    assert.ok(depois.includes('Palmas, ' + nova), comConsola(r, fim.texto))
    // Só a data do fim muda: o resto do texto continua igual (sem contar as marcas internas data-c do SEI).
    const limpo = t => t.replace(/ data-c="\d+"/g, '')
    assert.ok(limpo(depois.replace(nova, '19 de novembro de 2026')) === limpo(antes), 'outro trecho do texto mudou')
  } finally { await p.close() }
})

test('T179 T180 T189 T205 – estilos de outros tipos com ★ só no texto principal; negrito e fundo cinza na lista', { skip: faltam(DESPACHO) }, async () => {
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    let lista = null
    await esperar(p, async () => { lista = await listaDeEstilos(p, 'Corpo'); return lista && lista.itens.some(i => i.nome.startsWith('★')) }, 15)
    const nomes = lista.itens.map(i => i.nome)
    const extras = nomes.filter(n => n.startsWith('★ '))
    const primeiro = nomes.findIndex(n => n.startsWith('★ '))
    // T179: depois dos estilos do Despacho, os outros com ★, em ordem alfabética, sem repetir, e a nota no fim.
    assert.ok(extras.length > 5 && nomes.slice(primeiro).every(n => n.startsWith('★ ')), comConsola(r, nomes))
    assert.deepStrictEqual(extras, [...extras].sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })))
    assert.strictEqual(new Set(nomes.map(n => n.replace('★ ', ''))).size, nomes.length, 'nome repetido')
    assert.ok(/^Estilos com ★ vêm da extensão/.test(lista.nota), lista.nota)
    // T189/T205: negrito e fundo cinza como no SEI.
    const item = nome => lista.itens.find(i => i.nome === '★ ' + nome)
    const CINZA = 'rgb(230, 230, 230)'
    for (const n of ['Item_nivel_1_Edital_titulo', 'Item_Nivel1', 'Texto_Fundo_Cinza_Negrito']) assert.ok(item(n) && item(n).fundo === CINZA && item(n).negrito, comConsola(r, item(n)))
    assert.ok(item('IFTO_Centralizado_Negrito_Maiusculo').negrito)
    // T179: escolher um estilo com ★ formata o parágrafo.
    await p.evaluate(() => { const b = [...document.querySelectorAll('.ck-dropdown__panel .ck-list__item button')].find(x => x.textContent.trim() === '★ Item_nivel_2_Edital'); b.click() })
    await esperar(p, async () => /class="Item_nivel_2_Edital"/.test((await conteudo(p)).txaEditor_839 || ''), 20)
    assert.ok(/class="Item_nivel_2_Edital"/.test((await conteudo(p)).txaEditor_839 || ''), 'o estilo não foi aplicado')
    // T180: no cabeçalho, só os estilos do próprio SEI.
    const cabecalho = await listaDeEstilos(p, 'Cabeçalho')
    assert.ok(cabecalho && cabecalho.itens.length && !cabecalho.itens.some(i => i.nome.startsWith('★')), comConsola(r, cabecalho && cabecalho.itens.map(i => i.nome)))
  } finally { await p.close() }
})

test('T266 – linhas antes e depois de quem assina: salvas, e o aviso não volta', { skip: faltam(DESPACHO_T266) }, async () => {
  await configurar(r, { salvamentoAutomatico: false })
  await seiSalvaEditor()
  r.seiGuarda = true
  let p = await abrirEditor(DESPACHO_T266, '3678216')
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'linhas-em-branco'), 40)
    const vazias = async () => ((await textoTodo(p)).match(/<p[^>]*>&nbsp;<\/p>/g) || []).length
    const antes = await vazias()
    const faltavam = ((await avisos(p)).find(a => a.nome === 'linhas-em-branco').texto.match(/Entre "|Antes de "/g) || []).length
    await clicarAviso(p, 'linhas-em-branco', 'Adicionar')
    await esperar(p, async () => /adicionada|já estão/.test((await avisos(p)).find(a => a.nome === 'linhas-em-branco').texto), 40)
    assert.strictEqual(await vazias(), antes + faltavam, comConsola(r, await avisos(p)))
    await clicarSalvar(p)
  } finally { await p.close() }
  p = await abrirEditor(DESPACHO_T266, '3678216')
  try {
    await p.waitForTimeout(2500)
    const lista = await avisos(p)
    assert.ok(!lista.some(a => a.nome === 'linhas-em-branco'), comConsola(r, lista.map(a => a.nome)))
  } finally { await p.close(); r.seiGuarda = false; guardadoNoSei.clear() }
})
