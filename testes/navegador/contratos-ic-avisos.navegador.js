// Cadastro do Instrumento de Cobrança no Contratos.gov.br falso (peças em ic-e4-comum.js): a parte do site dos cartões T423, T530,
// T537, T539 e T540. Do botão do SEI até o cadastro preenchido; nada é salvo.
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const { CONTRATO, PROCESSO, NOTA, ITENS, GRADE, FALTA, SEM_UG, servirCadastro, abrirCadastro, comCadastro, esperarFim, valores, materialNaLista, listaComTresContratos, doCampus, ANO, abrirNavegador, abrirSei, configurar, botoesDaBarra, esperarJanela, comConsola, esperar } = require('./ic-e4-comum.js')
const { diagnosticoComLinha, faltam, semDadosPessoais } = require('./ajudantes.js')
const { SEM_EMPENHO, processoComEmpenho, danfeDeCameras, danfeDeRefeicoes } = require('./notas-comum.js')
const { apagarCopia } = require('./copias.js')

const nadaGravado = r => assert.deepEqual(r.enviados.filter(e => e.metodo === 'POST'), [], 'gravou no site')
const EMPENHO = 'contratofaturasempenhos[0]'
const ITEM = 'contratofaturasitem[0]'
const EMPENHO_195 = 'notas-fiscais/empenho-2026NE195.pdf'

test('T423 – Nota de serviço de contrato salvo: quantidade 1, valor unitário da nota, país "Não se aplica" e valor do empenho certo com o site demorando a mostrar o subelemento', { skip: FALTA }, async () => {
  let demorou = 0
  await comCadastro({
    empenhos: [doCampus(1, `${ANO}NE000013`)],
    preparar: r => {
      // O site da página salva põe 2 na quantidade: sem a extensão, ficaria 2.
      r.estado.respostas.grade = [{ ...GRADE, quantidade: '2.00000000000000000' }]
      return r.contexto.route(u => /\/api\/listasubelementoparainstrumentocobranca$/i.test(u.pathname), async rota => {
        demorou++
        await new Promise(resolve => setTimeout(resolve, 3000))
        await rota.fallback()
      })
    }
  }, async ({ r, aba, q }) => {
    const v = await valores(aba)
    assert.ok(demorou > 0, 'o subelemento não foi pedido ao site')
    assert.equal(v[ITEM + '[quantidade_faturado]'], '1')
    assert.equal(v[ITEM + '[valorunitario_faturado]'], '42.705,02')
    assert.equal(v[ITEM + '[paisfabricacao_id]'], 'Não se aplica')
    assert.match(v[EMPENHO + '[subelemento]'], /^03 - VIGILANCIA OSTENSIVA/, comConsola(r, v))
    assert.equal(v[EMPENHO + '[valorref]'], '42.705,02', comConsola(r, q.texto))
    nadaGravado(r)
  })
})

const CONTRATO_FATURAS = { ...CONTRATO, processo: '23236.000808/2025-95', fornecedor: 'CORP TRAVEL VIAGENS E TURISMO CORPORATIVO LTDA' }
// Nota 2094 do processo das duas faturas (ateste de materiais) até o cadastro preenchido.
async function cadastroDaNota2094 (r, copia, empenhos, antesDeAbrir) {
  await servirCadastro(r, { temUg: true })
  r.estado.respostas.itens = [ITENS[0]]
  r.estado.respostas.empenhos = empenhos
  const aba = await abrirCadastro(r, { rel: copia.rel, contrato: CONTRATO_FATURAS, arquivos: copia.arquivos, nota: '2094', vermelhos: 2, antesDeAbrir })
  const q = await esperarFim(aba)
  assert.ok(q && /Cadastro preenchido/.test(q.texto), comConsola(r, q))
  return { q, v: await valores(aba) }
}

test('T530 – Nota de material com o item 2 errado: o resumo do cadastro traz "Nota fiscal: Item 2: …" em vermelho, o item fica em branco e o resto é preenchido', { skip: SEM_EMPENHO || FALTA }, async () => {
  const nota = danfeDeRefeicoes('avisos-danfe', { totalItem2: '86.980,50', totalNota: '144.303,45' })
  const copia = processoComEmpenho('avisos530', { notas: { 'Fatura nº 2094': nota.rel }, material: true })
  const r = await abrirNavegador()
  try {
    const { q, v } = await cadastroDaNota2094(r, copia, [doCampus(1, '2026NE000196')])
    assert.ok(q.vermelhos.some(t => /Nota fiscal: Item 2: 7\.210 × R\$ 12,05 = R\$ 86\.880,50, mas a nota diz R\$ 86\.980,50\. Peça à empresa outra nota fiscal\./.test(t)), comConsola(r, q.vermelhos))
    assert.ok(q.vermelhos.some(t => /a conta de um item da nota não fecha: preencha o item à mão/.test(t)) && !/não consegui ler os produtos/.test(q.texto), comConsola(r, q.vermelhos))
    assert.deepEqual([v[ITEM + '[quantidade_faturado]'], v[ITEM + '[valorunitario_faturado]']], ['', ''], 'o item foi preenchido')
    assert.equal(v[EMPENHO + '[valorref]'], '144.303,45', 'o resto do cadastro não foi preenchido')
    nadaGravado(r)
  } finally { await r.fechar(); copia.apagar(); nota.apagar() }
})

test('T537 – O empenho do cadastro é o do PDF da nota de empenho, mesmo com outro mais antigo com saldo; marcado o PDF de outro empenho na janela do SEI, vai esse', { skip: SEM_EMPENHO || FALTA || faltam(EMPENHO_195) }, async () => {
  const doSite = [doCampus(1, '2026NE000013'), doCampus(2, '2026NE000195'), doCampus(3, '2026NE000196')]
  // A nota cita o 2026NE195 e o ateste o 2026NE196: a janela do SEI traz os dois PDFs, com o 196 marcado.
  const nota = danfeDeCameras('avisos-danfe-emp', { empenho: '2026NE000195' })
  const copia = processoComEmpenho('avisos537', { notas: { 'Fatura nº 2094': nota.rel }, tambem: { numero: '195', pdf: EMPENHO_195 } })
  const marcar195 = pagina => pagina.evaluate(() => {
    const raiz = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot
    for (const numero of ['2026NE195', '2026NE196']) [...raiz.querySelectorAll('label')].find(l => l.textContent.trim().startsWith(numero)).querySelector('input').click()
  })
  try {
    for (const [antes, esperado] of [[undefined, '2026NE000196'], [marcar195, '2026NE000195']]) {
      const r = await abrirNavegador()
      try {
        const { v } = await cadastroDaNota2094(r, copia, doSite, antes)
        assert.ok(r.consola.some(l => l.includes('empenho do cadastro: o da nota de empenho (PDF) ' + esperado.replace('NE000', 'NE'))), comConsola(r, 'o empenho não veio do PDF'))
        assert.equal(v[EMPENHO + '[empenho]'].slice(0, 12), esperado, comConsola(r, v[EMPENHO + '[empenho]']))
        nadaGravado(r)
      } finally { await r.fechar() }
    }
  } finally { copia.apagar(); nota.apagar() }
})

// ---------- T539: do clique no SEI até a caixa "Salvar este contrato?" ----------
const pendente = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('icProcessoPendente')).icProcessoPendente || null)
// Mais de 10 minutos depois do clique, a pessoa abre o cadastro de um contrato: a lista e as opções da caixa.
async function caixaDoContrato (r) {
  await r.fundo.evaluate(async () => { const { icProcessoPendente: p } = await chrome.storage.local.get('icProcessoPendente'); await chrome.storage.local.set({ icProcessoPendente: { ...p, quando: p.quando - 11 * 60000 } }) })
  const site = await r.contexto.newPage()
  await site.goto('https://contratos.sistema.gov.br/meus-contratos/144270/instrumento-cobranca/create', { waitUntil: 'load' })
  const ler = () => site.evaluate(() => { const h = document.querySelector('[data-extensao-ifto="salvar-contrato"]'); return h && { tipo: h.shadowRoot.querySelector('select').selectedOptions[0].textContent, processo: h.shadowRoot.querySelector('input').value } })
  let caixa = null
  await esperar(site, async () => { caixa = await ler(); return caixa }, 60)
  assert.ok(caixa, comConsola(r, 'a caixa "Salvar este contrato?" não apareceu'))
  return { site, caixa }
}

test('T539 – Nota do "Ateste Fatura Materiais" sem contrato salvo: mais de 10 minutos depois, a caixa vem com FORNECIMENTO DE BENS e a troca feita pela pessoa é a que fica salva', SEM_UG, async () => {
  const r = await abrirNavegador()
  let ateste
  try {
    const aberta = await materialNaLista(r, { preparar: () => { r.estado.respostas.empenhos = [] }, lista: listaComTresContratos })
    ateste = aberta.ateste
    const doSei = await pendente(r)
    assert.ok(doSei && doSei.material === true, comConsola(r, doSei))
    const { site, caixa } = await caixaDoContrato(r)
    assert.deepEqual(caixa, { tipo: 'FORNECIMENTO DE BENS', processo: '23236.023830/2025-11' })
    await site.evaluate(() => { const raiz = document.querySelector('[data-extensao-ifto="salvar-contrato"]').shadowRoot; raiz.querySelector('select').value = 'PRESTAÇÃO DE SERVIÇOS'; [...raiz.querySelectorAll('button')].find(b => b.textContent === 'Salvar').click() })
    let salvos = []
    await esperar(site, async () => { salvos = await r.fundo.evaluate(async () => (await chrome.storage.local.get('configuracoes')).configuracoes.contratosIc || []); return salvos.length })
    assert.deepEqual(salvos.map(c => [c.id, c.processo, c.tipoLista]), [['144270', '23236.023830/2025-11', 'PRESTAÇÃO DE SERVIÇOS']])
    nadaGravado(r)
  } finally { await r.fechar(); apagarCopia(ateste) }
})

test('T539 – Nota de serviço sem contrato salvo: a caixa vem em "Escolha…"', { skip: FALTA }, async () => {
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    await configurar(r, { instrumentoCobranca: true, contratosIc: [] })
    const sei = await abrirSei(r, PROCESSO, { arquivos: { 'Nota fiscal n': NOTA } })
    await esperar(sei, async () => (await botoesDaBarra(sei)).includes('Instrumento de Cobrança'), 80)
    await sei.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(b => b.textContent.trim() === 'Instrumento de Cobrança').click())
    await esperarJanela(sei, j => /contrato/i.test(j.texto))
    assert.ok(await pendente(r), comConsola(r, 'o SEI não guardou o processo'))
    const { caixa } = await caixaDoContrato(r)
    assert.deepEqual(caixa, { tipo: 'Escolha…', processo: '23236.010039/2022-91' })
  } finally { await r.fechar() }
})

test('T540 – Diagnóstico depois do cadastro aberto pelo SEI: linhas "Instrumento de Cobrança:" do SEI e do Contratos.gov.br, com a versão e o navegador, sem senha nem CPF', { skip: FALTA }, async () => {
  await comCadastro({ empenhos: [doCampus(1, `${ANO}NE000013`)], configuracao: { diagnostico: true } }, async ({ r, q }) => {
    assert.match(q.texto, /Cadastro preenchido/, 'a tela não funcionou como antes')
    const texto = await diagnosticoComLinha(r, /contratos\.sistema\.gov\.br Instrumento de Cobrança: /)
    assert.match(texto.split('\n')[0], /^Extensão IFTO \d+\.\d+\.\d+ – (Chrome|Firefox)$/)
    for (const site of ['sei\\.ifto\\.edu\\.br', 'contratos\\.sistema\\.gov\\.br']) assert.match(texto, new RegExp(`^\\d\\d:\\d\\d:\\d\\d ${site} Instrumento de Cobrança: `, 'm'), texto.slice(0, 1500))
    assert.ok(semDadosPessoais(texto), 'senha ou CPF no diagnóstico')
  })
})
