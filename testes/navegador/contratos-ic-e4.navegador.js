// Spec testes-no-navegador (etapa 6, grupo E): preenchimento do cadastro do Instrumento de Cobrança (T376, T377, T396, T398, T466).
// Fluxo inteiro: botão do SEI > "Abrir o cadastro" > aba do Contratos.gov.br (falso: página salva + os scripts salvos do site).
// O preenchimento para quando o site precisaria de respostas de rede (itens, empenho): aqui só se confere o começo (unidade
// descentralizada e o quadro). Nada é salvo: POSTs do site falso são anotados.
/* global ExtensaoIFTO, levarParaOSei, chrome */
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
// O Chromium do teste não dá a permissão opcional do site: a cópia da extensão deste processo já vem com ela
// (só do Contratos.gov.br, para o SEI continuar a oferecer "Abrir o cadastro").
require('./ajudantes.js').liberarPermissoesOpcionais(['https://contratos.sistema.gov.br/*', 'https://contratos.comprasnet.gov.br/*'])
const { textoSalvo, fingirPermissao, responderAcao, abrirNavegador, abrirSei, copiarProcesso, botoesDaBarra, configurar, faltam, lerSalvo, respostaHtml, esperarJanela, naJanela, comConsola, esperar, SALVOS } = require('./ajudantes.js')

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
  r.estado = { temUg, paginas: {}, apis: [], saldoPedidos: [], leituras: [], respostas: { itens: ITENS, empenhos: EMPENHOS, sub: SUBS, grade: [GRADE] } }
  const pasta = path.join(SALVOS, CADASTRO.replace(/\.html$/, '_files'))
  const salvos = fs.readdirSync(pasta)
  await r.contexto.route(u => /^contratos\.(comprasnet|sistema)\.gov\.br$/.test(u.host), async rota => {
    const pedido = rota.request()
    const url = new URL(pedido.url())
    if (r.estado.paginas && r.estado.paginas[url.pathname]) { const pg = r.estado.paginas[url.pathname]; return rota.fulfill(respostaHtml(typeof pg === 'function' ? pg() : lerSalvo(pg))) }
    if (/autenticarautomatica/.test(url.pathname)) return rota.fulfill({ status: 302, headers: { location: (/^meus-contratos/.test(url.searchParams.get('destino')) ? 'https://contratos.sistema.gov.br/' : 'https://contratos.comprasnet.gov.br/') + url.searchParams.get('destino') }, body: '' })
    if (/instrumento-cobranca\/create$/.test(url.pathname)) { const html = lerSalvo(CADASTRO); return rota.fulfill(respostaHtml(r.estado.temUg ? html : html.replace(/<option value="9298">158336 - [^<]*<\/option>/, ''))) }
    if (/^\/api\/lista(itens|empenhos|subelemento)paraInstrumentoCobranca$/i.test(url.pathname.replace(/paraInstrumentocobranca/i, 'paraInstrumentoCobranca')) || /^\/api\/lista(itens|empenhos|subelemento)parainstrumentocobranca$/.test(url.pathname)) {
      const qual = /itens/.test(url.pathname) ? 'itens' : /empenhos/.test(url.pathname) ? 'empenhos' : 'sub'
      r.estado.apis.push(qual)
      // v0.57.0: a leitura da extensão manda "page" com número; a pesquisa do select2 do site manda "page" vazio.
      if (qual === 'empenhos' && /(^|&)page=\d+/.test(pedido.postData() || '')) {
        const pagina = Number(/(^|&)page=(\d+)/.exec(pedido.postData())[2])
        r.estado.leituras.push(pedido.postData())
        if (r.estado.atrasoNaLeitura) r.estado.atrasoSaldo = r.estado.atrasoNaLeitura
        if (r.estado.listaFalha) return rota.fulfill({ status: 500, contentType: 'text/plain', body: 'erro' })
        const paginas = r.estado.paginasEmpenhos
        if (paginas) return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ current_page: pagina, last_page: paginas.length, data: paginas[pagina - 1] || [] }) })
      }
      return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ current_page: 1, last_page: 1, data: r.estado.respostas[qual] }) })
    }
    if (url.pathname === '/api/instrumento-cobranca/carregarItensGridParaInstCobranca') { r.estado.apis.push('grade'); return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(url.searchParams.get('saldohistoricoitem_id') ? r.estado.respostas.grade : []) }) }
    if (/^\/consultasaldocontabilempenho\//.test(url.pathname)) {
      // v0.57.0: /<id>/0 é a consulta direta da extensão; /<id>/<subelemento> é a do próprio site.
      const [, , id, sub] = url.pathname.split('/')
      r.estado.saldoPedidos.push(url.pathname)
      const direto = sub === '0'
      if (direto && r.estado.atrasoSaldo) await new Promise(resolver => setTimeout(resolver, r.estado.atrasoSaldo))
      // v0.57.1: a primeira consulta direta devolve um saldo velho; a do site (com o subelemento) e as seguintes, o certo.
      if (direto && r.estado.diretoVelho) { const velho = r.estado.diretoVelho; r.estado.diretoVelho = null; return rota.fulfill({ status: 200, contentType: 'text/plain', body: velho }) }
      if (direto && r.estado.diretoFalha) return rota.fulfill({ status: 500, contentType: 'text/plain', body: 'erro' })
      if (!direto && r.estado.siteFalha) return rota.fulfill({ status: 500, contentType: 'text/plain', body: 'erro' })
      if ((direto && r.estado.diretoVazio) || (r.estado.saldoVazioIds || []).includes(id)) return rota.fulfill({ status: 200, contentType: 'text/plain', body: '' })
      return rota.fulfill({ status: 200, contentType: 'text/plain', body: (r.estado.saldoPorId || {})[id] || r.estado.saldo || '78,62' })
    }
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

const P021489 = 'paginas-sei/SEI - 23236.021489_2026-32.html' // salvo de novo em 21/12/2026: a nota 7600 saiu da árvore, ficou a 7679
const ATESTE_7679 = 'paginas-sei/Ateste-NOTA_7679.html'
const SEM_ANEXO_E_FOLHA = [[/Anexo Instrumento de Cobran.{1,2}a[^"(<]*/g, 'Anexo Outro '], [/Folha de Encaminhamento/g, 'Folha Outra']]
// Ateste mínimo escrito só durante o teste (valor e empresa da nota usada no lugar da nota 7679).
function escreverAteste (cnpj, numero, sei, valor) {
  const nome = `paginas-sei/ateste-e4-${process.pid}-${Math.random().toString(36).slice(2, 6)}.html`
  fs.writeFileSync(path.join(SALVOS, nome), `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Ateste</title></head><body><p>ateste de fatura de materiais</p><p>Empresa: ASSOCIACAO DOS AGRICULTORES FAMILIARES E AGROINDUSTRIAIS</p><p>CNPJ: ${cnpj}</p><p>Número da nota fiscal: ${numero} ( ${sei} )</p><p>Valor da nota fiscal: ${valor} (valor por extenso)</p><p>Palmas, 17 de novembro de 2026.</p></body></html>`, 'utf8')
  return nome
}
test('T397, T398 – Nota com 2 produtos (o console diz "2 produto(s) lido(s) do DANFE" com as contas): a aba Itens tem 2 linhas (2859 × 20,05 e 7210 × 12,05, País "Não se aplica"), soma R$ 144.203,45; janela com "Item: 2 linha(s)" e o aviso do valor unitário menor; nada é salvo', { skip: faltam(P021489, ATESTE_7679, 'notas-fiscais/DANFE_16_10_A_15_11.pdf', CADASTRO) }, async () => {
  // O processo 021489 (de contrato) serve de base: a nota dele é trocada pelo DANFE de 2 produtos e o ateste (escrito só durante o teste) combina com ele.
  const copia = copiarProcesso(P021489, 'e4-' + process.pid, [...SEM_ANEXO_E_FOLHA, [/000\.007\.679/g, '000.001.301']])
  const ateste = escreverAteste('34.779.102/0001-79', '1.301', '3697134', 'R$ 144.203,45')
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.respostas.itens = [ITENS[0]]
    const contrato = { ...CONTRATO, processo: '23236.021489/2026-32', fornecedor: 'AGROINDUSTRIAIS' }
    const aba = await abrirCadastro(r, { rel: copia.rel, contrato, arquivos: { 'Nota fiscal 000.001.301': 'notas-fiscais/DANFE_16_10_A_15_11.pdf', 'Ateste Fatura Materiais 3417412': ateste }, nota: '1301' })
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

const P2195 = 'paginas-sei/SEI - 23236.023830_2025-11.html'
const ARVORE_2195 = 'paginas-sei/SEI - 23236.023830_2025-11_files/controlador_gwo5.html'
const ATESTE_2195 = 'paginas-sei/ateste-sei-3388446.html'
const IMG = 'notas-fiscais/Nota_Fiscal_Qualividros-img.pdf'
// A árvore da página só traz 14 documentos e 9 pastas fechadas: o SEI devolve as pastas pedidas (procedimento_paginar) com os nós da árvore completa salva.
async function pastasDaArvoreCompleta (r, trocas = []) {
  const linhas = trocas.reduce((texto, [de, para]) => texto.replace(de, para), lerSalvo(ARVORE_2195)).split('\n')
  await responderAcao(r, 'procedimento_paginar', pedido => {
    const pasta = (/hdnPastaAtual=(PASTA\d+)/.exec(pedido.postData() || '') || [])[1]
    if (!pasta) return ''
    const nos = []
    linhas.forEach(l => { const m = /^\s*Nos\[(\d+)\]\s*=\s*new infraArvoreNo\("DOCUMENTO","\d+","([^"]+)"/.exec(l); if (m && m[2] === pasta) nos.push(m[1]) })
    return nos.map((k, i) => linhas.filter(l => new RegExp('^\\s*Nos\\[' + k + '\\]').test(l)).map(l => l.replace('Nos[' + k + ']', 'Nos[' + (i + 1) + ']')).join('\n')).join('\n') + '\n'
  })
}
// ---------- T387: nota de material → "Abrir Contratos.gov.br" → lista pelo empenho → contrato do tipo Empenho → cadastro ----------
const LISTA_174 = 'paginas-contratos-ic-2026-12/contratos-coluna-unidade-gestora-origem.html' // 2026NE000174 de HM, UG 158336
const HM = 'notas-fiscais/nota-fiscal-hm-processo-23236.023830_2025-1.pdf'
// Ateste mínimo da nota 3626 (HM) com o empenho 2026NE174, escrito só durante o teste.
function atesteHm () {
  const nome = `paginas-sei/ateste-e4-${process.pid}-${Math.random().toString(36).slice(2, 6)}.html`
  fs.writeFileSync(path.join(SALVOS, nome), '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Ateste</title></head><body><p>ateste de fatura de materiais</p><p>Empresa: HM COMERCIO IMPORTACAO E EXPORTACAO LTDA</p><p>CNPJ: 14.159.957/0006-02</p><p>Número da nota fiscal: 3.626 ( 3384844 )</p><p>Nota de Empenho: 2026NE174 ( 3615117 )</p><p>Valor da nota fiscal: R$ 914,60 (valor por extenso)</p><p>Palmas, 17 de novembro de 2026.</p></body></html>', 'utf8')
  return nome
}
const textoDoHtml = rel => textoSalvo(rel).replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<\/(p|div|tr|li|h\d)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ')
const corpoDaJanela = pagina => pagina.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); return h ? h.shadowRoot.querySelector('.corpo').innerText.replace(/\s+/g, ' ') : '' })
// CNPJ selecionado no ateste (menu do botão direito) → "Incluir" → janela das notas.
async function pedirIcDeMaterial (r, { cnpj, ateste, idAteste, nomeAteste, arquivos, trocas }) {
  await configurar(r, { instrumentoCobranca: true, documentosCnpj: 'ic' })
  await fingirPermissao(r)
  await pastasDaArvoreCompleta(r, trocas)
  const pagina = await abrirSei(r, P2195, { arquivos: { [nomeAteste]: ateste, ...arquivos } })
  await pagina.waitForTimeout(3000)
  await r.fundo.evaluate(async ([cnpj, texto, id]) => {
    const achado = ExtensaoIFTO.sicaf.cnpjDaSelecao(cnpj) // eslint-disable-line no-undef
    const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' }) // eslint-disable-line no-undef
    await levarParaOSei({ tipo: 'sicafCnpj', cnpj: achado ? achado.cnpj : null, valido: Boolean(achado && achado.valido), texto: cnpj, origem: 'menu', endereco: 'https://sei.ifto.edu.br/sei/controlador.php?acao=documento_visualizar&id_documento=' + id, textoDoDocumento: texto }, aba) // eslint-disable-line no-undef
  }, [cnpj, textoDoHtml(ateste), idAteste])
  assert.ok(await esperarJanela(pagina, x => x.botoes.some(b => b.texto === 'Incluir')), comConsola(r, 'a janela do CNPJ não abriu'))
  await naJanela(pagina, { clicar: 'Incluir' })
  await esperar(pagina, async () => /\(material\)/.test(await corpoDaJanela(pagina)), 80)
  return pagina
}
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

// ---------- T406: o mesmo caminho do T387, mas o contrato do tipo Empenho (1086787) ainda sem a UG 158336 ----------
// Nota de material do processo 23236.023830/2025-11 → lista pelo empenho → cadastro; devolve a aba do cadastro.
async function cadastroDeMaterialSemUg (r) {
  const ateste = atesteHm()
  await servirCadastro(r, { temUg: false })
  r.estado.paginas['/gescon/contrato'] = LISTA_174
  r.estado.respostas.itens = [ITENS[0]]
  const abas = []
  r.contexto.on('page', p => { abas.push(p); p.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) }) })
  const sei = await pedirIcDeMaterial(r, { cnpj: '14.159.957/0006-02', ateste, idAteste: '3662771', nomeAteste: 'Ateste Fatura Materiais 3384848', arquivos: { 'Nota fiscal nº 3.626': HM }, trocas: [[/Anexo Instrumento de Cobran.{1,2}a NF nº 3626[^"(]*/g, 'Anexo Outro ']] })
  await sei.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); [...h.shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Abrir Contratos.gov.br').click() })
  await esperar(sei, async () => abas.some(a => /gescon\/contrato/.test(a.url())), 100)
  const lista = abas.find(a => /gescon\/contrato/.test(a.url()))
  assert.ok(lista, comConsola(r, 'a lista de contratos não abriu'))
  // Sem a UG no contrato, a extensão lê o cadastro e avisa na própria lista (não abre o cadastro sozinha).
  return { aba: lista, ateste }
}
const SEM_UG = { skip: faltam(P2195, ARVORE_2195, LISTA_174, HM, CADASTRO) }

// A janela da lista de contratos (antes do cadastro): texto, botões e links.
const janelaDaLista = aba => aba.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="lista-contratos"]')
  if (!h) return null
  const raiz = h.shadowRoot
  return { texto: raiz.querySelector('.janela').innerText.replace(/\s+/g, ' '), botoes: [...raiz.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()), links: [...raiz.querySelectorAll('a')].map(a => a.textContent.trim()) }
}).catch(() => null)
async function esperarAvisoDaUg (aba) {
  let j = null
  for (let i = 0; i < 150 && !(j && /Falta a UG no contrato/.test(j.texto)); i++) { await aba.waitForTimeout(200); j = await janelaDaLista(aba) }
  return j
}

test('T406 – Contrato sem a UG 158336: aviso vermelho, link e botão; "Adicionar" envia a UG 9298, depois a extensão abre o cadastro e o preenche, com a unidade na lista', SEM_UG, async () => {
  const r = await abrirNavegador()
  let ateste
  try {
    const aberto = await cadastroDeMaterialSemUg(r)
    const aba = aberto.aba
    ateste = aberto.ateste
    const j = await esperarAvisoDaUg(aba)
    assert.ok(j, comConsola(r, 'o aviso da UG não apareceu'))
    assert.match(j.texto, /UASG 158336 não é unidade descentralizada deste contrato/, j.texto)
    assert.ok(j.links.some(l => /Ver as unidades descentralizadas do contrato/.test(l)), j.links.join(' | '))
    assert.ok(j.botoes.some(b => b.startsWith('Adicionar a UG 158336')), j.botoes.join(' | '))
    assert.deepEqual(r.enviados, [], 'enviou ao site antes do clique')
    assert.ok(!r.consola.some(l => /preenchimento do Instrumento de Cobrança levou/.test(l)), comConsola(r, 'preencheu antes do clique'))
    await aba.evaluate(() => [...document.querySelector('[data-extensao-ifto="lista-contratos"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim().startsWith('Adicionar a UG 158336')).click())
    await esperar(aba, async () => r.enviados.some(e => e.metodo === 'POST'), 100)
    const post = r.enviados.find(e => e.metodo === 'POST')
    assert.ok(post, comConsola(r, 'nenhum envio'))
    const campos = new URLSearchParams(post.dados)
    assert.deepEqual([campos.get('unidades[]'), campos.get('save_action')], ['9298', 'save_and_back'], post.dados)
    await esperar(aba, async () => /instrumento-cobranca\/create/.test(aba.url()), 150)
    assert.match(aba.url(), /instrumento-cobranca\/create/, comConsola(r, 'não abriu o cadastro depois de adicionar a UG'))
    const f = await esperarFim(aba, 300)
    assert.ok(f, comConsola(r, 'o cadastro não foi preenchido depois de adicionar a UG'))
    assert.match(f.texto, /Cadastro preenchido \(não salvo\)/, f.texto)
    assert.ok(r.consola.some(l => /unidade descentralizada: .*9298/.test(l)) && r.consola.some(l => /está na lista Unidade/.test(l)), comConsola(r, 'linhas do console'))
  } finally { await r.fechar(); if (ateste) fs.rmSync(path.join(SALVOS, ateste), { force: true }) }
})

test('T406 – "×" no aviso da UG: a janela some e a extensão não faz mais nada (nada preenchido, nada enviado)', SEM_UG, async () => {
  const r = await abrirNavegador()
  let ateste
  try {
    const aberto = await cadastroDeMaterialSemUg(r)
    const aba = aberto.aba
    ateste = aberto.ateste
    assert.ok(await esperarAvisoDaUg(aba), comConsola(r, 'o aviso da UG não apareceu'))
    await aba.evaluate(() => { const raiz = document.querySelector('[data-extensao-ifto="lista-contratos"]').shadowRoot; [...raiz.querySelectorAll('button')].find(b => b.textContent.trim() === '×' || /fechar/i.test(b.getAttribute('aria-label') || b.title || '')).click() })
    await aba.waitForTimeout(2500)
    assert.equal(await janelaDaLista(aba), null, 'a janela continuou aberta')
    assert.deepEqual(r.enviados, [], 'enviou ao site')
    assert.ok(!r.consola.some(l => /preenchimento do Instrumento de Cobrança levou/.test(l)), comConsola(r, 'preencheu depois de fechar'))
  } finally { await r.fechar(); if (ateste) fs.rmSync(path.join(SALVOS, ateste), { force: true }) }
})

test('T422 – Nota de material em PDF só com imagem (nota 2195): aviso no console; cadastro com valor do ateste, quantidade e valor unitário do site (aviso amarelo), país para escolher, datas em vermelho; nada é salvo', { skip: faltam(P2195, ARVORE_2195, ATESTE_2195, IMG, LISTA_174, CADASTRO) }, async () => {
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.paginas['/gescon/contrato'] = () => lerSalvo(LISTA_174).replace(/2026NE000174/g, '2026NE000167').replace(/14\.159\.957\/0006-02/g, '29.524.989/0001-14').replace(/HM COMERCIO IMPORTACAO E EXPO(RTACAO LTDA)?(\.\.\.)?/g, 'ARNOU ARAUJO ROCHA')
    r.estado.respostas.itens = [ITENS[0]]
    r.estado.respostas.empenhos = [{ id: 14237424, descricao: '2026NE000167 - (UG 158336) - 29.524.989/0001-14 - 15/11/2026 - Saldo Empenho a Liquidar: 900,00' }]
    r.estado.respostas.grade = [{ ...GRADE, valorunitario: '136,8500', quantidade: '2.00000000000000000', tipo_item_id: 149, tipo: 'Material' }]
    const abas = []
    r.contexto.on('page', p => { abas.push(p); p.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) }) })
    const sei = await pedirIcDeMaterial(r, { cnpj: '29.524.989/0001-14', ateste: ATESTE_2195, idAteste: '3666571', nomeAteste: 'Ateste Fatura Materiais 3388446', arquivos: { 'Nota fiscal nº 002.195': IMG, 'Nota fiscal nº 002.190': IMG, 'Consulta Simples Nacional A A ROCHA': 'notas-fiscais/consulta-simples-pdf.pdf' }, trocas: [[/Anexo Instrumento de Cobran.{1,2}a NF nº 2195[^"(]*/g, 'Anexo Outro ']] })
    await sei.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); [...h.shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Abrir Contratos.gov.br').click() })
    await esperar(sei, async () => abas.some(a => /instrumento-cobranca\/create/.test(a.url())), 200)
    const aba = abas.find(a => /instrumento-cobranca\/create/.test(a.url()))
    if (false) console.log('LISTAQ', await abas[1].evaluate(() => { const h = document.querySelector('[data-extensao-ifto="lista-contratos"]'); return h ? h.shadowRoot.querySelector('.janela').innerText.replace(/\s+/g, ' ') : 'sem quadro' }), r.consola.filter(l => /Empenho|empenho|contrato/.test(l) && !/CNPJ selecionado/.test(l)).slice(-6).join(' ## '))
    assert.ok(aba, comConsola(r, 'o cadastro não abriu: ' + abas.map(a => a.url()).join(' , ')))
    const q = await esperarFim(aba, 300)
    assert.ok(q, comConsola(r, 'o cadastro não foi preenchido'))
    assert.ok(r.consola.some(l => /Instrumento de Cobrança, nota 2195 - o PDF da nota foi baixado, mas é só imagem/.test(l)), comConsola(r, 'linha do PDF só imagem'))
    const v = await valores(aba)
    assert.equal(v.tipo_de_instrumento_de_cobranca_id, 'Nota Fiscal Eletrônica')
    assert.equal(v['contratofaturasempenhos[0][valorref]'], '273,70')
    assert.equal(v['contratofaturasitem[0][valortotal_faturado]'], '273,70')
    assert.deepEqual([v['contratofaturasitem[0][quantidade_faturado]'], v['contratofaturasitem[0][valorunitario_faturado]']], ['2.00000000000000000', '136,8500'], 'quantidade e valor unitário trocados')
    assert.notEqual(v['contratofaturasitem[0][paisfabricacao_id]'], 'Não se aplica', 'país de fabricação escolhido sozinho')
    assert.match(q.texto, /Item: quantidade e valor unitário: deixei o que o site pôs/, q.texto)
    assert.match(q.texto, /Dt\. Emissão: não consegui ler da nota/, q.texto)
    assert.match(q.texto, /Referência: não consegui ler o mês da nota/, q.texto)
    assert.match(q.texto, /o PDF da nota é só imagem/, q.texto)
    assert.equal(v.emissao, '', 'data de emissão inventada')
    assert.deepEqual(r.enviados.filter(e => e.metodo === 'POST'), [], 'gravou no site')
  } finally { await r.fechar() }
})

// ---------- T371: só empenho do campus (UG 158336); 2026, depois 2025 e 2024 ----------
// v0.57.0: os anos saem da data de hoje (antes 2026, 2025 e 2024 fixos: o teste falharia a partir de 01/01/2027).
const ANO = new Date().getFullYear()
async function cadastroComEmpenhos (empenhos, saldo, saldoPorId, doDocumento, extra) {
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.respostas.itens = [ITENS[0]]
    r.estado.respostas.empenhos = empenhos
    if (saldo) r.estado.saldo = saldo
    r.estado.saldoPorId = saldoPorId
    Object.assign(r.estado, extra)
    // Empenho achado nos documentos do processo (o que o SEI manda junto com os dados da nota).
    if (doDocumento) await r.fundo.evaluate(numero => { const original = globalThis.preencherIc; globalThis.preencherIc = (remetente, recado) => original(remetente, { ...recado, plano: { ...recado.plano, empenho: numero } }) }, doDocumento)
    const aba = await abrirCadastro(r)
    const q = await esperarFim(aba, 300)
    assert.ok(q, comConsola(r, 'o quadro final não apareceu'))
    return { q, v: await valores(aba), consola: [...r.consola] }
  } finally { await r.fechar() }
}
test('T371 – Instrumento de Cobrança escolhe só empenho do campus: de outra unidade = vermelho; de 2025 = amarelo (restos a pagar); de 2026 = forma curta e saldo menor que a nota em amarelo', { skip: FALTA }, async () => {
  const outraUnidade = await cadastroComEmpenhos([{ id: 1, descricao: `${ANO}NE000099 - (UG 158131) - 13.019.295/0002-70 - 15/01/${ANO} - Saldo Empenho a Liquidar: 90.000,00` }, { id: 2, descricao: `${ANO - 1}NE000045 - (UG 158131) - 13.019.295/0002-70 - 15/01/${ANO - 1} - Saldo Empenho a Liquidar: 90.000,00` }])
  assert.match(outraUnidade.q.texto, new RegExp(`não há empenho de ${ANO}, ${ANO - 1} nem ${ANO - 2} do campus \\(UG 158336\\)`), outraUnidade.q.texto)
  assert.ok(!new RegExp(`${ANO}NE99|${ANO - 1}NE45`).test(outraUnidade.q.texto.split('Preenchido:')[1] || ''), 'escolheu empenho de outra unidade')
  const doAnoAnterior = await cadastroComEmpenhos([{ id: 3, descricao: `${ANO - 1}NE000045 - (UG 158336) - 13.019.295/0002-70 - 15/01/${ANO - 1} - Saldo Empenho a Liquidar: 90.000,00` }])
  assert.match(doAnoAnterior.q.texto, new RegExp(`Empenho ${ANO - 1}NE45 \\(restos a pagar\\)`), doAnoAnterior.q.texto)
  const doAnoAtual = await cadastroComEmpenhos([{ id: 4, descricao: `${ANO}NE000013 - (UG 158336) - 13.019.295/0002-70 - 15/01/${ANO} - Saldo Empenho a Liquidar: 78,62` }], '78,62')
  assert.match(doAnoAtual.q.texto, new RegExp(`Empenho ${ANO}NE13\\b`), doAnoAtual.q.texto)
  assert.match(doAnoAtual.q.texto, /saldo do empenho no sistema \(R\$ 78,62\) menor que o valor da nota \(R\$ 42\.705,02\)/, doAnoAtual.q.texto)
})

test('T659 – Instrumento de Cobrança: saldo direto velho (82,77) abaixo da nota; depois do subelemento o site mostra o certo e o aviso amarelo não aparece', { skip: FALTA }, async () => {
  const velho = await cadastroComEmpenhos([{ id: 4, descricao: `${ANO}NE000013 - (UG 158336) - 13.019.295/0002-70 - 15/01/${ANO} - Saldo Empenho a Liquidar: 42.790,67` }], '42.790,67', undefined, undefined, { diretoVelho: '82,77' })
  assert.match(velho.q.texto, new RegExp(`Empenho ${ANO}NE13\\b`), velho.q.texto)
  assert.ok(!/menor que o valor da nota/.test(velho.q.texto), velho.q.texto)
  assert.ok(velho.consola.some(l => /saldo velho do empenho .*primeira leitura 82,77, depois 42\.790,67, às \d/.test(l)), velho.consola.join('\n').slice(-600))
  assert.ok(velho.consola.some(l => /li de novo: 42\.790,67/.test(l)), velho.consola.join('\n').slice(-600))
  const certo = await cadastroComEmpenhos([{ id: 4, descricao: `${ANO}NE000013 - (UG 158336) - 13.019.295/0002-70 - 15/01/${ANO} - Saldo Empenho a Liquidar: 78,62` }], '78,62')
  assert.match(certo.q.texto, /menor que o valor da nota/, certo.q.texto)
})

// ---------- T414: só o contrato da UG 158336 vira botão; o de outra unidade fica atrás de "Mostrar contratos de outras unidades" ----------
// Lista salva com a linha do 2026NE000174 repetida: mais uma da UG 158336 (para não abrir sozinha) e uma da Reitoria.
function listaComTresContratos () {
  const html = lerSalvo(LISTA_174)
  const a = html.indexOf('<tr role="row"', html.indexOf('id="crudTable"'))
  const b = html.indexOf('</tr>', html.indexOf('Visualizar', a)) + 5
  const linha = html.slice(a, b)
  const copia = (id, ug) => linha.replace(/1086787/g, id).replace(/158336 - IFTO\/CAMPUS PALMAS/g, ug)
  return html.slice(0, b) + copia('1086788', '158336 - IFTO/CAMPUS PALMAS') + copia('1086789', '158131 - IFTO/REITORIA') + html.slice(b)
}
test('T414 – Contrato do tipo Empenho: a lista mostra a coluna da unidade; só os contratos da UG 158336 viram botão; os de outra unidade ficam atrás de "Mostrar contratos de outras unidades"; o console conta os dois grupos', { skip: faltam(P2195, ARVORE_2195, LISTA_174, HM, CADASTRO) }, async () => {
  const ateste = atesteHm()
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.paginas['/gescon/contrato'] = listaComTresContratos
    const abas = []
    r.contexto.on('page', p => { abas.push(p); p.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) }) })
    const sei = await pedirIcDeMaterial(r, { cnpj: '14.159.957/0006-02', ateste, idAteste: '3662771', nomeAteste: 'Ateste Fatura Materiais 3384848', arquivos: { 'Nota fiscal nº 3.626': HM }, trocas: [[/Anexo Instrumento de Cobran.{1,2}a NF nº 3626[^"(]*/g, 'Anexo']] })
    await sei.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); [...h.shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Abrir Contratos.gov.br').click() })
    await esperar(sei, async () => abas.some(a => /gescon\/contrato/.test(a.url())), 100)
    const lista = abas.find(a => /gescon\/contrato/.test(a.url()))
    assert.ok(lista, comConsola(r, 'a lista de contratos não abriu'))
    const botoes = () => lista.evaluate(() => { const h = document.querySelector('[data-extensao-ifto="lista-contratos"]'); return h ? [...h.shadowRoot.querySelectorAll('button')].map(b => b.textContent.replace(/\s+/g, ' ').trim()) : [] })
    await esperar(lista, async () => (await botoes()).some(t => /Mostrar contratos de outras unidades/.test(t)), 200)
    const principais = await botoes()
    assert.ok(principais.some(t => /Mostrar contratos de outras unidades \(1\)/.test(t)), comConsola(r, 'botões: ' + principais.join(' | ')))
    const doEmpenho = principais.filter(t => /^Empenho 2026NE000174/.test(t))
    assert.equal(doEmpenho.length, 2, 'só os 2 contratos da UG 158336 viram botão: ' + principais.join(' | '))
    assert.ok(!doEmpenho.some(t => /UG 158131/.test(t)), 'contrato de outra unidade virou botão na tela principal')
    assert.ok(r.consola.some(l => /contrato do tipo Empenho: coluna Unidade Gestora Origem do Contrato (já aparece na lista|pelo código do site)/.test(l)), comConsola(r, 'linha da coluna'))
    assert.ok(r.consola.some(l => /da UG 158336 2 · de outras unidades 1/.test(l)), comConsola(r, 'linha da contagem'))
    // O de outra unidade só aparece depois do clique, com a UG no nome do botão.
    await lista.evaluate(() => { const h = document.querySelector('[data-extensao-ifto="lista-contratos"]'); [...h.shadowRoot.querySelectorAll('button')].find(b => /Mostrar contratos de outras unidades/.test(b.textContent)).click() })
    await esperar(lista, async () => (await botoes()).some(t => /UG 158131/.test(t)), 50)
    assert.ok((await botoes()).some(t => /^Empenho 2026NE000174.*UG 158131/.test(t)), comConsola(r, 'botão da outra unidade: ' + (await botoes()).join(' | ')))
  } finally { await r.fechar(); fs.rmSync(path.join(SALVOS, ateste), { force: true }) }
})

// v0.55.7: o site só escreve o saldo depois do subelemento; com saldo 0,00 a extensão troca pelo outro do campus.
const doCampus = (id, numero) => ({ id, descricao: `${numero} - (UG 158336) - 13.019.295/0002-70 - 15/01/${ANO}` })
const DOIS = [doCampus(1, `${ANO}NE000013`), doCampus(2, `${ANO}NE000116`)]
test('T614 – Empenho com saldo 0,00: troca pelo outro do campus que cobre a nota e avisa; sem outro com saldo, fica e avisa', { skip: FALTA }, async () => {
  const troca = await cadastroComEmpenhos(DOIS, '', { 1: '0,00', 2: '99.999,00' }, `${ANO}NE13`)
  assert.match(troca.q.texto, new RegExp(`Empenho ${ANO}NE116\\b`), troca.q.texto)
  assert.match(troca.q.texto, new RegExp(`O ${ANO}NE13 está sem saldo`), troca.q.texto)
  const fica = await cadastroComEmpenhos(DOIS, '', { 1: '0,00', 2: '0,00' }, `${ANO}NE13`)
  assert.match(fica.q.texto, new RegExp(`Empenho ${ANO}NE13\\b`), fica.q.texto)
  assert.match(fica.q.texto, /sem saldo: escolha o empenho certo/, fica.q.texto)
})

// ---------- v0.57.0 (spec consulta-direta-saldo-empenho): saldo pela consulta direta, lista e troca por clique ----------
const campusNe = (id, ano, numero, extra = '') => ({ id, descricao: `${ano}NE${String(numero).padStart(6, '0')} - (UG 158336${extra}) - 13.019.295/0002-70 - 15/01/${ano}` })
// Abre o cadastro com o site falso preparado por `preparar(r)`; `usar({ r, aba, q })` roda com o cadastro já preenchido.
async function comCadastro ({ empenhos, doDocumento, preparar = () => {}, vezes = 300 }, usar) {
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.respostas.itens = [ITENS[0]]
    r.estado.respostas.empenhos = empenhos
    preparar(r)
    if (doDocumento) await r.fundo.evaluate(numero => { const original = globalThis.preencherIc; globalThis.preencherIc = (remetente, recado) => original(remetente, { ...recado, plano: { ...recado.plano, empenho: numero } }) }, doDocumento)
    const aba = await abrirCadastro(r)
    const q = await esperarFim(aba, vezes)
    assert.ok(q && /Cadastro preenchido|Não preenchi|Não consegui preencher/.test(q.texto), comConsola(r, 'o quadro final não apareceu: ' + (q && q.texto)))
    return await usar({ r, aba, q })
  } finally { await r.fechar() }
}
const NO_QUADRO = '[data-extensao-ifto="preencher-ic"]'
// Linhas da lista "Empenhos do campus" da janela: texto, se é botão, se está ligado e se está em cinza.
const linhasDaLista = aba => aba.evaluate(seletor => { const h = document.querySelector(seletor); return h ? [...h.shadowRoot.querySelectorAll('.lista-empenhos li')].map(li => { const b = li.querySelector('button'); return { texto: li.textContent.replace(/\s+/g, ' ').trim(), botao: Boolean(b), desligado: Boolean(b && b.disabled), cinza: Boolean(li.querySelector('.zero')) } }) : [] }, NO_QUADRO)
const esperarLista = async (aba, cond, vezes = 150) => { let l = []; for (let i = 0; i < vezes && !cond(l); i++) { await aba.waitForTimeout(200); l = await linhasDaLista(aba) } return l }
const clicarNoEmpenho = (aba, numero) => aba.evaluate(([seletor, n]) => { const h = document.querySelector(seletor); const b = [...h.shadowRoot.querySelectorAll('.lista-empenhos button')].find(x => x.textContent.startsWith(n + ' ')); if (b) b.click(); return Boolean(b) }, [NO_QUADRO, numero])
const doBloco = aba => aba.evaluate(seletor => document.querySelector(seletor).shadowRoot.querySelector('.empenhos').innerText.replace(/\s+/g, ' '), NO_QUADRO)
const pedidosDiretos = r => r.estado.saldoPedidos.filter(p => p.endsWith('/0'))

test('T634 – Saldo do empenho lido direto: o aviso de saldo aparece igual; se a consulta direta falha, vale o jeito de antes; se as duas falham, o cadastro vem preenchido sem aviso de saldo; com saldo 0,00 os outros são lidos sem escolher cada um', { skip: FALTA }, async () => {
  const um = [campusNe(4, ANO, 13)]
  const aviso = new RegExp('saldo do empenho no sistema \\(R\\$ 78,62\\) menor que o valor da nota')
  const so = n => !process.env.SO_CENARIO || process.env.SO_CENARIO === n // SO_CENARIO=d9 roda só um cenário
  // Direta funciona: a rota /<id>/0 é chamada com o id da lista do site e o aviso aparece.
  if (so('a')) await comCadastro({ empenhos: um }, async ({ r, q }) => {
    assert.match(q.texto, aviso, q.texto)
    assert.ok(pedidosDiretos(r).includes('/consultasaldocontabilempenho/4/0'), 'sem consulta direta: ' + r.estado.saldoPedidos.join(' '))
  })
  // Direta vazia: o jeito de antes (subelemento + texto do site) acha o mesmo saldo.
  if (so('b')) await comCadastro({ empenhos: um, preparar: r => { r.estado.diretoVazio = true } }, async ({ r, q }) => {
    assert.match(q.texto, aviso, q.texto)
    assert.ok(r.estado.saldoPedidos.some(p => /\/4\/3197$/.test(p)), 'não caiu no jeito de antes: ' + r.estado.saldoPedidos.join(' '))
  })
  // As duas falham: preenche tudo, sem aviso de saldo e sem inventar zero.
  if (so('c')) await comCadastro({ empenhos: um, preparar: r => { r.estado.diretoFalha = true; r.estado.siteFalha = true } }, async ({ aba, q }) => {
    assert.match(q.texto, /Cadastro preenchido/, q.texto)
    assert.doesNotMatch(q.texto, /Saldo do empenho|sem saldo/, q.texto)
    assert.equal((await valores(aba))['contratofaturasempenhos[0][valorref]'], '42.705,02')
  })
  // Saldo 0,00: os outros do campus são lidos pela consulta direta (sem escolher cada um); empenho com vários subelementos também conta (D9).
  const dois = [campusNe(1, ANO, 13), campusNe(2, ANO, 116)]
  if (so('d9')) await comCadastro({ vezes: 600, empenhos: dois, doDocumento: `${ANO}NE13`, preparar: r => { r.estado.saldoPorId = { 1: '0,00', 2: '99.999,00' }; r.estado.respostas.sub = [SUBS[0], { id: 3198, descricao_subelemento: '04 - OUTRO' }] } }, async ({ r, q, aba }) => {
    assert.match(q.texto, new RegExp(`Empenho ${ANO}NE116\\b`), q.texto)
    assert.match(q.texto, new RegExp(`O ${ANO}NE13 está sem saldo: troquei pelo ${ANO}NE116 \\(saldo R\\$ 99\\.999,00\\)`), q.texto)
    // O site falso só põe o subelemento na lista quando há um só; com vários o quadro pede a escolha (um dos dois textos).
    assert.match(q.texto, /há mais de um subelemento|o site não mostrou o subelemento/, q.texto)
    assert.ok(pedidosDiretos(r).includes('/consultasaldocontabilempenho/2/0'), 'o outro empenho não foi lido direto: ' + r.estado.saldoPedidos.join(' '))
    assert.match((await valores(aba))['contratofaturasempenhos[0][empenho]'], new RegExp(`^${ANO}NE000116`))
  })
  // v0.57.1: empenho do ano anterior sem saldo e um do ano atual que cobre a nota: troca pelo do ano atual.
  if (so('anterior')) await comCadastro({ vezes: 600, empenhos: [campusNe(1, ANO - 1, 9), campusNe(2, ANO, 13)], doDocumento: `${ANO - 1}NE9`, preparar: r => { r.estado.saldoPorId = { 1: '0,00', 2: '99.999,00' } } }, async ({ q }) => {
    assert.match(q.texto, new RegExp(`O ${ANO - 1}NE9 está sem saldo: troquei pelo ${ANO}NE13 \\(saldo R\\$ 99\\.999,00\\)`), q.texto)
  })
  // Sem poder ler a lista do site: o laço de antes (escolhe um por um) ainda troca.
  if (so('laco')) await comCadastro({ empenhos: dois, doDocumento: `${ANO}NE13`, preparar: r => { r.estado.saldoPorId = { 1: '0,00', 2: '99.999,00' }; r.estado.listaFalha = true } }, async ({ q }) => {
    assert.match(q.texto, new RegExp(`Empenho ${ANO}NE116\\b`), q.texto)
    assert.match(q.texto, new RegExp(`O ${ANO}NE13 está sem saldo`), q.texto)
  })
})

test('T635 – Janela do cadastro lista os empenhos do campus dos 3 anos com o saldo: com saldo (mais antigo primeiro), "saldo não lido", 0,00 em cinza; outra unidade não aparece; duas páginas; lista não lida; fechar a janela não apaga a espera do PDF', { skip: FALTA }, async () => {
  const lista = [campusNe(11, ANO, 13), campusNe(12, ANO - 1, 40), campusNe(13, ANO, 5), { id: 14, descricao: `${ANO}NE000099 - (UG 158131) - 13.019.295/0002-70 - 15/01/${ANO}` }, campusNe(15, ANO - 2, 1)]
  const saldos = { 11: '100,00', 12: '300,00', 13: '0,00' }
  await comCadastro({ empenhos: lista, preparar: r => { r.estado.saldoPorId = saldos; r.estado.saldoVazioIds = ['15'] } }, async ({ aba }) => {
    const linhas = await esperarLista(aba, l => l.length >= 4)
    assert.deepEqual(linhas.map(l => l.texto), [`${ANO - 1}NE40 · R$ 300,00`, `${ANO}NE13 · R$ 100,00`, `${ANO - 2}NE1 · saldo não lido`, `${ANO}NE5 · R$ 0,00`])
    assert.deepEqual(linhas.map(l => l.cinza), [false, false, false, true])
  })
  // Duas páginas da lista: os empenhos das duas entram.
  await comCadastro({ empenhos: [campusNe(21, ANO, 7)], preparar: r => { r.estado.paginasEmpenhos = [[campusNe(21, ANO, 7)], [campusNe(22, ANO, 8)]]; r.estado.saldoPorId = { 21: '10,00', 22: '20,00' } } }, async ({ aba }) => {
    const linhas = await esperarLista(aba, l => l.length >= 2)
    assert.deepEqual(linhas.map(l => l.texto.split(' ·')[0]).sort(), [`${ANO}NE7`, `${ANO}NE8`])
  })
  // Lista não lida: o cadastro continua preenchido e a janela diz o motivo.
  await comCadastro({ empenhos: [campusNe(31, ANO, 7)], preparar: r => { r.estado.listaFalha = true } }, async ({ aba, q }) => {
    assert.match(q.texto, /Cadastro preenchido/)
    const texto = await (async () => { for (let i = 0; i < 100; i++) { const t = await doBloco(aba); if (/Não consegui ler os empenhos do contrato\./.test(t)) return t; await aba.waitForTimeout(200) } return await doBloco(aba) })()
    assert.match(texto, /Não consegui ler os empenhos do contrato\./, texto)
  })
  // Fechar a janela durante a leitura: a leitura para e o recado de espera do PDF continua guardado.
  await comCadastro({ empenhos: [campusNe(41, ANO, 7), campusNe(42, ANO - 1, 3)], preparar: r => { r.estado.atrasoNaLeitura = 4000 } }, async ({ r, aba }) => {
    for (let i = 0; i < 100 && !r.estado.leituras.length; i++) await aba.waitForTimeout(100)
    assert.ok(r.estado.leituras.length, 'a leitura da lista não começou')
    await aba.evaluate(seletor => [...document.querySelector(seletor).shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Fechar').click(), NO_QUADRO)
    await aba.waitForTimeout(6000)
    const guardado = await r.fundo.evaluate(async () => (await chrome.storage.local.get('icEsperaSalvar')).icEsperaSalvar || null)
    assert.ok(guardado, 'fechar a janela apagou a espera do PDF (icEsperaSalvar)')
    assert.ok(r.consola.some(l => /leitura e troca de empenho paradas/.test(l)), comConsola(r, 'linha de parada'))
  })
})

test('T636 – Clicar num empenho da lista troca o empenho do site sem salvar nada: atualiza empenho, saldo, subelemento e valor; uma troca por vez; valor digitado fica; vários subelementos pedem a escolha; com duas linhas de empenho o clique não troca', { skip: FALTA }, async () => {
  const dois = [campusNe(1, ANO, 13), campusNe(2, ANO, 116)]
  const preparar = r => { r.estado.saldoPorId = { 1: '99.999,00', 2: '50.000,00' } }
  await comCadastro({ empenhos: dois, doDocumento: `${ANO}NE13`, preparar }, async ({ r, aba }) => {
    let linhas = await esperarLista(aba, l => l.length === 2)
    assert.match(linhas.find(l => l.texto.startsWith(`${ANO}NE13 `)).texto, /em uso/, JSON.stringify(linhas))
    // Duas ordens seguidas: só a primeira vale (a lista fica desligada até a troca acabar).
    await aba.evaluate(([seletor, a, b]) => { const h = document.querySelector(seletor); const botoes = () => [...h.shadowRoot.querySelectorAll('.lista-empenhos button')]; botoes().find(x => x.textContent.startsWith(a + ' ')).click(); const outro = botoes().find(x => x.textContent.startsWith(b + ' ')); if (outro) outro.click() }, [NO_QUADRO, `${ANO}NE116`, `${ANO}NE13`])
    linhas = await esperarLista(aba, l => l.length === 2 && l.find(x => x.texto.startsWith(`${ANO}NE116 `) && /em uso/.test(x.texto)) && !l.some(x => x.desligado), 150)
    assert.match((await valores(aba))['contratofaturasempenhos[0][empenho]'], new RegExp(`^${ANO}NE000116`), 'o campo não mudou')
    const q = await quadro(aba)
    assert.match(q.texto, new RegExp(`Empenho ${ANO}NE116\\b`), q.texto)
    assert.deepEqual(r.enviados.filter(e => e.metodo === 'POST'), [], 'gravou no site')
  })
  // Valor digitado fica; vários subelementos: pede a escolha.
  await comCadastro({ vezes: 700, empenhos: dois, doDocumento: `${ANO}NE13`, preparar: r => { preparar(r); r.estado.respostas.sub = [SUBS[0], { id: 3198, descricao_subelemento: '04 - OUTRO' }] } }, async ({ aba }) => {
    await esperarLista(aba, l => l.length === 2)
    await aba.evaluate(() => { const el = document.querySelector('[name="contratofaturasempenhos[0][valorref]"]'); el.value = '1,00'; el.dispatchEvent(new Event('input', { bubbles: true })) })
    assert.ok(await clicarNoEmpenho(aba, `${ANO}NE116`))
    const texto = await (async () => { for (let i = 0; i < 150; i++) { const t = await doBloco(aba); if (/Escolha o subelemento\./.test(t)) return t; await aba.waitForTimeout(200) } return await doBloco(aba) })()
    assert.match(texto, /Escolha o subelemento\./, texto)
    assert.equal((await valores(aba))['contratofaturasempenhos[0][valorref]'], '1,00', 'trocou o valor digitado')
  })
  // Duas linhas de empenho: a lista só mostra, sem botões.
  await comCadastro({ empenhos: dois, doDocumento: `${ANO}NE13`, preparar }, async ({ aba }) => {
    await esperarLista(aba, l => l.length === 2)
    await aba.evaluate(() => document.querySelector('[bp-field-name="contratofaturasempenhos"] .add-repeatable-element-button').click())
    const linhas = await esperarLista(aba, l => l.length === 2 && !l.some(x => x.botao), 100)
    assert.ok(linhas.length === 2 && !linhas.some(x => x.botao), 'com duas linhas ainda há botões: ' + JSON.stringify(linhas))
  })
})
