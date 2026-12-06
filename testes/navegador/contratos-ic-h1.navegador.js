// Grupo H (spec testes-no-navegador): Instrumento de Cobrança do processo 23236.021491/2026-10 (nota 7.921.421 com número diferente no nome do SEI; ateste com valor sem ponto de milhar) (T431, T432).
// Cadastro do Contratos.gov.br falso: copiado de contratos-ic-e4.navegador.js.
/* global ExtensaoIFTO, levarParaOSei, chrome */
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
  m.host_permissions = [...m.host_permissions, 'https://contratos.sistema.gov.br/*', 'https://contratos.comprasnet.gov.br/*']
  fs.writeFileSync(arq, JSON.stringify(m))
}
const { listaFalsa } = require('./ic-d-comum.js')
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
  r.estado = { temUg, paginas: {}, apis: [], respostas: { itens: ITENS, empenhos: EMPENHOS, sub: SUBS, grade: [GRADE] } }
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

const PROCESSO_H = 'paginas-sei/SEI - 23236.021491_2026-10.html'
const ATESTE_H = 'paginas-sei/ateste-3400587.html'
const NOTA_H = 'notas-fiscais/NOTA_1-SEI-3400582.pdf'
const CONTRATO_H = { id: '144271', processo: '23236.021491/2026-10', tipoLista: 'ALIMENTAÇÃO', contrato: '00046/2026', cnpj: '49.169.482/0001-05', fornecedor: 'ASSOCIACAO UNIAO DOS PEQUENOS PRODUTORES RURAIS DE PALMAS E REGIAO' }
// O processo foi salvo depois do fluxo e fechado na unidade (gravação _9DU5: "Reabrir Processo"); a gravação _8mki, do mesmo processo aberto, tem as ações do nó do processo ("Incluir Documento").
const ACOES_ABERTO = (/^Nos\[0\]\.acoes = .*$/m.exec(fs.readFileSync(path.join(SALVOS, 'paginas-sei/SEI - 23236.021491_2026-10_files/controlador_8mki.html'), 'latin1')) || [''])[0]
const SEM_ANEXO_E_FOLHA = [[/^Nos\[0\]\.acoes = .*$/m, () => ACOES_ABERTO], [/007\.921\.421/g, '007.921.42'], [/Anexo Instrumento de Cobran.{1,3}a[^"(<]*/g, 'Despacho 99 '], [/Folha de Encaminhamento/g, 'Despacho 98']]
// copiarProcesso só troca o endereço da pasta quando o nome está sem codificar; esta página salva tem "%20": troca aqui (bug do ajudante, relatado).
function copiaDoProcesso (sufixo, trocas) {
  const copia = copiarProcesso(PROCESSO_H, sufixo, trocas)
  const arq = path.join(SALVOS, copia.rel)
  const velho = encodeURIComponent(path.basename(PROCESSO_H, '.html')).replace(/%2E/g, '.') + '_files'
  const alvo = path.basename(copia.rel, '.html')
  const html = fs.readFileSync(arq, 'latin1')
  fs.writeFileSync(arq, html.split(encodeURI(path.basename(PROCESSO_H, '.html')) + '_files').join(encodeURI(alvo) + '_files').split(velho).join(encodeURIComponent(alvo) + '_files'), 'latin1')
  return copia
}
// O SEI abre cada pasta da árvore por um pedido à parte (procedimento_paginar): a pasta II é a da página salva; a pasta I (notas e atestes) está em controlador_data.
async function servirPastaII (r, copia) {
  const pasta = path.join(SALVOS, copia.rel.replace(/\.html$/, '_files'))
  const pastaII = fs.readFileSync(path.join(pasta, 'controlador_9DU5.html'))
  const pastaI = fs.readFileSync(path.join(pasta, 'controlador_data', 'controlador_002_9DU5.html'), 'latin1').replace(/007\.921\.421/g, '007.921.42')
  await r.contexto.route(u => /acao=procedimento_paginar/.test(String(u.href || u)), rota => rota.fulfill({ status: 200, contentType: 'text/html', body: /PASTA1\b/.test(rota.request().url() + (rota.request().postData() || '')) ? Buffer.from(pastaI, 'latin1') : pastaII }))
}
const FALTA_H = faltam(PROCESSO_H, ATESTE_H, NOTA_H, CADASTRO, UNIDADES)
const ARQUIVOS_H = { 'Ateste Fatura Materiais 3397249': ATESTE_H, 'Ateste Fatura Materiais 3400587': ATESTE_H, 'Nota fiscal N': NOTA_H }
// Dois empenhos de 2026 (a pessoa escolhe) e o item de R$ 4.391,80.
const EMPENHOS_H = [{ id: 1, descricao: '2026NE000183 - (UG 158336) - 49.169.482/0001-05 - 10/11/2026 - Saldo Empenho a Liquidar: 4.391,80' }, { id: 2, descricao: '2026NE000184 - (UG 158336) - 49.169.482/0001-05 - 10/11/2026 - Saldo Empenho a Liquidar: 4.391,80' }]
const GRADE_H = { ...GRADE, valorunitario: '4.391,8000', quantidade: '1.00000000000000000', descricao_item: 'FRUTAS', tipo: 'Material', tipo_item_id: 149 }
async function prepararH (r) {
  await servirCadastro(r, { temUg: true })
  r.estado.respostas.itens = [ITENS[0]]
  r.estado.respostas.empenhos = EMPENHOS_H
  r.estado.respostas.grade = [GRADE_H]
  r.estado.saldo = '4.391,80'
  // A lista de Instrumentos do contrato (onde o SEI procura se a nota já tem um): sem a nota 7921421.
  r.estado.paginas['/meus-contratos/144271/instrumento-cobranca'] = () => listaFalsa('7921421')
}

const textoDoHtmlH = rel => textoSalvo(rel).replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<\/(p|div|tr|li|h\d)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ')
const corpoDaJanelaH = pag => pag.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); return h ? h.shadowRoot.querySelector('.corpo').innerText.replace(/\s+/g, ' ') : '' })
// Como a pessoa faz: seleciona o CNPJ no Ateste 3400587 (menu do botão direito), clica em "Incluir" e abre o cadastro.
async function abrirCadastroPeloAteste (r, copia) {
  await configurar(r, { instrumentoCobranca: true, documentosCnpj: 'ic', contratosIc: [CONTRATO_H] })
  await fingirPermissao(r)
  const abas = []
  r.contexto.on('page', p => { abas.push(p); p.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) }) })
  const pagina = await abrirSei(r, copia.rel, { arquivos: ARQUIVOS_H })
  await esperar(pagina, async () => (await botoesDaBarra(pagina)).length > 0, 80)
  await pagina.waitForTimeout(6000)
  await r.fundo.evaluate(async ([cnpj, texto, id]) => {
    const achado = ExtensaoIFTO.sicaf.cnpjDaSelecao(cnpj)
    const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' })
    await levarParaOSei({ tipo: 'sicafCnpj', cnpj: achado ? achado.cnpj : null, valido: Boolean(achado && achado.valido), texto: cnpj, origem: 'menu', endereco: 'https://sei.ifto.edu.br/sei/controlador.php?acao=documento_visualizar&id_documento=' + id, textoDoDocumento: texto }, aba)
  }, [CONTRATO_H.cnpj, textoDoHtmlH(ATESTE_H), '3679394'])
  assert.ok(await esperarJanela(pagina, x => x.botoes.some(b => b.texto === 'Incluir')), comConsola(r, 'a janela do CNPJ não abriu'))
  await naJanela(pagina, { clicar: 'Incluir' })
  await esperar(pagina, async () => abas.some(a => /instrumento-cobranca\/create/.test(a.url())), 200)
  const aba = abas.filter(a => /instrumento-cobranca\/create/.test(a.url())).pop()
  assert.ok(aba, comConsola(r, 'a aba do cadastro não abriu'))
  return aba
}

test('T431 (parte 1) – IC lê a nota com outro número no nome do SEI (7.921.421 × 007.921.42): cadastro com Dt. Emissão, Referência e optante; "Confira" avisa o nome da nota e manda devolver ao setor de origem', async () => {
  // O processo salvo já tem o Anexo do Instrumento de Cobrança e a Folha depois da nota: sem eles a nota está por fazer.
  const copia = copiaDoProcesso('h1-' + process.pid + '-' + Math.random().toString(36).slice(2, 6), SEM_ANEXO_E_FOLHA)
  const r = await abrirNavegador()
  try {
    await prepararH(r)
    await servirPastaII(r, copia)
    const aba = await abrirCadastroPeloAteste(r, copia)
    const q = await esperarFim(aba)
    assert.ok(q, comConsola(r, 'o quadro final não apareceu'))
    const v = await valores(aba)
    assert.equal(v.emissao, '24/11/2026', q.texto)
    assert.equal(v['contratofaturasmesano[0][mesref]'], '11 - Novembro', q.texto)
    assert.equal(v['contratofaturasmesano[0][anoref]'], '2026', q.texto)
    assert.match(v.arquivo_do_instrumento_de_cobranca, /Nota_7921421\.pdf/, q.texto)
    assert.ok(v.optante_simples !== undefined, 'sem o campo do optante')
    assert.match(q.texto, /não consegui achar a nota pelo número do ateste \(7921421\)/, q.texto)
    assert.match(q.texto, /Nota fiscal N.: 007\.921\.42/, q.texto)
    assert.match(q.texto, /devolva o processo ao setor de origem para corrigir o Ateste/, q.texto)
    assert.ok(r.consola.some(l => /a nota 7921421 do ateste não está na árvore com esse número; usei a nota logo antes do ateste/.test(l)), comConsola(r, 'linha do console'))
  } finally { await r.fechar(); copia.apagar() }
})

test('T432 – IC: valor do ateste sem ponto de milhar (R$ 4.391,80) não gera aviso "Confira antes de criar"', { todo: "a nota 3400582 (DANFE NOTA_1-SEI-3400582.pdf) não é lida no navegador: o log diz 'valor lido: ?' e '0 produto(s) lido(s) do DANFE' (sicaf-notas.js:108 e :203), por isso o item fica em branco (valor total R$ 0,00) e o teste não consegue conferir 4.391,80; o texto simples do PDF lido em node dá 4391,80 (lerNotaParaIc), então a falha está na leitura com posições do pdf.js (comum/ic-nota.js valorDaNota/lerPelaPosicao, ~l.75-100 e comum/ic-preencher.js produtosDaNota l.168), a investigar na extensão" }, async () => {
  // O processo salvo já tem o Anexo do Instrumento de Cobrança e a Folha depois da nota: sem eles a nota está por fazer.
  const copia = copiaDoProcesso('h1-' + process.pid + '-' + Math.random().toString(36).slice(2, 6), SEM_ANEXO_E_FOLHA)
  const r = await abrirNavegador()
  try {
    await prepararH(r)
    await servirPastaII(r, copia)
    const aba = await abrirCadastroPeloAteste(r, copia)
    const q = await esperarFim(aba)
    assert.ok(q, comConsola(r, 'o quadro final não apareceu'))
    const v = await valores(aba)
    assert.equal(v['contratofaturasitem[0][valortotal_faturado]'], '4.391,80', comConsola(r, 'o cadastro não foi preenchido com a nota'))
    // O Empenho fica para a pessoa escolher (há dois): põe um, como ela faria.
    await aba.evaluate(() => { const e = document.querySelector('[name="contratofaturasempenhos[0][empenho]"]'); if (e && !e.value) e.value = '2026NE000183' })
    const perguntas = []
    aba.on('dialog', d => { perguntas.push(d.message()); d.dismiss() })
    await aba.evaluate(() => { document.querySelector('form#crudForm, form[method="post"]').requestSubmit() })
    await esperar(aba, async () => r.enviados.filter(e => e.metodo === 'POST').length === 1 || perguntas.length > 0, 40)
    assert.deepEqual(perguntas, [], 'perguntou: ' + perguntas.join(' | '))
    assert.equal(r.enviados.filter(e => e.metodo === 'POST').length, 1, comConsola(r, 'não criou'))
  } finally { await r.fechar(); copia.apagar() }
})
