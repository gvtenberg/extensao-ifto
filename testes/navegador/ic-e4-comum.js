// Peças comuns dos testes do cadastro do Instrumento de Cobrança (arquivos contratos-ic-e4, e9 a e13). Não é teste.
// Divididos em vários arquivos para rodarem em paralelo (cada arquivo roda os seus testes um depois do outro).
// Spec testes-no-navegador (etapa 6, grupo E): preenchimento do cadastro do Instrumento de Cobrança (T376, T377, T396, T398, T466).
// Fluxo inteiro: botão do SEI > "Abrir o cadastro" > aba do Contratos.gov.br (falso: página salva + os scripts salvos do site).
// O preenchimento para quando o site precisaria de respostas de rede (itens, empenho): aqui só se confere o começo (unidade
// descentralizada e o quadro). Nada é salvo: POSTs do site falso são anotados.
/* global ExtensaoIFTO, levarParaOSei, chrome */
const fs = require('fs')
const path = require('path')
const assert = require('node:assert')
// O Chromium do teste não dá a permissão opcional do site: a cópia da extensão deste processo já vem com ela
// (só do Contratos.gov.br, para o SEI continuar a oferecer "Abrir o cadastro").
require('./ajudantes.js').liberarPermissoesOpcionais(['https://contratos.sistema.gov.br/*', 'https://contratos.comprasnet.gov.br/*'])
const { LISTA_IC_VAZIA, pedeListaDeIc, validaChaveNfe, campoDaChaveNfe, textoSalvo, fingirPermissao, responderAcao, abrirNavegador, abrirSei, abrirSeiPronto, copiarProcesso, botoesDaBarra, configurar, faltam, lerSalvo, respostaHtml, esperarJanela, lerJanela, naJanela, comConsola, esperar, SALVOS } = require('./ajudantes.js')
const { gravarCopia } = require('./copias.js')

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

// Os pedidos do próprio site (globais no jQuery) levam um cabeçalho; os da extensão vão com global: false.
const MARCA_DO_SITE = '\n;(function () { const $ = window.jQuery; if ($ && !window.marcaDoSite) { window.marcaDoSite = true; $.ajaxPrefilter((opcoes, originais, xhr) => { if (opcoes.global) xhr.setRequestHeader("X-Do-Site", "1") }) } })();\n'
// Contratos.gov.br falso: a entrada automática leva ao cadastro; os scripts e estilos vêm da pasta salva; o resto fica vazio.
async function servirCadastro (r, { temUg = true } = {}) {
  r.enviados = []
  r.estado = { temUg, paginas: {}, apis: [], saldoPedidos: [], diretos: [], leituras: [], respostas: { itens: ITENS, empenhos: EMPENHOS, sub: SUBS, grade: [GRADE] } }
  const pasta = path.join(SALVOS, CADASTRO.replace(/\.html$/, '_files'))
  const salvos = fs.readdirSync(pasta)
  await r.contexto.route(u => /^contratos\.(comprasnet|sistema)\.gov\.br$/.test(u.host), async rota => {
    const pedido = rota.request()
    const url = new URL(pedido.url())
    if (r.estado.paginas && r.estado.paginas[url.pathname]) { const pg = r.estado.paginas[url.pathname]; return rota.fulfill(respostaHtml(typeof pg === 'function' ? pg() : lerSalvo(pg))) }
    // v0.60.5: lista de Instrumentos do contrato, vazia (a extensão procura a nota nela antes de abrir o cadastro).
    if (pedeListaDeIc(pedido, url)) return rota.fulfill(respostaHtml(LISTA_IC_VAZIA))
    if (validaChaveNfe(url)) return rota.fulfill(respostaHtml(campoDaChaveNfe(url)))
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
      const doEmpenho = qual === 'sub' && (r.estado.subsPorId || {})[new URLSearchParams(pedido.postData() || '').get('empenho_id')]
      return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ current_page: 1, last_page: 1, data: doEmpenho || r.estado.respostas[qual] }) })
    }
    if (url.pathname === '/api/instrumento-cobranca/carregarItensGridParaInstCobranca') { r.estado.apis.push('grade'); return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(url.searchParams.get('saldohistoricoitem_id') ? r.estado.respostas.grade : []) }) }
    if (/^\/consultasaldocontabilempenho\//.test(url.pathname)) {
      // /<id>/0 é o total (só a extensão); /<id>/<subelemento> é da extensão (conferência) ou do próprio site, que o
      // cabeçalho abaixo separa (posto no jQuery do site falso só nos pedidos globais, os do site).
      const [, , id, sub] = url.pathname.split('/')
      r.estado.saldoPedidos.push(url.pathname)
      const doSite = Boolean(pedido.headers()['x-do-site'])
      if (!doSite) r.estado.diretos.push(url.pathname)
      const total = sub === '0'
      const texto = body => rota.fulfill({ status: 200, contentType: 'text/plain', body })
      if (total && r.estado.atrasoSaldo) await new Promise(resolver => setTimeout(resolver, r.estado.atrasoSaldo))
      // v0.57.1: a primeira consulta direta devolve um saldo velho; a do site e as seguintes, o certo.
      if (total && r.estado.diretoVelho) { const velho = r.estado.diretoVelho; r.estado.diretoVelho = null; return texto(velho) }
      if (!doSite && r.estado.diretoFalha) return rota.fulfill({ status: 500, contentType: 'text/plain', body: 'erro' })
      const atrasoDoSite = doSite && (r.estado.atrasoDoSite || {})[id]
      if (atrasoDoSite) await new Promise(resolver => setTimeout(resolver, atrasoDoSite))
      if (doSite && r.estado.siteFalha) return rota.fulfill({ status: 500, contentType: 'text/plain', body: 'erro' })
      if ((!doSite && r.estado.diretoVazio) || (r.estado.saldoVazioIds || []).includes(id)) return texto('')
      const doEmpenho = (r.estado.saldoPorId || {})[id] || r.estado.saldo || '78,62'
      if (total) return texto((r.estado.totalPorId || {})[id] || doEmpenho)
      // v0.60.1: com o SIAFI fora, o site responde a cada subelemento com o total gravado.
      if (r.estado.siafiFora) return texto((r.estado.totalPorId || {})[id] || doEmpenho)
      const chave = `${id}/${sub}`
      if (doSite && (r.estado.saldoDoSite || {})[chave]) {
        if (r.estado.siteAtualiza) r.estado.saldoPorSub = { ...r.estado.saldoPorSub, [chave]: r.estado.saldoDoSite[chave] }
        if (r.estado.siteAtualiza) r.estado.totalPorId = { ...r.estado.totalPorId, [id]: r.estado.saldoDoSite[chave] }
        return texto(r.estado.saldoDoSite[chave])
      }
      if ((r.estado.saldoPorSub || {})[chave]) return texto(r.estado.saldoPorSub[chave])
      const subs = (r.estado.subsPorId || {})[id] || r.estado.respostas.sub
      return texto(String(subs[0].id) === sub ? doEmpenho : '0,00')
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
    if (achado) return rota.fulfill({ status: 200, contentType: ext === '.css' ? 'text/css' : 'text/javascript', body: ext === '.css' ? fs.readFileSync(path.join(pasta, achado)) : fs.readFileSync(path.join(pasta, achado), 'utf8') + MARCA_DO_SITE })
    if (pedido.method() === 'POST') r.enviados.push({ metodo: 'POST', dados: pedido.postData(), url: pedido.url() })
    return rota.fulfill({ status: 200, contentType: 'text/html', body: '<html><body></body></html>' })
  })
}

// Do botão do SEI até a aba do cadastro; devolve a aba.
async function abrirCadastro (r, { rel = PROCESSO, contrato = CONTRATO, arquivos = { 'Nota fiscal n': NOTA }, nota = '', configuracao = {}, vermelhos = false, antesDeAbrir = null } = {}) {
  await configurar(r, { instrumentoCobranca: true, contratosIc: [contrato], ...configuracao })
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
  if (antesDeAbrir) await antesDeAbrir(pagina) // v0.66.7: a pessoa mexe na janela do SEI antes
  await naJanela(pagina, { clicar: 'Abrir o cadastro' })
  // v0.64.2: vermelhos = a nota do teste tem avisos vermelhos (um que não seja de CNPJ ou valor pede um clique a mais).
  if (vermelhos) {
    const pedido = await esperarJanela(pagina, x => x.botoes.some(b => b.texto === 'Continuar mesmo assim'), 15)
    assert.ok(pedido && pedido.botoes.some(b => b.texto === 'Continuar mesmo assim'), comConsola(r, 'os avisos vermelhos não pediram a confirmação'))
    await naJanela(pagina, { clicar: 'Continuar mesmo assim' })
    // v0.66.7: vermelhos: 2 = há um de CNPJ ou valor, que pede mais um clique.
    if (vermelhos === 2) await naJanela(pagina, { clicar: 'Sim, continuar mesmo assim' })
  }
  // Notas que não batem com o ateste pedem um segundo clique; as outras abrem o cadastro direto.
  const abriu = () => abas.some(a => /instrumento-cobranca\/create/.test(a.url()))
  const pedeOutro = async () => ((await lerJanela(pagina)) || { botoes: [] }).botoes.some(b => b.texto === 'Abrir o cadastro assim mesmo')
  await esperar(pagina, async () => abriu() || await pedeOutro(), 95)
  if (!abriu() && await pedeOutro()) await naJanela(pagina, { clicar: 'Abrir o cadastro assim mesmo' })
  await esperar(pagina, async () => abriu(), 80)
  const aba = abas.filter(a => /instrumento-cobranca\/create/.test(a.url())).pop()
  assert.ok(aba, comConsola(r, 'a aba do cadastro não abriu: ' + abas.map(a => a.url()).join(' , ')))
  return aba
}
const quadro = aba => aba.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="preencher-ic"]')
  if (!h) return null
  const raiz = h.shadowRoot
  return { texto: raiz.querySelector('.janela').innerText.replace(/\s+/g, ' '), botoes: [...raiz.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()), links: [...raiz.querySelectorAll('a')].map(a => a.textContent.trim()), vermelhos: [...raiz.querySelectorAll('.aviso.vermelho, li.falta')].map(a => a.textContent) }
}).catch(() => null)
const esperarQuadro = async (aba, cond, vezes = 100) => { let q = null; for (let i = 0; i < vezes && !(q && cond(q)); i++) { await aba.waitForTimeout(200); q = await quadro(aba) } return q }

// Espera o fim do preenchimento (o quadro deixa de dizer "Preenchendo").
const esperarFim = (aba, vezes = 400) => esperarQuadro(aba, x => /Cadastro preenchido|Não preenchi|Não consegui preencher/.test(x.texto), vezes)
const valores = aba => aba.evaluate(() => Object.fromEntries([...document.querySelectorAll('input[name], select[name]')].filter(e => e.name).map(e => [e.name, e.tagName === 'SELECT' ? (e.selectedOptions[0] || {}).textContent : e.value])))

const P021489 = 'paginas-sei/SEI - 23236.021489_2026-32.html' // salvo de novo em 21/12/2026: a nota 7600 saiu da árvore, ficou a 7679
const ATESTE_7679 = 'paginas-sei/Ateste-NOTA_7679.html'
const SEM_ANEXO_E_FOLHA = [[/Anexo Instrumento de Cobran.{1,2}a[^"(<]*/g, 'Anexo Outro '], [/Folha de Encaminhamento/g, 'Folha Outra']]
// Ateste mínimo escrito só durante o teste (valor e empresa da nota usada no lugar da nota 7679).
function escreverAteste (cnpj, numero, sei, valor) {
  const nome = `paginas-sei/ateste-e4-${process.pid}-${Math.random().toString(36).slice(2, 6)}.html`
  gravarCopia(nome, `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Ateste</title></head><body><p>ateste de fatura de materiais</p><p>Empresa: ASSOCIACAO DOS AGRICULTORES FAMILIARES E AGROINDUSTRIAIS</p><p>CNPJ: ${cnpj}</p><p>Número da nota fiscal: ${numero} ( ${sei} )</p><p>Valor da nota fiscal: ${valor} (valor por extenso)</p><p>Palmas, 17 de novembro de 2026.</p></body></html>`, 'utf8')
  return nome
}

const P2195 = 'paginas-sei/SEI - 23236.023830_2025-11.html'
const ARVORE_2195 = 'paginas-sei/SEI - 23236.023830_2025-11_files/controlador_gwo5.html'
const ATESTE_2195 = 'paginas-sei/ateste-sei-3388446.html'
const IMG = 'notas-fiscais/Nota_Fiscal_Qualividros-img.pdf'
// A árvore da página só traz 14 documentos e 9 pastas fechadas: o SEI devolve as pastas pedidas (procedimento_paginar) com os nós da árvore completa salva.
async function pastasDaArvoreCompleta (r, trocas = [], arvore = ARVORE_2195) {
  const linhas = trocas.reduce((texto, [de, para]) => texto.replace(de, para), lerSalvo(arvore)).split('\n')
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
  gravarCopia(nome, '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Ateste</title></head><body><p>ateste de fatura de materiais</p><p>Empresa: HM COMERCIO IMPORTACAO E EXPORTACAO LTDA</p><p>CNPJ: 14.159.957/0006-02</p><p>Número da nota fiscal: 3.626 ( 3384844 )</p><p>Nota de Empenho: 2026NE174 ( 3615117 )</p><p>Valor da nota fiscal: R$ 914,60 (valor por extenso)</p><p>Palmas, 17 de novembro de 2026.</p></body></html>', 'utf8')
  return nome
}
const textoDoHtml = rel => textoSalvo(rel).replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<\/(p|div|tr|li|h\d)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ')
const corpoDaJanela = pagina => pagina.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); return h ? h.shadowRoot.querySelector('.corpo').innerText.replace(/\s+/g, ' ') : '' })
// CNPJ selecionado no ateste (menu do botão direito) → "Incluir" → janela das notas.
async function pedirIcDeMaterial (r, { cnpj, ateste, idAteste, nomeAteste, arquivos, trocas }) {
  await configurar(r, { instrumentoCobranca: true, documentosCnpj: 'ic' })
  await fingirPermissao(r)
  await pastasDaArvoreCompleta(r, trocas)
  const pagina = await abrirSeiPronto(r, P2195, { arquivos: { [nomeAteste]: ateste, ...arquivos } })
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

// ---------- T406: o mesmo caminho do T387, mas o contrato do tipo Empenho (1086787) ainda sem a UG 158336 ----------
// Nota de material do processo 23236.023830/2025-11 → lista pelo empenho → cadastro; devolve a aba do cadastro.
const cadastroDeMaterialSemUg = r => materialNaLista(r, { temUg: false })
// O mesmo caminho até a lista de contratos aberta; preparar() roda antes, com o site falso já no ar.
async function materialNaLista (r, { temUg = true, preparar = () => {}, notaPdf = HM, lista: paginaDaLista = LISTA_174 } = {}) {
  const ateste = atesteHm()
  await servirCadastro(r, { temUg })
  preparar()
  r.estado.paginas['/gescon/contrato'] = paginaDaLista
  r.estado.respostas.itens = [ITENS[0]]
  const abas = []
  r.contexto.on('page', p => { abas.push(p); p.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) }) })
  const sei = await pedirIcDeMaterial(r, { cnpj: '14.159.957/0006-02', ateste, idAteste: '3662771', nomeAteste: 'Ateste Fatura Materiais 3384848', arquivos: { 'Nota fiscal nº 3.626': notaPdf }, trocas: [[/Anexo Instrumento de Cobran.{1,2}a NF nº 3626[^"(]*/g, 'Anexo Outro ']] })
  await sei.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); [...h.shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Abrir Contratos.gov.br').click() })
  await esperar(sei, async () => abas.some(a => /gescon\/contrato/.test(a.url())), 100)
  const lista = abas.find(a => /gescon\/contrato/.test(a.url()))
  assert.ok(lista, comConsola(r, 'a lista de contratos não abriu'))
  // Sem a UG no contrato, a extensão lê o cadastro e avisa na própria lista (não abre o cadastro sozinha).
  return { aba: lista, ateste, sei }
}
const SEM_UG = { skip: faltam(P2195, ARVORE_2195, LISTA_174, HM, CADASTRO) }

// v0.60.18: o Portal da NF-e de mentira, com a conferência ligada; r.portalAbriu conta as vezes que ele abriu.
async function servirPortal (r, responder) {
  r.portalAbriu = 0
  await configurar(r, { conferirNotaSite: 'sempre' })
  await r.contexto.route(u => u.hostname === 'www.nfe.fazenda.gov.br', async rota => {
    if (rota.request().resourceType() !== 'document') return rota.abort()
    r.portalAbriu++
    await rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: responder() })
  })
}
// O Portal salvo (nota 9852) servido com a chave de outra nota. A 9750 é só imagem.
const NOTA_9750 = 'notas-fiscais/Digitalizacao_em_23_de_dez._de_2026__08_53_04.pdf'
const PORTAL = 'paginas-sei/Portal da Nota Fiscal Eletrônica-pagina-notas-somente-html.html'
const CHAVE_9750 = '53261120900592000105550010000097501838029670'
const portalCom = chave => fs.readFileSync(path.join(SALVOS, PORTAL), 'utf8').split('43260919444651000107550010000098521356314140').join(chave)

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
    if (doDocumento) await r.fundo.evaluate(numero => { const original = globalThis.preencherIc; globalThis.preencherIc = (remetente, recado) => original(remetente, { ...recado, plano: { ...recado.plano, empenho: numero, citado: { numero, tambem: [], deFora: false } } }) }, doDocumento)
    const aba = await abrirCadastro(r)
    const q = await esperarFim(aba, 300)
    assert.ok(q, comConsola(r, 'o quadro final não apareceu'))
    return { q, v: await valores(aba), consola: [...r.consola] }
  } finally { await r.fechar() }
}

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

// v0.55.7: o site só escreve o saldo depois do subelemento; com saldo 0,00 a extensão troca pelo outro do campus.
const doCampus = (id, numero) => ({ id, descricao: `${numero} - (UG 158336) - 13.019.295/0002-70 - 15/01/${ANO}` })
const DOIS = [doCampus(1, `${ANO}NE000013`), doCampus(2, `${ANO}NE000116`)]

// ---------- v0.57.0 (spec consulta-direta-saldo-empenho): saldo pela consulta direta, lista e troca por clique ----------
const campusNe = (id, ano, numero, extra = '') => ({ id, descricao: `${ano}NE${String(numero).padStart(6, '0')} - (UG 158336${extra}) - 13.019.295/0002-70 - 15/01/${ano}` })
// Abre o cadastro com o site falso preparado por `preparar(r)`; `usar({ r, aba, q })` roda com o cadastro já preenchido.
// plano: campos a mais do plano que vai à página (ex.: tipoEmpenho).
async function comCadastro ({ empenhos, doDocumento, preparar = () => {}, vezes = 300, configuracao, plano, semFim = false, pausasReais }, usar) {
  const r = await abrirNavegador({ pausasReais })
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.respostas.itens = [ITENS[0]]
    r.estado.respostas.empenhos = empenhos
    await preparar(r)
    const extra = { ...(doDocumento ? { empenho: doDocumento, citado: { numero: doDocumento, tambem: [], deFora: false } } : {}), ...plano }
    if (Object.keys(extra).length) await r.fundo.evaluate(campos => { const original = globalThis.preencherIc; globalThis.preencherIc = (remetente, recado) => original(remetente, { ...recado, plano: { ...recado.plano, ...campos } }) }, extra)
    const aba = await abrirCadastro(r, { configuracao })
    // semFim: o teste fecha a janela no meio e não há quadro final.
    const q = semFim ? null : await esperarFim(aba, vezes)
    if (!semFim) assert.ok(q && /Cadastro preenchido|Não preenchi|Não consegui preencher/.test(q.texto), comConsola(r, 'o quadro final não apareceu: ' + (q && q.texto)))
    return await usar({ r, aba, q })
  } finally { await r.fechar() }
}
const NO_QUADRO = '[data-extensao-ifto="preencher-ic"]'
// Linhas da lista "Empenhos do campus" da janela: texto, se é botão, se está ligado e se está em cinza.
const linhasDaLista = aba => aba.evaluate(seletor => { const h = document.querySelector(seletor); return h ? [...h.shadowRoot.querySelectorAll('.lista-empenhos li')].map(li => { const b = li.querySelector('button'); return { texto: li.textContent.replace(/\s+/g, ' ').trim(), botao: Boolean(b), desligado: Boolean(b && b.disabled), cinza: Boolean(li.querySelector('.zero')) } }) : [] }, NO_QUADRO)
const esperarLista = async (aba, cond, vezes = 150) => { let l = []; for (let i = 0; i < vezes && !cond(l); i++) { await aba.waitForTimeout(200); l = await linhasDaLista(aba) } return l }
const clicarNoEmpenho = (aba, numero) => aba.evaluate(([seletor, n]) => { const h = document.querySelector(seletor); const b = [...h.shadowRoot.querySelectorAll('.lista-empenhos button')].find(x => x.textContent.startsWith(n + ' ')); if (b) b.click(); return Boolean(b) }, [NO_QUADRO, numero])
const doBloco = aba => aba.evaluate(seletor => document.querySelector(seletor).shadowRoot.querySelector('.empenhos').innerText.replace(/\s+/g, ' '), NO_QUADRO)
const pedidosDiretos = r => r.estado.diretos

module.exports = { CADASTRO, UNIDADES, PROCESSO, NOTA, CONTRATO, ITENS, EMPENHOS, SUBS, GRADE, FALTA, servirCadastro, abrirCadastro, quadro, esperarQuadro, esperarFim, valores, P021489, ATESTE_7679, SEM_ANEXO_E_FOLHA, escreverAteste, P2195, ARVORE_2195, ATESTE_2195, IMG, pastasDaArvoreCompleta, LISTA_174, HM, atesteHm, textoDoHtml, corpoDaJanela, pedirIcDeMaterial, cadastroDeMaterialSemUg, materialNaLista, SEM_UG, servirPortal, NOTA_9750, PORTAL, CHAVE_9750, portalCom, janelaDaLista, esperarAvisoDaUg, ANO, cadastroComEmpenhos, listaComTresContratos, doCampus, DOIS, campusNe, comCadastro, NO_QUADRO, linhasDaLista, esperarLista, clicarNoEmpenho, doBloco, pedidosDiretos, textoSalvo, fingirPermissao, responderAcao, abrirNavegador, abrirSei, copiarProcesso, botoesDaBarra, configurar, faltam, lerSalvo, respostaHtml, esperarJanela, naJanela, comConsola, esperar, SALVOS, fs, path }
