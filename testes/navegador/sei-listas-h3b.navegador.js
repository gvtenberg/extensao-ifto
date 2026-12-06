// Spec testes-no-navegador (H3b): T404 (chave da NF-e e Consulta do Simples da HM em pasta fechada) e T63. Peças copiadas de contratos-ic-e4/e5.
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
const { textoSalvo, fingirPermissao, responderAcao, abrirNavegador, abrirSei, copiarProcesso, botoesDaBarra, configurar, faltam, lerSalvo, respostaHtml, esperarJanela, naJanela, comConsola, esperar, SALVOS } = require('./ajudantes.js')

const CADASTRO = 'paginas-contratos-instrumento-cobranca/Adicionar Instrumentos de cobrança __ Contratos.gov.br.html'
const UNIDADES = 'paginas-contratos-ic-2026-12/Adicionar unidades __ Contratos.gov.br.html'
// Respostas do site (select2 do Backpack) montadas das páginas salvas do contrato 144270 (ic-preenchido-contrato-144270).
const ITENS = [{ id: 4892196, descricao_itens_para_inst_cobranca: 'Serviço - 00002 - SERVIÇO DE VIGILÂNCIA ARMADA' }, { id: 4892197, descricao_itens_para_inst_cobranca: 'Serviço - 00003 - SERVIÇO DE VIGILÂNCIA ARMADA' }]
const EMPENHOS = [{ id: 14237423, descricao: '2026NE000013 - (UG 158336) - 13.019.295/0002-70 - 15/01/2026 - Saldo Empenho a Liquidar: 78,62' }]
const SUBS = [{ id: 3197, descricao_subelemento: '03 - VIGILANCIA OSTENSIVA' }]
// Linha do item que o site põe na grade (do contrato 144270; serviço: tipo_item_id 150).
const GRADE = { id: 4892196, saldoable_id: 99, valorunitario: '42.705,0200', quantidade: '1.00000000000000000', descricao_item: 'SERVIÇO DE VIGILÂNCIA ARMADA', descricaodetalhadaitem: 'Vigilância', tipo: 'Serviço', tipo_item_id: 150, numero_item_compra: '2', historico_contrato: 'Termo Aditivo - 00002/2026' }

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
async function abrirCadastro (r, { rel = P3626, contrato = HM_CONTRATO, arquivos = {}, nota = '' } = {}) {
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

const P3626 = 'paginas-sei/SEI - 23236.023830_2025-11.html'
const ARVORE_3626 = 'paginas-sei/SEI - 23236.023830_2025-11_files/controlador_gwo5.html'
const NOTA_HM = 'paginas-sei/Nota-HM-3626.pdf'
const ATESTE_HM = 'paginas-sei/ateste-nota-HM-3384848.html'
const CONSULTA_HM = 'simples-nacional/exemplo-ConsultaOptantes_14159957000190_2026-11-13.pdf'
const HM_CONTRATO = { id: '1086787', processo: '23236.023830/2025-11', tipoLista: 'Empenho', contrato: '2026NE000174', cnpj: '14.159.957/0006-02', fornecedor: 'HM COMERCIO IMPORTACAO E EXPORTACAO LTDA' }
const FALTA_HM = faltam(CADASTRO, UNIDADES, P3626, ARVORE_3626, NOTA_HM, ATESTE_HM, CONSULTA_HM)

// O SEI devolve as pastas fechadas (procedimento_paginar) com os nós da árvore completa salva (trocas aplicadas).
async function pastasDaArvoreCompleta (r, trocas = []) {
  const linhas = trocas.reduce((texto, [de, para]) => texto.replace(de, para), lerSalvo(ARVORE_3626)).split('\n')
  await responderAcao(r, 'procedimento_paginar', pedido => {
    const pasta = (/hdnPastaAtual=(PASTA\d+)/.exec(pedido.postData() || '') || [])[1]
    if (!pasta) return ''
    const nos = []
    linhas.forEach(l => { const m = /^\s*Nos\[(\d+)\]\s*=\s*new infraArvoreNo\("DOCUMENTO","\d+","([^"]+)"/.exec(l); if (m && m[2] === pasta) nos.push(m[1]) })
    return nos.map((k, i) => linhas.filter(l => new RegExp('^\\s*Nos\\[' + k + '\\]').test(l)).map(l => l.replace('Nos[' + k + ']', 'Nos[' + (i + 1) + ']')).join('\n')).join('\n') + '\n'
  })
}

const LISTA_174 = 'paginas-contratos-ic-2026-12/contratos-coluna-unidade-gestora-origem.html' // 2026NE000174 de HM, UG 158336
const FALTA_T404 = faltam(CADASTRO, UNIDADES, P3626, ARVORE_3626, NOTA_HM, ATESTE_HM, CONSULTA_HM, LISTA_174)
// Sem o Anexo da nota 3626 (senão o IC já estaria feito).
const SEM_ANEXO_HM = [[/Anexo Instrumento de Cobran.{1,2}a NF nº 3626 HM COMERCIO \(3385631\)/, 'Outro 3385631']]
const textoDoHtml = rel => textoSalvo(rel).replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<\/(p|div|tr|li|h\d)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ')
const corpoDaJanela = pagina => pagina.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); return h ? h.shadowRoot.querySelector('.corpo').innerText.replace(/\s+/g, ' ') : '' })

test('T404 – Nota 3626 da HM em pasta fechada: a chave de acesso vem preenchida, sem aviso da Consulta "A A ROCHA", Simples "Não" lido da Consulta da HM e o console diz "procurando nas pastas de antes"', { skip: FALTA_T404 }, async () => {
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.paginas['/gescon/contrato'] = LISTA_174
    r.estado.respostas.itens = [ITENS[0]]
    // O site valida a chave (44 dígitos) e troca o campo pela resposta: aqui devolve o campo de novo, com a chave.
    await r.contexto.route(u => /\/validar\/chave-nfe\//.test(u.pathname), rota => rota.fulfill({ status: 200, contentType: 'text/html', body: `<label for="input_chave_nfe">Chave NFE</label><input name="chave_nfe" id="input_chave_nfe" value="${new URL(rota.request().url()).pathname.split('/').pop()}" maxlength="50">` }))
    const abas = []
    r.contexto.on('page', p => { abas.push(p); p.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) }) })
    await configurar(r, { instrumentoCobranca: true, documentosCnpj: 'ic' })
    await fingirPermissao(r)
    await pastasDaArvoreCompleta(r, SEM_ANEXO_HM)
    const pagina = await abrirSei(r, P3626, { arquivos: { 'Ateste Fatura Materiais 3384848': ATESTE_HM, 'Nota fiscal nº 3.626': NOTA_HM, 'Consulta Simples Nacional HM': CONSULTA_HM } })
    await pagina.waitForTimeout(3000)
    await r.fundo.evaluate(async ([cnpj, texto, id]) => {
      const achado = ExtensaoIFTO.sicaf.cnpjDaSelecao(cnpj)
      const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' })
      await levarParaOSei({ tipo: 'sicafCnpj', cnpj: achado ? achado.cnpj : null, valido: Boolean(achado && achado.valido), texto: cnpj, origem: 'menu', endereco: 'https://sei.ifto.edu.br/sei/controlador.php?acao=documento_visualizar&id_documento=' + id, textoDoDocumento: texto }, aba)
    }, ['14.159.957/0006-02', textoDoHtml(ATESTE_HM), '3662771'])
    assert.ok(await esperarJanela(pagina, x => x.botoes.some(b => b.texto === 'Incluir')), comConsola(r, 'a janela do CNPJ não abriu'))
    await naJanela(pagina, { clicar: 'Incluir' })
    await esperar(pagina, async () => /\(material\)/.test(await corpoDaJanela(pagina)), 80)
    const aviso = await corpoDaJanela(pagina)
    assert.doesNotMatch(aviso, /A A ROCHA/, aviso)
    await pagina.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); [...h.shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Abrir Contratos.gov.br').click() })
    await esperar(pagina, async () => abas.some(a => /instrumento-cobranca\/create/.test(a.url())), 150)
    const aba = abas.find(a => /instrumento-cobranca\/create/.test(a.url()))
    assert.ok(aba, comConsola(r, 'a aba do cadastro não abriu: ' + abas.map(x => x.url()).join(' , ')))
    const q = await esperarFim(aba, 300)
    assert.ok(q, comConsola(r, 'o quadro final não apareceu'))
    assert.doesNotMatch(q.texto, /A A ROCHA|Consulta/, q.texto)
    assert.doesNotMatch(q.texto, /Optante pelo Simples: .*não encontrei|Optante pelo Simples \(/, q.texto)
    const v = await valores(aba)
    assert.equal(v.chave_nfe, '42260914159957000602550010000036261444817420', comConsola(r, 'chave de acesso'))
    assert.equal(v.optante_simples, 'Não')
    assert.ok(r.consola.some(l => /Consulta do Simples Nacional da nota 3626 - a nota não está na pasta aberta: procurando nas pastas de antes/.test(l)), comConsola(r, 'linha das pastas de antes'))
    assert.ok(r.consola.some(l => /Consulta do Simples: Consulta Simples Nacional HM COMERCIO IMPORTACAO E \(3385630\)/.test(l)), comConsola(r, 'Consulta da HM'))
    assert.deepEqual(r.enviados.filter(e => e.metodo === 'POST'), [], 'gravou no site')
  } finally { await r.fechar() }
})
