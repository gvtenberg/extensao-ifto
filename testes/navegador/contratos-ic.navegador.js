// Spec testes-no-navegador (etapa 6): Contratos.gov.br e Instrumento de Cobrança (lado do SEI e lado do site).
// O Contratos.gov.br é servido por uma rota deste arquivo (páginas salvas); o que a extensão pediria ao site fica em
// r.pedidosContratos e nada sai do navegador. Sem o JavaScript do site: as tabelas salvas já vêm com as linhas.
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, lerSalvo, respostaHtml, lerJanela, esperarJanela, naJanela, comConsola, esperar } = require('./ajudantes.js')

const PASTA = 'paginas-contratos-ic-2026-12/'
const ADESAO = 'pagina-adesao-ata/Visualizar Solicitar adesão __ Contratos.gov.br.html'
const CADASTRO = 'paginas-contratos-instrumento-cobranca/Adicionar Instrumentos de cobrança __ Contratos.gov.br.html'
const LISTA_EMPENHO_105 = PASTA + 'contratos-pesquisa-empenho.html' // 3 contratos 2026NE000105 + janela de minutas (53 e 632)
const LISTA_174 = PASTA + 'contratos-coluna-unidade-gestora-origem.html' // 2026NE000174 da UG 158336, coluna da UG
const LISTA_103 = PASTA + 'contratos-empenho-empresa-incorporada-alteracao-cnpj.html' // 2026NE000103 de Palmas, Colinas e Araguatins
const MUDAR_UG = PASTA + 'Contratos-mudar-ug.gov.br.html'
const PROCESSO_IC = 'paginas-sei/SEI - 23236.010039_2022-91.html' // CGOC, nota 1238 sem Instrumento de Cobrança no Anexo
const PROCESSO_SEM_NOTA = 'paginas-sei/SEI - 23236.019425_2022-48-aberto-cgoc.html'
const LISTA = '/gescon/contrato'
const CADASTRO_144270 = '/meus-contratos/144270/instrumento-cobranca/create'

// ---------- Peças deste arquivo (Contratos.gov.br falso) ----------

// Serve o Contratos.gov.br (os dois endereços do site): r.paginasContratos = { caminho: arquivo salvo | função(pedido) }.
// O resto é anotado em r.pedidosContratos e respondido vazio (CSS, JS e imagens salvos não são servidos).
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
// Abre uma página do Contratos.gov.br; as linhas "Extensão IFTO" do console vão para r.consola.
async function abrirContratos (r, caminho, { host = 'contratos.comprasnet.gov.br', pagina } = {}) {
  if (!pagina) {
    pagina = await r.contexto.newPage()
    pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  }
  await pagina.goto(`https://${host}${caminho}`, { waitUntil: 'load' })
  return pagina
}
// Recado do SEI para a lista de contratos (o mesmo que a janela das notas guarda ao clicar em "Abrir Contratos.gov.br").
const guardarPendente = (r, pendente) => r.fundo.evaluate(p => chrome.storage.local.set({ icProcessoPendente: { quando: Date.now(), ...p } }), pendente)
const lerLocal = (r, chave) => r.fundo.evaluate(async c => (await chrome.storage.local.get(c))[c], chave)
const lerConfig = async r => (await lerLocal(r, 'configuracoes')) || {}

// Quadro da extensão no site (data-extensao-ifto = nome; shadow DOM): título, texto, botões e caixas visíveis.
const lerQuadro = (pagina, nome) => pagina.evaluate(nome => {
  const h = document.querySelector(`[data-extensao-ifto="${nome}"]`)
  if (!h) return null
  const raiz = h.shadowRoot
  return {
    titulo: (raiz.querySelector('.titulo') || {}).textContent,
    texto: raiz.querySelector('.janela').textContent.replace(/\s+/g, ' '),
    h2: (raiz.querySelector('h2') || {}).textContent || '',
    botoes: [...raiz.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()),
    avisos: [...raiz.querySelectorAll('.aviso')].map(a => a.textContent),
    recolhida: raiz.querySelector('.janela').classList.contains('recolhida')
  }
}, nome).catch(() => null) // a página pode estar trocando (a extensão navega sozinha)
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
// Arrasta o quadro pelo título (mouse de verdade) e devolve quanto ele andou.
async function arrastarQuadro (pagina, nome) {
  const caixa = () => pagina.evaluate(nome => { const j = document.querySelector(`[data-extensao-ifto="${nome}"]`).shadowRoot.querySelector('.janela'); const b = j.getBoundingClientRect(); const t = j.querySelector('.titulo').getBoundingClientRect(); return { x: b.x, y: b.y, tx: t.x + 10, ty: t.y + t.height / 2 } }, nome)
  const antes = await caixa()
  await pagina.mouse.move(antes.tx, antes.ty)
  await pagina.mouse.down()
  await pagina.mouse.move(antes.tx - 150, antes.ty - 100, { steps: 8 })
  await pagina.mouse.up()
  const depois = await caixa()
  return { dx: depois.x - antes.x, dy: depois.y - antes.y }
}

// ---------- Impressão em paisagem ----------

test('T324, T325 – Contratos.gov.br: Retrato/Paisagem liberado ao imprimir; desligado nas configurações, nada muda', { skip: faltam(ADESAO) }, async () => {
  const r = await abrirNavegador()
  try {
    await servirContratos(r)
    r.paginasContratos['/adesao/1/show'] = ADESAO
    const estilo = p => p.evaluate(() => (document.querySelector('style[data-extensao-ifto="impressao-paisagem"]') || {}).textContent || null)
    const pagina = await abrirContratos(r, '/adesao/1/show', { host: 'contratos.sistema.gov.br' })
    await esperar(pagina, async () => await estilo(pagina), 30)
    assert.match(await estilo(pagina) || '', /@page\s*\{\s*size:\s*auto/, comConsola(r, 'estilo de paisagem ausente'))
    // O estilo volta para o fim da página antes de imprimir (vence o do site).
    assert.ok(await pagina.evaluate(() => { window.dispatchEvent(new Event('beforeprint')); return document.head.lastElementChild.dataset.extensaoIfto === 'impressao-paisagem' }), 'estilo não está no fim na hora de imprimir')
    await configurar(r, { impressaoPaisagem: false })
    await abrirContratos(r, '/adesao/1/show', { host: 'contratos.sistema.gov.br', pagina })
    await pagina.waitForTimeout(1500)
    assert.equal(await estilo(pagina), null, 'desligado, a página ainda recebeu o estilo')
  } finally { await r.fechar() }
})

// ---------- Tela "Cadastrar instrumento de cobrança": "Salvar este contrato?" ----------

test('T330, T413 – Tela de cadastro: "Salvar este contrato?" com o processo do SEI; salvo, não pergunta mais; contrato do tipo Empenho nunca pergunta', { skip: faltam(CADASTRO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    r.paginasContratos[CADASTRO_144270] = CADASTRO
    // Contrato do tipo Empenho (outro id, mesmo cabeçalho com número 2026NE…).
    r.paginasContratos['/meus-contratos/555/instrumento-cobranca/create'] = () => respostaHtml(lerSalvo(CADASTRO).replace('00011/2022', '2026NE000105'))
    await guardarPendente(r, { processo: '23236.010039/2022-91' })
    const host = 'contratos.sistema.gov.br'
    const pagina = await abrirContratos(r, CADASTRO_144270, { host })
    const q = await esperarQuadro(pagina, 'salvar-contrato')
    assert.ok(q, comConsola(r, 'quadro "Salvar este contrato?" não apareceu'))
    assert.equal(q.titulo, 'Salvar este contrato?')
    assert.match(q.texto, /Contrato 00011\/2022 – RG SEGURANCA E VIGILANCIA LTDA/, q.texto)
    const processo = await pagina.evaluate(() => document.querySelector('[data-extensao-ifto="salvar-contrato"]').shadowRoot.querySelector('input').value)
    assert.equal(processo, '23236.010039/2022-91', 'processo do SEI no quadro')
    await pagina.evaluate(() => { const s = document.querySelector('[data-extensao-ifto="salvar-contrato"]').shadowRoot.querySelector('select'); s.value = 'PRESTAÇÃO DE SERVIÇOS' })
    await clicarNoQuadro(pagina, 'salvar-contrato', 'Salvar')
    let salvos = []
    for (let i = 0; i < 30 && !salvos.length; i++) { await pagina.waitForTimeout(150); salvos = (await lerConfig(r)).contratosIc || [] }
    assert.equal(salvos.length, 1, 'contrato não foi salvo')
    assert.deepEqual([salvos[0].id, salvos[0].processo, salvos[0].tipoLista, salvos[0].contrato], ['144270', '23236.010039/2022-91', 'PRESTAÇÃO DE SERVIÇOS', '00011/2022'])
    assert.equal(await lerLocal(r, 'icProcessoPendente'), undefined, 'o processo guardado pelo SEI ficou')
    // Abrir a tela de novo: não pergunta.
    await abrirContratos(r, CADASTRO_144270, { host, pagina })
    await pagina.waitForTimeout(1500)
    assert.equal(await lerQuadro(pagina, 'salvar-contrato'), null, 'perguntou de novo')
    // Contrato do tipo Empenho aberto à mão: nunca pergunta.
    r.consola.length = 0
    await abrirContratos(r, '/meus-contratos/555/instrumento-cobranca/create', { host, pagina })
    await esperar(pagina, async () => r.consola.some(l => /é do tipo Empenho/.test(l)), 30)
    assert.equal(await lerQuadro(pagina, 'salvar-contrato'), null, 'perguntou no contrato do tipo Empenho')
    assert.ok(r.consola.some(l => /contrato 2026NE000105 é do tipo Empenho: não pergunto se deve ser salvo/.test(l)), comConsola(r, 'linha do console'))
    // Contrato comum ainda não salvo, aberto à mão: pergunta, com o processo em branco.
    r.paginasContratos['/meus-contratos/777/instrumento-cobranca/create'] = CADASTRO
    await abrirContratos(r, '/meus-contratos/777/instrumento-cobranca/create', { host, pagina })
    assert.ok(await esperarQuadro(pagina, 'salvar-contrato'), comConsola(r, 'contrato comum não salvo: quadro não apareceu'))
    assert.equal(await pagina.evaluate(() => document.querySelector('[data-extensao-ifto="salvar-contrato"]').shadowRoot.querySelector('input').value), '', 'processo deveria vir em branco')
    assert.deepEqual(r.pedidosContratos.filter(p => p.metodo === 'POST'), [], 'gravou no site')
  } finally { await r.fechar() }
})

// ---------- SEI: botão "Instrumento de Cobrança" ----------

test('T329, T383 – SEI: botão só em processo com nota; sem contrato salvo a janela explica e abre o Contratos.gov.br; × apaga o recado', { skip: faltam(PROCESSO_IC, PROCESSO_SEM_NOTA) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    const semNota = await abrirSei(r, PROCESSO_SEM_NOTA)
    await semNota.waitForTimeout(4000)
    assert.ok(!(await botoesDaBarra(semNota)).includes('Instrumento de Cobrança'), 'botão em processo sem nota')
    await semNota.close()
    const pagina = await abrirSei(r, PROCESSO_IC)
    await esperar(pagina, async () => (await botoesDaBarra(pagina)).includes('Instrumento de Cobrança'), 80)
    assert.ok((await botoesDaBarra(pagina)).includes('Instrumento de Cobrança'), comConsola(r, await botoesDaBarra(pagina)))
    const clicarBotao = () => pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(b => b.textContent.trim() === 'Instrumento de Cobrança').click())
    await clicarBotao()
    let j = await esperarJanela(pagina, 'Instrumento de Cobrança')
    assert.match(j && j.texto, /Nenhum contrato salvo para o processo 23236\.010039\/2022-91/, comConsola(r, j))
    assert.match(j.texto, /abra o contrato, vá em "Instrumentos de cobrança" e clique em "Adicionar"/)
    assert.equal((await lerLocal(r, 'icProcessoPendente') || {}).processo, '23236.010039/2022-91', 'processo guardado para o quadro do site')
    const aba = r.contexto.waitForEvent('page')
    await naJanela(pagina, { clicar: 'Abrir o Contratos.gov.br' })
    const nova = await aba
    await nova.waitForLoadState('domcontentloaded').catch(() => null)
    assert.equal(new URL(nova.url()).host, 'contratos.sistema.gov.br', 'o site não abriu em outra aba: ' + nova.url())
    await nova.close()
    // T383 (lado do SEI): o × da janela para o fluxo e apaga o recado guardado.
    await clicarBotao()
    j = await esperarJanela(pagina, 'Instrumento de Cobrança')
    assert.ok(await lerLocal(r, 'icProcessoPendente'), 'recado não guardado')
    await pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelector('.fechar').click())
    await esperar(pagina, async () => !(await lerLocal(r, 'icProcessoPendente')), 30)
    assert.equal(await lerLocal(r, 'icProcessoPendente'), undefined, 'o × não apagou o recado')
    assert.equal(await lerJanela(pagina), null, 'janela continuou aberta')
  } finally { await r.fechar() }
})

// ---------- Lista de contratos (busca pelo CNPJ) ----------

test('T351, T380, T383, T417, T448 – Lista de contratos: pesquisa o CNPJ, mostra o contrato, arrasta, "–" recolhe e × para a procura', { skip: faltam(LISTA_EMPENHO_105) }, async () => {
  const r = await abrirNavegador({ pausasReais: true })
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    r.paginasContratos[LISTA] = LISTA_EMPENHO_105
    await guardarPendente(r, { processo: '23236.010039/2022-91', cnpj: '42.188.247/0001-23' })
    const pagina = await abrirContratos(r, LISTA)
    let q = await esperarQuadro(pagina, 'lista-contratos', x => x.h2 === 'Contrato encontrado', 100)
    assert.equal(q && q.h2, 'Contrato encontrado', comConsola(r, q))
    assert.equal(q.titulo, 'Procurando no Contratos.gov.br')
    assert.equal(await pagina.evaluate(() => document.querySelector('#crudTable_filter input[type="search"]').value), '42.188.247/0001-23', 'CNPJ não foi digitado na pesquisa')
    const botao = q.botoes.find(b => b.startsWith('Contrato 2026NE000105'))
    assert.ok(botao && /VILAS BOAS/.test(botao), 'botão do contrato da empresa: ' + q.botoes.join(' | '))
    assert.ok(q.botoes.includes('–') && q.botoes.includes('×'), 'topo sem – ou ×: ' + q.botoes.join(' | '))
    // T380, T448: arrasta pelo título; T417: "–" recolhe e abre.
    const andou = await arrastarQuadro(pagina, 'lista-contratos')
    assert.ok(Math.abs(andou.dx) > 50 || Math.abs(andou.dy) > 50, 'o quadro não se moveu: ' + JSON.stringify(andou))
    await clicarNoQuadro(pagina, 'lista-contratos', '–')
    assert.equal((await lerQuadro(pagina, 'lista-contratos')).recolhida, true, 'não recolheu')
    await clicarNoQuadro(pagina, 'lista-contratos', '–')
    assert.equal((await lerQuadro(pagina, 'lista-contratos')).recolhida, false, 'não voltou inteira')
    // Clique no contrato: abre o cadastro dele (endereço de entrada automática do site).
    const navegou = pagina.waitForURL(/autenticarautomatica-v2\?destino=meus-contratos\/\d+\/instrumento-cobranca\/create/)
    await clicarNoQuadro(pagina, 'lista-contratos', 'Contrato 2026NE000105')
    await navegou

    // CNPJ sem contrato: "Trocar UG/UASG" e "Procurar novamente" (nunca "Procurar de novo").
    await guardarPendente(r, { processo: '23236.010039/2022-91', cnpj: '13.019.295/0002-70' })
    await abrirContratos(r, LISTA, { pagina })
    q = await esperarQuadro(pagina, 'lista-contratos', x => x.h2 === 'Nenhum contrato deste CNPJ', 100)
    assert.equal(q && q.h2, 'Nenhum contrato deste CNPJ', comConsola(r, q))
    assert.ok(q.botoes.includes('Trocar UG/UASG') && q.botoes.includes('Procurar novamente'), q.botoes.join(' | '))
    assert.ok(!/Procurar de novo/.test(q.texto), q.texto)
    assert.ok(/UASG/.test(q.avisos.join(' ')), 'aviso não fala da UASG: ' + q.avisos.join(' '))
    // T383: × para a procura, apaga o recado; a lista aberta de novo não mostra quadro.
    await clicarNoQuadro(pagina, 'lista-contratos', '×')
    await esperar(pagina, async () => r.consola.some(l => /procura parada pela pessoa/.test(l)), 30)
    assert.ok(r.consola.some(l => /contratos: procura parada pela pessoa; recados apagados/.test(l)), comConsola(r, 'linha do ×'))
    assert.equal(await lerLocal(r, 'icProcessoPendente'), undefined, 'recado do SEI ficou')
    await abrirContratos(r, LISTA, { pagina })
    await pagina.waitForTimeout(1500)
    assert.equal(await lerQuadro(pagina, 'lista-contratos'), null, 'quadro voltou na lista aberta à mão')
  } finally { await r.fechar() }
})

test('T382 – "Trocar UASG": a troca em segundo plano falha, a página "Mudar UG" escolhe a UASG, clica em "Alterar" e a lista procura de novo', { skip: faltam(LISTA_EMPENHO_105, MUDAR_UG) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    // O site está na UASG 158131; depois do "Alterar" da página, o cabeçalho mostra 158336.
    let trocou = false
    r.paginasContratos[LISTA] = () => respostaHtml(lerSalvo(LISTA_EMPENHO_105).replace('<b>158131</b>', trocou ? '<b>158336</b>' : '<b>158131</b>'))
    r.paginasContratos['/mudar-ug'] = MUDAR_UG
    const envios = []
    r.paginasContratos['/mudaug'] = pedido => {
      envios.push(pedido.postData())
      // 1º envio = troca em segundo plano (bloqueada, como no teste manual); 2º = o "Alterar" da página.
      if (envios.length === 1) return { status: 500, contentType: 'text/html', body: 'erro' }
      trocou = true
      return { status: 302, headers: { location: 'https://contratos.comprasnet.gov.br/inicio' }, body: '' }
    }
    await guardarPendente(r, { processo: '23236.010039/2022-91', cnpj: '13.019.295/0002-70' })
    const pagina = await abrirContratos(r, LISTA)
    await esperarQuadro(pagina, 'lista-contratos', x => x.botoes.includes('Trocar UG/UASG'), 100)
    await clicarNoQuadro(pagina, 'lista-contratos', 'Trocar UG/UASG')
    const q = await esperarQuadro(pagina, 'lista-contratos', x => /UASG trocada para 158336/.test(x.texto) || /Não consegui trocar/.test(x.texto), 150)
    assert.match(q && q.texto, /UASG trocada para 158336/, comConsola(r, q))
    assert.equal(envios.length, 2, 'envios ao /mudaug: ' + envios.length)
    assert.match(envios[1] || '', /ug=9298/, 'a página não escolheu a UASG 158336: ' + envios[1])
    assert.ok(r.consola.some(l => /usando a página Mudar UG, porque o site recusou a troca \(500\)/.test(l)), comConsola(r, 'linha do motivo'))
    assert.equal((await lerConfig(r)).uasgsContratos, '', 'campo vazio deveria continuar vazio')
  } finally { await r.fechar() }
})

// ---------- Lista de contratos: nota de material (contrato do tipo Empenho) ----------

test('T426, T429 – Empenho de outra empresa: aviso amarelo com o nome da empresa da nota e "seguir mesmo assim"; contratos de outros campi fora', { skip: faltam(LISTA_103) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    r.paginasContratos[LISTA] = LISTA_103
    await guardarPendente(r, { processo: '23236.023830/2025-11', cnpj: '19.444.651/0001-07', empenho: '2026NE103', empresa: 'K.S. ARTIGOS ESPORTIVOS LTDA' })
    const pagina = await abrirContratos(r, LISTA)
    const q = await esperarQuadro(pagina, 'lista-contratos', x => x.h2 === 'O empenho é de outra empresa', 100)
    assert.equal(q && q.h2, 'O empenho é de outra empresa', comConsola(r, q))
    assert.equal(q.avisos.length, 1, 'só o contrato da UG 158336: ' + q.avisos.join(' | '))
    assert.match(q.avisos[0], /^O contrato do tipo Empenho 2026NE000103 da UG 158336 existe, mas é de outra empresa: 34\.386\.298\/0001-31 – PLUS SPORT/, q.avisos[0])
    assert.match(q.avisos[0], /A nota é do CNPJ 19\.444\.651\/0001-07 – K\.S\. ARTIGOS ESPORTIVOS LTDA\.$/, q.avisos[0])
    assert.ok(q.botoes.includes('É este empenho, seguir mesmo assim (34.386.298/0001-31)'), q.botoes.join(' | '))
    assert.ok(!/COLINAS|ARAGUAT|COSTA CONSTRU|M M DA LUZ/.test(q.texto), 'contratos de outros campi apareceram: ' + q.texto)
    assert.ok(r.consola.some(l => /nome da empresa da nota: recebido do SEI/.test(l)), comConsola(r, 'linha do nome da empresa'))
  } finally { await r.fechar() }
})

test('T388 – Empenho na janela "Minutas de Empenho Substitutivas de Contrato": marcado e "Criar" destacado, sem clicar', { skip: faltam(LISTA_EMPENHO_105) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    r.paginasContratos[LISTA] = LISTA_EMPENHO_105
    await guardarPendente(r, { processo: '23236.023830/2025-11', cnpj: '60.310.783/0001-31', empenho: '2026NE53' })
    const pagina = await abrirContratos(r, LISTA)
    const q = await esperarQuadro(pagina, 'lista-contratos', x => /Falta criar|ainda não é contrato/.test(x.h2), 100)
    assert.equal(q && q.h2, 'Falta criar o contrato do tipo Empenho', comConsola(r, q))
    const site = await pagina.evaluate(() => ({ marcada: document.querySelector('input.minuta-check[value="7179946"]').checked, outra: document.querySelector('input.minuta-check[value="7806078"]').checked, destaque: document.getElementById('submeter-dados').style.outline }))
    assert.deepEqual([site.marcada, site.outra], [true, false], 'só o empenho 2026NE000053 marcado')
    assert.match(site.destaque, /3px solid/, 'botão "Criar" sem destaque')
    assert.deepEqual(r.pedidosContratos.filter(p => p.metodo === 'POST'), [], 'a extensão gravou no site')
  } finally { await r.fechar() }
})

test('T407, T416 – Um só contrato do tipo Empenho da UG 158336: confere sozinho; sem a UG, "Adicionar a UG 158336" envia e segue para o cadastro', { skip: faltam(LISTA_174, CADASTRO, PASTA + 'Adicionar unidades __ Contratos.gov.br.html') }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    r.paginasContratos[LISTA] = LISTA_174
    let temUg = false
    const enviados = []
    await r.contexto.route(u => /contratos\.comprasnet\.gov\.br$/.test(u.host) && /^\/(meus-contratos\/\d+\/instrumento-cobranca\/create|api\/unidade|gescon\/contrato\/\d+\/contratounidadedescentralizada(\/create)?)$/.test(u.pathname), async rota => {
      const pedido = rota.request()
      const caminho = new URL(pedido.url()).pathname
      if (caminho.includes('/instrumento-cobranca/create')) { const html = lerSalvo(CADASTRO); return rota.fulfill(respostaHtml(temUg ? html : html.replace(/<option value="9298">158336 - [^<]*<\/option>/, ''))) }
      if (caminho === '/api/unidade') return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [{ id: 9298, codigo: '158336', nomeresumido: 'IFTO/CAMPUS PALMAS' }] }) })
      if (caminho.endsWith('/create')) return rota.fulfill(respostaHtml(lerSalvo(PASTA + 'Adicionar unidades __ Contratos.gov.br.html')))
      enviados.push({ metodo: pedido.method(), dados: pedido.postData() })
      if (pedido.method() === 'POST') temUg = true
      return rota.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>ok</body></html>' })
    })
    await guardarPendente(r, { processo: '23236.023830/2025-11', cnpj: '14.159.957/0006-02', empenho: '2026NE174' })
    const pagina = await abrirContratos(r, LISTA)
    let q = await esperarQuadro(pagina, 'lista-contratos', x => x.h2 === 'Falta a UG no contrato', 100)
    assert.equal(q && q.h2, 'Falta a UG no contrato', comConsola(r, q))
    assert.ok(r.consola.some(l => /um só contrato da UG 158336 \(\d+\): abrindo o cadastro do IC sem esperar o clique/.test(l)), comConsola(r, 'linha do contrato único'))
    assert.ok(q.botoes.includes('Adicionar a UG 158336 a este contrato'), q.botoes.join(' | '))
    assert.match(q.texto, /Ver as unidades descentralizadas do contrato/)
    assert.deepEqual(enviados, [], 'enviou ao site antes do clique')
    await clicarNoQuadro(pagina, 'lista-contratos', 'Adicionar a UG 158336')
    q = await esperarQuadro(pagina, 'lista-contratos', x => /Lendo a nota no SEI|Abrindo o cadastro|Não encontrei a aba do SEI/.test(x.texto), 100)
    assert.ok(q, comConsola(r, 'não seguiu para o cadastro'))
    const post = enviados.find(e => e.metodo === 'POST')
    assert.ok(post, 'nada enviado ao site')
    const campos = new URLSearchParams(post.dados)
    assert.deepEqual([campos.get('unidades[]'), campos.get('save_action'), Boolean(campos.get('_token'))], ['9298', 'save_and_back', true], post.dados)
    assert.ok(r.consola.some(l => /unidade descentralizada: contrato \d+: tela de cadastro lida .* está na lista Unidade/.test(l)), comConsola(r, 'conferência depois do envio'))
  } finally { await r.fechar() }
})

test('T931 – "Adicionar a UG 158336" com o site mudo depois do envio: "Tentar novamente" confere antes e não envia outra vez', { skip: faltam(LISTA_174, CADASTRO, PASTA + 'Adicionar unidades __ Contratos.gov.br.html') }, async () => {
  require('./ajudantes.js').encurtarLimiteDosSites(3000)
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    r.paginasContratos[LISTA] = LISTA_174
    let envios = 0
    await r.contexto.route(u => /contratos\.comprasnet\.gov\.br$/.test(u.host) && /instrumento-cobranca\/create$|^\/api\/unidade$|contratounidadedescentralizada/.test(u.pathname), async rota => {
      const caminho = new URL(rota.request().url()).pathname
      if (/instrumento-cobranca/.test(caminho)) return rota.fulfill(respostaHtml(envios ? lerSalvo(CADASTRO) : lerSalvo(CADASTRO).replace(/<option value="9298">158336 - [^<]*<\/option>/, '')))
      if (caminho === '/api/unidade') return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [{ id: 9298, codigo: '158336' }] }) })
      if (caminho.endsWith('/create')) return rota.fulfill(respostaHtml(lerSalvo(PASTA + 'Adicionar unidades __ Contratos.gov.br.html')))
      // O site grava, mas a resposta não chega a tempo.
      envios++
      await new Promise(resolve => setTimeout(resolve, 20000).unref())
      return rota.fulfill({ status: 200, contentType: 'text/html', body: 'ok' }).catch(() => {})
    })
    await guardarPendente(r, { processo: '23236.023830/2025-11', cnpj: '14.159.957/0006-02', empenho: '2026NE174' })
    const pagina = await abrirContratos(r, LISTA)
    await esperarQuadro(pagina, 'lista-contratos', x => x.h2 === 'Falta a UG no contrato', 100)
    await clicarNoQuadro(pagina, 'lista-contratos', 'Adicionar a UG 158336')
    let q = await esperarQuadro(pagina, 'lista-contratos', x => x.botoes.includes('Tentar novamente'), 60)
    assert.match(q ? q.texto : '', /Não consegui adicionar: o Contratos\.gov\.br não respondeu\. Confira no link acima\./, comConsola(r, q))
    assert.equal(envios, 1)
    await clicarNoQuadro(pagina, 'lista-contratos', 'Tentar novamente')
    q = await esperarQuadro(pagina, 'lista-contratos', x => /Lendo a nota no SEI|Abrindo o cadastro|Não encontrei a aba do SEI/.test(x.texto), 100)
    assert.ok(q, comConsola(r, 'não seguiu para o cadastro'))
    assert.equal(envios, 1, 'enviou a UG duas vezes')
  } finally { await r.fechar() }
})

test('T699 – Espera do cadastro: mostra o passo (ler a nota, abrir o site) e, com o site lento, deixa abrir novamente', { skip: faltam(LISTA_174) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await servirContratos(r)
    r.paginasContratos[LISTA] = LISTA_174
    // Uma aba do SEI "aceitou" o pedido e ainda está lendo a nota.
    await r.fundo.evaluate(() => { self.levarContratoDoEmpenho = async () => ({ ok: true }) })
    await guardarPendente(r, { processo: '23236.023830/2025-11', cnpj: '14.159.957/0006-02', empenho: '2026NE174' })
    const pagina = await abrirContratos(r, LISTA)
    let q = await esperarQuadro(pagina, 'lista-contratos', x => x.h2 === 'Lendo a nota no SEI…', 100)
    assert.equal(q && q.h2, 'Lendo a nota no SEI…', comConsola(r, q))
    const id = r.consola.map(l => /um só contrato da UG 158336 \((\d+)\)/.exec(l)).find(Boolean)[1]
    await r.fundo.evaluate(id => chrome.storage.local.set({ icAbrindo: { id, quando: Date.now(), motivo: '' } }), id)
    q = await esperarQuadro(pagina, 'lista-contratos', x => x.h2 === 'Abrindo o cadastro…', 30)
    assert.match(q && q.texto, /A nota já foi lida/, comConsola(r, q))
    q = await esperarQuadro(pagina, 'lista-contratos', x => x.botoes.includes('Abrir o cadastro novamente'), 250)
    assert.match(q && q.texto, /O site está demorando/, comConsola(r, q))
    await clicarNoQuadro(pagina, 'lista-contratos', 'Abrir o cadastro novamente')
    await pagina.waitForURL(u => String(u).includes('autenticarautomatica-v2?destino=meus-contratos/' + id), { timeout: 15000 })
  } finally { await r.fechar() }
})

// ---------- Configurações ----------

// Página de configurações da extensão; o pedido de permissão do navegador responde "resposta" (o Chromium do teste
// não mostra o pedido). As caixas são clicadas pelo código (os cartões podem estar recolhidos).
async function abrirConfiguracoes (r) {
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  await pagina.goto(`chrome-extension://${r.extensaoId}/configuracoes/index.html`, { waitUntil: 'load' })
  await pagina.waitForTimeout(500)
  return pagina
}
const responderPermissao = (pagina, resposta) => pagina.evaluate(resposta => { chrome.permissions.request = async () => resposta }, resposta)
const clicarCaixa = (pagina, seletor) => pagina.evaluate(s => document.querySelector(s).click(), seletor)
const marcada = (pagina, seletor) => pagina.evaluate(s => document.querySelector(s).checked, seletor)
const esperarGravado = async (pagina, r, condicao) => { await esperar(pagina, async () => condicao(await lerConfig(r)), 30); return lerConfig(r) }

test('T709, T713 – Configurações: "Consultar Saldo Empenho", em Execução Financeira, começa ligada e só volta a ligar com o acesso aceito', async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirConfiguracoes(r)
    const CAIXA = '#financeiro #consultarSaldoEmpenho'
    assert.equal(await marcada(pagina, CAIXA), true, 'não começou ligada')
    await clicarCaixa(pagina, CAIXA)
    assert.equal((await esperarGravado(pagina, r, c => c.consultarSaldoEmpenho === false)).consultarSaldoEmpenho, false)
    await responderPermissao(pagina, false)
    await clicarCaixa(pagina, CAIXA)
    await esperar(pagina, async () => !(await marcada(pagina, CAIXA)), 30)
    assert.equal(await marcada(pagina, CAIXA), false, 'ligou sem a permissão')
    await responderPermissao(pagina, true)
    await clicarCaixa(pagina, CAIXA)
    assert.equal((await esperarGravado(pagina, r, c => c.consultarSaldoEmpenho)).consultarSaldoEmpenho, true)
    await clicarCaixa(pagina, CAIXA)
    assert.equal((await esperarGravado(pagina, r, c => !c.consultarSaldoEmpenho)).consultarSaldoEmpenho, false)
  } finally { await r.fechar() }
})

// Permissões do navegador de mentira na página: uma lista de sites que os botões mudam.
const fingirPermissoes = pagina => pagina.evaluate(() => {
  window.dados = new Set()
  const todos = pedido => [...(pedido.origins || []), ...(pedido.permissions || [])]
  Object.assign(chrome.permissions, {
    contains: async pedido => window.dados.has('*://*/*') || todos(pedido).every(item => window.dados.has(item)),
    getAll: async () => ({ origins: [...window.dados] }),
    request: async pedido => { todos(pedido).forEach(item => window.dados.add(item)); return true },
    remove: async pedido => { todos(pedido).forEach(item => window.dados.delete(item)); return true }
  })
})
const textoDe = (pagina, seletor) => pagina.evaluate(s => document.querySelector(s).textContent, seletor)

test('T714 – Configurações: o botão que permite um site vira "Revogar acesso" e volta a pedir depois de revogado; sites repetidos e "todos os sites"', async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirConfiguracoes(r)
    await fingirPermissoes(pagina)
    const virar = (botao, texto) => esperar(pagina, async () => (await textoDe(pagina, botao)) === texto, 30)
    for (const botao of ['#permitirImpressao', '#permitirSicaf', '#permitirNotaSite', '#permitirApropriacao', '#permitirHabilitacao', '#permitirCompras']) {
      const rotulo = await textoDe(pagina, botao)
      await clicarCaixa(pagina, botao)
      await virar(botao, 'Revogar acesso')
      assert.equal(await textoDe(pagina, botao), 'Revogar acesso', botao + ' não oferece revogar')
      await clicarCaixa(pagina, botao)
      await virar(botao, rotulo)
      assert.equal(await textoDe(pagina, botao), rotulo, botao + ' não voltou a pedir a permissão')
      assert.deepEqual(await pagina.evaluate(() => [...window.dados]), [], botao + ' deixou permissão para trás')
    }
    // Revogar a habilitação tira os sites do SICAF: o botão dele acompanha.
    await clicarCaixa(pagina, '#permitirHabilitacao')
    await virar('#permitirSicaf', 'Revogar acesso')
    await clicarCaixa(pagina, '#permitirHabilitacao')
    await virar('#permitirSicaf', 'Permitir acesso ao Compras.gov.br, ao Simples Nacional e ao TCU')
    assert.match(await textoDe(pagina, '#permitirSicaf'), /^Permitir/)
    // Com "todos os sites" liberado, o navegador continua permitindo: a página diz onde revogar.
    await clicarCaixa(pagina, '#permitirImpressao')
    await virar('#permitirNotaSite', 'Revogar acesso')
    await clicarCaixa(pagina, '#permitirNotaSite')
    await esperar(pagina, async () => /ainda permite/.test(await textoDe(pagina, '#notaSitePermitido')), 30)
    assert.match(await textoDe(pagina, '#notaSitePermitido'), /O navegador ainda permite este acesso/)
  } finally { await r.fechar() }
})

test('T328, T343 – Configurações: Instrumento de Cobrança liga só com o acesso aceito; marcar no CNPJ liga junto; desligar desmarca no CNPJ', async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { documentosCnpj: 'sicaf,simples' })
    const pagina = await abrirConfiguracoes(r)
    const IC = '#instrumentoCobranca'
    const IC_CNPJ = '[data-documento-cnpj="ic"]'
    // T328: aceito = marcada e gravada; recusado = volta desmarcada.
    await responderPermissao(pagina, true)
    await clicarCaixa(pagina, IC)
    let config = await esperarGravado(pagina, r, c => c.instrumentoCobranca === true)
    assert.equal(config.instrumentoCobranca, true, 'aceito, não gravou ligado')
    assert.equal(await marcada(pagina, IC), true)
    await clicarCaixa(pagina, IC)
    config = await esperarGravado(pagina, r, c => c.instrumentoCobranca === false)
    assert.equal(config.instrumentoCobranca, false, 'não desligou')
    await responderPermissao(pagina, false)
    await clicarCaixa(pagina, IC)
    await pagina.waitForTimeout(500)
    assert.equal(await marcada(pagina, IC), false, 'recusado, a caixa ficou marcada')
    assert.equal((await lerConfig(r)).instrumentoCobranca, false, 'recusado, gravou ligado')
    // T343: marcar "Instrumento de Cobrança" no CNPJ pede o acesso e liga a opção; desligar a opção desmarca no CNPJ.
    await responderPermissao(pagina, true)
    await clicarCaixa(pagina, IC_CNPJ)
    config = await esperarGravado(pagina, r, c => c.instrumentoCobranca === true && /ic/.test(c.documentosCnpj))
    assert.equal(config.instrumentoCobranca, true, 'a opção não ligou junto')
    assert.match(config.documentosCnpj, /\bic\b/, config.documentosCnpj)
    assert.equal(await marcada(pagina, IC), true)
    await clicarCaixa(pagina, IC)
    config = await esperarGravado(pagina, r, c => c.instrumentoCobranca === false)
    assert.equal(await marcada(pagina, IC_CNPJ), false, 'o Instrumento de Cobrança do CNPJ continuou marcado')
    assert.doesNotMatch(config.documentosCnpj, /\bic\b/, config.documentosCnpj)
  } finally { await r.fechar() }
})

test('T378 – Configurações: "UASGs do Contratos.gov.br" guarda só números de 6 dígitos, sem repetir', async () => {
  const r = await abrirNavegador()
  try {
    let pagina = await abrirConfiguracoes(r)
    const CAMPO = '[data-config="uasgsContratos"]'
    const digitar = texto => pagina.evaluate(({ s, texto }) => { const c = document.querySelector(s); c.value = texto; c.dispatchEvent(new Event('change')) }, { s: CAMPO, texto })
    await digitar('158131 158336, 15833, 158131')
    await esperarGravado(pagina, r, c => c.uasgsContratos === '158131, 158336')
    await pagina.close()
    pagina = await abrirConfiguracoes(r)
    assert.equal(await pagina.evaluate(s => document.querySelector(s).value, CAMPO), '158131, 158336', 'campo depois de abrir de novo')
    await digitar('')
    const config = await esperarGravado(pagina, r, c => c.uasgsContratos === '')
    assert.equal(config.uasgsContratos, '', 'apagado, o campo não ficou vazio')
  } finally { await r.fechar() }
})

test('T674 – Configurações: contratos sem a regra do empenho mais antigo', async () => {
  const r = await abrirNavegador()
  try {
    let pagina = await abrirConfiguracoes(r)
    const CAMPO = '[data-config="contratosSemMaisAntigo"]'
    assert.equal(await pagina.evaluate(s => document.querySelector(s).value, CAMPO), '63/2024', 'de início, só o 63/2024')
    await pagina.evaluate(s => { const c = document.querySelector(s); c.value = '00063/2024\nabc\n12/2025'; c.dispatchEvent(new Event('change')) }, CAMPO)
    await esperarGravado(pagina, r, c => c.contratosSemMaisAntigo === '63/2024\n12/2025')
    assert.match(await pagina.evaluate(() => document.getElementById('excecoesPuladas').textContent), /2 guardado\(s\), 1 linha\(s\) ignorada\(s\): "abc"/)
    await pagina.close()
    pagina = await abrirConfiguracoes(r)
    assert.equal(await pagina.evaluate(s => document.querySelector(s).value, CAMPO), '63/2024\n12/2025', 'campo depois de abrir de novo')
  } finally { await r.fechar() }
})
