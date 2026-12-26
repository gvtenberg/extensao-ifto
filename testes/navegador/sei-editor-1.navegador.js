// Spec testes-no-navegador (etapa 4, parte 1): editor do SEI 5 (CKEditor 5) com a extensão: janela única de avisos,
// data do documento, espaço entre as partes, MINUTA do edital. Nada é salvo no SEI (o teste lê o texto que o editor
// salvaria). Peças em sei-editor-1-comum.js; dividido em 1, 1a e 1b para rodar em paralelo.
/* global innerHeight, innerWidth */
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, configurar, faltam, comConsola, hoje } = require('./ajudantes.js')
const { usarNavegador, prepararEditor, antesDeCada, DESPACHO, PASTA_EDITOR, abrirEditor, avisos, esperarAviso, secoes, clicarAviso, secoesParadas, desfazer, semTags, semNumeros, mudadas, MINUTA } = require('./sei-editor-1-comum.js')

let r
test.before(async () => {
  r = await abrirNavegador()
  usarNavegador(r)
  await prepararEditor(r)
})
test.after(async () => { if (r) await r.fechar() })
test.beforeEach(antesDeCada)

const PORTARIA = 'paginas-sei/SEI_IFTO - 3390422 - Portaria de Pessoal.html' // Portaria de 18/11/2026
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const [DIA, MES, ANO] = hoje().split('/').map(Number)
// v0.43.0: o dia com dois dígitos, como o SEI escreve ("05 de dezembro"); dia 1 é "1º".
const diaEscrito = dia => dia === 1 ? '1º' : String(dia).padStart(2, '0')
const HOJE_ESCRITO = `${diaEscrito(DIA)} de ${MESES[MES - 1]} de ${ANO}`
const DATA_HOJE = `Palmas, ${HOJE_ESCRITO}.`

// ---------- Janela de avisos, espaço entre as partes, data ----------

test('T149 – T162 – Despacho: avisos juntos numa janela no canto de baixo à direita, cada um com botão e ×, arrastável e parada ao rolar; espaço entre as partes listado e posto no texto', { skip: faltam(DESPACHO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, DESPACHO)
  const espaco = await esperarAviso(pagina, 'espacamento')
  assert.ok(espaco, comConsola(r, await avisos(pagina)))
  await esperarAviso(pagina, 'data-documento')
  const lista = await avisos(pagina)
  assert.equal(await pagina.locator('[data-extensao-ifto="avisos"]').count(), 1, 'mais de uma janela de avisos')
  assert.ok(lista.length >= 3 && lista.every(a => a.fechar && a.botoes.length), comConsola(r, lista))
  // T162: linha de espaço depois do timbre, do número, da data e do Processo, e antes de quem assina.
  for (const parte of ['DESPACHO Nº 67/2026', 'Palmas, 12 de novembro de 2026.', 'Processo nº: 23236.018761/2026-05', 'Ao Senhor Procurador']) assert.ok(espaco.texto.includes(parte), 'falta no aviso: ' + parte + ' | ' + espaco.texto)
  const texto = await secoes(pagina)
  assert.ok(Object.values(texto).some(h => h.includes('extensao-ifto: espacamento')), 'o espaço não foi posto no texto do editor')

  const caixa = () => pagina.evaluate(() => { const c = document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelector('.caixa').getBoundingClientRect(); return { x: c.left, y: c.top, direita: innerWidth - c.right, baixo: innerHeight - c.bottom } })
  const antes = await caixa()
  assert.ok(antes.direita < 60 && antes.baixo < 60, 'a janela não está no canto de baixo à direita: ' + JSON.stringify(antes))
  const topo = await pagina.evaluate(() => { const t = document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelector('.topo').getBoundingClientRect(); return { x: t.left + 40, y: t.top + t.height / 2 } })
  await pagina.mouse.move(topo.x, topo.y)
  await pagina.mouse.down()
  await pagina.mouse.move(topo.x - 300, topo.y - 200, { steps: 5 })
  await pagina.mouse.up()
  const movida = await caixa()
  assert.ok(Math.abs(movida.x - (antes.x - 300)) < 5 && Math.abs(movida.y - (antes.y - 200)) < 5, 'a janela não foi para onde foi arrastada: ' + JSON.stringify({ antes, movida }))
  await pagina.mouse.wheel(0, 800)
  await pagina.evaluate(() => { for (const e of document.querySelectorAll('*')) if (e.scrollHeight > e.clientHeight + 50) e.scrollTop += 600 })
  await pagina.waitForTimeout(300)
  assert.deepEqual(await caixa(), movida, 'a janela andou ao rolar a página')
  await pagina.close()
})

test('T165 – Desfazer o espaço entre as partes: some do texto; ao abrir de novo, volta com "Desfazer"', { skip: faltam(DESPACHO, PASTA_EDITOR) }, async () => {
  let pagina = await abrirEditor(r, DESPACHO)
  assert.ok(await esperarAviso(pagina, 'espacamento'), comConsola(r, await avisos(pagina)))
  await clicarAviso(pagina, 'espacamento')
  const feito = await esperarAviso(pagina, 'espacamento', a => a.resolvido || /desfeit|tirad|removid/i.test(a.texto))
  assert.ok(feito, comConsola(r, await avisos(pagina)))
  assert.ok(Object.values(await secoes(pagina)).every(h => !h.includes('extensao-ifto: espacamento')), 'o espaço continua no texto depois de Desfazer')
  await pagina.close()
  pagina = await abrirEditor(r, DESPACHO)
  const deNovo = await esperarAviso(pagina, 'espacamento')
  assert.ok(deNovo && deNovo.botoes.some(b => b.startsWith('Desfazer')), comConsola(r, await avisos(pagina)))
  await pagina.close()
})

test('T151 – Corrigir a data no editor: vira a de hoje, no padrão ("Palmas, 05 de dezembro de 2026."); Ctrl+Z desfaz', { skip: faltam(DESPACHO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, DESPACHO)
  const aviso = await esperarAviso(pagina, 'data-documento')
  assert.ok(aviso && /mês ou o ano está errado/.test(aviso.texto) && aviso.botoes[0].startsWith('Corrigir data para'), comConsola(r, await avisos(pagina)))
  const antes = await secoesParadas(pagina)
  await clicarAviso(pagina, 'data-documento')
  assert.ok(await esperarAviso(pagina, 'data-documento', a => a.resolvido), comConsola(r, await avisos(pagina)))
  const depois = await secoes(pagina)
  const trocadas = mudadas(antes, depois)
  assert.equal(trocadas.length, 1, 'mudou mais de uma parte do documento: ' + trocadas)
  assert.ok(semTags(depois[trocadas[0]]).includes(DATA_HOJE), 'data nova: ' + semTags(depois[trocadas[0]]))
  assert.equal(semNumeros(depois[trocadas[0]]).replace(DATA_HOJE, 'Palmas, 12 de novembro de 2026.'), semNumeros(antes[trocadas[0]]), 'mudou mais que a data')
  await desfazer(pagina)
  assert.equal(semNumeros((await secoes(pagina))[trocadas[0]]), semNumeros(antes[trocadas[0]]), 'Ctrl+Z não desfez a data')
  await pagina.close()
})

// T152 não citado: desde a v0.43.0 o zero na frente do dia vale (o "E:" do teste pede o dia sem o zero).
test('Data sem o ponto final, dia com zero: o aviso pede o ponto; corrigir mantém o dia', { skip: faltam(DESPACHO, PASTA_EDITOR) || ((DIA < 2 || DIA > 9) && 'só nos dias 2 a 9 do mês (o dia com zero na frente só existe até o 9; em outro dia a data escrita não é a de hoje e o aviso a troca)') }, async () => {
  const dia = DIA
  const errada = `Palmas, 0${dia} de ${MESES[MES - 1]} de ${ANO}`
  const pagina = await abrirEditor(r, DESPACHO, { trocar: t => t.replaceAll('Palmas, 12 de novembro de 2026.', Buffer.from(errada).toString('latin1')) })
  const aviso = await esperarAviso(pagina, 'data-documento')
  assert.ok(aviso && /ponto final/.test(aviso.texto), comConsola(r, await avisos(pagina)))
  await clicarAviso(pagina, 'data-documento')
  assert.ok(await esperarAviso(pagina, 'data-documento', a => a.resolvido), comConsola(r, await avisos(pagina)))
  const texto = Object.values(await secoes(pagina)).map(semTags).join(' ')
  assert.ok(texto.includes(errada + '.'), 'data corrigida: ' + (texto.match(/Palmas, [^.]*\.?/) || [])[0])
  await pagina.close()
})

test('T157 – T167 – "Data do documento" desligada: sem aviso nem botão "Corrigir data"; ligada de novo, o aviso volta', { skip: faltam(DESPACHO, PASTA_EDITOR) }, async () => {
  await configurar(r, { conferirData: false })
  let pagina = await abrirEditor(r, DESPACHO)
  assert.ok(await esperarAviso(pagina, 'espacamento'), comConsola(r, await avisos(pagina)))
  await pagina.waitForTimeout(1500)
  const lista = await avisos(pagina)
  assert.ok(!lista.some(a => a.nome === 'data-documento' || /Corrigir data/.test(a.botoes.join())), comConsola(r, lista))
  await pagina.close()
  await configurar(r, { conferirData: true })
  pagina = await abrirEditor(r, DESPACHO)
  assert.ok(await esperarAviso(pagina, 'data-documento'), comConsola(r, await avisos(pagina)))
  await pagina.close()
})

test('T115 – Portaria: "Corrigir data" muda só a data da linha "PORTARIA … de …"; o resto do texto fica igual', { skip: faltam(PORTARIA, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, PORTARIA)
  assert.ok(await esperarAviso(pagina, 'data-documento'), comConsola(r, await avisos(pagina)))
  const antes = await secoesParadas(pagina)
  await clicarAviso(pagina, 'data-documento')
  assert.ok(await esperarAviso(pagina, 'data-documento', a => a.resolvido), comConsola(r, await avisos(pagina)))
  const depois = await secoes(pagina)
  const trocadas = mudadas(antes, depois)
  assert.equal(trocadas.length, 1, 'mudou mais de uma parte: ' + trocadas)
  const novo = semTags(depois[trocadas[0]])
  assert.match(novo, new RegExp(`PORTARIA .* de ${HOJE_ESCRITO}`), novo)
  const velha = /de 18 de novembro de 2026/
  assert.equal(semNumeros(depois[trocadas[0]]).replace(`de ${HOJE_ESCRITO}`, 'de 18 de novembro de 2026'), semNumeros(antes[trocadas[0]]), 'mudou mais que a data da linha PORTARIA')
  assert.ok(!Object.values(depois).some(h => velha.test(h)), 'a data antiga ficou em algum lugar')
  await pagina.close()
})

// ---------- MINUTA do edital ----------

// Edital com as linhas "* MINUTA DE DOCUMENTO" e a marca d'água no fundo (bloco de estilo), feito da Minuta de Edital
// salva: o tipo do documento vem do título da janela; o texto das seções está no INFRA_EDITOR_CONFIG (aspas com \).
const TITULO_ITEM = String.raw`<p class=\"Item_nivel_1_Edital_titulo\"`
const LINHA_MARCA = String.raw`<p class=\"Texto_Justificado\"><style>.marca-teste:after{content:\"MINUTA\"}</style>&nbsp;* MINUTA DE DOCUMENTO&nbsp;</p>`
const LINHA_ROTULO = String.raw`<p class=\"Texto_Justificado\"><span>* MINUTA DE DOCUMENTO</span></p>`
const comMarca = (tipo = 'Edital Gabinete') => t => {
  const primeiro = t.indexOf(TITULO_ITEM)
  const segundo = t.indexOf(TITULO_ITEM, primeiro + 1)
  return (t.slice(0, primeiro) + LINHA_MARCA + t.slice(primeiro, segundo) + LINHA_ROTULO + t.slice(segundo))
    .replace(/(<title>SEI\/IFTO - 3384558 - )Minuta de Edital/, '$1' + tipo)
}

test('T110 – T112 – T117 – Edital com a marca MINUTA: "Remover marca MINUTA" tira todas as linhas "* MINUTA DE DOCUMENTO", sem linhas em branco; o resto fica igual; mostra onde ainda diz "minuta"', { skip: faltam(MINUTA, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, MINUTA, { trocar: comMarca() })
  const aviso = await esperarAviso(pagina, 'minuta-edital')
  assert.ok(aviso && aviso.botoes[0] === 'Remover marca MINUTA', comConsola(r, await avisos(pagina)))
  const antes = await secoesParadas(pagina)
  assert.equal((Object.values(antes).join().match(/MINUTA DE DOCUMENTO/g) || []).length, 2, 'a página de teste não tem as duas linhas da marca')
  await clicarAviso(pagina, 'minuta-edital')
  const feito = await esperarAviso(pagina, 'minuta-edital', a => a.resolvido)
  assert.ok(feito && /Marca MINUTA removida/.test(feito.texto), comConsola(r, await avisos(pagina)))
  // O título "minuta de EDITAL" continua: o aviso mostra onde corrigir à mão.
  assert.match(feito.texto, /minuta de EDITAL/i, feito.texto)
  const depois = await secoes(pagina)
  assert.ok(!/MINUTA DE DOCUMENTO|content:\s*"MINUTA"/.test(Object.values(depois).join()), 'sobrou a marca')
  for (const nome of mudadas(antes, depois)) {
    const limpo = antes[nome].replace(/<p\b[^>]*>(?:(?!<\/p>)[^])*MINUTA DE DOCUMENTO(?:(?!<\/p>)[^])*<\/p>/g, '')
    // Sem linha em branco no lugar das linhas tiradas.
    assert.equal((depois[nome].match(/<p\b/g) || []).length, (limpo.match(/<p\b/g) || []).length, 'ficou linha no lugar da marca em ' + nome)
    assert.equal(semTags(depois[nome]), semTags(limpo), 'mudou mais que a marca em ' + nome)
  }
  await pagina.close()
})

test('T111 – Botão "Remover marca MINUTA" só onde deve: não na Minuta de Edital, nem fora da Direção-geral com a opção "Automática"', { skip: faltam(MINUTA, PASTA_EDITOR) }, async () => {
  for (const [tipo, unidade] of [['Minuta de Edital', 'PAL/REI/IFTO'], ['Edital Gabinete', 'CGOC/GAC/DAP/PAL/REI/IFTO']]) {
    const pagina = await abrirEditor(r, MINUTA, { trocar: comMarca(tipo), unidade })
    assert.ok(await esperarAviso(pagina, 'espacamento'), comConsola(r, await avisos(pagina)))
    await pagina.waitForTimeout(1500)
    assert.ok(!(await avisos(pagina)).some(a => a.nome === 'minuta-edital'), `${tipo} em ${unidade}: apareceu o aviso da MINUTA`)
    await pagina.close()
  }
})
