// Spec testes-no-navegador (etapa 6, grupo E): nota de material no SEI (empenho do ateste, v0.43.0 e v0.45.0).
// Processo 23236.023830/2025-11 salvo: a árvore da página só traz 14 documentos e 9 pastas fechadas; o SEI devolve
// as pastas quando a extensão as pede (procedimento_paginar). Aqui o pedido é respondido com os nós da árvore completa
// que está salva (controlador_gwo5.html). O CNPJ é "selecionado" pelo mesmo caminho do menu do botão direito.
// Nada é gravado: só se lê a janela e o recado que a extensão guardaria para a lista do Contratos.gov.br.
/* global ExtensaoIFTO, levarParaOSei, chrome */
const test = require('node:test')
const assert = require('node:assert')
/* global Event */
const { abrirNavegador, abrirSei, abrirSeiPronto, botoesDaBarra, configurar, faltam, esperar, esperarJanela, naJanela, responderAcao, fingirPermissao, comConsola, textoSalvo, lerSalvo, respostaHtml, copiarProcesso } = require('./ajudantes.js')
const { sem } = require('./pecas-nota-9852.js')
const { gravarCopia, apagarCopia } = require('./copias.js')

const PROCESSO = 'paginas-sei/SEI - 23236.023830_2025-11.html'
const ARVORE = 'paginas-sei/SEI - 23236.023830_2025-11_files/controlador_gwo5.html'
const ATESTE = 'paginas-sei/ateste-sei-3388446.html' // Ateste Fatura Materiais 3388446 (notas 2195 e 2190)
const IMG = 'notas-fiscais/Nota_Fiscal_Qualividros-img.pdf'
const HM = 'notas-fiscais/nota-fiscal-hm-processo-23236.023830_2025-1.pdf'
const NOTA_2195 = 'notas-fiscais/Nota-2195.pdf'
const NOTA_2190 = 'notas-fiscais/Nota-2190.pdf'
const ATESTE_3626 = 'paginas-sei/SEI-ateste-nota-materiais.html' // Ateste Fatura Materiais 3384848 (nota 3626, 2026NE174)
const LISTA_CONTRATOS = 'paginas-contratos-ic-2026-12/contratos-coluna-unidade-gestora-origem.html'
const FALTA = faltam(PROCESSO, ARVORE, ATESTE, IMG)

// Texto do ateste como a extensão o recebe do documento aberto (linhas separadas).
const textoDoHtml = rel => textoSalvo(rel).replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<\/(p|div|tr|li|h\d)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ')

// A lista de contratos salva no lugar do Contratos.gov.br; r.digitado = o que a extensão escreveu na caixa "Pesquisar" do site.
async function servirLista (r) {
  r.digitado = []
  r.pedidosDaLista = 0
  const anotar = `<script>document.querySelector('#crudTable_filter input').addEventListener('input', e => { if (e.target.value) fetch('/__pesquisou?q=' + encodeURIComponent(e.target.value)) })</script></body>`
  await r.contexto.route(u => /^contratos\.(comprasnet|sistema)\.gov\.br$/.test(u.host), rota => {
    const url = new URL(rota.request().url())
    if (url.pathname === '/__pesquisou') r.digitado.push(url.searchParams.get('q'))
    if (url.pathname !== '/gescon/contrato') return rota.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><html><body></body></html>' })
    r.pedidosDaLista++
    return rota.fulfill(respostaHtml(lerSalvo(LISTA_CONTRATOS).replace(/<\/body>/i, () => anotar)))
  })
}
// Clica em "Abrir Contratos.gov.br" (o botão nº qual da janela) e confere o que a extensão pesquisou no site.
async function pesquisouNoSite (r, pagina, esperado, { qual = 0 } = {}) {
  await pagina.evaluate(qual => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); [...h.shadowRoot.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Abrir Contratos.gov.br')[qual].click() }, qual)
  await esperar(pagina, () => r.digitado.length > 0, 150)
  assert.deepEqual([...new Set(r.digitado)], [esperado], comConsola(r, 'pesquisa no Contratos.gov.br'))
}

// Responde as pastas fechadas com os nós da árvore completa salva (renumerados a partir de 1).
async function pastasDaArvoreCompleta (r, trocas = [], arvore = ARVORE) {
  const linhas = trocas.reduce((texto, [de, para]) => texto.replace(de, para), lerSalvo(arvore)).split('\n')
  await responderAcao(r, 'procedimento_paginar', pedido => {
    const pasta = (/hdnPastaAtual=(PASTA\d+)/.exec(pedido.postData() || '') || [])[1]
    if (!pasta) return ''
    const nos = []
    linhas.forEach(l => { const m = /^\s*Nos\[(\d+)\]\s*=\s*new infraArvoreNo\("DOCUMENTO","\d+","([^"]+)"/.exec(l); if (m && m[2] === pasta) nos.push(m[1]) })
    return nos.map((k, i) => linhas.filter(l => new RegExp('^\\s*Nos\\[' + k + '\\]').test(l)).map(l => l.replace('Nos[' + k + ']', 'Nos[' + (i + 1) + ']')).join('\n')).join('\n') + '\n'
  })
}
const corpoDaJanela = pagina => pagina.evaluate(() => {
  const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
  return h ? h.shadowRoot.querySelector('.corpo').innerText.replace(/\s+/g, ' ') : ''
})
const botoesDaJanela = pagina => pagina.evaluate(() => {
  const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
  return h ? [...h.shadowRoot.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()) : []
})

// Seleciona o CNPJ no ateste (menu do botão direito), clica em "Incluir" e devolve a janela das notas.
async function pedirIc ({ r, cnpj, ateste = ATESTE, idAteste = '3666571', nomeAteste = 'Ateste Fatura Materiais 3388446', arquivos = {}, config = {}, trocas = [], processo = PROCESSO, arvore = ARVORE }) {
  await configurar(r, { instrumentoCobranca: true, documentosCnpj: 'ic', ...config })
  await fingirPermissao(r)
  await pastasDaArvoreCompleta(r, trocas, arvore)
  await servirLista(r)
  // O processo 017252 foi salvo com a área da direita já parada: abrirSeiPronto (que espera a segunda carga) não serve.
  const pagina = await (processo === PROCESSO ? abrirSeiPronto : abrirSei)(r, processo, { arquivos: { [nomeAteste]: ateste, ...arquivos } })
  await esperar(pagina, async () => (await botoesDaBarra(pagina)).length > 0, 80)
  await r.fundo.evaluate(async ([cnpj, texto, id]) => {
    const achado = ExtensaoIFTO.sicaf.cnpjDaSelecao(cnpj)
    const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' })
    await levarParaOSei({ tipo: 'sicafCnpj', cnpj: achado ? achado.cnpj : null, valido: Boolean(achado && achado.valido), texto: cnpj, origem: 'menu', endereco: 'https://sei.ifto.edu.br/sei/controlador.php?acao=documento_visualizar&id_documento=' + id, textoDoDocumento: texto }, aba)
  }, [cnpj, textoDoHtml(ateste), idAteste])
  const j = await esperarJanela(pagina, x => x.botoes.some(b => b.texto === 'Incluir'))
  assert.ok(j, comConsola(r, 'a janela do CNPJ não abriu'))
  await naJanela(pagina, { clicar: 'Incluir' })
  await esperar(pagina, async () => /\(material\)|Nota fiscal \d/.test(await corpoDaJanela(pagina)), 80)
  await pagina.waitForTimeout(1500)
  return pagina
}
const pendente = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('icProcessoPendente')).icProcessoPendente)

test('T420 – Ateste com duas notas: cada nota procura o seu empenho (2195 → 2026NE167, 2190 → 2026NE171)', { skip: FALTA || faltam(NOTA_2195, NOTA_2190, LISTA_CONTRATOS) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await pedirIc({ r, cnpj: '29.524.989/0001-14', arquivos: { 'Nota fiscal nº 002.195': NOTA_2195, 'Nota fiscal nº 002.190': NOTA_2190 } })
    const texto = await corpoDaJanela(pagina)
    assert.match(texto, /Nota fiscal 2195 \(material\) Empenho 2026NE167/, comConsola(r, texto))
    assert.match(texto, /Nota fiscal 2190 \(material\) Empenho 2026NE171/, texto)
    // O botão da nota 2190 (o segundo) procura o empenho dela no site.
    await pesquisouNoSite(r, pagina, '2026NE000171', { qual: 1 })
    const p = await pendente(r)
    assert.equal(p && p.empenho, '2026NE171', comConsola(r, p))
    assert.equal(p.processo, '23236.023830/2025-11')
  } finally { await r.fechar() }
})

// Ateste mínimo (mesmas linhas do ateste de materiais salvo) escrito só durante o teste: os atestes dessas notas não estão salvos.
// notas: [{ numero: '3.626', sei: '3384844', empenho: '2026NE174 ( 3615117 )' | '', valor: 'R$ 914,60' }]; servico: ateste de fatura de serviços.
function escreverAteste (empresa, cnpj, notas, servico = false) {
  const nome = `paginas-sei/ateste-e2-${process.pid}-${Math.random().toString(36).slice(2, 6)}.html`
  const linhas = notas.map(n => `<p>Número da nota fiscal: ${n.numero} ( ${n.sei} )</p>${n.empenho ? `<p>Nota de Empenho: ${n.empenho}</p>` : ''}<p>Valor da nota fiscal: ${n.valor} (valor por extenso)</p>`).join('')
  gravarCopia(nome, `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Ateste</title></head><body><p>ateste de fatura de ${servico ? 'serviços' : 'materiais'}</p><p>Atesto, para os devidos fins, que os ${servico ? 'serviços constantes na nota fiscal em anexo foram executados' : 'materiais constantes na nota fiscal em anexo foram recebidos'}.</p><p>Empresa: ${empresa}</p><p>CNPJ: ${cnpj}</p>${linhas}<p>Palmas, 17 de novembro de 2026.</p></body></html>`, 'utf8')
  return nome
}
test('T403 – CNPJ do ateste de materiais: a nota 3626 procura o empenho 2026NE174 (não o CNPJ) no Contratos.gov.br', { skip: FALTA || faltam(HM, ATESTE_3626, LISTA_CONTRATOS) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await pedirIc({ r, cnpj: '14.159.957/0006-02', ateste: ATESTE_3626, idAteste: '3662771', nomeAteste: 'Ateste Fatura Materiais 3384848', arquivos: { 'Nota fiscal nº 3.626': HM }, trocas: SEM_ANEXO_3626 })
    const texto = await corpoDaJanela(pagina)
    assert.match(texto, /Nota fiscal 3626 \(material\) Empenho 2026NE174, tirado do ateste/, comConsola(r, texto))
    assert.match(texto, /A extensão procura este empenho no Contratos\.gov\.br e você confirma\./, texto)
    await pesquisouNoSite(r, pagina, '2026NE000174')
    assert.ok(r.consola.some(l => /Instrumento de Cobrança: abrindo a lista de contratos para procurar o empenho 2026NE174 \(nota de material\)/.test(l)), comConsola(r, 'linha do empenho'))
    const p = await pendente(r)
    assert.equal(p && p.empenho, '2026NE174')
    assert.equal(p.material, true)
  } finally { await r.fechar() }
})

// Variante da nota 3626 (HM): ateste com ou sem empenho e a nota fiscal (PDF) que o SEI devolveria.
const SEM_ANEXO_3626 = [[/Anexo Instrumento de Cobran.{1,2}a NF nº 3626[^"(]*/g, 'Anexo Outro ']]
async function nota3626 ({ r, empenhoNoAteste, pdf, servico = false }) {
  const ateste = escreverAteste('HM COMERCIO IMPORTACAO E EXPORTACAO LTDA', '14.159.957/0006-02', [{ numero: '3.626', sei: '3384844', empenho: empenhoNoAteste, valor: 'R$ 914,60' }], servico)
  try {
    const pagina = await pedirIc({ r, cnpj: '14.159.957/0006-02', ateste, idAteste: '3662771', nomeAteste: 'Ateste Fatura Materiais 3384848', arquivos: { 'Nota fiscal nº 3.626': pdf }, trocas: servico ? [...SEM_ANEXO_3626, [/Ateste Fatura Materiais 3384848/g, 'Ateste Fatura Serviços 3384848']] : SEM_ANEXO_3626 })
    return pagina
  } finally { apagarCopia(ateste) }
}

test('T421 – Ateste e nota de material sem empenho: a janela pede o empenho; formato errado = aviso vermelho e nada abre; formato certo procura esse empenho', { skip: FALTA || faltam('notas-fiscais/DANFE_16_10_A_15_11.pdf', LISTA_CONTRATOS) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await nota3626({ r, empenhoNoAteste: '', pdf: 'notas-fiscais/DANFE_16_10_A_15_11.pdf' })
    assert.match(await corpoDaJanela(pagina), /Nem o ateste nem a nota fiscal trazem o empenho/, comConsola(r, await corpoDaJanela(pagina)))
    // O campo vem antes do botão.
    const ordem = await pagina.evaluate(() => { const raiz = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot; const c = raiz.querySelector('input[placeholder="Empenho (ex.: 2026NE167)"]'); const b = [...raiz.querySelectorAll('button')].find(x => x.textContent.trim() === 'Abrir Contratos.gov.br'); return Boolean(c && b && c.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) })
    assert.ok(ordem, 'sem o campo "Empenho (ex.: 2026NE167)" antes do botão')
    const digitar = valor => pagina.evaluate(v => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); const c = h.shadowRoot.querySelector('input[placeholder*="2026NE"]'); c.value = v; c.dispatchEvent(new Event('input', { bubbles: true })); [...h.shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Abrir Contratos.gov.br').click() }, valor)
    await digitar('')
    await esperar(pagina, async () => /Digite o empenho no formato 2026NE167\./.test(await corpoDaJanela(pagina)), 30)
    assert.match(await corpoDaJanela(pagina), /Digite o empenho no formato 2026NE167\./)
    await digitar('abc')
    await pagina.waitForTimeout(800)
    assert.match(await corpoDaJanela(pagina), /Digite o empenho no formato 2026NE167\./)
    assert.equal(await pendente(r), undefined, 'abriu o site com empenho inválido')
    assert.equal(r.pedidosDaLista, 0, 'abriu o Contratos.gov.br com empenho inválido')
    assert.equal(r.contexto.pages().filter(p => /contratos\./.test(p.url())).length, 0, 'abriu a aba do Contratos.gov.br')
    await digitar('2026NE167')
    await esperar(pagina, () => r.digitado.length > 0, 150)
    assert.deepEqual([...new Set(r.digitado)], ['2026NE000167'], comConsola(r, 'pesquisa no Contratos.gov.br'))
    const p = await pendente(r)
    assert.equal(p && p.empenho, '2026NE167', comConsola(r, p))
  } finally { await r.fechar() }
})

test('T421 – Ateste de serviço sem empenho: a janela não pede o empenho e a extensão procura pelo CNPJ', { skip: FALTA || faltam('notas-fiscais/DANFE_16_10_A_15_11.pdf', LISTA_CONTRATOS) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await nota3626({ r, empenhoNoAteste: '', pdf: 'notas-fiscais/DANFE_16_10_A_15_11.pdf', servico: true })
    const texto = await corpoDaJanela(pagina)
    assert.match(texto, /Nota fiscal 3626 Este processo ainda não tem contrato ligado\. A extensão procura a empresa no Contratos\.gov\.br e você escolhe o contrato\./, comConsola(r, texto))
    assert.equal(await pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('input[placeholder*="Empenho"]').length), 0, 'pediu o empenho')
    await pesquisouNoSite(r, pagina, '14.159.957/0006-02')
  } finally { await r.fechar() }
})

test('T430 – Aviso do Instrumento de Cobrança: empenho em negrito, de onde veio e se foi conferido na nota fiscal (nota sem empenho no ateste, igual e diferente)', { skip: FALTA || faltam('notas-fiscais/Nota_Fiscal_Qualividros-pdf.pdf') }, async () => {
  const pdf = 'notas-fiscais/Nota_Fiscal_Qualividros-pdf.pdf' // a nota traz 2026NE195
  let r = await abrirNavegador()
  try {
    // O ateste não traz o empenho: vem da nota, "Não conferido".
    const a = await nota3626({ r, empenhoNoAteste: '', pdf })
    const forte = await a.evaluate(() => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('strong')].map(e => e.textContent))
    assert.ok(forte.includes('2026NE195') && forte.includes('da nota fiscal') && forte.includes('Não conferido'), 'negrito: ' + forte.join(' | '))
    assert.match(await corpoDaJanela(a), /Empenho 2026NE195, tirado da nota fiscal Não conferido: o ateste não traz o empenho\. A extensão procura este empenho no Contratos\.gov\.br e você confirma\./)
    assert.ok(r.consola.some(l => /empenho no ateste: nenhum · modelo da nota: nfe · empenhos na nota: 2026NE195 · conferido: não/.test(l)), comConsola(r, 'console'))
  } finally { await r.fechar() }
  // Ateste e nota iguais: "do ateste" e "Conferido".
  r = await abrirNavegador()
  try {
    const b = await nota3626({ r, empenhoNoAteste: '2026NE195 ( 3333082 )', pdf })
    assert.match(await corpoDaJanela(b), /Empenho 2026NE195, tirado do ateste Conferido: a nota fiscal traz o mesmo empenho\./, comConsola(r, await corpoDaJanela(b)))
  } finally { await r.fechar() }
  // Diferentes: "Atenção".
  r = await abrirNavegador()
  try {
    const c = await nota3626({ r, empenhoNoAteste: '2026NE174 ( 3615117 )', pdf })
    assert.match(await corpoDaJanela(c), /Atenção: a nota fiscal traz outro empenho: 2026NE195\. Confira qual é o certo antes de seguir\./, comConsola(r, await corpoDaJanela(c)))
  } finally { await r.fechar() }
})

// A nota do cartão: 9853 (K.S. Artigos Esportivos), processo 23236.017252/2025-76, ateste 3398447 sem a linha do empenho.
const P17252 = 'paginas-sei/SEI - 23236.017252_2025-76.html'
const ARVORE_17252 = 'paginas-sei/SEI - 23236.017252_2025-76_files/controlador_WgLP.html'
const ATESTE_9853 = 'paginas-sei/3398447.html'
const NOTA_9853 = 'notas-fiscais/nota-9853.pdf'
// O processo foi salvo fechado; a gravação _dgJQ, dele aberto, tem as ações do nó do processo ("Incluir Documento").
const ABERTO_17252 = 'paginas-sei/SEI - 23236.017252_2025-76_files/controlador_dgJQ.html'
const acoesDoProcessoAberto = () => (/^Nos\[0\]\.acoes = .*$/m.exec(lerSalvo(ABERTO_17252)) || [''])[0]
const SEM_ANEXO_9853 = sem([['Anexo Instrumento de Cobrança NF nº 9853 K.S. Artigos', '3400142'], ['Folha de Encaminhamento 289', '3400146']])
test('T430 – Nota 9853 (o ateste não traz o empenho): "Empenho 2026NE104, tirado da nota fiscal", "Não conferido", e a pesquisa no Contratos.gov.br é por esse empenho', { skip: faltam(P17252, ARVORE_17252, ABERTO_17252, ATESTE_9853, NOTA_9853, LISTA_CONTRATOS) }, async () => {
  const copia = copiarProcesso(P17252, 'e2-' + process.pid, [[/^Nos\[0\]\.acoes = .*$/m, acoesDoProcessoAberto], ...SEM_ANEXO_9853])
  const r = await abrirNavegador()
  try {
    const pagina = await pedirIc({ r, cnpj: '19.444.651/0001-07', ateste: ATESTE_9853, idAteste: '3677161', nomeAteste: 'Ateste Fatura Materiais 3398447', arquivos: { 'Nota fiscal nº 9.853': NOTA_9853 }, processo: copia.rel, arvore: ARVORE_17252, trocas: SEM_ANEXO_9853 })
    const texto = await corpoDaJanela(pagina)
    assert.match(texto, /Nota fiscal 9853 \(material\) Empenho 2026NE104, tirado da nota fiscal Não conferido: o ateste não traz o empenho\. A extensão procura este empenho no Contratos\.gov\.br e você confirma\./, comConsola(r, texto))
    const negrito = await pagina.evaluate(() => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('strong')].map(e => e.textContent))
    for (const parte of ['9853', '2026NE104', 'da nota fiscal', 'Não conferido']) assert.ok(negrito.includes(parte), `"${parte}" sem negrito: ` + negrito.join(' | '))
    assert.ok(r.consola.some(l => /nota 9853 · empenho no ateste: nenhum · modelo da nota: nfe · empenhos na nota: 2026NE104 · conferido: não/.test(l)), comConsola(r, 'console'))
    await pesquisouNoSite(r, pagina, '2026NE000104')
  } finally { await r.fechar(); copia.apagar() }
})
