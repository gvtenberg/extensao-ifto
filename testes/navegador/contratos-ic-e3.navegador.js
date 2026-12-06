// Spec testes-no-navegador (etapa 6, grupo E): cadastro do Instrumento de Cobrança aberto pelo SEI (T405, T406).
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
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, lerSalvo, respostaHtml, esperarJanela, naJanela, comConsola, esperar, SALVOS } = require('./ajudantes.js')

const CADASTRO = 'paginas-contratos-instrumento-cobranca/Adicionar Instrumentos de cobrança __ Contratos.gov.br.html'
const UNIDADES = 'paginas-contratos-ic-2026-12/Adicionar unidades __ Contratos.gov.br.html'
const PROCESSO = 'paginas-sei/SEI - 23236.010039_2022-91.html'
const NOTA = 'notas-fiscais/NOTA_1238___IFTO_PALMAS.pdf'
const CONTRATO = { id: '144270', processo: '23236.010039/2022-91', tipoLista: 'PRESTAÇÃO DE SERVIÇOS', contrato: '00011/2022', cnpj: '', fornecedor: 'RG SEGURANCA E VIGILANCIA LTDA' }
const FALTA = faltam(CADASTRO, UNIDADES, PROCESSO, NOTA)

// Contratos.gov.br falso: a entrada automática leva ao cadastro; os scripts e estilos vêm da pasta salva; o resto fica vazio.
async function servirCadastro (r, { temUg = true } = {}) {
  r.enviados = []
  r.estado = { temUg }
  const pasta = path.join(SALVOS, CADASTRO.replace(/\.html$/, '_files'))
  const salvos = fs.readdirSync(pasta)
  await r.contexto.route(u => /^contratos\.(comprasnet|sistema)\.gov\.br$/.test(u.host), async rota => {
    const pedido = rota.request()
    const url = new URL(pedido.url())
    if (/autenticarautomatica/.test(url.pathname)) return rota.fulfill({ status: 302, headers: { location: 'https://contratos.sistema.gov.br/' + url.searchParams.get('destino') }, body: '' })
    if (/instrumento-cobranca\/create$/.test(url.pathname)) { const html = lerSalvo(CADASTRO); return rota.fulfill(respostaHtml(r.estado.temUg ? html : html.replace(/<option value="9298">158336 - [^<]*<\/option>/, ''))) }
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
async function abrirCadastro (r) {
  await configurar(r, { instrumentoCobranca: true, contratosIc: [CONTRATO] })
  const abas = []
  r.contexto.on('page', p => { abas.push(p); p.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) }) })
  const pagina = await abrirSei(r, PROCESSO, { arquivos: { 'Nota fiscal n': NOTA } })
  await esperar(pagina, async () => (await botoesDaBarra(pagina)).includes('Instrumento de Cobrança'), 80)
  await pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(x => x.textContent.trim() === 'Instrumento de Cobrança').click())
  const j = await esperarJanela(pagina, x => x.botoes.some(b => b.texto.startsWith('Abrir o cadastro')))
  assert.ok(j, comConsola(r, 'sem o botão "Abrir o cadastro"'))
  await naJanela(pagina, { clicar: 'Abrir o cadastro' })
  await esperar(pagina, async () => abas.some(a => /instrumento-cobranca\/create/.test(a.url())), 80)
  const aba = abas.find(a => /instrumento-cobranca\/create/.test(a.url()))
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

test('T405 – Contrato que já tem a UG 158336: o cadastro segue como antes, sem aviso de unidade, e o console diz que a UASG está na lista', { skip: FALTA }, async () => {
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    const aba = await abrirCadastro(r)
    await esperar(aba, async () => r.consola.some(l => /unidade descentralizada: contrato 144270: .*UASG 158336 está nela/.test(l)), 80)
    assert.ok(r.consola.some(l => /unidade descentralizada: contrato 144270: .*UASG 158336 está nela/.test(l)), comConsola(r, 'linha da unidade'))
    const q = await esperarQuadro(aba, x => /Preenchendo|Confira|Preenchi/.test(x.texto))
    assert.ok(q, comConsola(r, 'o quadro não apareceu'))
    assert.doesNotMatch(q.texto, /não é unidade descentralizada|Adicionar a UG/, q.texto)
    assert.deepEqual(q.vermelhos.filter(v => /UASG|unidade/i.test(v)), [], 'aviso de unidade: ' + q.vermelhos.join(' | '))
    assert.deepEqual(r.enviados.filter(e => e.metodo === 'POST'), [], 'gravou no site')
  } finally { await r.fechar() }
})

test('T406 – Contrato sem a UG 158336: aviso vermelho, link e botão; "Adicionar" envia a UG 9298, a página recarrega e a unidade passa a estar na lista', { skip: FALTA }, async () => {
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: false })
    const aba = await abrirCadastro(r)
    const q = await esperarQuadro(aba, x => x.botoes.some(b => b.startsWith('Adicionar a UG 158336')))
    assert.ok(q, comConsola(r, 'o quadro sem a UG não apareceu'))
    assert.match(q.texto, /UASG 158336 não é unidade descentralizada deste contrato/, q.texto)
    assert.ok(q.links.some(l => /Ver as unidades descentralizadas do contrato/.test(l)), q.links.join(' | '))
    assert.deepEqual(r.enviados, [], 'enviou ao site antes do clique')
    // Nada preenchido: nenhuma busca de itens ou empenho no site.
    assert.ok(!r.consola.some(l => /lista com pesquisa|preenchimento do Instrumento de Cobrança levou/.test(l)), comConsola(r, 'preencheu'))
    const recarregou = aba.waitForEvent('load', { timeout: 20000 })
    await aba.evaluate(() => [...document.querySelector('[data-extensao-ifto="preencher-ic"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim().startsWith('Adicionar a UG 158336')).click())
    await recarregou
    const post = r.enviados.find(e => e.metodo === 'POST')
    assert.ok(post, comConsola(r, 'nenhum envio'))
    const campos = new URLSearchParams(post.dados)
    assert.deepEqual([campos.get('unidades[]'), campos.get('save_action')], ['9298', 'save_and_back'], post.dados)
    await esperar(aba, async () => r.consola.some(l => /está na lista Unidade/.test(l)), 80)
    assert.ok(r.consola.some(l => /unidade descentralizada: .*9298/.test(l)) && r.consola.some(l => /está na lista Unidade/.test(l)), comConsola(r, 'linhas do console'))
  } finally { await r.fechar() }
})

test('T406 – "Fechar" no aviso da UG: a janela some e a extensão não faz mais nada na tela (nada preenchido, nada enviado)', { skip: FALTA }, async () => {
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: false })
    const aba = await abrirCadastro(r)
    const q = await esperarQuadro(aba, x => x.botoes.includes('Fechar'))
    assert.ok(q, comConsola(r, 'o quadro sem a UG não apareceu'))
    await aba.evaluate(() => [...document.querySelector('[data-extensao-ifto="preencher-ic"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Fechar').click())
    await aba.waitForTimeout(2500)
    assert.equal(await quadro(aba), null, 'a janela continuou aberta')
    assert.deepEqual(r.enviados, [], 'enviou ao site')
    assert.ok(!r.consola.some(l => /lista com pesquisa|preenchimento do Instrumento de Cobrança levou/.test(l)), comConsola(r, 'preencheu depois de fechar'))
  } finally { await r.fechar() }
})
