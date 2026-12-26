// Spec testes-no-navegador, etapa 4 (parte 4): editor do SEI (CKEditor 5 de verdade, da página salva) com a extensão:
// data, capa, timbre, tabelas e estilos. Peças em sei-editor-4-comum.js; dividido em 4 e 4a para rodar em paralelo.
/* global chrome, getComputedStyle */
const { test, before, after } = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, configurar, faltam, SEI, comConsola, esperar, lerSalvo, respostaHtml } = require('./ajudantes.js')
const { usarNavegador, esperarAvisosDaPagina, ASSINADO, avisosDaPagina, HOJE_ESCRITO, avisoDe, abrirEditor, CGOC, PORTARIA } = require('./sei-editor-4-comum.js')
const { prepararEditor: prepararEditorB, semTags, semNumeros, abrirEditor: abrirEditorB } = require('./sei-editor-1-comum.js')
const { guardadoNoSei, DESPACHO, ID_DESPACHO, avisos, clicarAviso, conteudo, seiSalvaEditor, clicarSalvar } = require('./sei-editor-2-comum.js')

let r
before(async () => { r = await abrirNavegador(); usarNavegador(r); await prepararEditorB(r) })
after(async () => { if (r) await r.fechar() })

const DESPACHO_PAGINA = 'paginas-sei/SEI_IFTO - 3391318 - Despacho.html' // não assinado, data 19/11/2026
const OFICIO_PAGINA = 'paginas-sei/Oficio.html' // Ofício não assinado, "28 de abril de 2026"

test('T150 – aviso de data errada na página do documento, com botão para abrir o editor', { skip: faltam(DESPACHO_PAGINA) }, async () => {
  await configurar(r, { conferirData: true })
  const p = await abrirSei(r, DESPACHO_PAGINA, { acao: 'documento_visualizar' })
  try {
    const lista = await esperarAvisosDaPagina(p)
    const data = lista.find(a => a.nome === 'conferir-data')
    assert.ok(data && /precisa de correção/.test(data.texto) && /mês ou o ano está errado/.test(data.texto), comConsola(r, lista))
    assert.ok(/Corrigir data no editor|Editar Conteúdo/.test(data.texto), comConsola(r, data))
  } finally { await p.close() }
})

test('T155 – documento assinado não tem aviso de data', { skip: faltam(ASSINADO) }, async () => {
  const p = await abrirSei(r, ASSINADO, { acao: 'documento_visualizar' })
  try {
    await p.waitForTimeout(2500)
    assert.ok(/assinado eletronicamente/i.test(await p.evaluate(() => document.body.textContent)), 'a página não é de documento assinado')
    assert.deepStrictEqual((await avisosDaPagina(p)).filter(a => /data/.test(a.nome)), [])
  } finally { await p.close() }
})

test('T116 – Ofício com a data de hoje: sem aviso de data; com data antiga, o aviso aparece', { skip: faltam(OFICIO_PAGINA) }, async () => {
  await configurar(r, { conferirData: true })
  const antigo = await abrirSei(r, OFICIO_PAGINA, { acao: 'documento_visualizar' })
  try {
    assert.ok((await esperarAvisosDaPagina(antigo)).some(a => a.nome === 'conferir-data'), comConsola(r, await avisosDaPagina(antigo)))
  } finally { await antigo.close() }
  const html = lerSalvo(OFICIO_PAGINA).replaceAll('28 de abril de 2026', HOJE_ESCRITO)
  await r.contexto.route(u => u.searchParams.get('oficio_hoje') === '1', rota => rota.fulfill(respostaHtml(html)))
  const p = await r.contexto.newPage()
  try {
    await p.goto(`${SEI}/sei/controlador.php?acao=documento_visualizar&oficio_hoje=1`)
    await p.waitForTimeout(3000)
    assert.deepStrictEqual((await avisosDaPagina(p)).filter(a => a.nome === 'conferir-data'), [], comConsola(r, ''))
  } finally { await p.close() }
})

// ---------- Salvar e abrir de novo ----------

// Espera o aviso "nome" (janela única de avisos).
async function esperarAvisoB (pagina, nome, vezes = 80) {
  let achado = null
  await esperar(pagina, async () => { achado = await avisoDe(pagina, nome); return achado }, vezes)
  return achado
}
const fim = async () => { r.seiGuarda = false; guardadoNoSei.clear() }

test('T114 – "Corrigir data" muda a data para hoje, e continua hoje depois de salvar e abrir de novo; o resto fica igual', { skip: faltam(DESPACHO) }, async () => {
  await configurar(r, { salvamentoAutomatico: false, conferirData: true })
  await seiSalvaEditor()
  r.seiGuarda = true
  let p = await abrirEditor(DESPACHO, ID_DESPACHO)
  let antes
  try {
    await esperar(p, async () => (await avisos(p)).some(a => a.nome === 'data-documento'), 40)
    antes = await conteudo(p)
    await clicarAviso(p, 'data-documento', 'Corrigir data')
    await esperar(p, async () => /Data corrigida/.test(((await avisos(p)).find(a => a.nome === 'data-documento') || {}).texto || ''), 40)
    await clicarSalvar(p)
  } finally { await p.close() }
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    await p.waitForTimeout(2500)
    const depois = await conteudo(p)
    const texto = semTags(Object.values(depois).join(' '))
    assert.ok(texto.includes(`Palmas, ${HOJE_ESCRITO}.`), comConsola(r, (texto.match(/Palmas, [^.]*\./) || [])[0]))
    assert.ok(!(await avisos(p)).some(a => a.nome === 'data-documento'), comConsola(r, await avisos(p)))
    // O resto do texto não mudou (só a data).
    const volta = semNumeros(Object.values(depois).join('\n')).replace(`Palmas, ${HOJE_ESCRITO}.`, 'Palmas, 19 de novembro de 2026.')
    assert.ok(semTags(volta) === semTags(semNumeros(Object.values(antes).join('\n'))) || semTags(volta).replace(/\s/g, '') === semTags(semNumeros(Object.values(antes).join('\n'))).replace(/\s/g, ''), 'o texto mudou além da data')
  } finally { await p.close(); await fim() }
})

// ---------- Capa de Processo, timbre ----------

const CAPA = 'paginas-sei/SEI_IFTO - 3392584 - Capa de Processo.htm' // processo 23236.023326/2026-94, texto de outro processo
const SOLICITACAO = 'paginas-sei/SEI_IFTO - 3399442 - Solicitação de nota de empenho.htm'
const textoSecoes = async pagina => semTags(Object.values(await conteudo(pagina)).join(' '))

test('T220 T223 – Capa com dados de outro processo: avisos do número e de cada dado; corrigir põe os do processo; espaço antes de "Processo:"', { skip: faltam(CAPA) }, async () => {
  await r.fundo.evaluate(() => chrome.storage.local.set({ dadosDosProcessos: { '23236.023326/2026-94': { autuacao: '20/11/2026', tipo: 'Gestão de Contrato: Processo de Pagamento', especificacao: 'Contrato nº 99/2026 - EMPRESA CERTA LTDA', interessados: ['EMPRESA CERTA LTDA'], em: new Date().toISOString() } } }))
  const p = await abrirEditorB(r, CAPA, { unidade: CGOC })
  try {
    assert.ok(await esperarAvisoB(p, 'conferir-processo'), comConsola(r, await avisos(p)))
    const capa = await esperarAvisoB(p, 'conferir-capa')
    assert.ok(capa, comConsola(r, (await avisos(p)).map(a => a.nome)))
    for (const campo of ['Data de Autuação', 'Especificação', 'Interessado(s)']) assert.ok(capa.texto.includes(campo), campo + ' | ' + capa.texto)
    // T223: o aviso do espaço lista "Processo:" (a linha de espaço entre o timbre e o Processo).
    const espaco = await esperarAvisoB(p, 'espacamento')
    assert.ok(espaco && /Processo: 23236/.test(espaco.texto), comConsola(r, espaco))
    const antesTxt = await conteudo(p)
    assert.ok(Object.values(antesTxt).some(h => h.includes('extensao-ifto: espacamento')), 'o espaço não foi posto no texto')
    await clicarAviso(p, 'conferir-processo', 'Corrigir')
    await esperar(p, async () => (await textoSecoes(p)).includes('Processo: 23236.023326/2026-94'), 40)
    await clicarAviso(p, 'conferir-capa', 'Corrigir')
    await esperar(p, async () => (await textoSecoes(p)).includes('EMPRESA CERTA LTDA'), 40)
    const texto = await textoSecoes(p)
    assert.ok(texto.includes('Processo: 23236.023326/2026-94') && texto.includes('Data de Autuação: 20/11/2026') && texto.includes('Contrato nº 99/2026 - EMPRESA CERTA LTDA'), comConsola(r, texto.slice(0, 900)))
    assert.ok(!texto.includes('016968/2026-37'), 'o número antigo continua')
  } finally { await p.close() }
})

// v0.60.21 (spec melhorias-pequenas-sei, etapa 2): o cadastro tem outro assunto; a Capa salva tem o 004.
const assuntoNoCadastro = assuntos => r.fundo.evaluate(a => chrome.storage.local.set({ dadosDosProcessos: { '23236.023326/2026-94': { interessados: [], assuntos: a, em: new Date().toISOString() } } }), assuntos)

test('T735 – Assunto errado na Capa de Processo: aviso com os códigos e "Corrigir a capa" põe o do cadastro', { skip: faltam(CAPA) }, async () => {
  await assuntoNoCadastro(['023.03 - REESTRUTURAÇÕES (Ascensão; Promoções)'])
  const p = await abrirEditorB(r, CAPA, { unidade: CGOC })
  try {
    const capa = await esperarAvisoB(p, 'conferir-capa')
    assert.ok(capa && /023\.03/.test(capa.texto) && /004/.test(capa.texto), comConsola(r, capa))
    await clicarAviso(p, 'conferir-capa', 'Corrigir')
    await esperar(p, async () => (await textoSecoes(p)).includes('023.03 - REESTRUTURAÇÕES'), 40)
    const texto = await textoSecoes(p)
    assert.ok(/Assunto\(s\):\s*023\.03 - REESTRUTURAÇÕES \(Ascensão; Promoções\)/.test(texto), comConsola(r, texto.slice(0, 900)))
  } finally { await p.close() }
})

test('T736 – Assunto certo, ou conferência do assunto desligada: sem aviso', { skip: faltam(CAPA) }, async () => {
  for (const [assuntos, ligada] of [[['004 - ACORDOS'], true], [['023.03 - X'], false]]) {
    await assuntoNoCadastro(assuntos)
    await configurar(r, { conferirAssunto: ligada })
    const p = await abrirEditorB(r, CAPA, { unidade: CGOC })
    try {
      assert.ok(await esperarAvisoB(p, 'conferir-processo'), comConsola(r, await avisos(p))) // a conferência já rodou
      assert.equal(await avisoDe(p, 'conferir-capa'), undefined, comConsola(r, await avisos(p)))
    } finally { await p.close(); await configurar(r, { conferirAssunto: true }) }
  }
})

test('T221 – timbre com letra minúscula: o aviso aponta; "Corrigir timbre" deixa "Gestão Orçamentária"', { skip: faltam(CAPA) }, async () => {
  const p = await abrirEditorB(r, CAPA, { unidade: CGOC, trocar: t => t.replace(/Gest(?:ã|&atilde;)o Or(?:ç|&ccedil;)amentária|Gest&atilde;o Or&ccedil;ament&aacute;ria/g, m => m.replace('Or', 'or')) })
  try {
    const timbre = await esperarAvisoB(p, 'conferir-cabecalho')
    assert.ok(timbre, comConsola(r, (await avisos(p)).map(a => a.nome + ': ' + a.texto.slice(0, 120))))
    assert.ok(/mai[úu]scula|Gestão Orçamentária/i.test(timbre.texto), timbre.texto)
    await clicarAviso(p, 'conferir-cabecalho', 'Corrigir')
    await esperar(p, async () => /Gestão Orçamentária/.test(await textoSecoes(p)), 40)
    assert.ok(/Gestão Orçamentária/.test(await textoSecoes(p)), comConsola(r, await textoSecoes(p)))
  } finally { await p.close() }
})

test('T231 – "Reitoria" no timbre: sem aviso sobre ela; "Corrigir cabeçalho" mantém a linha', { skip: faltam(SOLICITACAO) }, async () => {
  const p = await abrirEditorB(r, SOLICITACAO, { unidade: 'PAL/REI/IFTO' })
  try {
    const timbre = await esperarAvisoB(p, 'conferir-cabecalho')
    assert.ok(timbre && !/Reitoria/.test(timbre.texto), comConsola(r, timbre))
    await clicarAviso(p, 'conferir-cabecalho', 'Corrigir')
    await esperar(p, async () => /Gabinete da Direção-Geral/.test(await textoSecoes(p)), 40)
    const texto = await textoSecoes(p)
    assert.ok(/Reitoria Campus Palmas/.test(texto), comConsola(r, texto.slice(0, 400)))
  } finally { await p.close() }
})

// ---------- Numeração do edital, estilos, tabelas ----------

// ---------- Recortar, copiar e colar trecho com tabela ----------

const tabelasDe = html => html.match(/<table[\s\S]*?<\/table>/g) || []
// Seleciona a primeira tabela inteira (como a pessoa ao clicar na borda) e põe o foco no editor.
const selecionarTabela = pagina => pagina.evaluate(() => {
  const ed = window.infraEditor.editor
  for (const raiz of ed.model.document.getRoots()) {
    if (raiz.rootName === '$graveyard') continue
    for (const { item } of ed.model.createRangeIn(raiz)) {
      if (item.is('element', 'table')) {
        ed.model.change(w => w.setSelection(item, 'on'))
        ed.editing.view.focus()
        return raiz.rootName
      }
    }
  }
  return null
})
// Põe o cursor no fim da seção (depois da tabela) e dá Enter para ter um parágrafo novo.
const cursorNoFim = (pagina, nome) => pagina.evaluate(n => {
  const ed = window.infraEditor.editor
  ed.model.change(w => { w.setSelection(ed.model.document.getRoot(n), 'end') })
  ed.editing.view.focus()
}, nome)

test('T118 – recortar e colar trecho com tabela mantém a tabela igual; copiar e colar duas vezes; Ctrl+Z desfaz', { skip: faltam(SOLICITACAO) }, async () => {
  const p = await abrirEditorB(r, SOLICITACAO, { unidade: 'PAL/REI/IFTO' })
  try {
    await esperarAvisoB(p, 'espacamento')
    const raiz = await selecionarTabela(p)
    assert.ok(raiz, 'sem tabela no documento')
    const original = tabelasDe((await conteudo(p))[raiz])
    assert.ok(original.length >= 1)
    // T118: recortar, colar em outro lugar (fim da seção).
    await p.keyboard.press('Control+x')
    await p.waitForTimeout(300)
    assert.strictEqual(tabelasDe((await conteudo(p))[raiz]).length, original.length - 1, 'a tabela não saiu ao recortar')
    await cursorNoFim(p, raiz)
    await p.keyboard.press('Control+v')
    await p.waitForTimeout(500)
    const depois = tabelasDe((await conteudo(p))[raiz])
    assert.strictEqual(depois.length, original.length, comConsola(r, 'tabelas ' + depois.length))
    assert.ok(depois.some(t => semNumeros(t) === semNumeros(original[0])), 'a tabela colada é diferente da original')
    await p.evaluate(() => window.infraEditor.editor.execute('undo'))
    assert.strictEqual(tabelasDe((await conteudo(p))[raiz]).length, original.length - 1, 'Ctrl+Z não desfez a colagem')
    await p.evaluate(() => window.infraEditor.editor.execute('undo'))
    assert.strictEqual(tabelasDe((await conteudo(p))[raiz]).length, original.length, 'Ctrl+Z não desfez o recorte')
    // T119: copiar e colar duas vezes em lugares diferentes: as duas cópias iguais à original.
    await selecionarTabela(p)
    await p.keyboard.press('Control+c')
    await cursorNoFim(p, raiz)
    await p.keyboard.press('Control+v')
    await p.waitForTimeout(300)
    await p.keyboard.press('Enter')
    await p.keyboard.press('Control+v')
    await p.waitForTimeout(500)
    const todas = tabelasDe((await conteudo(p))[raiz])
    assert.strictEqual(todas.length, original.length + 2, comConsola(r, 'tabelas ' + todas.length))
    const iguais = todas.filter(t => semNumeros(t) === semNumeros(original[0]))
    assert.ok(iguais.length >= 3, 'as cópias não são iguais à original: ' + iguais.length)
  } finally { await p.close() }
})
test('T129 – trocar o estilo do texto de uma célula cinza mantém o fundo; Ctrl+Z volta ao estilo anterior, ainda cinza', { skip: faltam(SOLICITACAO) }, async () => {
  const p = await abrirEditorB(r, SOLICITACAO, { unidade: 'PAL/REI/IFTO', trocar: t => t.replace('<td data-c=\\"19\\">', '<td style=\'background-color:#cccccc;\' data-c=\\"19\\">') })
  try {
    const celula = () => p.evaluate(() => {
      const td = [...document.querySelectorAll('.ck-editor__editable td')].find(c => c.textContent.trim() === 'ITEM')
      return td ? { fundo: getComputedStyle(td).backgroundColor, classe: td.querySelector('p').className.replace(/ck-\S+/g, '').trim() } : null
    })
    const antes = await celula()
    assert.ok(antes && antes.fundo === 'rgb(204, 204, 204)' && /Centralizado/.test(antes.classe), comConsola(r, antes))
    await esperarAvisoB(p, 'espacamento')
    await p.click('.ck-editor__editable td:has-text("ITEM") p')
    await p.click('.ck-toolbar .ck-dropdown > button:has-text("IFTO_Tabela_Texto_Centralizado")')
    await esperar(p, () => p.evaluate(() => [...document.querySelectorAll('.ck-dropdown__panel .ck-list__item button')].some(x => /Tabela.*Justificado/.test(x.textContent))), 20)
    await p.evaluate(() => [...document.querySelectorAll('.ck-dropdown__panel .ck-list__item button')].find(x => /Tabela.*Justificado/.test(x.textContent)).click())
    await esperar(p, async () => /Justificado/.test((await celula()).classe), 20)
    const depois = await celula()
    assert.ok(/Justificado/.test(depois.classe) && depois.fundo === 'rgb(204, 204, 204)', comConsola(r, depois))
    await p.evaluate(() => window.infraEditor.editor.execute('undo'))
    const volta = await celula()
    assert.ok(/Centralizado/.test(volta.classe) && volta.fundo === 'rgb(204, 204, 204)', comConsola(r, volta))
  } finally { await p.close() }
})

// ---------- Estilos aprendidos de outro tipo ----------

// Clica num parágrafo da seção (aria-label) e abre a lista de estilos (primeiro menu da barra); devolve os nomes.
async function nomesDosEstilos (pagina, secao) {
  await pagina.keyboard.press('Escape')
  await pagina.click(`.ck-editor__editable[aria-label="${secao}"] p >> nth=0`)
  await pagina.waitForTimeout(300)
  await pagina.click('.ck-toolbar .ck-dropdown > button >> nth=0')
  await pagina.waitForTimeout(600)
  return pagina.evaluate(() => {
    const painel = [...document.querySelectorAll('.ck-dropdown__panel')].find(x => x.checkVisibility())
    return painel ? [...painel.querySelectorAll('.ck-list__item .ck-button__label')].map(l => l.textContent.trim()) : []
  })
}
test('T182 – estilos de uma Portaria aparecem com "★" na lista de estilos do Despacho', { skip: faltam(PORTARIA, DESPACHO) }, async () => {
  const portaria = await abrirEditorB(r, PORTARIA, { unidade: CGOC })
  await portaria.waitForTimeout(3000)
  // Estilos usados no texto da Portaria (a extensão aprende os nomes ao abrir o editor).
  const estilosPortaria = await portaria.evaluate(() => [...new Set([...document.querySelectorAll('.ck-editor__editable p[class]')].flatMap(e => [...e.classList]).filter(c => /^IFTO_|^Item_|^Texto_/.test(c)))])
  await portaria.close()
  const p = await abrirEditor(DESPACHO, ID_DESPACHO)
  try {
    let nomes = []
    await esperar(p, async () => { nomes = await nomesDosEstilos(p, 'Corpo'); return nomes.some(n => n.startsWith('★')) }, 15)
    const proprios = nomes.filter(n => !n.startsWith('★'))
    // Um estilo da Portaria que o Despacho não tem aparece com "★".
    const aprendido = estilosPortaria.find(c => !proprios.includes(c) && nomes.includes('★ ' + c))
    assert.ok(aprendido, comConsola(r, { daPortaria: estilosPortaria, proprios, lista: nomes.filter(n => n.startsWith('★')) }))
  } finally { await p.close() }
})
