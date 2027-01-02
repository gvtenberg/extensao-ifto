// Spec testes-no-navegador (etapa 3): testes com as páginas do SEI salvas pelo usuário em 05/12/2026
// (documento assinado, nota com valor diferente do ateste, duplicar documento, Folha de Encaminhamento).
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, abrirSeiPronto, configurar, botoesDaBarra, faltam, SALVOS, comConsola, ate, lerSalvo, respostaHtml, responderAcao, esperarJanela, lerJanela, naJanela, seiFalso, soltar, documentoAberto, ESCOLHER, NOVO_EXTERNO, ALTERAR_EXTERNO, SEI, hoje } = require('./ajudantes.js')

// O documento em si (quadro interno salvo): na página inteira o script do SEI deixa o quadro em branco.
const ASSINADO = 'paginas-sei/documento-assinado-sem-extensao_files/controlador_data/controlador_B27S.html'
// v0.66.8: documento do SEI salvo em HTML e incluído como documento externo.
const EXTERNO_HTML = 'paginas-sei/Termo_de_ReferA_ncia_1__3378468_.html'

// Dá dois cliques no nome de quem assinou e devolve o texto selecionado (vazio quando o SEI não deixa selecionar).
async function selecionarAssinante (r, { config, arquivo = ASSINADO, acao = 'documento_visualizar' } = {}) {
  if (config) await configurar(r, config)
  const quadro = await abrirSei(r, arquivo, { acao })
  await ate(() => quadro.locator('[data-extensao-ifto-selecionavel]').count(), 1500)
  const nome = quadro.locator('[unselectable] b, [data-extensao-ifto-selecionavel] b').first()
  await nome.dblclick()
  return quadro.evaluate(() => window.getSelection().toString().trim())
}

test('T132 – Nome de quem assinou pode ser selecionado; com a opção desligada, volta a não dar', { skip: faltam(ASSINADO) }, async () => {
  const r = await abrirNavegador()
  try {
    assert.ok((await selecionarAssinante(r)).length > 0, 'o nome não ficou selecionado' + comConsola(r, ''))
  } finally { await r.fechar() }
  const r2 = await abrirNavegador()
  try {
    assert.equal(await selecionarAssinante(r2, { config: { copiarAssinaturas: false } }), '', 'opção desligada, mas o nome foi selecionado')
  } finally { await r2.fechar() }
})

// Processo 23236.010366/2024-12 na CGOC: o ateste 3403068 diz R$ 334,12 e a nota 965 (PDF) diz R$ 344,12.
test('T961 – Nome de quem assinou pode ser selecionado no documento externo em HTML', { skip: faltam(EXTERNO_HTML) }, async () => {
  const r = await abrirNavegador()
  try {
    const nome = await selecionarAssinante(r, { arquivo: EXTERNO_HTML, acao: 'documento_download_anexo' })
    assert.ok(nome.length > 0, 'o nome não ficou selecionado' + comConsola(r, ''))
  } finally { await r.fechar() }
})

const VALOR_DIFERENTE = 'paginas-sei/SEI - 23236.010366_2024-12.html'
const ATESTE_965 = 'paginas-sei/ateste-3403068.html'
const NOTA_965 = 'notas-fiscais/nota-965.pdf'

// Responde o documento id_documento com uma página salva (o charset segue os bytes: o Firefox salva em UTF-8).
async function servirDocumento (r, id, rel) {
  await r.contexto.route(u => u.searchParams.get('id_documento') === id && /documento_visualizar|download_anexo/.test(u.searchParams.get('acao') || ''), rota => {
    r.pedidos.push({ metodo: 'GET', acao: 'documento_visualizar', url: rota.request().url(), arquivo: rel })
    return rota.fulfill(respostaHtml(lerSalvo(rel)))
  })
}

test('T369 – Aviso de valor diferente mostra os dois valores e a diferença', { skip: faltam(VALOR_DIFERENTE, ATESTE_965, NOTA_965) }, async () => {
  const r = await abrirNavegador()
  try {
    // O nome do ateste na árvore tem "&ccedil;" (o ";" corta a busca de abrirSei): o ateste é servido pelo id do nó.
    await servirDocumento(r, '3682060', ATESTE_965)
    const pagina = await abrirSei(r, VALOR_DIFERENTE, { arquivos: { 'Nota fiscal 965': NOTA_965 } })
    let lista = []
    assert.ok(await ate(async () => { lista = await botoesDaBarra(pagina); return lista.some(b => /– Buscar$/.test(b)) }, 15000), 'sem o botão das notas: ' + comConsola(r, lista))
    await pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(b => /– Buscar$/.test(b.textContent.trim())).click())
    let cartao = null
    const lerCartao = () => pagina.evaluate(() => {
      const j = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
      const c = j && [...j.shadowRoot.querySelectorAll('.cartao')].find(c => /Nota 965\b/.test(c.querySelector('h2').textContent))
      return c ? c.textContent.replace(/\s+/g, ' ') : null
    })
    await ate(async () => { cartao = await lerCartao(); return Boolean(cartao && /Confira com quem atestou/.test(cartao)) }, 15000)
    assert.ok(cartao, 'cartão da nota 965 não apareceu' + comConsola(r, ''))
    assert.ok(cartao.includes('Ateste R$ 334,12, nota R$ 344,12. Confira com quem atestou.'), comConsola(r, cartao))
  } finally { await r.fechar() }
})

// Páginas salvas com os scripts do SEI pelo endereço do site (/infra_js/InfraAjax.js), sem a cópia: serve a cópia
// de mesmo nome guardada por outra página salva (InfraAjax_5QrK.js); sem eles o formulário do SEI não salva.
let indiceDeScripts = null
function scriptSalvo (nome) {
  if (!indiceDeScripts) {
    indiceDeScripts = new Map()
    // Outro teste ao mesmo tempo pode apagar as cópias dele durante a leitura.
    const itens = d => { try { return fs.readdirSync(d, { withFileTypes: true }) } catch (erro) { if (erro.code === 'ENOENT') return []; throw erro } }
    const andar = d => { for (const item of itens(d)) { const f = item.name; const c = path.join(d, f); if (item.isDirectory()) andar(c); else if (/\.js$/.test(f)) { const base = f.replace(/_.{4}\.js$/, '.js'); if (!indiceDeScripts.has(base)) indiceDeScripts.set(base, c) } } }
    andar(path.join(SALVOS, 'paginas-sei'))
  }
  return indiceDeScripts.get(nome)
}
async function scriptsDoSei (r) {
  await r.contexto.route(u => u.host === 'sei.ifto.edu.br' && /\.js$/.test(u.pathname) && !u.pathname.startsWith('/__salvo/') && Boolean(scriptSalvo(path.posix.basename(u.pathname))), rota => {
    rota.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(scriptSalvo(path.posix.basename(new URL(rota.request().url()).pathname))) })
  })
}

// ---------- Duplicar documento (processo 23236.023277/2026-90, Despacho 3392797, id 3671153) ----------
const DESPACHO = 'paginas-sei/SEI - 23236.023277_2026-90.html'
const ESCOLHER_TIPO = 'paginas-sei/SEI-gerar-documento.html'
const CADASTRO = 'paginas-sei/formulario-documento.html' // cadastro do original (Público)
// Documento novo, tipo Despacho (315); os scripts do SEI vêm de scriptsDoSei.
const FORMULARIO = 'paginas-sei/incluir-documento-restrito.html'
const HIPOTESES = '<?xml version="1.0" encoding="UTF-8"?><select><option value="null">%20</option><option value="34">Informação Pessoal</option><option value="35">Controle Interno</option></select>'

// Clica no ícone do documento na árvore e numa opção da extensão no menu (o menu salvo vem repetido: a visível).
async function peloMenu (pagina, arvore, id, opcao, nome) {
  await arvore.click(`#anchorImg${id}`)
  const escolha = arvore.locator(`#serialtip a[data-extensao-ifto="${nome}"]:visible`, { hasText: opcao }).first()
  await escolha.waitFor({ timeout: 8000 })
  await escolha.evaluate(e => e.click())
}

// SEI de mentira para a duplicação: cadastro do original (Restrito com a hipótese 34, ou como salvo), formulário
// novo (do tipo e do processo pedidos) e as listas que o SEI busca por AJAX ao marcar Restrito. O Salvar fica em
// "salvos"; nada vai ao SEI. semTipo: nome tirado da lista de "Incluir Documento" (tipo que a unidade não tem).
async function duplicacaoFalsa (r, { restrito, processo = '3669881', semTipo } = {}) {
  const salvos = []
  await scriptsDoSei(r)
  let cadastro = lerSalvo(CADASTRO)
  if (restrito) {
    cadastro = cadastro.replace(/<input[^>]*name="rdoNivelAcesso"[^>]*>/g, c => /id="optRestrito"/.test(c) ? c.replace('<input', '<input checked="checked"') : c.replace(/\schecked(="checked")?/g, ''))
      .replace(/(<input[^>]*id="hdnStaNivelAcessoLocal"[^>]*value=")[^"]*/, '$11')
      .replace(/(<select[^>]*id="selHipoteseLegal"[^>]*>)/, '$1<option value="34" selected="selected">Informação Pessoal</option>')
  }
  let serie = '315'
  const formulario = () => lerSalvo(FORMULARIO).replace(/(<input[^>]*id="hdnIdProcedimento"[^>]*value=")\d*/, '$1' + processo)
    .replace(/(<input[^>]*id="hdnIdSerie"[^>]*value=")\d*/, '$1' + serie)
  const tipos = () => semTipo ? lerSalvo(ESCOLHER_TIPO).split(semTipo).join('Outro tipo') : lerSalvo(ESCOLHER_TIPO)
  await responderAcao(r, 'documento_escolher_tipo', pedido => {
    if (pedido.method() !== 'POST') return tipos()
    const dados = new URLSearchParams(pedido.postData())
    if (dados.get('hdnFiltroSerie') === 'T') return tipos() // v0.56.3: "Exibir todos os tipos"
    serie = dados.get('hdnIdSerie') || serie
    return formulario()
  })
  await responderAcao(r, 'documento_alterar', () => cadastro)
  await responderAcao(r, 'documento_gerar', pedido => {
    if (pedido.method() === 'POST' && /hdnFlagDocumentoCadastro/.test(pedido.postData() || '')) { salvos.push(Object.fromEntries(new URLSearchParams(pedido.postData()))); return '<!DOCTYPE html><html><body></body></html>' }
    return formulario()
  })
  await r.contexto.route(u => /acao_ajax=(hipotese_legal|tipo_procedimento_obter_sugestoes)/.test(u.search), rota => rota.fulfill({
    status: 200, contentType: 'text/xml; charset=utf-8', body: /hipotese_legal/.test(rota.request().url()) ? HIPOTESES : '<?xml version="1.0" encoding="UTF-8"?><complementos></complementos>'
  }))
  return salvos
}
// Abre o processo salvo e escolhe "Duplicar documento" no menu do documento.
async function duplicarNaArvore (r, rel, id) {
  const pagina = await abrirSeiPronto(r, rel)
  const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
  await peloMenu(pagina, arvore, id, 'Duplicar documento', 'duplicar-documento')
  return pagina
}

// Id do tipo na lista salva de "Incluir Documento".
const serieDe = nome => (new RegExp(`escolher\\((\\d+)\\)[^>]*>${nome}<`).exec(lerSalvo(ESCOLHER_TIPO)) || [])[1]
// Nível, hipótese e avisos da extensão no formulário aberto à direita (para as mensagens de erro).
async function estadoDoFormulario (pagina) {
  const quadro = pagina.frames().find(q => /acao=documento_gerar/.test(q.url()))
  return quadro && quadro.evaluate(() => ({
    nivel: (document.querySelector('input[name="rdoNivelAcesso"]:checked') || {}).value,
    serie: document.getElementById('hdnIdSerie')?.value,
    modelo: document.getElementById('optProtocoloDocumentoTextoBase')?.checked ? document.getElementById('txtProtocoloDocumentoTextoBase').value : '',
    hipoteses: [...document.querySelectorAll('#selHipoteseLegal option')].map(o => o.value + (o.selected ? '*' : '')).join(','),
    avisos: [...document.querySelectorAll('[data-extensao-ifto]')].map(e => e.textContent.trim()).join(' / ')
  })).catch(() => null)
}

test('T255 – Duplicar documento Restrito: nível e Hipótese Legal do original', { skip: faltam(DESPACHO, ESCOLHER_TIPO, CADASTRO, FORMULARIO) }, async () => {
  const r = await abrirNavegador()
  try {
    const salvos = await duplicacaoFalsa(r, { restrito: true })
    const pagina = await duplicarNaArvore(r, DESPACHO, '3671153')
    if (!await ate(async () => salvos.length > 0, 25000)) assert.fail('a duplicação não chegou ao Salvar. Formulário: ' + comConsola(r, await estadoDoFormulario(pagina)))
    assert.equal(salvos[0].rdoNivelAcesso, '1', 'nível diferente do original (Restrito)')
    assert.equal(salvos[0].selHipoteseLegal, '34', 'Hipótese Legal diferente da do original')
  } finally { await r.fechar() }
})

// Processo aberto na unidade com a Portaria de Pessoal 817 (3385639) feita por outra unidade (sem "Consultar/Alterar").
const OUTRA_UNIDADE = 'paginas-sei/processo-documento-outra-unidade.html'

test('T256 – Duplicar documento de outra unidade: formulário com tipo e modelo, aviso e nível sem marcar; tipo fora da lista só avisa', { skip: faltam(OUTRA_UNIDADE, ESCOLHER_TIPO, CADASTRO, FORMULARIO) }, async () => {
  const r = await abrirNavegador()
  try {
    const salvos = await duplicacaoFalsa(r, { processo: '3660388' })
    const pagina = await duplicarNaArvore(r, OUTRA_UNIDADE, '3663606')
    let estado = null
    await ate(async () => { estado = await estadoDoFormulario(pagina); return Boolean(estado && /Não consegui ler o cadastro/.test(estado.avisos)) }, 20000)
    assert.ok(estado && /Não consegui ler o cadastro/.test(estado.avisos), 'sem o aviso do cadastro: ' + comConsola(r, estado))
    assert.equal(estado.nivel, undefined, 'nível de acesso marcado sem o cadastro do original')
    assert.deepEqual([estado.serie, estado.modelo], [serieDe('Portaria de Pessoal'), '3385639'], 'tipo ou modelo errado')
    assert.equal(salvos.length, 0, 'salvou sozinho sem o cadastro')
    assert.ok(!r.pedidos.some(p => p.acao === 'documento_alterar'), 'pediu o cadastro que a unidade não pode ver')
  } finally { await r.fechar() }
  const r2 = await abrirNavegador()
  try {
    await duplicacaoFalsa(r2, { processo: '3660388', semTipo: 'Portaria de Pessoal' })
    const pagina = await duplicarNaArvore(r2, OUTRA_UNIDADE, '3663606')
    const janela = await esperarJanela(pagina, j => /não aparece em "Incluir Documento"/.test(j.texto), 100)
    assert.ok(janela, 'sem o aviso do tipo fora da lista' + comConsola(r2, await lerJanela(pagina)))
    assert.ok(/Nada foi aberto/.test(janela.texto), janela.texto)
    assert.equal(await estadoDoFormulario(pagina), undefined, 'o formulário abriu mesmo com o tipo fora da lista')
  } finally { await r2.fechar() }
})

// ---------- Depois de salvar um documento externo (processo 2272066; o novo é o Anexo 3412489, id 3692011) ----------
const DEPOIS = 'paginas-sei/depois-de-salvar-documento-externo.html'
const ARVORE_DEPOIS = 'paginas-sei/depois-de-salvar-documento-externo_files/controlador_rTXW.html'
const NOVO_ID = '3692011'
const quadroArvore = pagina => pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))

// A árvore salva já tem o documento novo: antes de incluir, ele é tirado do texto dos scripts (é dali que a
// extensão lê a árvore).
async function arvoreSemONovo (pagina) {
  await quadroArvore(pagina).evaluate(id => {
    for (const s of document.scripts) {
      const n = (new RegExp(`Nos\\[(\\d+)\\]\\s*=\\s*new infraArvoreNo\\("DOCUMENTO","${id}"`).exec(s.textContent) || [])[1]
      if (n) s.textContent = s.textContent.split('\n').filter(l => !l.includes(`Nos[${n}]`)).join('\n')
    }
  }, NOVO_ID)
}
// Resposta do SEI ao Salvar (link da árvore com o documento novo) e a árvore salva inteira, que esse link abre.
async function salvarComLink (r) {
  await r.contexto.route(u => /acao=(documento_receber|documento_escolher_tipo)/.test(u.search) && !u.searchParams.get('salvo'), async rota => {
    const pedido = rota.request()
    if (pedido.method() !== 'POST' || new URLSearchParams(pedido.postData() || '').get('hdnFlagDocumentoCadastro') !== '2') return rota.fallback()
    r.salvos.push(Object.fromEntries(new URLSearchParams(pedido.postData())))
    return rota.fulfill(respostaHtml(`<a href="controlador.php?acao=procedimento_visualizar&id_procedimento=2272066&id_documento=${NOVO_ID}">ok</a>`))
  })
  await r.contexto.route(u => u.searchParams.get('acao') === 'procedimento_visualizar' && u.searchParams.get('id_documento') === NOVO_ID && !u.searchParams.get('salvo'), rota => {
    r.pedidos.push({ metodo: 'GET', acao: 'procedimento_visualizar', url: rota.request().url() })
    // O 302 do teste dá erro no quadro do Chromium: a página passa adiante pelo script.
    const destino = `${SEI}/sei/controlador.php?acao=procedimento_visualizar&id_procedimento=2272066&id_documento=${NOVO_ID}&salvo=${encodeURIComponent(ARVORE_DEPOIS)}`
    return rota.fulfill(respostaHtml(`<!DOCTYPE html><html><body><script>location.replace(${JSON.stringify(destino)})</script></body></html>`))
  })
}

test('T259 – Arrastar um PDF e incluir: a janela fecha, a mensagem verde some e o documento novo abre à direita, marcado na árvore', { skip: faltam(DEPOIS, ESCOLHER, NOVO_EXTERNO) }, async () => {
  const r = await abrirNavegador()
  try {
    await seiFalso(r, { processo: 2272066 })
    await salvarComLink(r)
    const pagina = await abrirSei(r, DEPOIS)
    await pagina.waitForTimeout(2000)
    await arvoreSemONovo(pagina)
    // A árvore salva abre o documento novo sozinha: a pessoa está em outro (Contrato Serviço 2).
    await quadroArvore(pagina).click('#anchor3691597')
    assert.ok(await ate(() => documentoAberto(pagina) === '3691597', 5000), 'o outro documento não abriu: ' + documentoAberto(pagina))
    await soltar(quadroArvore(pagina), [{ nome: 'Nota Fiscal 123.pdf' }])
    const janela = await esperarJanela(pagina, j => j.cartoes.length === 1)
    assert.ok(janela, 'sem a lista do arquivo' + comConsola(r, ''))
    await naJanela(pagina, { clicar: 'Incluir' })
    assert.ok(await ate(() => r.salvos.length === 1, 10000), 'não salvou' + comConsola(r, r.salvos))
    assert.ok(await ate(async () => documentoAberto(pagina) === NOVO_ID, 20000), 'o documento novo não abriu à direita: ' + comConsola(r, documentoAberto(pagina)))
    assert.equal(await lerJanela(pagina), null, 'a janela não fechou')
    let marcado = null
    await ate(async () => { marcado = await quadroArvore(pagina)?.$eval('.infraArvoreNoSelecionado', a => a.id).catch(() => null); return marcado === 'span' + NOVO_ID }, 5000)
    // O SEI marca o nome do documento (span + id).
    assert.equal(marcado, 'span' + NOVO_ID, 'o documento novo não ficou marcado na árvore')
    const temMensagem = () => pagina.evaluate(() => !!document.querySelector('[data-extensao-ifto="mensagem"]'))
    assert.ok(await ate(async () => !(await temMensagem()), 10000), 'a mensagem verde não sumiu')
  } finally { await r.fechar() }
})

// ---------- Duplicar documento externo (Publicação DOU, id 2272296, no mesmo processo) ----------
const EXTERNO_ORIGINAL = '2272296'
const DIREITA_DEPOIS = 'paginas-sei/depois-de-salvar-documento-externo_files/controlador_002_rTXW.html'
// A direita do documento novo (o SEI a abre ao escolher o documento na árvore): a página salva dela.
async function direitaDoNovo (r) {
  await r.contexto.route(u => u.searchParams.get('acao') === 'arvore_visualizar' && u.searchParams.get('id_documento') === NOVO_ID && !u.searchParams.get('salvo'), rota => {
    const destino = `${SEI}/sei/controlador.php?acao=arvore_visualizar&id_procedimento=2272066&id_documento=${NOVO_ID}&salvo=${encodeURIComponent(DIREITA_DEPOIS)}`
    return rota.fulfill(respostaHtml(`<!DOCTYPE html><html><body><script>location.replace(${JSON.stringify(destino)})</script></body></html>`))
  })
}
// Abre o processo (sem o documento novo na árvore) e escolhe "Duplicar documento" no menu do externo.
async function duplicarExterno (r, config, antes = async () => {}) {
  if (config) await configurar(r, config)
  await seiFalso(r, { processo: 2272066 })
  await salvarComLink(r)
  await direitaDoNovo(r)
  await antes()
  const pagina = await abrirSei(r, DEPOIS)
  await pagina.waitForTimeout(2000)
  await arvoreSemONovo(pagina)
  await quadroArvore(pagina).click('#anchor3691597')
  await ate(() => documentoAberto(pagina) === '3691597', 5000)
  await peloMenu(pagina, quadroArvore(pagina), EXTERNO_ORIGINAL, 'Duplicar documento', 'duplicar-documento')
  return pagina
}
// Valor marcado (ou do campo) no formulário salvo do original.
const doOriginal = (nome, html = lerSalvo(ALTERAR_EXTERNO)) => ((new RegExp(`<input[^>]*name="${nome}"[^>]*\\schecked[^>]*>`).exec(html) || [''])[0].match(/value="([^"]*)"/) || [])[1] ||
  ((new RegExp(`<input[^>]*id="${nome}"[^>]*>`).exec(html) || [''])[0].match(/value="([^"]*)"/) || [])[1]
// Campo com o foco no quadro de dentro da direita: id e texto selecionado.
const campoComFoco = pagina => pagina.frames().find(q => /acao=documento_alterar_recebido/.test(q.url()))?.evaluate(() => {
  const c = document.activeElement
  return { id: c && c.id, selecionado: c && c.value ? c.value.slice(c.selectionStart, c.selectionEnd) : '', valor: c && c.value }
}).catch(() => null)

test('T386 – × logo depois de "Duplicar documento" num documento externo: a cópia é criada, mas nem ela nem a página de alterar abrem sozinhas', { skip: faltam(DEPOIS, ESCOLHER, NOVO_EXTERNO, ALTERAR_EXTERNO) }, async () => {
  const r = await abrirNavegador()
  try {
    // O cadastro do original só chega depois do ×.
    let soltarCadastro
    const solto = new Promise(resolve => { soltarCadastro = resolve })
    const pagina = await duplicarExterno(r, null, () => r.contexto.route(u => u.searchParams.get('acao') === 'documento_alterar_recebido' && u.searchParams.get('id_documento') === EXTERNO_ORIGINAL, async rota => { await solto; await rota.fallback() }))
    assert.match((await esperarJanela(pagina, j => /Criando a cópia de/.test(j.texto)))?.texto || '', /Criando a cópia de/, comConsola(r, 'a janela da cópia não abriu'))
    await pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelector('.fechar').click())
    assert.equal(r.salvos.length, 0, 'a cópia foi criada antes do ×: o teste não vale')
    soltarCadastro()
    assert.ok(await ate(() => r.salvos.length === 1, 15000), comConsola(r, 'a cópia não foi criada'))
    await pagina.waitForTimeout(5000)
    assert.ok(!r.pedidos.some(p => p.acao === 'documento_alterar_recebido' && p.url.includes('id_documento=' + NOVO_ID)) && !pagina.frames().some(q => /acao=documento_alterar_recebido/.test(q.url())), 'a página de alterar abriu sozinha')
    assert.equal(await lerJanela(pagina), null, 'uma janela da extensão abriu depois do ×')
  } finally { await r.fechar() }
})

test('T316, T374, T375 – Duplicar documento externo com arquivo: cópia sem o arquivo, data de hoje, mesmo formato e nível, aberta e com "Nome na Árvore" selecionado', { skip: faltam(DEPOIS, ESCOLHER, NOVO_EXTERNO, ALTERAR_EXTERNO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await duplicarExterno(r)
    assert.ok(await ate(() => r.salvos.length === 1, 15000), 'a cópia não foi salva' + comConsola(r, await lerJanela(pagina)))
    const copia = r.salvos[0]
    // O SEI recebe em ISO-8859-1 ("º" vira %BA) e a página salva é UTF-8: o nome é comparado sem as letras não ASCII.
    const ascii = t => String(t).replace(/[^\x20-\x7e]/g, '')
    assert.deepEqual([copia.hdnIdSerie, ascii(copia.txtNomeArvore), copia.rdoFormato, copia.rdoNivelAcesso, copia.txtDataElaboracao, copia.hdnAnexos],
      [doOriginal('hdnIdSerie'), ascii(doOriginal('txtNomeArvore')), doOriginal('rdoFormato'), doOriginal('rdoNivelAcesso'), hoje(), ''], 'dados da cópia diferentes do original')
    assert.ok(await ate(async () => (await pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="mensagem"]')].map(m => m.dataset.texto || m.textContent).join(' '))).match(/Cópia de Publicação DOU.* criada, sem o arquivo\./), 5000), 'sem a mensagem "Cópia de … criada, sem o arquivo."')
    assert.ok(await ate(async () => documentoAberto(pagina) === NOVO_ID, 20000), 'a cópia não abriu à direita' + comConsola(r, documentoAberto(pagina)))
    // T375: a página de alterar a cópia abre à direita, com "Nome na Árvore" selecionado.
    let foco = null
    await ate(async () => { foco = await campoComFoco(pagina); return Boolean(foco && foco.id === 'txtNomeArvore') }, 15000)
    assert.ok(foco && foco.id === 'txtNomeArvore' && foco.selecionado === foco.valor && foco.valor, 'Nome na Árvore não ficou selecionado: ' + comConsola(r, foco))
    for (const linha of ['duplicar documento externo: dados da cópia.', 'cópia salva pelo SEI.', 'página de alterar a cópia aberta.', 'campo "Nome na Árvore" selecionado.']) {
      assert.ok(r.consola.some(l => l.includes(linha)), 'sem a linha "' + linha + '" no console' + comConsola(r, ''))
    }
    assert.ok(!r.consola.some(l => /não salvou a cópia/.test(l)), comConsola(r, ''))
  } finally { await r.fechar() }
})

test('T375 – Com "Abrir a cópia de documento externo para alteração" desligada, a cópia só aparece na árvore', { skip: faltam(DEPOIS, ESCOLHER, NOVO_EXTERNO, ALTERAR_EXTERNO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await duplicarExterno(r, { duplicarExternoAlterar: false })
    assert.ok(await ate(() => r.salvos.length === 1, 15000), 'a cópia não foi salva' + comConsola(r, ''))
    assert.ok(await ate(async () => documentoAberto(pagina) === NOVO_ID, 20000), 'a cópia não abriu na árvore' + comConsola(r, ''))
    await pagina.waitForTimeout(2500)
    assert.ok(!r.pedidos.some(p => p.acao === 'documento_alterar_recebido' && p.url.includes('id_documento=' + NOVO_ID)) && !pagina.frames().some(q => /acao=documento_alterar_recebido/.test(q.url())), 'a página de alterar abriu com a opção desligada')
  } finally { await r.fechar() }
})
