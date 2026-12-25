// Cadastro do Instrumento de Cobrança no Contratos.gov.br falso (peças em ic-e4-comum.js).
const test = require('node:test')
const assert = require('node:assert')
const { CADASTRO, CONTRATO, ITENS, servirCadastro, abrirCadastro, esperarQuadro, esperarFim, valores, P021489, ATESTE_7679, SEM_ANEXO_E_FOLHA, escreverAteste, P2195, ARVORE_2195, LISTA_174, HM, atesteHm, corpoDaJanela, pedirIcDeMaterial, abrirNavegador, copiarProcesso, faltam, comConsola, esperar, SALVOS, fs, path } = require('./ic-e4-comum.js')
test('T397, T398 – Nota com 2 produtos (o console diz "2 produto(s) lido(s) do DANFE" com as contas): a aba Itens tem 2 linhas (2859 × 20,05 e 7210 × 12,05, País "Não se aplica"), soma R$ 144.203,45; janela com "Item: 2 linha(s)" e o aviso do valor unitário menor; nada é salvo', { skip: faltam(P021489, ATESTE_7679, 'notas-fiscais/DANFE_16_10_A_15_11.pdf', CADASTRO) }, async () => {
  // O processo 021489 (de contrato) serve de base: a nota dele é trocada pelo DANFE de 2 produtos e o ateste (escrito só durante o teste) combina com ele.
  const copia = copiarProcesso(P021489, 'e4-' + process.pid, [...SEM_ANEXO_E_FOLHA, [/000\.007\.679/g, '000.001.301']])
  const ateste = escreverAteste('34.779.102/0001-79', '1.301', '3697134', 'R$ 144.203,45')
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.respostas.itens = [ITENS[0]]
    const contrato = { ...CONTRATO, processo: '23236.021489/2026-32', fornecedor: 'AGROINDUSTRIAIS' }
    const aba = await abrirCadastro(r, { rel: copia.rel, contrato, arquivos: { 'Nota fiscal 000.001.301': 'notas-fiscais/DANFE_16_10_A_15_11.pdf', 'Ateste Fatura Materiais 3417412': ateste }, nota: '1301', vermelhos: true }) // v0.64.0: sem empenho e sem comprovante do SUAP no processo
    const q = await esperarFim(aba)
    assert.ok(q, comConsola(r, 'o quadro final não apareceu'))
    const v = await valores(aba)
    const linha = n => ['valorunitario_faturado', 'quantidade_faturado', 'valortotal_faturado', 'paisfabricacao_id'].map(c => v[`contratofaturasitem[${n}][${c}]`])
    assert.ok(r.consola.some(l => /nota de material \S+: 2 produto\(s\) lido\(s\) do DANFE – 2\.859,00 × 20,05 = 57\.322,95; 7\.210,00 × 12,05 = 86\.880,50; contrato comum/.test(l)), comConsola(r, 'linha dos 2 produtos lidos do DANFE (T397)'))
    assert.deepEqual(linha(0), ['20,05', '2859', '57.322,95', 'Não se aplica'])
    assert.deepEqual(linha(1), ['12,05', '7210', '86.880,50', 'Não se aplica'])
    assert.equal(v['contratofaturasitem[2][valortotal_faturado]'], undefined, 'mais de 2 linhas')
    assert.match(q.texto, /Item: 2 linha\(s\), uma por produto da nota/, q.texto)
    assert.match(q.texto, /valor unitário da nota \(R\$ 12,05\) menor que o do contrato/, q.texto)
    assert.deepEqual(r.enviados.filter(e => e.metodo === 'POST'), [], 'gravou no site')
  } finally { await r.fechar(); copia.apagar(); fs.rmSync(path.join(SALVOS, ateste), { force: true }) }
})

test('T396, T466, T469 – Cadastro da nota 7600 (NOTA_12): número 7600, série 1 e valor 15.974,15; preenche até o fim; o quadro aparece desde o início no canto esquerdo de baixo', { skip: faltam(P021489, ATESTE_7679, 'notas-fiscais/NOTA_7679.pdf', CADASTRO) }, async () => {
  const copia = copiarProcesso(P021489, 'e4-' + process.pid, SEM_ANEXO_E_FOLHA)
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.respostas.itens = [ITENS[0]]
    const contrato = { ...CONTRATO, processo: '23236.021489/2026-32', fornecedor: 'AGROINDUSTRIAIS' }
    const aba = await abrirCadastro(r, { rel: copia.rel, contrato, arquivos: { 'Nota fiscal 000.007.679': 'notas-fiscais/NOTA_7679.pdf', 'Ateste Fatura Materiais 3417412': ATESTE_7679 }, nota: '7679' })
    // Posição do quadro assim que aparece (antes de acabar o preenchimento).
    await esperarQuadro(aba, () => true, 50) // o quadro entra um pouco depois de a aba abrir
    const onde = await aba.evaluate(() => { const h = document.querySelector('[data-extensao-ifto="preencher-ic"]'); const b = h && h.shadowRoot.querySelector('.janela').getBoundingClientRect(); return b && { esquerda: b.left, baixo: window.innerHeight - b.bottom, largura: window.innerWidth, altura: window.innerHeight } })
    assert.ok(onde, comConsola(r, 'o quadro não apareceu de início'))
    assert.ok(onde.esquerda < onde.largura / 2 && onde.baixo < onde.altura / 2, 'quadro fora do canto esquerdo de baixo: ' + JSON.stringify(onde))
    const q = await esperarFim(aba)
    assert.match(q.texto, /Cadastro preenchido \(não salvo\)/, q.texto)
    // T469: a janela "Cadastro preenchido" continua embaixo, à esquerda (o aviso "procurando…" é que fica no topo, no centro).
    const fim = await aba.evaluate(() => { const b = document.querySelector('[data-extensao-ifto="preencher-ic"]').shadowRoot.querySelector('.janela').getBoundingClientRect(); return { esquerda: b.left, baixo: window.innerHeight - b.bottom, largura: window.innerWidth, altura: window.innerHeight } })
    assert.ok(fim.esquerda < fim.largura / 2 && fim.baixo < fim.altura / 2, 'janela final fora do canto esquerdo de baixo: ' + JSON.stringify(fim))
    assert.ok(r.consola.some(l => /preenchimento do Instrumento de Cobrança levou \d+ s/.test(l)), comConsola(r, 'tempo'))
    const v = await valores(aba)
    assert.deepEqual([v.numero, v.serie], ['7679', '1'])
    assert.equal(v['contratofaturasmesano[0][valorref]'], '2.691,80')
    assert.equal(v['contratofaturasempenhos[0][valorref]'], '2.691,80')
    assert.deepEqual(r.enviados.filter(e => e.metodo === 'POST'), [], 'gravou no site')
  } finally { await r.fechar(); copia.apagar() }
})
test('T387 – Nota de material com contrato do tipo Empenho: o aviso fala do empenho, o contrato único da empresa abre o cadastro preenchido na mesma aba sem "Salvar este contrato?"', { skip: faltam(P2195, ARVORE_2195, LISTA_174, HM, CADASTRO) }, async () => {
  const ateste = atesteHm()
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.paginas['/gescon/contrato'] = LISTA_174
    r.estado.respostas.itens = [ITENS[0]]
    const abas = []
    r.contexto.on('page', p => { abas.push(p); p.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) }) })
    const sei = await pedirIcDeMaterial(r, { cnpj: '14.159.957/0006-02', ateste, idAteste: '3662771', nomeAteste: 'Ateste Fatura Materiais 3384848', arquivos: { 'Nota fiscal nº 3.626': HM }, trocas: [[/Anexo Instrumento de Cobran.{1,2}a NF nº 3626[^"(]*/g, 'Anexo Outro ']] })
    assert.match(await corpoDaJanela(sei), /Nota fiscal 3626 \(material\)[\s\S]*Empenho 2026NE174/)
    await sei.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); [...h.shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Abrir Contratos.gov.br').click() })
    await esperar(sei, async () => abas.some(a => /gescon\/contrato/.test(a.url())), 100)
    const lista = abas.find(a => /gescon\/contrato/.test(a.url()))
    assert.ok(lista, comConsola(r, 'a lista de contratos não abriu: ' + abas.map(a => a.url()).join(' , ')))
    // Um só contrato do tipo Empenho da UG 158336 e da empresa: a extensão abre o cadastro sozinha, na mesma aba.
    await esperar(lista, async () => /instrumento-cobranca\/create/.test(lista.url()), 150)
    assert.match(lista.url(), /instrumento-cobranca\/create/, comConsola(r, 'não abriu o cadastro'))
    assert.ok(r.consola.some(l => /contrato do tipo Empenho:/.test(l)), comConsola(r, 'linha "contrato do tipo Empenho:"'))
    assert.ok(r.consola.some(l => /um só contrato da UG 158336 \(\d+\): abrindo o cadastro do IC/.test(l)), comConsola(r, 'linha do contrato único'))
    const f = await esperarFim(lista, 300)
    assert.ok(f, comConsola(r, 'o cadastro não foi preenchido'))
    assert.equal(await lista.evaluate(() => Boolean(document.querySelector('[data-extensao-ifto="salvar-contrato"]'))), false, 'apareceu "Salvar este contrato?"')
    assert.match(f.texto, /Cadastro preenchido \(não salvo\)/, f.texto)
    // T399 (a): contrato do tipo Empenho fica com uma linha só, quantidade 1 e o valor da nota, como antes.
    const v = await valores(lista)
    assert.equal(v['contratofaturasitem[0][quantidade_faturado]'], '1.00000000000000000', 'quantidade')
    assert.equal(v['contratofaturasitem[0][valortotal_faturado]'], '42.705,02', 'valor da linha')
    assert.equal(v['contratofaturasitem[1][valortotal_faturado]'], undefined, 'mais de uma linha')
    assert.ok(r.consola.some(l => /nota de material 3626: 0 produto\(s\) lido\(s\) do DANFE; contrato do tipo Empenho \(uma linha, como antes\)/.test(l)), comConsola(r, 'linha do contrato do tipo Empenho'))
    assert.deepEqual(r.enviados.filter(e => e.metodo === 'POST'), [], 'gravou no site')
  } finally { await r.fechar(); fs.rmSync(path.join(SALVOS, ateste), { force: true }) }
})
