// Spec testes-no-navegador (etapa 6, segunda parte): Contratos.gov.br e Instrumento de Cobrança.
// Mesmo jeito de contratos-ic.navegador.js: o Contratos.gov.br é servido por uma rota deste arquivo (páginas salvas,
// às vezes com um trecho trocado na hora, nunca no arquivo); o que a extensão pediria ao site fica em r.pedidosContratos.
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, configurar, faltam, lerSalvo, respostaHtml, comConsola, esperar } = require('./ajudantes.js')

const PASTA = 'paginas-contratos-ic-2026-12/'
const LISTA_103 = PASTA + 'contratos-empenho-empresa-incorporada-alteracao-cnpj.html' // 2026NE000103 de Palmas, Colinas e Araguatins
const MINUTAS = PASTA + 'contratos-pesquisa-empenhos-modulo-gestao-orcamentaria.html' // 2026NE000105 de 6 unidades; Palmas = minuta 7269035
const LISTA = '/gescon/contrato'
const PAGINA_MINUTAS = '/empenho/minuta'
const MUDAR_UG = PASTA + 'Contratos-mudar-ug.gov.br.html'

// ---------- Peças copiadas de contratos-ic.navegador.js (Contratos.gov.br falso) ----------

async function servirContratos (r) {
  r.paginasContratos = {}
  r.pedidosContratos = []
  await r.contexto.route(u => /^contratos\.(comprasnet|sistema)\.gov\.br$/.test(u.host), async rota => {
    const pedido = rota.request()
    const url = new URL(pedido.url())
    const servir = r.paginasContratos[url.pathname]
    if (typeof servir === 'string') return rota.fulfill(respostaHtml(lerSalvo(servir)))
    if (typeof servir === 'function') { const resposta = await servir(pedido); if (resposta) return rota.fulfill(resposta) }
    if (!/\.(css|js|png|svg|gif|jpe?g|woff2?|ico)$/i.test(url.pathname)) r.pedidosContratos.push({ metodo: pedido.method(), url: pedido.url(), dados: pedido.postData() })
    return rota.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><html><body></body></html>' })
  })
}
async function abrirContratos (r, caminho, { host = 'contratos.comprasnet.gov.br', pagina } = {}) {
  if (!pagina) {
    pagina = await r.contexto.newPage()
    pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  }
  await pagina.goto(`https://${host}${caminho}`, { waitUntil: 'load' })
  return pagina
}
const guardarPendente = (r, pendente) => r.fundo.evaluate(p => chrome.storage.local.set({ icProcessoPendente: { quando: Date.now(), ...p } }), pendente)
const lerLocal = (r, chave) => r.fundo.evaluate(async c => (await chrome.storage.local.get(c))[c], chave)
const lerQuadro = (pagina, nome) => pagina.evaluate(nome => {
  const h = document.querySelector(`[data-extensao-ifto="${nome}"]`)
  if (!h) return null
  const raiz = h.shadowRoot
  return {
    titulo: (raiz.querySelector('.titulo') || {}).textContent,
    texto: raiz.querySelector('.janela').textContent.replace(/\s+/g, ' '),
    h2: (raiz.querySelector('h2') || {}).textContent || '',
    botoes: [...raiz.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()),
    avisos: [...raiz.querySelectorAll('.aviso')].map(a => a.className + ': ' + a.textContent),
    recolhida: raiz.querySelector('.janela').classList.contains('recolhida')
  }
}, nome).catch(() => null)
const esperarQuadro = async (pagina, nome, condicao = () => true, vezes = 60) => {
  let q = null
  for (let i = 0; i < vezes && !(q && condicao(q)); i++) { await pagina.waitForTimeout(150); q = await lerQuadro(pagina, nome) }
  return q
}
const clicarNoQuadro = (pagina, nome, texto) => pagina.evaluate(({ nome, texto }) => {
  const raiz = document.querySelector(`[data-extensao-ifto="${nome}"]`).shadowRoot
  const botao = [...raiz.querySelectorAll('button')].find(b => b.textContent.trim().startsWith(texto))
  if (!botao) throw new Error('botão não encontrado: ' + texto)
  botao.click()
}, { nome, texto })

// ---------- Peças deste arquivo ----------

// Página "Minutas de empenho" salva: em todas as linhas o menu "Ações" tem "Remover substitutivo de contrato" desativado
// (já é contrato). Na linha de Palmas a opção é trocada por "Definir substitutivo de contrato" (ainda não é) ou
// "Remover substitutivo de contrato" ativo (já é substitutivo). empenho troca o número de todas as linhas (2026NE000105).
function minutasCom (opcao, empenho = '2026NE000105') {
  let html = lerSalvo(MINUTAS)
  if (opcao) {
    const remover = html.indexOf('Remover substitutivo de contrato', html.indexOf('158336 - IFTO/CAMPUS PALMAS'))
    const inicio = html.lastIndexOf('<li', remover)
    const fim = html.indexOf('</li>', remover) + '</li>'.length
    html = html.slice(0, inicio) + `<li><a href="/empenho/minuta/7269035/toogleforcacontrato">${opcao}</a></li>` + html.slice(fim)
  }
  return respostaHtml(html.split('2026NE000105').join(empenho))
}
// Linha de Palmas e a opção de substitutivo dela: destacadas (contorno da extensão)?
const destaques = pagina => pagina.evaluate(() => {
  const tr = [...document.querySelectorAll('#crudTable tbody tr')].find(l => /158336 - IFTO\/CAMPUS PALMAS/.test(l.textContent))
  const opcao = tr && [...tr.querySelectorAll('a')].find(a => /substitutivo/i.test(a.textContent))
  return { linha: tr ? tr.style.outline : null, opcao: opcao ? opcao.style.outline : null }
})

// ---------- Página "Minutas de empenho" ----------

test('T389, T425 – Minutas de empenho: pesquisa o empenho, só a linha de Palmas, destaca "Definir substitutivo" sem clicar; depois de definido, "Procurar novamente" mostra "Criar contrato do tipo Empenho"; número que não existe = "Empenho não encontrado"', { skip: faltam(MINUTAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    r.paginasContratos[PAGINA_MINUTAS] = () => minutasCom('Definir substitutivo de contrato')
    await guardarPendente(r, { processo: '23236.023830/2025-11', cnpj: '19.444.651/0001-07', empenho: '2026NE105' })
    const pagina = await abrirContratos(r, PAGINA_MINUTAS)
    let q = await esperarQuadro(pagina, 'minutas-empenho', x => x.h2 && x.h2 !== 'Procurando o empenho…', 120)
    assert.equal(q && q.h2, 'Falta definir o substitutivo de contrato', comConsola(r, q))
    assert.equal(q.titulo, 'Minutas de empenho')
    assert.equal(await pagina.evaluate(() => document.querySelector('#crudTable_filter input[type="search"]').value), '2026NE000105', 'empenho na forma longa na pesquisa')
    assert.match(q.avisos.join(' '), /Abri o menu do empenho 2026NE000105: clique em "Definir substitutivo de contrato" \(destacado\)/, q.avisos.join(' | '))
    const d = await destaques(pagina)
    assert.ok(/3px solid/.test(d.linha) && /3px solid/.test(d.opcao), 'linha de Palmas e opção destacadas: ' + JSON.stringify(d))
    assert.ok(r.consola.some(l => /minutas de empenho: procurei 2026NE000105 · linhas: 6 · da UG 158336: 1/.test(l)), comConsola(r, 'só a linha de Palmas'))
    assert.ok(r.consola.some(l => /menu aberto; opção DEFINIR destacada/.test(l)), comConsola(r, 'linha do menu'))
    // T425: o site marca o empenho (a opção vira "Remover"); "Procurar novamente" mostra o botão que cria o contrato.
    await pagina.evaluate(() => { const a = document.querySelector('a[href="/empenho/minuta/7269035/toogleforcacontrato"]'); a.textContent = 'Remover substitutivo de contrato' })
    await clicarNoQuadro(pagina, 'minutas-empenho', 'Procurar novamente')
    q = await esperarQuadro(pagina, 'minutas-empenho', x => x.h2 === 'Falta criar o contrato do tipo Empenho', 120)
    assert.ok(q && q.botoes.includes('Criar contrato do tipo Empenho'), comConsola(r, q))
    assert.deepEqual(r.pedidosContratos.filter(p => p.metodo === 'POST'), [], 'a extensão gravou no site sem clique')
    // T389: empenho que não existe.
    await guardarPendente(r, { processo: '23236.023830/2025-11', cnpj: '19.444.651/0001-07', empenho: '2026NE999' })
    await abrirContratos(r, PAGINA_MINUTAS, { pagina })
    q = await esperarQuadro(pagina, 'minutas-empenho', x => x.h2 && x.h2 !== 'Procurando o empenho…', 120)
    assert.equal(q && q.h2, 'Empenho não encontrado', comConsola(r, q))
    // T425: × para tudo e apaga o recado.
    await clicarNoQuadro(pagina, 'minutas-empenho', '×')
    await esperar(pagina, async () => !(await lerLocal(r, 'icProcessoPendente')), 30)
    assert.equal(await lerLocal(r, 'icProcessoPendente'), undefined, 'o × não apagou o recado')
    assert.equal(await lerQuadro(pagina, 'minutas-empenho'), null, 'quadro continuou aberto')
  } finally { await r.fechar() }
})

test('T424 – Empenho já substitutivo: "Criar contrato do tipo Empenho" envia o formulário do site (chave + minuta) só no clique', { skip: faltam(MINUTAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    r.paginasContratos[PAGINA_MINUTAS] = () => minutasCom('Remover substitutivo de contrato', '2026NE000103')
    await guardarPendente(r, { processo: '23236.023830/2025-11', cnpj: '34.386.298/0001-31', empenho: '2026NE103' })
    const pagina = await abrirContratos(r, PAGINA_MINUTAS)
    const q = await esperarQuadro(pagina, 'minutas-empenho', x => x.h2 && x.h2 !== 'Procurando o empenho…', 120)
    assert.equal(q && q.h2, 'Falta criar o contrato do tipo Empenho', comConsola(r, q))
    assert.ok(q.botoes.includes('Criar contrato do tipo Empenho'), q.botoes.join(' | '))
    assert.ok(!/remov/i.test(q.texto), 'não pede para remover e definir de novo: ' + q.texto)
    assert.ok(r.consola.some(l => /minuta 7269035 · chave do site lida/.test(l)), comConsola(r, 'linha da minuta'))
    assert.deepEqual(r.pedidosContratos.filter(p => p.metodo === 'POST'), [], 'gravou antes do clique')
    const enviado = pagina.waitForRequest(p => p.method() === 'POST' && /\/gescon\/contrato\/contrato-tipo-empenho$/.test(p.url()))
    await clicarNoQuadro(pagina, 'minutas-empenho', 'Criar contrato do tipo Empenho')
    const pedido = await enviado
    const corpo = pedido.postData() || ''
    assert.match(corpo, /name="minuta\[\]"\r?\n\r?\n7269035/, corpo)
    assert.match(corpo, /name="_token"\r?\n\r?\nKX56QUN4Flh58Sx3fJsjVm0F2ZyaC2DU34bO4HjK/, 'chave do site no envio')
    assert.ok(r.consola.some(l => /criando o contrato do tipo Empenho pela minuta 7269035/.test(l)), comConsola(r, 'linha do clique'))
    assert.ok(await lerLocal(r, 'icProcessoPendente'), 'o recado foi apagado: a lista não seguiria sozinha')
  } finally { await r.fechar() }
})

// ---------- Lista de contratos: contratos de outras unidades ----------

test('T415 – Empenho e empresa só em contrato de outra unidade: "Mostrar contratos de outras unidades (1)" mostra o contrato com a UG e o aviso; "Abrir Minutas de empenho" leva à página', { skip: faltam(LISTA_103) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    // Cópia da lista com o contrato de Palmas com outro número: o 2026NE000103 da A A COSTA só existe em Colinas.
    r.paginasContratos[LISTA] = () => respostaHtml(lerSalvo(LISTA_103).replace(/title="2026NE000103">\s*2026NE000103/, 'title="2026NE000999"> 2026NE000999'))
    r.paginasContratos[PAGINA_MINUTAS] = () => minutasCom('')
    await guardarPendente(r, { processo: '23236.023830/2025-11', cnpj: '09.664.031/0001-11', empenho: '2026NE103' })
    const pagina = await abrirContratos(r, LISTA)
    // v0.58.0 (R2): nada da UG 158336 na lista nem na janela = as Minutas de empenho abrem sozinhas.
    await pagina.waitForURL(/\/empenho\/minuta$/, { timeout: 30000 })
    let m = await esperarQuadro(pagina, 'minutas-empenho', x => x.h2 === 'Empenho não encontrado', 120)
    assert.equal(m && m.h2, 'Empenho não encontrado', comConsola(r, m))
    // R2a: voltando, a lista mostra os botões e não abre as minutas outra vez.
    await clicarNoQuadro(pagina, 'minutas-empenho', 'Voltar à lista de contratos')
    await pagina.waitForURL(/\/gescon\/contrato$/)
    let q = await esperarQuadro(pagina, 'lista-contratos', x => x.botoes.some(b => b.startsWith('Mostrar contratos de outras unidades')), 120)
    assert.ok(q && q.botoes.includes('Mostrar contratos de outras unidades (1)'), comConsola(r, q))
    assert.equal((await lerLocal(r, 'icProcessoPendente') || {}).vindoDasMinutas, false, 'a lista não limpou o aviso de volta')
    assert.ok(!q.botoes.some(b => /COSTA/.test(b)), 'contrato de outra unidade virou botão antes do clique: ' + q.botoes.join(' | '))
    await clicarNoQuadro(pagina, 'lista-contratos', 'Mostrar contratos de outras unidades')
    q = await esperarQuadro(pagina, 'lista-contratos', x => x.h2 === 'Contratos de outras unidades')
    assert.equal(q && q.h2, 'Contratos de outras unidades', comConsola(r, q))
    assert.ok(q.botoes.some(b => /^Empenho 2026NE000103 – A A COSTA CONSTRUCOES LTDA – UG 158633$/.test(b)), q.botoes.join(' | '))
    assert.match(q.avisos.join(' '), /são de outra unidade do IFTO, não da UG 158336\. Use um deles só se a nota for mesmo de um empenho feito por outra unidade para o Campus Palmas/, q.avisos.join(' | '))
    assert.ok(r.consola.some(l => /a pessoa pediu os contratos de outras unidades: \d+ \(158633/.test(l)), comConsola(r, 'linha do clique'))
    // "Procurar novamente" volta à primeira tela; "Abrir Minutas de empenho" abre a página das minutas.
    await clicarNoQuadro(pagina, 'lista-contratos', 'Procurar novamente')
    q = await esperarQuadro(pagina, 'lista-contratos', x => x.botoes.includes('Abrir Minutas de empenho'), 120)
    assert.equal(q && q.h2, 'O empenho ainda não é contrato', comConsola(r, q))
    const foi = pagina.waitForURL(/\/empenho\/minuta$/)
    await clicarNoQuadro(pagina, 'lista-contratos', 'Abrir Minutas de empenho')
    await foi
  } finally { await r.fechar() }
})

// ---------- v0.54.6 (spec bugs-compras-ic-descentralizar, etapa 1): unidade não lida = sempre há caminho ----------

test('T574 – Lista de contratos sem a coluna da unidade: os contratos continuam como opção, com o aviso, e há sempre "Abrir Minutas de empenho", "Trocar UASG" e "Procurar novamente"', { skip: faltam(LISTA_103) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    // Cópia da lista sem o título da coluna: a unidade de origem não pode ser lida e o site não oferece ligá-la.
    r.paginasContratos[LISTA] = () => respostaHtml(lerSalvo(LISTA_103).split('Unidade Gestora Origem do Contrato').join('Outra coluna'))
    await guardarPendente(r, { processo: '23236.023830/2025-11', cnpj: '09.664.031/0001-11', empenho: '2026NE103' })
    const pagina = await abrirContratos(r, LISTA)
    const q = await esperarQuadro(pagina, 'lista-contratos', x => x.botoes.includes('Abrir Minutas de empenho'), 150)
    assert.ok(q && q.botoes.includes('Abrir Minutas de empenho'), comConsola(r, q))
    assert.ok(q.botoes.includes('Trocar UG/UASG') && q.botoes.includes('Procurar novamente'), q.botoes.join(' | '))
    assert.ok(q.botoes.some(b => /^Empenho 2026NE000103 – A A COSTA/.test(b)), 'o contrato com unidade não lida sumiu: ' + q.botoes.join(' | '))
    assert.match(q.avisos.join(' '), /Não consegui ver a unidade de origem/, q.avisos.join(' | '))
    assert.ok(r.consola.some(l => /não apareceu: tentando mais uma vez/.test(l)), comConsola(r, 'linha da segunda tentativa'))
    await pagina.waitForTimeout(2500)
    assert.match(pagina.url(), /\/gescon\/contrato$/, 'com unidade não lida, as minutas não abrem sozinhas')
  } finally { await r.fechar() }
})

test('T575 – Tela de cadastro do Instrumento de Cobrança aberta sem nota da extensão: não preenche e o console diz por quê (dados da nota, contratos guardados, abertura anotada)', { skip: faltam(PASTA + 'contratos-pesquisa-empenho.html') }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    r.paginasContratos['/meus-contratos/144270/instrumento-cobranca/create'] = () => respostaHtml('<!DOCTYPE html><html><body><p>Cadastro</p></body></html>')
    const pagina = await abrirContratos(r, '/meus-contratos/144270/instrumento-cobranca/create', { host: 'contratos.sistema.gov.br' })
    await esperar(pagina, async () => r.consola.some(l => /não preencho, esta tela não veio de uma nota da extensão/.test(l)), 80)
    const linha = r.consola.find(l => /não preencho, esta tela não veio de uma nota da extensão/.test(l))
    assert.ok(linha, comConsola(r, 'linha de por que não preencheu'))
    assert.match(linha, /contrato 144270/, linha)
    assert.match(linha, /Dados da nota guardados para este contrato: não/, linha)
    assert.match(linha, /abertura anotada pela extensão: nenhuma/, linha)
    assert.equal(await lerQuadro(pagina, 'preencher-ic'), null, 'abriu o quadro de preenchimento sem dados da nota')
  } finally { await r.fechar() }
})

// ---------- v0.58.0 (spec minutas-empenho-antes-de-trocar-ug) ----------

const LISTA_105 = PASTA + 'contratos-pesquisa-empenho.html' // janela de minutas com os empenhos 2026NE000053 e 632

test('T661 – Empenho fora da lista e da janela: a extensão abre as Minutas de empenho sozinha; o × antes disso para tudo', { skip: faltam(LISTA_105) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    r.paginasContratos[LISTA] = LISTA_105
    const pendente = { processo: '23236.023830/2025-11', cnpj: '19.444.651/0001-07', empenho: '2026NE203' }
    await guardarPendente(r, pendente)
    let pagina = await abrirContratos(r, LISTA)
    const q = await esperarQuadro(pagina, 'lista-contratos', x => x.h2 === 'Abrindo Minutas de empenho…', 150)
    assert.equal(q && q.h2, 'Abrindo Minutas de empenho…', comConsola(r, q))
    await clicarNoQuadro(pagina, 'lista-contratos', '×')
    await pagina.waitForTimeout(2500)
    assert.match(pagina.url(), /\/gescon\/contrato$/, 'o × não parou a abertura das minutas')
    await guardarPendente(r, pendente)
    pagina = await abrirContratos(r, LISTA)
    await pagina.waitForURL(/\/empenho\/minuta$/, { timeout: 30000 })
    assert.deepEqual(r.pedidosContratos.filter(p => p.metodo === 'POST'), [], 'a extensão gravou no site')
  } finally { await r.fechar() }
})

test('T662 – Janela do site com o mesmo número e o mesmo nome, mas outro CNPJ: empenho marcado e aviso amarelo', { skip: faltam(LISTA_105) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    r.paginasContratos[LISTA] = LISTA_105
    await guardarPendente(r, { processo: '23236.023830/2025-11', cnpj: '19.444.651/0001-07', empenho: '2026NE53', empresa: 'Inove Eventos e Treinamentos Ltda.' })
    const pagina = await abrirContratos(r, LISTA)
    const q = await esperarQuadro(pagina, 'lista-contratos', x => /Falta criar/.test(x.h2), 150)
    assert.equal(q && q.h2, 'Falta criar o contrato do tipo Empenho', comConsola(r, q))
    assert.match(q.avisos.join(' '), /O CNPJ da janela \(60\.310\.783\/0001-31\) é diferente do CNPJ da nota \(19\.444\.651\/0001-07\)\. Confira antes de criar\./, q.avisos.join(' | '))
    assert.equal(await pagina.evaluate(() => document.querySelector('input.minuta-check[value="7179946"]').checked), true)
  } finally { await r.fechar() }
})

test('T663 – Minutas de empenho sem o empenho da UG 158336: "Trocar UG/UASG" troca em segundo plano, volta à lista e procura de novo', { skip: faltam(LISTA_105, MINUTAS, MUDAR_UG) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    // O site está na UASG 158131; depois da troca, o cabeçalho da lista mostra 158336.
    let trocou = false
    r.paginasContratos[LISTA] = () => respostaHtml(lerSalvo(LISTA_105).replace('<b>158131</b>', trocou ? '<b>158336</b>' : '<b>158131</b>'))
    r.paginasContratos[PAGINA_MINUTAS] = () => minutasCom('')
    r.paginasContratos['/mudar-ug'] = MUDAR_UG
    r.paginasContratos['/mudaug'] = () => { trocou = true; return { status: 200, contentType: 'text/html', body: 'ok' } }
    await guardarPendente(r, { processo: '23236.023830/2025-11', cnpj: '19.444.651/0001-07', empenho: '2026NE999' })
    const pagina = await abrirContratos(r, PAGINA_MINUTAS)
    let q = await esperarQuadro(pagina, 'minutas-empenho', x => x.h2 === 'Empenho não encontrado', 120)
    assert.ok(q && q.botoes.includes('Trocar UG/UASG') && q.botoes.includes('Procurar novamente'), comConsola(r, q))
    await clicarNoQuadro(pagina, 'minutas-empenho', 'Trocar UG/UASG')
    await pagina.waitForURL(/\/gescon\/contrato$/, { timeout: 30000 })
    q = await esperarQuadro(pagina, 'lista-contratos', x => /UASG trocada para 158336|Abrindo Minutas/.test(x.texto), 150)
    assert.ok(r.consola.some(l => /depois da troca: pedida 158336 · cabeçalho do site mostra 158336/.test(l)), comConsola(r, q))
    // O empenho continua fora da lista e da janela: as minutas abrem de novo sozinhas.
    await pagina.waitForURL(/\/empenho\/minuta$/, { timeout: 30000 })
  } finally { await r.fechar() }
})

test('T664 – O site não criou o contrato: a extensão remove e define o substitutivo, cria de novo uma vez só; situação que não muda e × param', { skip: faltam(MINUTAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    let pagina
    const envios = []
    // Cada link do site troca a opção da linha, como o site faria; "muda" diz quais opções o site de mentira troca.
    let muda = ['Remover', 'Definir']
    r.paginasContratos['/empenho/minuta/7269035/toogleforcacontrato'] = async () => {
      const antes = await pagina.evaluate(muda => {
        const a = document.querySelector('a[href="/empenho/minuta/7269035/toogleforcacontrato"]')
        const antes = a.textContent.split(' ')[0]
        if (muda.includes(antes)) a.textContent = (antes === 'Remover' ? 'Definir' : 'Remover') + ' substitutivo de contrato'
        return antes
      }, muda)
      envios.push(antes)
      return { status: 200, contentType: 'text/html', body: 'ok' }
    }
    r.paginasContratos[PAGINA_MINUTAS] = () => minutasCom('Remover substitutivo de contrato')
    const pendente = { processo: '23236.023830/2025-11', cnpj: '19.444.651/0001-07', empenho: '2026NE105' }
    const posts = () => r.pedidosContratos.filter(p => p.metodo === 'POST')
    const abrir = async dados => {
      await guardarPendente(r, { ...pendente, ...dados })
      pagina = await abrirContratos(r, PAGINA_MINUTAS, { pagina })
    }
    // 1) A criação falhou: conserta e cria de novo sozinha.
    await abrir({ tentouCriar: '7269035' })
    await pagina.waitForURL(/\/contrato-tipo-empenho$/, { waitUntil: 'load', timeout: 60000 }) // o envio do formulário terminou
    assert.equal(posts().length, 1, comConsola(r, envios.join(', ')))
    assert.deepEqual(envios, ['Remover', 'Definir'])
    assert.match(posts()[0].dados, /name="minuta\[\]"\r?\n\r?\n7269035/)
    assert.equal((await lerLocal(r, 'icProcessoPendente')).reparoFeito, true)
    // 2) Falhou outra vez: para e diz o que fazer à mão.
    await abrir({ tentouCriar: '7269035', reparoFeito: true })
    let q = await esperarQuadro(pagina, 'minutas-empenho', x => x.h2 === 'O contrato não foi criado', 200)
    assert.match(q && q.avisos.join(' '), /clique em Remover substitutivo, depois em Definir substitutivo, e volte à lista de contratos/, comConsola(r, q))
    assert.deepEqual([envios.length, posts().length], [2, 1], 'consertou duas vezes')
    // 3) A situação não muda: um envio só, três leituras, e para.
    muda = []
    envios.length = 0
    await abrir({ tentouCriar: '7269035' })
    q = await esperarQuadro(pagina, 'minutas-empenho', x => x.h2 === 'O contrato não foi criado', 300)
    assert.equal(q && q.h2, 'O contrato não foi criado', comConsola(r, q))
    assert.deepEqual([envios, posts().length], [['Remover'], 1])
    assert.ok(r.consola.some(l => /conserto: leitura 3 depois de REMOVER · situação: substitutivo/.test(l)), comConsola(r, 'três leituras'))
    // 4) × com o empenho já sem a marca (o "Definir" ainda sem resposta): não cria e apaga os dados da nota.
    muda = ['Remover']
    envios.length = 0
    await abrir({ tentouCriar: '7269035' })
    await esperar(pagina, async () => envios.length === 2, 300)
    await clicarNoQuadro(pagina, 'minutas-empenho', '×')
    await pagina.waitForTimeout(12000)
    assert.deepEqual([envios, posts().length], [['Remover', 'Definir'], 1])
    assert.equal(await lerLocal(r, 'icProcessoPendente'), undefined)
    assert.ok(r.consola.some(l => /O conserto parou em: DEFINIR substitutivo/.test(l)), comConsola(r, 'onde parou'))
    // 5) Sem a marca (removida à mão): "Falta definir" e as marcas da tentativa saem.
    r.paginasContratos[PAGINA_MINUTAS] = () => minutasCom('Definir substitutivo de contrato')
    await abrir({ tentouCriar: '7269035', reparoFeito: true })
    q = await esperarQuadro(pagina, 'minutas-empenho', x => x.h2 === 'Falta definir o substitutivo de contrato', 200)
    assert.equal(q && q.h2, 'Falta definir o substitutivo de contrato', comConsola(r, q))
    assert.equal((await lerLocal(r, 'icProcessoPendente')).reparoFeito, false)
  } finally { await r.fechar() }
})
