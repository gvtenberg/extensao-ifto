// Spec testes-no-navegador (etapa 6, grupo E): preenchimento do cadastro do Instrumento de Cobrança (T376, T377, T396, T398, T466).
// Fluxo inteiro: botão do SEI > "Abrir o cadastro" > aba do Contratos.gov.br (falso: página salva + os scripts salvos do site).
// O preenchimento para quando o site precisaria de respostas de rede (itens, empenho): aqui só se confere o começo (unidade
// descentralizada e o quadro). Nada é salvo: POSTs do site falso são anotados.
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
// O Chromium do teste não dá a permissão opcional do site: a cópia da extensão deste processo já vem com ela
// (só do Contratos.gov.br, para o SEI continuar a oferecer "Abrir o cadastro"). Antes de carregar ajudantes.js.
const empacotar = require('../../scripts/empacotar-chrome.js')
const montarOriginal = empacotar.montarPasta
empacotar.montarPasta = destino => {
  montarOriginal(destino)
  const arq = path.join(destino, 'manifest.json')
  const m = JSON.parse(fs.readFileSync(arq, 'utf8'))
  m.host_permissions = [...m.host_permissions, 'https://contratos.sistema.gov.br/*']
  fs.writeFileSync(arq, JSON.stringify(m))
}
const { abrirNavegador, abrirSei, copiarProcesso, botoesDaBarra, configurar, faltam, lerSalvo, respostaHtml, esperarJanela, naJanela, comConsola, esperar, SALVOS } = require('./ajudantes.js')

const CADASTRO = 'paginas-contratos-instrumento-cobranca/Adicionar Instrumentos de cobrança __ Contratos.gov.br.html'
const UNIDADES = 'paginas-contratos-ic-2026-12/Adicionar unidades __ Contratos.gov.br.html'
const PROCESSO = 'paginas-sei/SEI - 23236.010039_2022-91.html'
const NOTA = 'notas-fiscais/NOTA_1238___IFTO_PALMAS.pdf'
const CONTRATO = { id: '144270', processo: '23236.010039/2022-91', tipoLista: 'PRESTAÇÃO DE SERVIÇOS', contrato: '00011/2022', cnpj: '', fornecedor: 'RG SEGURANCA E VIGILANCIA LTDA' }
// Respostas do site (select2 do Backpack) montadas das páginas salvas do contrato 144270 (ic-preenchido-contrato-144270).
const ITENS = [{ id: 4892196, descricao_itens_para_inst_cobranca: 'Serviço - 00002 - SERVIÇO DE VIGILÂNCIA ARMADA' }, { id: 4892197, descricao_itens_para_inst_cobranca: 'Serviço - 00003 - SERVIÇO DE VIGILÂNCIA ARMADA' }]
const EMPENHOS = [{ id: 14237423, descricao: '2026NE000013 - (UG 158336) - 13.019.295/0002-70 - 15/01/2026 - Saldo Empenho a Liquidar: 78,62' }]
const SUBS = [{ id: 3197, descricao_subelemento: '03 - VIGILANCIA OSTENSIVA' }]
// Linha do item que o site põe na grade (do contrato 144270; serviço: tipo_item_id 150).
const GRADE = { id: 4892196, saldoable_id: 99, valorunitario: '42.705,0200', quantidade: '1.00000000000000000', descricao_item: 'SERVIÇO DE VIGILÂNCIA ARMADA', descricaodetalhadaitem: 'Vigilância', tipo: 'Serviço', tipo_item_id: 150, numero_item_compra: '2', historico_contrato: 'Termo Aditivo - 00002/2026' }
const FALTA = faltam(CADASTRO, UNIDADES, PROCESSO, NOTA)

// Contratos.gov.br falso: a entrada automática leva ao cadastro; os scripts e estilos vêm da pasta salva; o resto fica vazio.
async function servirCadastro (r, { temUg = true } = {}) {
  r.enviados = []
  r.estado = { temUg, apis: [], respostas: { itens: ITENS, empenhos: EMPENHOS, sub: SUBS, grade: [GRADE] } }
  const pasta = path.join(SALVOS, CADASTRO.replace(/\.html$/, '_files'))
  const salvos = fs.readdirSync(pasta)
  await r.contexto.route(u => /^contratos\.(comprasnet|sistema)\.gov\.br$/.test(u.host), async rota => {
    const pedido = rota.request()
    const url = new URL(pedido.url())
    if (/autenticarautomatica/.test(url.pathname)) return rota.fulfill({ status: 302, headers: { location: 'https://contratos.sistema.gov.br/' + url.searchParams.get('destino') }, body: '' })
    if (/instrumento-cobranca\/create$/.test(url.pathname)) { const html = lerSalvo(CADASTRO); return rota.fulfill(respostaHtml(r.estado.temUg ? html : html.replace(/<option value="9298">158336 - [^<]*<\/option>/, ''))) }
    if (/^\/api\/lista(itens|empenhos|subelemento)paraInstrumentoCobranca$/i.test(url.pathname.replace(/paraInstrumentocobranca/i, 'paraInstrumentoCobranca')) || /^\/api\/lista(itens|empenhos|subelemento)parainstrumentocobranca$/.test(url.pathname)) {
      const qual = /itens/.test(url.pathname) ? 'itens' : /empenhos/.test(url.pathname) ? 'empenhos' : 'sub'
      r.estado.apis.push(qual)
      return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ current_page: 1, last_page: 1, data: r.estado.respostas[qual] }) })
    }
    if (url.pathname === '/api/instrumento-cobranca/carregarItensGridParaInstCobranca') { r.estado.apis.push('grade'); return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(url.searchParams.get('saldohistoricoitem_id') ? r.estado.respostas.grade : []) }) }
    if (/^\/consultasaldocontabilempenho\//.test(url.pathname)) return rota.fulfill({ status: 200, contentType: 'text/plain', body: r.estado.saldo || '78,62' })
    if (url.pathname === '/api/unidade') return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [{ id: 9298, codigo: '158336', nomeresumido: 'IFTO/CAMPUS PALMAS' }] }) })
    if (/contratounidadedescentralizada\/create$/.test(url.pathname)) return rota.fulfill(respostaHtml(lerSalvo(UNIDADES)))
    if (/contratounidadedescentralizada$/.test(url.pathname)) {
      r.enviados.push({ metodo: pedido.method(), dados: pedido.postData() })
      if (pedido.method() === 'POST') r.estado.temUg = true
      return rota.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>ok</body></html>' })
    }
    const ext = path.extname(url.pathname)
    const achado = ext && salvos.find(f => f.replace(/_6FLK/, '') === path.basename(url.pathname))
    if (achado) return rota.fulfill({ status: 200, contentType: ext === '.css' ? 'text/css' : 'text/javascript', body: fs.readFileSync(path.join(pasta, achado)) })
    if (pedido.method() === 'POST') r.enviados.push({ metodo: 'POST', dados: pedido.postData(), url: pedido.url() })
    return rota.fulfill({ status: 200, contentType: 'text/html', body: '<html><body></body></html>' })
  })
}

// Do botão do SEI até a aba do cadastro; devolve a aba.
async function abrirCadastro (r, { rel = PROCESSO, contrato = CONTRATO, arquivos = { 'Nota fiscal n': NOTA }, nota = '' } = {}) {
  await configurar(r, { instrumentoCobranca: true, contratosIc: [contrato] })
  const abas = []
  r.contexto.on('page', p => { abas.push(p); p.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) }) })
  const pagina = await abrirSei(r, rel, { arquivos })
  pagina.on('dialog', d => d.accept()) // "Abrir o cadastro assim mesmo" pergunta antes
  await esperar(pagina, async () => (await botoesDaBarra(pagina)).includes('Instrumento de Cobrança'), 80)
  await pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(x => x.textContent.trim() === 'Instrumento de Cobrança').click())
  let j = await esperarJanela(pagina, x => x.botoes.some(b => /^Nota /.test(b.texto) || b.texto.startsWith('Abrir o cadastro')))
  if (j && j.botoes.some(b => /^Nota /.test(b.texto))) { await naJanela(pagina, { clicar: 'Nota ' + nota }); j = await esperarJanela(pagina, x => x.botoes.some(b => b.texto.startsWith('Abrir o cadastro'))) }
  assert.ok(j, comConsola(r, 'sem o botão "Abrir o cadastro"'))
  if (process.env.DEBUGIC) console.log('BOTOES', JSON.stringify(j.botoes))
  if (process.env.DEBUGIC) console.log('JANELA SEI', await pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelector('.corpo').innerText.replace(/\s+/g, ' ')))
  await naJanela(pagina, { clicar: 'Abrir o cadastro' })
  // Notas que não batem com o ateste pedem um segundo clique.
  const segunda = await esperarJanela(pagina, x => x.botoes.some(b => b.texto === 'Abrir o cadastro assim mesmo'), 15)
  if (segunda && segunda.botoes.some(b => b.texto === 'Abrir o cadastro assim mesmo')) await naJanela(pagina, { clicar: 'Abrir o cadastro assim mesmo' })
  await esperar(pagina, async () => abas.some(a => /instrumento-cobranca\/create/.test(a.url())), 80)
  const aba = abas.filter(a => /instrumento-cobranca\/create/.test(a.url())).pop()
  assert.ok(aba, comConsola(r, 'a aba do cadastro não abriu: ' + abas.map(a => a.url()).join(' , ')))
  return aba
}
const quadro = aba => aba.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="preencher-ic"]')
  if (!h) return null
  const raiz = h.shadowRoot
  return { texto: raiz.querySelector('.janela').innerText.replace(/\s+/g, ' '), botoes: [...raiz.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()), links: [...raiz.querySelectorAll('a')].map(a => a.textContent.trim()), vermelhos: [...raiz.querySelectorAll('.aviso.vermelho')].map(a => a.textContent) }
}).catch(() => null)
const esperarQuadro = async (aba, cond, vezes = 100) => { let q = null; for (let i = 0; i < vezes && !(q && cond(q)); i++) { await aba.waitForTimeout(200); q = await quadro(aba) } return q }



// Espera o fim do preenchimento (o quadro deixa de dizer "Preenchendo").
const esperarFim = (aba, vezes = 400) => esperarQuadro(aba, x => /Cadastro preenchido|Não preenchi|Não consegui preencher/.test(x.texto), vezes)
const valores = aba => aba.evaluate(() => Object.fromEntries([...document.querySelectorAll('input[name], select[name]')].filter(e => e.name).map(e => [e.name, e.tagName === 'SELECT' ? (e.selectedOptions[0] || {}).textContent : e.value])))

test('T396 – Preenchimento vai até o fim (itens, empenho, datas), mostra a janela com o resultado e o console diz quanto levou; nada é salvo', { skip: FALTA }, async () => {
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.respostas.itens = [ITENS[0]]
    const aba = await abrirCadastro(r)
    const q = await esperarFim(aba)
    assert.ok(q, comConsola(r, 'o quadro final não apareceu'))
    assert.match(q.texto, /Cadastro preenchido \(não salvo\)/, q.texto)
    assert.doesNotMatch(q.texto, /Não consegui preencher|não respondeu|Receiving end/, q.texto)
    assert.ok(r.consola.some(l => /preenchimento do Instrumento de Cobrança levou \d+ s/.test(l)), comConsola(r, 'tempo no console'))
    const v = await valores(aba)
    assert.equal(v['contratofaturasempenhos[0][valorref]'], '42.705,02')
    assert.match(v['contratofaturasempenhos[0][empenho]'], /^2026NE000013/)
    assert.deepEqual(r.enviados.filter(e => e.metodo === 'POST'), [], 'gravou no site')
  } finally { await r.fechar() }
})

test('T376 – Unidade 158336, item com valor e quantidade do site diferentes (aviso amarelo; fica o valor da nota e quantidade 1), total/referência/empenho = nota; console "cadastro do Instrumento de Cobrança"', { skip: FALTA }, async () => {
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.respostas.itens = [ITENS[0]]
    r.estado.respostas.grade = [{ ...GRADE, valorunitario: '40.000,0000', quantidade: '2.00000000000000000' }]
    const aba = await abrirCadastro(r)
    const q = await esperarFim(aba)
    assert.ok(q, comConsola(r, 'o quadro final não apareceu'))
    const v = await valores(aba)
    assert.equal(v.unidade_id, '158336 - IFTO/CAMPUS PALMAS')
    assert.equal(v['contratofaturasitem[0][quantidade_faturado]'], '1')
    assert.equal(v['contratofaturasitem[0][valorunitario_faturado]'], '42.705,02')
    for (const campo of ['contratofaturasitem[0][valortotal_faturado]', 'contratofaturasmesano[0][valorref]', 'contratofaturasempenhos[0][valorref]']) assert.equal(v[campo], '42.705,02', campo)
    assert.match(q.texto, /Confira:.*(Valor unitário|Quantidade)/, q.texto)
    assert.ok(r.consola.some(l => /cadastro do Instrumento de Cobrança/.test(l)), comConsola(r, 'linhas do cadastro'))
  } finally { await r.fechar() }
})

test('T377 – Ao criar com valor diferente: pergunta listando a diferença; "Cancelar" não cria; "OK" cria; com tudo certo não pergunta e cria', { skip: FALTA }, async () => {
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.respostas.itens = [ITENS[0]]
    const aba = await abrirCadastro(r)
    assert.ok(await esperarFim(aba), comConsola(r, 'o quadro final não apareceu'))
    const perguntas = []
    let resposta = false
    aba.on('dialog', d => { perguntas.push(d.message()); resposta ? d.accept() : d.dismiss() })
    const criar = () => aba.evaluate(() => { const f = document.querySelector('form#crudForm') || document.querySelector('form[method="post"]'); f.requestSubmit() })
    const envios = () => r.enviados.filter(e => e.metodo === 'POST').length
    // O que o site fará ao criar: o formulário envia para o endereço da própria tela (anotado em r.enviados).
    await aba.evaluate(() => { document.querySelector('[name="contratofaturasitem[0][valortotal_faturado]"]').value = '1.000,00' })
    await criar()
    await aba.waitForTimeout(1500)
    assert.equal(perguntas.length, 1, 'perguntas: ' + perguntas.join(' | '))
    assert.match(perguntas[0], /Confira antes de criar[\s\S]*Valor total do item/, perguntas[0])
    assert.equal(envios(), 0, 'Cancelar criou mesmo assim')
    resposta = true
    await criar()
    await esperar(aba, async () => envios() === 1, 40)
    assert.equal(perguntas.length, 2)
    assert.equal(envios(), 1, 'OK não criou')
    // Tudo certo (cadastro novo, o site saiu da tela ao criar): sem pergunta.
    const aba2 = await abrirCadastro(r)
    assert.ok(await esperarFim(aba2), comConsola(r, 'o quadro final do segundo cadastro não apareceu'))
    const perguntas2 = []
    aba2.on('dialog', d => { perguntas2.push(d.message()); d.dismiss() })
    await aba2.evaluate(() => { document.querySelector('form#crudForm, form[method="post"]').requestSubmit() })
    await esperar(aba2, async () => envios() === 2, 40)
    assert.deepEqual(perguntas2, [], 'perguntou com tudo certo')
    assert.equal(envios(), 2, 'não criou com tudo certo')
  } finally { await r.fechar() }
})

const P7600 = 'paginas-sei/SEI - 23236.021489_2026-32.html'
const ATESTE_7600 = 'paginas-sei/SEI - 23236.021489_2026-32_files/controlador_data/controlador_dVvh.html'
const SEM_ANEXO_E_FOLHA = [[/Anexo Instrumento de Cobran.{1,2}a[^"(<]*/g, 'Anexo Outro '], [/Folha de Encaminhamento/g, 'Folha Outra']]
// Ateste mínimo escrito só durante o teste (valor e empresa da nota usada no lugar da nota 7600).
function escreverAteste (cnpj, numero, sei, valor) {
  const nome = `paginas-sei/ateste-e4-${process.pid}-${Math.random().toString(36).slice(2, 6)}.html`
  fs.writeFileSync(path.join(SALVOS, nome), `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Ateste</title></head><body><p>ateste de fatura de materiais</p><p>Empresa: ASSOCIACAO DOS AGRICULTORES FAMILIARES E AGROINDUSTRIAIS</p><p>CNPJ: ${cnpj}</p><p>Número da nota fiscal: ${numero} ( ${sei} )</p><p>Valor da nota fiscal: ${valor} (valor por extenso)</p><p>Palmas, 17 de novembro de 2026.</p></body></html>`, 'utf8')
  return nome
}
test('T398 – Nota com 2 produtos: a aba Itens tem 2 linhas (2859 × 20,05 e 7210 × 12,05, País "Não se aplica"), soma R$ 144.203,45; janela com "Item: 2 linha(s)" e o aviso do valor unitário menor; nada é salvo', { skip: faltam(P7600, ATESTE_7600, 'notas-fiscais/DANFE_16_10_A_15_11.pdf', CADASTRO) }, async () => {
  // O processo 021489 (de contrato) serve de base: a nota dele é trocada pelo DANFE de 2 produtos e o ateste (escrito só durante o teste) combina com ele.
  const copia = copiarProcesso(P7600, 'e4-' + process.pid, [...SEM_ANEXO_E_FOLHA, [/000\.007\.600/g, '000.001.301']])
  const ateste = escreverAteste('34.779.102/0001-79', '1.301', '3679154', 'R$ 144.203,45')
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.respostas.itens = [ITENS[0]]
    const contrato = { ...CONTRATO, processo: '23236.021489/2026-32', fornecedor: 'AGROINDUSTRIAIS' }
    const aba = await abrirCadastro(r, { rel: copia.rel, contrato, arquivos: { 'Nota Fiscal AGROINDUSTRIAIS': 'notas-fiscais/DANFE_16_10_A_15_11.pdf', 'Ateste Fatura Materiais 3400591': ateste }, nota: '1301' })
    const q = await esperarFim(aba)
    assert.ok(q, comConsola(r, 'o quadro final não apareceu'))
    const v = await valores(aba)
    const linha = n => ['valorunitario_faturado', 'quantidade_faturado', 'valortotal_faturado', 'paisfabricacao_id'].map(c => v[`contratofaturasitem[${n}][${c}]`])
    assert.deepEqual(linha(0), ['20,05', '2859', '57.322,95', 'Não se aplica'])
    assert.deepEqual(linha(1), ['12,05', '7210', '86.880,50', 'Não se aplica'])
    assert.equal(v['contratofaturasitem[2][valortotal_faturado]'], undefined, 'mais de 2 linhas')
    assert.match(q.texto, /Item: 2 linha\(s\), uma por produto da nota/, q.texto)
    assert.match(q.texto, /valor unitário da nota \(R\$ 12,05\) menor que o do contrato/, q.texto)
    assert.deepEqual(r.enviados.filter(e => e.metodo === 'POST'), [], 'gravou no site')
  } finally { await r.fechar(); copia.apagar(); fs.rmSync(path.join(SALVOS, ateste), { force: true }) }
})

test('T396, T466 – Cadastro da nota 7600 (NOTA_12): número 7600, série 1 e valor 15.974,15; preenche até o fim; o quadro aparece desde o início no canto esquerdo de baixo', { skip: faltam(P7600, ATESTE_7600, 'notas-fiscais/NOTA_12.pdf', CADASTRO) }, async () => {
  const copia = copiarProcesso(P7600, 'e4-' + process.pid, SEM_ANEXO_E_FOLHA)
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.respostas.itens = [ITENS[0]]
    const contrato = { ...CONTRATO, processo: '23236.021489/2026-32', fornecedor: 'AGROINDUSTRIAIS' }
    const aba = await abrirCadastro(r, { rel: copia.rel, contrato, arquivos: { 'Nota Fiscal AGROINDUSTRIAIS': 'notas-fiscais/NOTA_12.pdf', 'Ateste Fatura Materiais 3400591': ATESTE_7600 }, nota: '7600' })
    // Posição do quadro assim que aparece (antes de acabar o preenchimento).
    const onde = await aba.evaluate(() => { const h = document.querySelector('[data-extensao-ifto="preencher-ic"]'); const b = h && h.shadowRoot.querySelector('.janela').getBoundingClientRect(); return b && { esquerda: b.left, baixo: window.innerHeight - b.bottom, largura: window.innerWidth, altura: window.innerHeight } })
    assert.ok(onde, comConsola(r, 'o quadro não apareceu de início'))
    assert.ok(onde.esquerda < onde.largura / 2 && onde.baixo < onde.altura / 2, 'quadro fora do canto esquerdo de baixo: ' + JSON.stringify(onde))
    const q = await esperarFim(aba)
    assert.match(q.texto, /Cadastro preenchido \(não salvo\)/, q.texto)
    assert.ok(r.consola.some(l => /preenchimento do Instrumento de Cobrança levou \d+ s/.test(l)), comConsola(r, 'tempo'))
    const v = await valores(aba)
    assert.deepEqual([v.numero, v.serie], ['7600', '1'])
    assert.equal(v['contratofaturasmesano[0][valorref]'], '15.974,15')
    assert.equal(v['contratofaturasempenhos[0][valorref]'], '15.974,15')
    assert.deepEqual(r.enviados.filter(e => e.metodo === 'POST'), [], 'gravou no site')
  } finally { await r.fechar(); copia.apagar() }
})
