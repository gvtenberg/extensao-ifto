// Spec serproid-sempre: o clique em "SerproID" na página de login do Gov.br (página salva, sem os scripts do site). O
// botão envia o formulário: o teste conta os cliques e segura o envio. Nada sai do navegador.
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, configurar, faltam, liberarPermissoesOpcionais, lerSalvo, respostaHtml, comConsola, esperar } = require('./ajudantes.js')

liberarPermissoesOpcionais(['https://sso.acesso.gov.br/*'])

const LOGIN = 'pagina-gov.br/gov.br - Acesse sua conta.html'
const ENDERECO = 'https://sso.acesso.gov.br/login?client_id=teste&authorization_id=1'
const BOTAO = 'login-external-authentication-neoid'
const CONTADOR = `document.addEventListener('click', e => {
  if (!e.target.closest('#${BOTAO}')) return
  e.preventDefault()
  console.log('CLIQUE no SerproID')
}, true)`
// A verificação chega depois de um tempo, posta pela própria página. O teste não usa evaluate antes do clique: no
// Chromium do teste ele conta como um clique da pessoa.
const captchaDepois = ms => `setTimeout(() => {
  const quadro = document.createElement('iframe')
  quadro.setAttribute('data-hcaptcha-widget-id', 'teste')
  quadro.style.display = 'none'
  document.body.append(quadro)
}, ${ms})`

// Serve a página salva no endereço do login. r.govbr: captchaEmMs (a verificação hCaptcha só chega depois), semBotao,
// comErro (o Gov.br mostra "Tente novamente" depois do clique), cursorNoCpf. O teste muda r.govbr entre uma página e outra.
async function preparar (opcoesDaExtensao = {}) {
  const r = await abrirNavegador()
  r.govbr = {}
  await r.contexto.route(u => u.hostname === 'sso.acesso.gov.br', rota => {
    const url = new URL(rota.request().url())
    if (url.pathname === '/inicio') return rota.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><p>inicio</p>' })
    if (url.pathname !== '/login') return rota.abort()
    let html = lerSalvo(LOGIN).replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/\son[a-z]+=("[^"]*"|'[^']*')/gi, '')
    if (r.govbr.captchaEmMs) html = html.replace(/<iframe\b[^>]*data-hcaptcha-widget-id[^>]*>(<\/iframe>)?/g, '')
    if (r.govbr.semBotao) html = html.replace(new RegExp(`id="${BOTAO}"`), 'id="outro"')
    const erro = r.govbr.comErro ? `document.addEventListener('click', e => { if (e.target.closest('#${BOTAO}')) document.getElementById('hcaptcha-error').style.display = 'flex' })` : ''
    return rota.fulfill(respostaHtml(html.replace(/<\/body>/i, `<script>${CONTADOR}\n${erro}\n${r.govbr.captchaEmMs ? captchaDepois(r.govbr.captchaEmMs) : ''}\n${r.govbr.cursorNoCpf ? "document.getElementById('accountId').focus()" : ''}</script></body>`)))
  })
  await configurar(r, { entrarComSerproId: true, ...opcoesDaExtensao })
  return r
}

async function novaAba (r) {
  const pagina = await r.contexto.newPage()
  pagina.cliques = 0
  pagina.on('console', m => {
    if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text())
    if (m.text() === 'CLIQUE no SerproID') pagina.cliques++
  })
  await pagina.goto('https://sso.acesso.gov.br/inicio')
  pagina.idDaAba = await r.fundo.evaluate(async () => (await chrome.tabs.query({ url: 'https://sso.acesso.gov.br/inicio' })).pop().id)
  return pagina
}
// Os cliques contados são os da última página aberta.
const irAoLogin = async pagina => { pagina.cliques = 0; await pagina.goto(ENDERECO, { waitUntil: 'load' }) }
const guardar = (r, chave, valor) => r.fundo.evaluate(([c, v]) => chrome.storage.local.set({ [c]: v }), [chave, valor])
// Espera o clique e mais um pouco, para pegar um segundo clique que não deveria haver.
async function cliquesDepois (pagina, espera = 1500) {
  await esperar(pagina, () => pagina.cliques > 0, 40)
  await pagina.waitForTimeout(espera)
  return pagina.cliques
}

// ---------- As buscas da extensão continuam entrando com um único clique ----------
const BUSCAS = {
  'SICAF': id => ['sicafTarefa', { idAbaSei: 1, idAbaSicaf: id, pedidos: [], doSicaf: [], doSimples: [], faltam: [], simplesFaltam: [], posicao: 0, fase: 'sicaf', erros: {}, cliqueiEntrar: true }],
  'lista de contratos': id => ['icListaTarefa', { idAba: id, cadastro: null, cliqueiEntrar: true, cliqueiSerpro: false, voltas: 0 }],
  'Instrumento de Cobrança': id => ['icTarefa', { idAbaSei: 1, idAba: id, pedidos: [{ id: '1', notas: [] }], posicao: 0, resultados: {}, voltasAoInicio: 0, cliqueiEntrar: true }],
  'cadastro salvo': id => ['icEsperaSalvar', { [id]: { contratoId: '1', cliqueiEntrar: true, voltas: 0, quando: Date.now() } }]
}
for (const [busca, tarefa] of Object.entries(BUSCAS)) {
  for (const sempre of [false, true]) {
    test(`T852 – busca (${busca}) entra com um único clique em SerproID${sempre ? ', com a opção nova ligada' : ''}`, { skip: faltam(LOGIN) }, async () => {
      const r = await preparar({ entrarComSerproIdSempre: sempre })
      try {
        const pagina = await novaAba(r)
        await guardar(r, ...tarefa(pagina.idDaAba))
        await irAoLogin(pagina)
        assert.equal(await cliquesDepois(pagina, 4000), 1, comConsola(r, 'cliques'))
      } finally { await r.fechar() }
    })
  }
}

// ---------- O login que a própria pessoa abre ----------
const comAsDuas = () => preparar({ entrarComSerproIdSempre: true })
const semClique = async (r, pagina, motivo) => {
  await pagina.waitForTimeout(2000)
  assert.equal(pagina.cliques, 0, comConsola(r, motivo))
}
const anotacao = async (r, pagina) => (await r.fundo.evaluate(async () => (await chrome.storage.local.get('loginGovBrAbas')).loginGovBrAbas || {}))[pagina.idDaAba]
test('T850 – login aberto pela pessoa: um clique em SerproID, também com o aviso de página aberta em dobro; ao voltar, nenhum', { skip: faltam(LOGIN) }, async () => {
  const r = await comAsDuas()
  try {
    const pagina = await novaAba(r)
    r.govbr.captchaEmMs = 2500
    await irAoLogin(pagina)
    // O navegador avisa duas vezes que a página terminou de abrir: uma espera só.
    await r.fundo.evaluate(id => globalThis.prepararLoginGovBr(id), pagina.idDaAba)
    await pagina.waitForTimeout(800)
    assert.equal(pagina.cliques, 0, 'clicou antes da verificação do Gov.br')
    assert.equal(await cliquesDepois(pagina), 1, comConsola(r, 'um clique'))
    const anotada = await anotacao(r, pagina)
    assert.deepEqual(Object.keys(anotada).sort(), ['passo', 'quando'], 'guarda só a hora e o que aconteceu')
    assert.equal(anotada.passo, 'clicou')
    r.govbr.captchaEmMs = 0
    await irAoLogin(pagina)
    await semClique(r, pagina, 'voltou ao login')
    // Depois de 10 minutos é um login novo.
    await guardar(r, 'loginGovBrAbas', { [pagina.idDaAba]: { quando: Date.now() - 11 * 60 * 1000, passo: 'clicou' } })
    await irAoLogin(pagina)
    assert.equal(await cliquesDepois(pagina), 1, comConsola(r, 'login novo'))
    await pagina.close()
    await esperar(pagina.context().pages()[0], async () => !(await anotacao(r, pagina)), 20)
    assert.equal(await anotacao(r, pagina), undefined, 'a anotação não saiu com a aba')
  } finally { await r.fechar() }
})

// No Chrome, o "já usou a página" passa de uma página para outra do mesmo endereço (no Firefox, não): o clique de um
// link em outro site não pode contar, senão a extensão nunca clicaria para quem vem de um sistema.
test('T850 – quem chega ao login clicando em "Entrar" num sistema também ganha o clique', { skip: faltam(LOGIN) }, async () => {
  const r = await comAsDuas()
  try {
    await r.contexto.route(u => u.hostname === 'sistema.exemplo.gov.br', rota => rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: `<!DOCTYPE html><a href="${ENDERECO}">Entrar</a>` }))
    const pagina = await novaAba(r)
    await pagina.goto('https://sistema.exemplo.gov.br/')
    await pagina.getByRole('link', { name: 'Entrar' }).click()
    assert.equal(await cliquesDepois(pagina), 1, comConsola(r, 'depois do link'))
  } finally { await r.fechar() }
})

test('T850 – sem a segunda caixa, sem a primeira ou sem o botão na página: nenhum clique', { skip: faltam(LOGIN) }, async () => {
  const r = await preparar()
  try {
    const pagina = await novaAba(r)
    await irAoLogin(pagina)
    await semClique(r, pagina, 'segunda desligada')
    await configurar(r, { entrarComSerproId: false, entrarComSerproIdSempre: true })
    await irAoLogin(pagina)
    await semClique(r, pagina, 'primeira desligada')
    await configurar(r, { entrarComSerproId: true })
    r.govbr.semBotao = true
    await irAoLogin(pagina)
    await semClique(r, pagina, 'sem o botão')
    assert.equal(await anotacao(r, pagina), undefined, 'anotou numa página sem o botão')
  } finally { await r.fechar() }
})

test('T851 – quem digita na página antes do clique escolhe o outro jeito: nenhum clique, nem na página seguinte', { skip: faltam(LOGIN) }, async () => {
  const r = await comAsDuas()
  try {
    const pagina = await novaAba(r)
    r.govbr.captchaEmMs = 2500
    await irAoLogin(pagina)
    await pagina.locator('#accountId').pressSequentially('123')
    await semClique(r, pagina, 'a pessoa digitou')
    assert.equal((await anotacao(r, pagina) || {}).passo, 'desistiu', comConsola(r, 'anotação'))
    r.govbr.captchaEmMs = 0
    await irAoLogin(pagina)
    await semClique(r, pagina, 'página seguinte da mesma aba')
    // Outra aba é um login novo.
    const outra = await novaAba(r)
    await irAoLogin(outra)
    assert.equal(await cliquesDepois(outra), 1, comConsola(r, 'outra aba'))
  } finally { await r.fechar() }
})

test('T853 – configurações: a segunda caixa depende da primeira e desligar a primeira desliga as duas', async () => {
  const r = await preparar({ entrarComSerproId: false })
  try {
    const pagina = await r.contexto.newPage()
    await pagina.goto(`chrome-extension://${r.extensaoId}/configuracoes/index.html#sicaf`)
    const primeira = pagina.locator('#entrarComSerproId')
    const segunda = pagina.locator('#entrarComSerproIdSempre')
    const guardadas = () => r.fundo.evaluate(async () => {
      const { configuracoes } = await chrome.storage.local.get('configuracoes')
      return [configuracoes.entrarComSerproId, configuracoes.entrarComSerproIdSempre]
    })
    await pagina.waitForTimeout(800)
    assert.equal(await segunda.isDisabled(), true, 'a segunda devia estar apagada')
    assert.equal(await segunda.isChecked(), false)
    // O pedido de permissão do navegador não aparece no teste: a resposta é "sim".
    await pagina.evaluate(() => { chrome.permissions.request = async () => true; chrome.permissions.remove = async () => true })
    await primeira.check()
    await esperar(pagina, async () => !(await segunda.isDisabled()), 20)
    await segunda.check()
    await esperar(pagina, async () => (await guardadas())[1] === true, 20)
    assert.deepEqual(await guardadas(), [true, true])
    await segunda.uncheck()
    await esperar(pagina, async () => (await guardadas())[1] === false, 20)
    assert.deepEqual(await guardadas(), [true, false], 'desligar a segunda mantém a primeira')
    await segunda.check()
    await primeira.uncheck()
    await esperar(pagina, async () => (await guardadas())[0] === false, 20)
    assert.deepEqual(await guardadas(), [false, false])
    assert.equal(await segunda.isDisabled(), true)
    assert.equal(await segunda.isChecked(), false)
  } finally { await r.fechar() }
})

// ---------- O aviso "Login do Gov.br" com "Usar SerproID" ----------
const VOLTOU = 'Entre de outro jeito ou abra um novo QR code.'
const RECUSOU = 'O Gov.br não aceitou o clique. Tente novamente.'
const AVISO = '[data-extensao-ifto="aviso-serpro"]'
const lerAviso = pagina => pagina.evaluate(seletor => {
  const hospedeiro = document.querySelector(seletor)
  if (!hospedeiro) return null
  const raiz = hospedeiro.shadowRoot
  return {
    titulo: raiz.querySelector('.titulo').textContent,
    texto: raiz.querySelector('.texto').textContent,
    topo: [...raiz.querySelectorAll('.topo button')].map(b => b.textContent),
    botoes: [...raiz.querySelectorAll('.botoes button')].map(b => b.textContent),
    focoNaPagina: document.activeElement && document.activeElement.id
  }
}, AVISO)
async function esperarAviso (pagina, texto) {
  let aviso = null
  await esperar(pagina, async () => { aviso = await lerAviso(pagina); return aviso && aviso.texto === texto }, 60)
  return aviso
}
const clicarNoAviso = (pagina, texto) => pagina.locator(AVISO).getByRole('button', { name: texto, exact: true }).click()

test('T854 – de volta ao login: sem clique, aviso com "Usar SerproID" e o cursor fica onde estava; o botão clica', { skip: faltam(LOGIN) }, async () => {
  const r = await comAsDuas()
  try {
    const pagina = await novaAba(r)
    await irAoLogin(pagina)
    assert.equal(await cliquesDepois(pagina), 1, comConsola(r, 'primeiro login'))
    assert.equal(await lerAviso(pagina), null, 'aviso no caminho de ida')
    // O navegador avisa de novo que a mesma página abriu: não é volta.
    await r.fundo.evaluate(id => globalThis.prepararLoginGovBr(id), pagina.idDaAba)
    await pagina.waitForTimeout(800)
    assert.equal(await lerAviso(pagina), null, 'aviso na própria página do clique')
    // O Gov.br põe o cursor no campo do CPF ao abrir.
    r.govbr.cursorNoCpf = true
    await irAoLogin(pagina)
    const aviso = await esperarAviso(pagina, VOLTOU)
    assert.ok(aviso, comConsola(r, 'sem o aviso'))
    assert.equal(aviso.titulo, 'Login do Gov.br')
    assert.deepEqual(aviso.topo, ['–', '×'])
    assert.deepEqual(aviso.botoes, ['Usar SerproID'])
    assert.equal(aviso.focoNaPagina, 'accountId', 'o aviso tirou o cursor do campo do CPF')
    assert.equal(pagina.cliques, 0, 'clicou na volta')
    const antes = (await anotacao(r, pagina)).quando
    await clicarNoAviso(pagina, 'Usar SerproID')
    assert.equal(await cliquesDepois(pagina), 1, comConsola(r, 'clique do botão'))
    const depois = await anotacao(r, pagina)
    assert.ok(depois.passo === 'clicou' && depois.quando > antes, 'o botão não renovou a hora')
  } finally { await r.fechar() }
})

test('T855 – o Gov.br recusa o clique: o aviso diz e o botão tenta novamente', { skip: faltam(LOGIN) }, async () => {
  const r = await comAsDuas()
  try {
    r.govbr.comErro = true
    const pagina = await novaAba(r)
    await irAoLogin(pagina)
    await cliquesDepois(pagina, 0)
    const aviso = await esperarAviso(pagina, RECUSOU)
    assert.ok(aviso, comConsola(r, 'sem o aviso do erro'))
    assert.deepEqual(aviso.botoes, ['Usar SerproID'])
    assert.equal(pagina.cliques, 1)
    await clicarNoAviso(pagina, 'Usar SerproID')
    await esperar(pagina, () => pagina.cliques === 2, 40)
    assert.equal(pagina.cliques, 2, 'o botão não clicou')
  } finally { await r.fechar() }
})

test('T855 – fechar o aviso não cancela uma busca em andamento em outra aba', { skip: faltam(LOGIN) }, async () => {
  const r = await comAsDuas()
  try {
    const pagina = await novaAba(r)
    await guardar(r, 'sicafTarefa', BUSCAS.SICAF(999999)[1])
    await irAoLogin(pagina)
    assert.equal(await cliquesDepois(pagina), 1, comConsola(r, 'primeiro login'))
    await irAoLogin(pagina)
    assert.ok(await esperarAviso(pagina, VOLTOU), comConsola(r, 'sem o aviso'))
    await clicarNoAviso(pagina, 'Fechar')
    await pagina.waitForTimeout(800)
    assert.equal(await lerAviso(pagina), null, 'o × não fechou')
    assert.ok(await r.fundo.evaluate(async () => (await chrome.storage.local.get('sicafTarefa')).sicafTarefa), 'a busca foi cancelada')
  } finally { await r.fechar() }
})
