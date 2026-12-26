// Spec testes-no-navegador (etapa 4, parte 1): editor do SEI 5 (CKEditor 5) com a extensão: janela única de avisos,
// data do documento, espaço entre as partes, MINUTA do edital, numeração longa, número do processo, timbre e
// rodapé, margens das tabelas. O editor salvo monta-se de novo no Chromium; nada é salvo no SEI (o teste lê o texto
// que o editor salvaria).
/* global chrome, Event, innerHeight, innerWidth */
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, configurar, faltam, SALVOS, SEI, comConsola, esperar, lerSalvo, respostaHtml, hoje, cicloDeCorrigir, exigirCiclo } = require('./ajudantes.js')

const DESPACHO = 'paginas-sei/Tela-edicao-documento-SEI.html' // Despacho 3384977, CGOC, 12/11/2026, partes grudadas
const DESPACHO_COM_ESPACO = 'paginas-sei/Despacho-T266-antes.html' // Despacho 3399454, cabeçalho de outra unidade
const PORTARIA = 'paginas-sei/SEI_IFTO - 3390422 - Portaria de Pessoal.html' // Portaria de 18/11/2026
const MINUTA = 'paginas-sei/SEI_IFTO - 3384558 - Minuta de Edital.html' // itens "10.10.", processo de outro edital
const CAPA = 'paginas-sei/SEI_IFTO - 3392584 - Capa de Processo.htm' // número do processo errado
const SOLICITACAO = 'paginas-sei/SEI_IFTO - 3399442 - Solicitação de nota de empenho.htm' // tabela com recuo 28 px
const PASTA_EDITOR = 'paginas-sei/Despacho-3392797-editor_files' // arquivos do CKEditor 5 do SEI (versão 2.0.25)
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const [DIA, MES, ANO] = hoje().split('/').map(Number)
// v0.43.0: o dia com dois dígitos, como o SEI escreve ("05 de dezembro"); dia 1 é "1º".
const diaEscrito = dia => dia === 1 ? '1º' : String(dia).padStart(2, '0')
const HOJE_ESCRITO = `${diaEscrito(DIA)} de ${MESES[MES - 1]} de ${ANO}`
const DATA_HOJE = `Palmas, ${HOJE_ESCRITO}.`

// ---------- Peças deste arquivo (editor do SEI 5) ----------

// O carregador do SEI pede os arquivos do editor pelos endereços originais (/infra_js/editor/…): servidos de uma
// pasta salva. As cópias salvas desses arquivos (async, fora de ordem, quebram o editor) voltam vazias.
const ATIVOS = /\/infra_(?:js|css)\/editor\/(?:translations\/)?([\w.-]+?)\.(js|css)$|\/editor\/ck5\/dist\/(sei\.umd)\.(js)$/
const UNIDADE = '110000999'
let variantes = 0
async function prepararEditor (r) {
  await r.contexto.addInitScript(() => {
    window.primeiraTabela = () => {
      const e = window.infraEditor.editor
      for (const n of e.model.document.getRootNames()) {
        for (const { item } of e.model.createRangeIn(e.model.document.getRoot(n))) if (item.is('element', 'table')) return item
      }
      return null
    }
  })
  await r.contexto.route(u => /\/__salvo\/.*_files\/(pt-br|ckeditor5|infra-editor|inicializador|sei)[._]/.test(decodeURIComponent(u.pathname)) && /\.js/.test(u.pathname), rota => rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' }))
  await r.contexto.route(u => ATIVOS.test(u.pathname), rota => {
    const m = ATIVOS.exec(new URL(rota.request().url()).pathname)
    const base = m[1] || m[3]
    const ext = m[2] || m[4]
    const pasta = path.join(SALVOS, PASTA_EDITOR)
    const arquivo = fs.readdirSync(pasta).find(n => n.startsWith(base + '_') && n.endsWith('.' + ext))
    if (!arquivo) return rota.fulfill({ status: 404, body: '' })
    return rota.fulfill({ status: 200, contentType: ext === 'css' ? 'text/css' : 'text/javascript', body: fs.readFileSync(path.join(pasta, arquivo)) })
  })
}
const editorPronto = pagina => pagina.evaluate(() => { const e = window.infraEditor && window.infraEditor.editor; return Boolean(e && e.model && e.editing) }).catch(() => false)

// Abre o editor de uma página salva na unidade dada. trocar(texto): muda a página antes (outro tipo de documento,
// outra data, a marca MINUTA…). Servida por uma rota própria, com <base> na pasta salva para os arquivos dela.
async function abrirEditor (r, rel, { unidade = 'PAL/REI/IFTO', trocar = t => t } = {}) {
  await r.fundo.evaluate(([n, u]) => chrome.storage.local.set({ unidadesSei: { [n]: u } }), [UNIDADE, unidade])
  const id = String(++variantes)
  const texto = trocar(lerSalvo(rel)).replace(/<head[^>]*>/i, cabeca => `${cabeca}<base href="${SEI}/__salvo/${path.posix.dirname(rel)}/">`)
  await r.contexto.route(u => u.searchParams.get('editor_teste') === id, rota => rota.fulfill(respostaHtml(texto)))
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  pagina.on('dialog', d => d.accept())
  await pagina.goto(`${SEI}/sei/controlador.php?acao=editor_montar&infra_unidade_atual=${UNIDADE}&editor_teste=${id}`, { waitUntil: 'load' })
  await esperar(pagina, () => editorPronto(pagina), 100)
  assert.ok(await editorPronto(pagina), 'o editor do SEI não montou: ' + rel)
  return pagina
}

// Avisos da janela única do editor (data-extensao-ifto="avisos", shadow DOM).
const avisos = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="avisos"]')
  if (!h) return []
  return [...h.shadowRoot.querySelectorAll('.aviso-item')].map(i => ({
    nome: i.dataset.nome,
    texto: i.querySelector('.corpo').textContent,
    botoes: [...i.querySelectorAll('.corpo button')].map(b => b.textContent),
    fechar: Boolean(i.querySelector('.botoes-item .fechar')),
    resolvido: Boolean(i.dataset.resolvido)
  }))
})
async function esperarAviso (pagina, nome, condicao = () => true, vezes = 80) {
  let achado = null
  await esperar(pagina, async () => { achado = (await avisos(pagina)).find(a => a.nome === nome && condicao(a)); return achado }, vezes)
  return achado
}
// Clica no botão de um aviso (o principal ou o que começa com "texto").
const clicarAviso = (pagina, nome, texto) => pagina.evaluate(([n, t]) => {
  const item = [...document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelectorAll('.aviso-item')].find(i => i.dataset.nome === n)
  const botao = t ? [...item.querySelectorAll('.corpo button')].find(b => b.textContent.startsWith(t)) : item.querySelector('.principal')
  botao.click()
}, [nome, texto])
// Texto de cada seção do editor (o que o SEI salvaria) e o desfazer do editor (Ctrl+Z).
const secoes = pagina => pagina.evaluate(() => { const e = window.infraEditor.editor; return Object.fromEntries(e.model.document.getRootNames().map(n => [n, e.getData({ rootName: n })])) })
// Ao abrir, a extensão ainda põe o espaçamento automático, às vezes depois do aviso: só então o texto está parado.
async function esperarEspacamento (pagina) {
  await esperar(pagina, () => r.consola.some(linha => /espaçamento automático posto/.test(linha)), 100)
  assert.ok(r.consola.some(linha => /espaçamento automático posto/.test(linha)), comConsola(r, 'o espaçamento automático não entrou'))
}
async function secoesParadas (pagina) { await esperarEspacamento(pagina); return secoes(pagina) }
const desfazer = pagina => pagina.evaluate(() => window.infraEditor.editor.execute('undo'))
const semTags = html => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ')
// O editor numera os parágrafos de novo (data-c) quando uma parte muda: fora da comparação.
const semNumeros = html => html.replace(/ data-c="\d+"/g, '')
const mudadas = (antes, depois) => Object.keys(depois).filter(n => antes[n] !== depois[n])

let r
test.before(async () => {
  r = await abrirNavegador()
  await prepararEditor(r)
})
test.after(async () => { if (r) await r.fechar() })
test.beforeEach(async () => {
  r.consola.length = 0
  await configurar(r, { conferirData: true, unidades: [] })
})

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

// ---------- Numeração longa e número do processo ----------

test('T655 – edital com "10.10.": Corrigir espaço dos números, Desfazer e Refazer; o texto do editor confere a cada passo', { skip: faltam(MINUTA, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, MINUTA)
  await esperarAviso(pagina, 'numeracao-edital')
  await esperarAviso(pagina, 'espacamento') // o espaçamento automático mexe no cabeçalho ao abrir: espera ele acabar
  await pagina.waitForTimeout(1500)
  exigirCiclo(await cicloDeCorrigir(pagina, 'numeracao-edital'), await avisos(pagina))
  await pagina.close()
})

test('T122 – T123 – Edital com "10.10.": aviso "Corrigir espaço dos números longos" com quantos itens; corrigir põe os números na mesma linha do texto; Despacho sem aviso', { skip: faltam(MINUTA, DESPACHO, PASTA_EDITOR) }, async () => {
  let pagina = await abrirEditor(r, MINUTA)
  const aviso = await esperarAviso(pagina, 'numeracao-edital')
  assert.ok(aviso && /^\d+ itens numerados/.test(aviso.texto), comConsola(r, await avisos(pagina)))
  await clicarAviso(pagina, 'numeracao-edital')
  assert.ok(await esperarAviso(pagina, 'numeracao-edital', a => a.resolvido), comConsola(r, await avisos(pagina)))
  const restam = await pagina.evaluate(() => window.ExtensaoIFTO.editorNumeracao.procurar())
  assert.equal(restam.quebrados, 0, 'itens ainda quebrados: ' + JSON.stringify(restam))
  await pagina.close()
  // Sem item de edital: nada aparece.
  pagina = await abrirEditor(r, DESPACHO)
  assert.ok(await esperarAviso(pagina, 'espacamento'), comConsola(r, await avisos(pagina)))
  await pagina.waitForTimeout(2500)
  assert.ok(!(await avisos(pagina)).some(a => a.nome === 'numeracao-edital'), 'aviso de numeração num Despacho')
  await pagina.close()
})

test('T482 – Edital: depois de "Corrigir", a resposta fica; itens quebrados de novo (outro "10.10." ou Ctrl+Z) trazem o aviso com o botão', { skip: faltam(MINUTA, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, MINUTA)
  assert.ok(await esperarAviso(pagina, 'numeracao-edital'), comConsola(r, await avisos(pagina)))
  await clicarAviso(pagina, 'numeracao-edital')
  assert.ok(await esperarAviso(pagina, 'numeracao-edital', a => a.resolvido), comConsola(r, await avisos(pagina)))
  // A correção muda o texto: a procura de 1,5 s depois acha 0 itens e não pode tirar a resposta.
  await pagina.waitForTimeout(2500)
  const resposta = (await avisos(pagina)).find(a => a.nome === 'numeracao-edital')
  assert.ok(resposta && /corrigidos/.test(resposta.texto), 'a resposta sumiu: ' + JSON.stringify(await avisos(pagina)))
  // (1) Outra procura acha itens quebrados (novos "10.10." digitados): aviso novo, com o botão.
  await pagina.evaluate(() => window.postMessage({ extensaoIftoNumeracao: true, quebrados: 2 }, location.origin))
  let aviso = await esperarAviso(pagina, 'numeracao-edital', a => !a.resolvido && a.botoes.includes('Corrigir espaço dos números longos'))
  assert.ok(aviso && /^2 itens numerados/.test(aviso.texto), comConsola(r, await avisos(pagina)))
  // (2) Corrige de novo e desfaz com Ctrl+Z: o aviso volta, com o botão.
  await clicarAviso(pagina, 'numeracao-edital')
  assert.ok(await esperarAviso(pagina, 'numeracao-edital', a => a.resolvido), comConsola(r, await avisos(pagina)))
  await pagina.waitForTimeout(2000)
  // O primeiro Ctrl+Z pode desfazer uma mudança automática do cabeçalho feita antes; desfaz até voltar a correção.
  for (let i = 0; i < 4 && !(await pagina.evaluate(() => window.ExtensaoIFTO.editorNumeracao.procurar().quebrados)); i++) await desfazer(pagina)
  aviso = await esperarAviso(pagina, 'numeracao-edital', a => !a.resolvido && a.botoes.includes('Corrigir espaço dos números longos'))
  assert.ok(aviso, comConsola(r, await avisos(pagina)))
  await pagina.close()
})

test('T135 – Edital copiado de outro processo: aviso com os dois números, sem botão de correção, pedindo para apagar o número e pôr o link do processo certo', { skip: faltam(MINUTA, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, MINUTA)
  const aviso = await esperarAviso(pagina, 'conferir-processo')
  assert.ok(aviso, comConsola(r, await avisos(pagina)))
  assert.match(aviso.texto, /23236\.005567\/2026-51/)
  assert.match(aviso.texto, /23236\.023680\/2023-76/)
  assert.match(aviso.texto, /apague o link, coloque o do processo certo/)
  assert.equal(aviso.botoes.length, 0, 'tem botão de correção: ' + aviso.botoes)
  await pagina.close()
})

test('T134 – T144 – Capa fora do Campus Palmas: sem aviso de timbre nem rodapé; "Corrigir processo" troca só o número; Ctrl+Z desfaz', { skip: faltam(CAPA, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, CAPA, { unidade: 'DGP/REI/IFTO' })
  const aviso = await esperarAviso(pagina, 'conferir-processo')
  assert.ok(aviso && aviso.botoes[0] === 'Corrigir processo para 23236.023326/2026-94', comConsola(r, await avisos(pagina)))
  await pagina.waitForTimeout(1000)
  assert.ok(!(await avisos(pagina)).some(a => /cabecalho|rodape/.test(a.nome)), comConsola(r, await avisos(pagina)))
  const antes = await secoesParadas(pagina)
  await clicarAviso(pagina, 'conferir-processo')
  assert.ok(await esperarAviso(pagina, 'conferir-processo', a => a.resolvido), comConsola(r, await avisos(pagina)))
  const depois = await secoes(pagina)
  const trocadas = mudadas(antes, depois)
  assert.ok(trocadas.length >= 1, 'nada mudou')
  for (const nome of trocadas) assert.equal(semNumeros(antes[nome]).replaceAll('23236.016968/2026-37', '23236.023326/2026-94'), semNumeros(depois[nome]), 'mudou mais que o número em ' + nome)
  await desfazer(pagina)
  const desfeito = await secoes(pagina)
  for (const nome of trocadas) assert.equal(semNumeros(desfeito[nome]), semNumeros(antes[nome]), 'Ctrl+Z não desfez ' + nome)
  await pagina.close()
})

// ---------- Timbre e rodapé ----------

test('T479 – T142 – Corrigir timbre e rodapé: brasão fica, "Campus Palmas" e a linha do setor; rodapé com CEP 77021-090, "Palmas/TO —", telefone e e-mail como links; Ctrl+Z desfaz', { skip: faltam(DESPACHO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, DESPACHO)
  const aviso = await esperarAviso(pagina, 'conferir-cabecalho')
  assert.ok(aviso && aviso.botoes.includes('Corrigir cabeçalho') && aviso.botoes.includes('Corrigir rodapé'), comConsola(r, await avisos(pagina)))
  const antes = await secoesParadas(pagina)
  await clicarAviso(pagina, 'conferir-cabecalho', 'Corrigir cabeçalho')
  await esperar(pagina, async () => mudadas(antes, await secoes(pagina)).length)
  const cabecalho = await secoes(pagina)
  const [parteCabecalho] = mudadas(antes, cabecalho)
  assert.ok(parteCabecalho, comConsola(r, await avisos(pagina)))
  assert.ok(/<img/.test(cabecalho[parteCabecalho]), 'o brasão saiu')
  for (const linha of ['Ministério da Educação', 'Campus Palmas', 'Gabinete da Direção-Geral']) assert.ok(semTags(cabecalho[parteCabecalho]).includes(linha), 'falta no timbre: ' + linha + ' | ' + semTags(cabecalho[parteCabecalho]))
  await desfazer(pagina)
  assert.equal((await secoes(pagina))[parteCabecalho], antes[parteCabecalho], 'Ctrl+Z não desfez o timbre')

  await clicarAviso(pagina, 'conferir-cabecalho', 'Corrigir rodapé')
  // O timbre pode ainda estar voltando do Ctrl+Z: espera a parte com o CEP.
  let rodape, parteRodape
  await esperar(pagina, async () => { rodape = await secoes(pagina); parteRodape = mudadas(antes, rodape).find(parte => semTags(rodape[parte]).includes('77021-090')); return parteRodape })
  assert.ok(parteRodape, comConsola(r, await avisos(pagina)))
  const html = rodape[parteRodape]
  const texto = semTags(html)
  for (const parte of ['77021-090', 'Palmas/TO —', '3236-4000', 'palmas@ifto.edu.br']) assert.ok(texto.includes(parte), 'falta no rodapé: ' + parte + ' | ' + texto)
  assert.ok(!texto.includes('reitoria@ifto.edu.br'), 'o e-mail da Reitoria ficou: ' + texto)
  assert.match(html, /href="mailto:palmas@ifto\.edu\.br"/, 'e-mail sem link')
  assert.match(html, /href="tel:/, 'telefone sem link')
  await pagina.close()
})

test('T480 – "Guardar como padrão da unidade": depois de confirmar, as linhas do setor ficam em Minhas unidades da unidade aberta', { skip: faltam(DESPACHO_COM_ESPACO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, DESPACHO_COM_ESPACO)
  const aviso = await esperarAviso(pagina, 'guardar-unidade')
  assert.ok(aviso && /Cabeçalho: Diretoria de Administração e Planejamento/.test(aviso.texto), comConsola(r, await avisos(pagina)))
  await clicarAviso(pagina, 'guardar-unidade')
  assert.ok(await esperarAviso(pagina, 'guardar-unidade', a => a.resolvido), comConsola(r, await avisos(pagina)))
  const { configuracoes } = await r.fundo.evaluate(() => chrome.storage.local.get('configuracoes'))
  const unidade = configuracoes.unidades.find(u => u.sigla === 'PAL/REI/IFTO')
  assert.ok(unidade && JSON.stringify(unidade).includes('Diretoria de Administração e Planejamento'), JSON.stringify(configuracoes.unidades))
  await pagina.close()
})

test('T148 – Rodapé com telefone e e-mail de outro setor do campus: sem cadastro, nenhum aviso sobre eles; com cadastro, o aviso pede os cadastrados', { skip: faltam(DESPACHO, PASTA_EDITOR) }, async () => {
  const trocar = t => t.replaceAll('3236-4000', '3236-4023').replaceAll('reitoria@ifto.edu.br', 'gise.palmas@ifto.edu.br')
  let pagina = await abrirEditor(r, DESPACHO, { trocar })
  assert.ok(await esperarAviso(pagina, 'espacamento'), comConsola(r, await avisos(pagina)))
  await pagina.waitForTimeout(1500)
  const sem = (await avisos(pagina)).filter(a => /conferir-cabecalho|conferir-rodape/.test(a.nome))
  assert.ok(sem.every(a => !/telefone|e-mail|3236|@/i.test(a.texto)), comConsola(r, sem))
  await pagina.close()
  await configurar(r, { unidades: [{ sigla: 'PAL/REI/IFTO', telefone: '63 3236-4099', email: 'gabinete.palmas@ifto.edu.br' }] })
  pagina = await abrirEditor(r, DESPACHO, { trocar })
  const aviso = await esperarAviso(pagina, 'conferir-cabecalho', a => /3236-4099/.test(a.texto))
  assert.ok(aviso && /gabinete\.palmas@ifto\.edu\.br/.test(aviso.texto), comConsola(r, await avisos(pagina)))
  await pagina.close()
})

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
