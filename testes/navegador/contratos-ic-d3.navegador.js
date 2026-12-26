// Spec testes-no-navegador (etapa 6, grupo D): depois de salvar o Instrumento de Cobrança no Contratos.gov.br, o PDF
// vai para o Anexo vazio da nota (janela "Instrumento de Cobrança salvo" no SEI). O "Salvar" do site é imitado:
// a aba do cadastro volta à lista do contrato com a nota anotada pela extensão (icEsperaSalvar).
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, lerSalvo, respostaHtml, limpar, listaFalsa, comConsola, esperar, FALTAM, abrirProcessoIc, buscarSoIc, esperarBotao, clicarNaBarra, faltam, janelasAbertas, esperarJanela, clicarNaJanela, paginaDoContratos, textoDoLink } = require('./ic-d-comum.js')

const PROCESSO = '23236.010039/2022-91'

// Abre a lista do contrato numa aba nova já anotada como "cadastro salvo" (o que o fundo faz ao preencher o cadastro).
async function listaDepoisDeSalvar (r, espera) {
  const id = await r.fundo.evaluate(async () => (await chrome.tabs.create({ url: 'about:blank', active: false })).id)
  await r.fundo.evaluate(async ({ id, espera }) => chrome.storage.local.set({ icEsperaSalvar: { [id]: { contratoId: '144270', numero: '1238', valor: null, processo: '23236.010039/2022-91', ...espera, quando: Date.now() } } }), { id, espera })
  await r.fundo.evaluate(async id => chrome.tabs.update(id, { url: 'https://contratos.sistema.gov.br/meus-contratos/144270/instrumento-cobranca' }), id)
  await esperar({ waitForTimeout: ms => new Promise(f => setTimeout(f, ms)) }, async () => Boolean(paginaDoContratos(r)), 100)
  return paginaDoContratos(r)
}

test('T356 – Depois de salvar o Instrumento de Cobrança: o site avisa que procura o Instrumento salvo; o SEI mostra "Instrumento de Cobrança salvo" com "Ver o PDF" e o Anexo de destino; só ao clicar em "Pôr o PDF no Anexo" o PDF entra; processo não aberto no SEI: o aviso pede para abrir e recarregar (F5)', { skip: FALTAM }, async () => {
  // Processo aberto no SEI.
  let r = await abrirNavegador()
  try {
    const pag = await abrirProcessoIc(r)
    await esperarBotao(pag, /^Instrumento de Cobrança$/)
    const aba = await listaDepoisDeSalvar(r, {})
    assert.ok(aba, comConsola(r, 'aba da lista não abriu'))
    let aviso
    for (let i = 0; i < 80 && !aviso; i++) { aviso = (await janelasAbertas(aba)).find(j => j.tipo === 'aviso-ic'); if (!aviso) await aba.waitForTimeout(150).catch(() => null) }
    assert.match(aviso && aviso.texto, /procurando o Instrumento de Cobrança da nota 1238 que você salvou/, comConsola(r, aviso))
    const { janela, janelas } = await esperarJanela(pag, /Instrumento de Cobrança salvo/, 60000)
    assert.ok(janela, comConsola(r, janelas))
    assert.match(janela.texto, /Nota 1238: Instrumento de Cobrança nº 1238, Pendente, R\$ 42\.705,02 salvo no Contratos\.gov\.br; vai para o Anexo vazio Anexo Instrumento de Cobrança NF nº 2026 1238/)
    assert.equal(janela.pdfs.length, 1, 'link "Ver o PDF"')
    assert.match(await textoDoLink(pag, janela.pdfs[0]), /42\.705,02/)
    assert.deepEqual(r.salvos, [], 'o PDF entrou sem o clique')
    await clicarNaJanela(pag, 'Pôr o PDF no Anexo')
    await esperar(pag, async () => r.salvos.length >= 1, 100)
    assert.equal(r.salvos.length, 1, comConsola(r, 'o PDF não entrou'))
    assert.ok(r.salvos[0].hdnIdDocumento && r.salvos[0].hdnAnexos.includes(r.enviados[0]), 'o Anexo vazio não recebeu o PDF')
    assert.equal(r.enviados.length, 1)
  } finally { await r.fechar() }
  // Processo fechado (ou não aberto) no SEI: o aviso do site diz o que fazer.
  r = await abrirNavegador()
  try {
    await abrirProcessoIc(r, { contratosIc: [] })
    const aba = await listaDepoisDeSalvar(r, { processo: '23236.000001/2099-00' })
    let aviso
    for (let i = 0; i < 400 && !(aviso && /não encontrei o processo/.test(aviso.texto)); i++) { aviso = (await janelasAbertas(aba)).find(j => j.tipo === 'aviso-ic'); await aba.waitForTimeout(150) }
    assert.match(aviso && aviso.texto, /não encontrei o processo 23236\.000001\/2099-00 aberto no SEI\. Abra o processo no SEI e recarregue esta página \(F5\)/, comConsola(r, aviso))
  } finally { await r.fechar() }
})

// Sessão do site: sem entrar (r.logado falso), a lista manda para /login; o botão "Entrar com gov.br" da página de entrada
// (imitado aqui) conclui a entrada e o site vai para o início. r.vencerNaVez: no pedido nº N da lista a sessão vence.
const CADASTRO = 'paginas-contratos-instrumento-cobranca/Adicionar Instrumentos de cobrança __ Contratos.gov.br.html'
const GOVBR = 'pagina-gov.br/gov.br - Acesse sua conta.html'
const ENTRAR = 'paginas-contratos-ic-2026-12/Entrar __ Contratos.gov.br.html'
// vencerNoCadastro: a sessão vence quando a aba vai para a tela de cadastro.
function sessaoFalsa (r, { logado, vencerNaVez = 0, vencerNoCadastro = false, comGovBr = false }) {
  r.logado = logado
  r.pedidosLista = 0
  const entrou = comGovBr ? 'https://sso.acesso.gov.br/login?client_id=teste' : '/'
  const ir = destino => ({ status: 302, headers: { location: 'https://contratos.sistema.gov.br' + destino } })
  r.paginasContratos['/meus-contratos/144270/instrumento-cobranca'] = pedido => {
    if (++r.pedidosLista === vencerNaVez) r.logado = false
    // Com a sessão prestes a vencer, a tabela do site vem sem a nota (o que pareceria "sem Instrumento de Cobrança").
    return r.logado ? respostaHtml(listaFalsa(r.pedidosLista < vencerNaVez ? ' 1238 ' : r.semNota)) : pedido.resourceType() === 'fetch' ? { ...respostaHtml(''), headers: { 'x-foi-para': 'https://contratos.sistema.gov.br/login' } } : ir('/login')
  }
  r.paginasContratos['/autenticarautomatica-v2'] = () => {
    if (vencerNoCadastro) { vencerNoCadastro = false; r.logado = false }
    return ir(r.logado ? '/meus-contratos/144270/instrumento-cobranca/create' : '/login')
  }
  r.paginasContratos['/meus-contratos/144270/instrumento-cobranca/create'] = () => r.logado ? respostaHtml(limpar(lerSalvo(CADASTRO))) : ir('/login')
  r.paginasContratos['/login'] = () => respostaHtml(limpar(lerSalvo(ENTRAR)).replace(/<\/body>/i, "<script>document.getElementById('acessogov').addEventListener('click', () => fetch('/__entrar').then(() => { location.href = '" + entrou + "' }))</script></body>"))
  r.paginasContratos['/__entrar'] = () => { r.logado = !comGovBr; r.entradas = (r.entradas || 0) + 1 }
  r.paginasContratos['/'] = () => respostaHtml('<!DOCTYPE html><html><body>Início</body></html>')
}
// O login do Gov.br (página salva): o clique em SerproID (contado em r.cliquesSerpro) conclui a entrada e volta ao site.
async function servirGovBr (r) {
  r.cliquesSerpro = 0
  await r.contexto.route(u => u.hostname === 'sso.acesso.gov.br', rota => {
    const url = new URL(rota.request().url())
    if (url.pathname === '/entrou') { r.cliquesSerpro++; r.logado = true; return rota.fulfill({ status: 302, headers: { location: 'https://contratos.sistema.gov.br/' } }) }
    if (url.pathname !== '/login') return rota.fulfill({ status: 404, body: '' })
    return rota.fulfill(respostaHtml(limpar(lerSalvo(GOVBR)).replace(/<\/body>/i, "<script>document.addEventListener('click', e => { if (e.target.closest('#login-external-authentication-neoid')) { e.preventDefault(); location.href = '/entrou' } }, true)</script></body>")))
  })
}
// O Playwright não atende o desvio (302) de um fetch: o site falso diz no cabeçalho "x-foi-para" onde o pedido terminaria, e a
// busca da extensão recebe esse endereço (ela usa content.fetch quando existe, como no Firefox).
async function desviarFetch (r) {
  await r.fundo.evaluate(() => {
    chrome.tabs.onUpdated.addListener((aba, mudou, { url }) => { // eslint-disable-line no-undef
      if (mudou.status !== 'loading' || !/^https:\/\/contratos\.sistema\.gov\.br\/meus-contratos/.test(url || '')) return
      // eslint-disable-next-line no-undef
      chrome.scripting.executeScript({ target: { tabId: aba }, injectImmediately: true, func: () => {
        globalThis.content = { fetch: async (...pedido) => { const resposta = await fetch(...pedido); const foi = resposta.headers.get('x-foi-para'); return foi ? Object.defineProperty(resposta, 'url', { value: foi }) : resposta } }
      } }).catch(() => null)
    })
  })
}
async function buscarComSessao (r, config, { semNota = '', ...extra } = {}) {
  const pag = await abrirProcessoIc(r, extra, { semNota })
  if (config.comGovBr) await servirGovBr(r)
  sessaoFalsa(r, config)
  if (config.vencerNaVez) await desviarFetch(r)
  if (config.pelaBarra) { await buscarSoIc(r, pag); return pag }
  await esperarBotao(pag, /^Instrumento de Cobrança$/)
  await clicarNaBarra(pag, /^Instrumento de Cobrança$/)
  return pag
}

test('T362 – Sessão vencida ao abrir a lista: a extensão clica sozinha em "Entrar com gov.br", a aba volta à lista do contrato e a busca recomeça; a nota nunca aparece como "sem Instrumento de Cobrança"', { skip: FALTAM || faltam(ENTRAR) }, async () => {
  // Sessão já vencida quando a lista abre.
  const r = await abrirNavegador()
  try {
    const pag = await buscarComSessao(r, { logado: false })
    const { janela, janelas } = await esperarJanela(pag, /Esta nota já tem Instrumento de Cobrança/, 90000)
    assert.ok(janela, comConsola(r, janelas))
    assert.equal(r.entradas, 1, 'a extensão não clicou em "Entrar com gov.br"')
    assert.ok(!/ainda não tem Instrumento/.test(janela.texto), 'apareceu como sem Instrumento: ' + janela.texto)
  } finally { await r.fechar() }
})

test('T362 – Sessão vence no meio da busca (a lista vem sem a nota): a extensão entra novamente, a busca recomeça e a nota aparece com o Instrumento de Cobrança', { skip: FALTAM || faltam(ENTRAR) }, async () => {
  const r = await abrirNavegador()
  try {
    // 1º pedido da lista: aberta, sem a nota. 2º pedido (a conferência da sessão no fim da busca): já venceu.
    const pag = await buscarComSessao(r, { logado: true, vencerNaVez: 2 })
    const { janela, janelas } = await esperarJanela(pag, /Esta nota já tem Instrumento de Cobrança|ainda não tem Instrumento|Abrir o cadastro/, 90000)
    assert.match(janela && janela.texto, /Esta nota já tem Instrumento de Cobrança/, comConsola(r, janelas))
    assert.equal(r.entradas, 1, 'a extensão não clicou em "Entrar com gov.br"')
    assert.ok(r.pedidosLista >= 3, 'a busca não recomeçou: ' + r.pedidosLista)
  } finally { await r.fechar() }
})

test('T362 – Com "Entrar com SerproID" ligado: a extensão clica em "Entrar com gov.br" e em SerproID, uma vez cada, e a aba volta à lista do contrato', { skip: FALTAM || faltam(ENTRAR, GOVBR) }, async () => {
  const r = await abrirNavegador()
  try {
    const pag = await buscarComSessao(r, { logado: false, comGovBr: true }, { entrarComSerproId: true })
    const { janela, janelas } = await esperarJanela(pag, /Esta nota já tem Instrumento de Cobrança/, 90000)
    assert.ok(janela, comConsola(r, janelas))
    assert.deepEqual([r.entradas, r.cliquesSerpro], [1, 1], 'cliques em "Entrar com gov.br" e em SerproID')
  } finally { await r.fechar() }
})

test('T362 – Sessão vencida ao clicar em "Abrir o cadastro" na janela do SEI: a extensão clica em "Entrar com gov.br" e a aba volta para o cadastro do contrato, com os dados da nota', { skip: FALTAM || faltam(ENTRAR, CADASTRO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pag = await buscarComSessao(r, { logado: true, vencerNoCadastro: true }, { semNota: ' 1238 ' })
    const { janela, janelas } = await esperarJanela(pag, /Abrir o cadastro/, 60000)
    assert.ok(janela, comConsola(r, janelas))
    await clicarNaJanela(pag, 'Abrir o cadastro')
    const noCadastro = () => r.contexto.pages().filter(p => /\/144270\/instrumento-cobranca\/create/.test(p.url()))
    await esperar(pag, async () => noCadastro().length > 0, 200)
    assert.equal(noCadastro().length, 1, comConsola(r, r.contexto.pages().map(p => p.url())))
    assert.equal(r.entradas, 1, 'a extensão não clicou em "Entrar com gov.br"')
    let quadro
    await esperar(pag, async () => { quadro = (await janelasAbertas(noCadastro()[0])).find(j => j.tipo === 'preencher-ic'); return quadro }, 100)
    assert.match(quadro && quadro.texto, /Nota 1238/, comConsola(r, quadro))
    assert.ok(!r.contexto.pages().some(p => p.url() === 'about:blank' && p !== r.contexto.pages()[0]), 'sobrou aba vazia')
  } finally { await r.fechar() }
})

test('T362 – Sessão vencida quando a aba vira a tela de cadastro: depois da entrada, a aba volta sozinha para o cadastro do contrato', { skip: FALTAM || faltam(ENTRAR, CADASTRO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pag = await buscarComSessao(r, { logado: true, vencerNoCadastro: true, pelaBarra: true }, { semNota: ' 1238 ' })
    const noCadastro = () => r.contexto.pages().find(p => /\/144270\/instrumento-cobranca\/create/.test(p.url()))
    await esperar(pag, async () => Boolean(noCadastro()), 200)
    assert.ok(noCadastro(), comConsola(r, r.contexto.pages().map(p => p.url())))
    assert.equal(r.entradas, 1, 'a extensão não clicou em "Entrar com gov.br"')
    // A aba que voltou traz os dados da nota: o quadro do preenchimento aparece nela.
    let quadro
    await esperar(pag, async () => { quadro = (await janelasAbertas(noCadastro())).find(j => j.tipo === 'preencher-ic'); return quadro }, 100)
    assert.match(quadro && quadro.texto, /Nota 1238/, comConsola(r, quadro))
  } finally { await r.fechar() }
})
