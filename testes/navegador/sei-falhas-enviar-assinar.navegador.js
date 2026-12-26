// O SEI falhando no envio de empenhos por e-mail e na assinatura: erro 500, página de erro, senha errada, sessão terminada,
// conexão que cai e página recarregada. O "Enviar" e o "Assinar" chegam ao SEI falso: nada sai do computador.
/* global chrome */
const { test, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const { abrirNavegador, abrirSei, configurar, faltam, comConsola, esperar, ate, botoesDaBarra, lerSalvo, reescrever, respostaHtml, SEI } = require('./ajudantes.js')
const envio = require('./envio-comum.js')
const { DOCS_BLOCO, anotarAssinar, arvoreComAssinaturas } = require('./sei-listas-2-comum.js')

let r
beforeEach(() => { r = null })
afterEach(async () => { if (r) await r.fechar() })

const acaoDe = url => url.searchParams.get('acao')
const idDe = pedido => new URL(pedido.url()).searchParams.get('id_documento')
const html = body => ({ status: 200, contentType: 'text/html; charset=utf-8', body })
const FALHAS = {
  erro500: rota => rota.fulfill({ status: 500, contentType: 'text/html', body: '<p>Erro interno do servidor</p>' }),
  paginaDeErro: rota => rota.fulfill(html('<p>Erro ao processar o pedido.</p><script>alert("Erro ao processar o pedido.")</script>')),
  semSessao: rota => rota.fulfill(html('<script>location.replace("/sip/login.php")</script>')),
  semConexao: rota => rota.abort('connectionreset')
}
const leituraSemSessao = rota => rota.fulfill(html(envio.LOGIN))
const servirLogin = () => r.contexto.route(url => url.pathname === '/sip/login.php', rota => rota.fulfill(html(envio.LOGIN)))

// ---------- Enviar empenhos ----------
const pularEnvio = { skip: faltam(...envio.ARQUIVOS, envio.EMAIL) }
const NEW_LINE = { nome: 'NEW LINE', cnpj: '31731853000127', situacao: /31\.731\.853\/0001-27 · ([^\n]+)/ }
const TRIPODE = { nome: 'E. TRIPODE', cnpj: '22228425000195', situacao: /22\.228\.425\/0001-95 · ([^\n]+)/ }
const situacaoDe = (j, empresa) => (empresa.situacao.exec(j.texto) || [])[1]

// r.respostas: o que o SEI faz a cada "Enviar", na ordem ('certo' quando acaba). r.enviados: o id do empenho de cada pedido.
async function prepararEnvio () {
  const aberto = await envio.abrirProcesso({ configuracoes: { unidades: [{ sigla: envio.UNIDADE, email: 'setor@ifto.edu.br' }] } })
  r = aberto.r
  r.enviados = []
  r.respostas = []
  await envio.servirTelaDoEmail(r)
  await envio.servirReleitura(r, envio.ATAS)
  await servirLogin()
  await r.contexto.route(url => acaoDe(url) === 'documento_enviar_email', async rota => {
    if (rota.request().method() !== 'POST') return rota.fallback()
    const id = idDe(rota.request())
    r.enviados.push(id)
    const resposta = r.respostas.shift() || 'certo'
    if (resposta === 'certo' || resposta === 'enviouSemResponder') chegouEmail(id)
    if (resposta === 'certo') return rota.fulfill(html('<script>window.close()</script>'))
    return (FALHAS[resposta] || FALHAS.semConexao)(rota)
  })
  await envio.abrirJanela(r, aberto.pagina)
  return aberto.pagina
}
// O e-mail enviado aparece na árvore, com o PDF do empenho anexado.
const EMPENHO = {}
function chegouEmail (id) {
  const novo = String(990100 + r.enviados.length)
  r.novos += envio.noDeEmail(2, novo, `E-mail ${novo} (${novo})`)
  r.contexto.route(url => acaoDe(url) === 'documento_visualizar' && url.searchParams.get('id_documento') === novo, rota =>
    rota.fulfill(html(envio.paginaDoEmail('vendas@empresa-exemplo.com.br', [`Empenho_${EMPENHO[id]}.pdf`], '26/12/2026'))))
}
async function abrirEmail (pagina, empresa) {
  await envio.prontoParaAbrir(r, pagina, new RegExp(`^Abrir (e-mail|próximo): ${empresa.nome}`))
  const tela = await envio.abrirTela(r, pagina, (await envio.lerEnvio(pagina)).botoes.find(b => b.startsWith('Abrir')))
  tela.avisos = []
  tela.on('dialog', d => { tela.avisos.push(d.message()); d.accept().catch(() => {}) })
  const anexado = async () => (await envio.campos(tela)).anexos.length > 1
  assert.ok(await ate(anexado, 10000), 'a tela de e-mail não foi preenchida')
  EMPENHO[idDe({ url: () => tela.url() })] = /2026NE\d+/.exec((await envio.campos(tela)).assunto)[0]
  return tela
}
// A pessoa clica em "Enviar" na tela do SEI. fechar: fecha a tela depois da resposta.
async function enviar (tela, { fechar = true } = {}) {
  const antes = r.enviados.length
  await tela.evaluate(() => { setTimeout(() => document.querySelector('button[name="btnEnviar"]').click()) })
  assert.ok(await ate(() => r.enviados.length > antes, 5000), 'o "Enviar" não chegou ao SEI: ' + tela.avisos)
  await ate(() => tela.isClosed(), 800)
  if (fechar && !tela.isClosed()) await tela.close()
}
const conferido = (pagina, empresa) => envio.esperarEnvio(r, pagina, j => situacaoDe(j, empresa) !== 'Aberto no SEI' && !j.botoes.includes('Continuar'))

for (const falha of ['erro500', 'paginaDeErro']) {
  test(`T959 – Enviar empenhos: o SEI não envia (${falha === 'erro500' ? 'erro 500' : 'página de erro'}): "Não enviado", e a empresa continua para enviar`, pularEnvio, async () => {
    const pagina = await prepararEnvio()
    r.respostas = [falha]
    const tela = await abrirEmail(pagina, NEW_LINE)
    await enviar(tela)
    const j = await conferido(pagina, NEW_LINE)
    assert.equal(situacaoDe(j, NEW_LINE), 'Não enviado', comConsola(r, j))
    assert.equal(j.campos[`empresa:${NEW_LINE.cnpj}`], true)
    assert.ok(j.botoes.some(b => b.startsWith('Abrir e-mail: NEW LINE')), comConsola(r, j.botoes))
    assert.equal(r.enviados.length, 1, 'enviou novamente sozinha')
    if (falha === 'paginaDeErro') assert.deepEqual(tela.avisos, ['Erro ao processar o pedido.'])
  })
}

test('T959 – Enviar empenhos: a segunda empresa falha: a primeira fica "Enviado" e não é enviada novamente', pularEnvio, async () => {
  const pagina = await prepararEnvio()
  r.respostas = ['certo', 'erro500']
  await enviar(await abrirEmail(pagina, NEW_LINE))
  assert.equal(situacaoDe(await conferido(pagina, NEW_LINE), NEW_LINE), 'Enviado')
  await enviar(await abrirEmail(pagina, TRIPODE))
  let j = await conferido(pagina, TRIPODE)
  assert.deepEqual([situacaoDe(j, NEW_LINE), situacaoDe(j, TRIPODE)], ['Enviado', 'Não enviado'], comConsola(r, j))
  await enviar(await abrirEmail(pagina, TRIPODE))
  j = await conferido(pagina, TRIPODE)
  assert.deepEqual([situacaoDe(j, NEW_LINE), situacaoDe(j, TRIPODE)], ['Enviado', 'Enviado'], comConsola(r, j))
  const [primeira, segunda] = r.enviados
  assert.notEqual(primeira, segunda)
  assert.deepEqual(r.enviados, [primeira, segunda, segunda])
  assert.ok(!j.botoes.some(b => /NEW LINE|TRIPODE/.test(b)), comConsola(r, j.botoes))
})

test('T959 – Enviar empenhos: a sessão já terminou ao abrir o e-mail: a janela diz e a tela não abre', pularEnvio, async () => {
  const pagina = await prepararEnvio()
  await envio.prontoParaAbrir(r, pagina, /^Abrir e-mail: NEW LINE/)
  await r.contexto.route(url => acaoDe(url) === 'procedimento_visualizar', leituraSemSessao)
  const abas = r.contexto.pages().length
  await envio.clicarNoEnvio(pagina, 'Abrir e-mail')
  const j = await envio.esperarEnvio(r, pagina, x => /A sessão do SEI terminou\. Entre novamente\./.test(x.texto))
  assert.equal(situacaoDe(j, NEW_LINE), 'A enviar')
  assert.equal(r.contexto.pages().length, abas)
  assert.deepEqual(r.enviados, [])
})

// A conexão cai (ou a sessão termina) no "Enviar" e a árvore também não é lida: não dá para saber se foi.
for (const [falha, foi] of [['semSessao', false], ['enviouSemResponder', true]]) {
  test(`T959 – Enviar empenhos: ${foi ? 'a conexão cai depois de o e-mail sair' : 'a sessão termina no "Enviar"'}: "Não consegui conferir o envio"; ${foi ? 'ao tentar novamente, a janela vê que foi enviado e não abre outro' : 'depois de entrar, dá para enviar'}`, pularEnvio, async () => {
    const pagina = await prepararEnvio()
    r.respostas = [falha]
    const tela = await abrirEmail(pagina, NEW_LINE)
    let caiu = true
    await r.contexto.route(url => acaoDe(url) === 'procedimento_visualizar', rota => {
      if (!caiu) return rota.fallback()
      return foi ? rota.abort('connectionreset') : leituraSemSessao(rota)
    })
    await enviar(tela)
    let j = await conferido(pagina, NEW_LINE)
    assert.equal(situacaoDe(j, NEW_LINE), 'Não consegui conferir o envio', comConsola(r, j))
    assert.equal(r.enviados.length, 1)
    caiu = false
    if (!foi) {
      await enviar(await abrirEmail(pagina, NEW_LINE))
      assert.equal(situacaoDe(await conferido(pagina, NEW_LINE), NEW_LINE), 'Enviado')
      assert.equal(r.enviados.length, 2)
      return
    }
    await envio.prontoParaAbrir(r, pagina, /^Abrir próximo: NEW LINE/)
    const abas = r.contexto.pages().length
    await envio.clicarNoEnvio(pagina, 'Abrir próximo')
    j = await envio.esperarEnvio(r, pagina, x => situacaoDe(x, NEW_LINE) === 'Enviado')
    assert.equal(j.campos[`empresa:${NEW_LINE.cnpj}`], false)
    assert.ok(j.botoes.some(b => b.startsWith('Abrir próximo: E. TRIPODE')), comConsola(r, j.botoes))
    assert.equal(r.contexto.pages().length, abas, 'abriu outro e-mail igual')
    assert.equal(r.enviados.length, 1)
  })
}

test('T959 – Enviar empenhos: a página do processo recarrega com o e-mail aberto: ao abrir a janela novamente, o enviado aparece como enviado', pularEnvio, async () => {
  const pagina = await prepararEnvio()
  const tela = await abrirEmail(pagina, NEW_LINE)
  await pagina.reload({ waitUntil: 'load' })
  await enviar(tela)
  await pagina.reload({ waitUntil: 'load' })
  await envio.abrirJanela(r, pagina)
  const j = await envio.esperarEnvio(r, pagina)
  assert.match(situacaoDe(j, NEW_LINE), /^Enviado/, comConsola(r, j))
  assert.equal(j.campos[`empresa:${NEW_LINE.cnpj}`], false)
  assert.equal(r.enviados.length, 1)
})

// ---------- Assinar e próximo ----------
const PROCESSO = 'paginas-sei/Despacho-3392797-arvore.html'
const JANELA = 'paginas-sei/SEI_IFTO - 3388682 - Ateste Fatura Serviços_files/controlador_OuJc.htm'
const pularAssinar = { skip: faltam(PROCESSO, JANELA) }
const NUMERO = '23236.023277/2026-90'
// Número SEI (o da lista) → id do documento (o dos endereços).
const ID = { 3391581: '3669883', 3391594: '3669896', 3392797: '3671153' }
const quadroDoDocumento = id => `<!DOCTYPE html><html><body><div id="divArvoreAcoes">
<a href="#" onclick="window.open('controlador.php?acao=documento_assinar&id_documento=${id}', '_blank', 'width=700,height=500'); return false"><img title="Assinar Documento" alt="Assinar"></a></div>
<p>Documento ${id}</p></body></html>`
const janelaDeAssinar = (id, aviso) => respostaHtml(reescrever(lerSalvo(JANELA), JANELA, new Set()).replace(/3666817/g, id)
  .replace('</body>', () => (aviso ? `<script>alert(${JSON.stringify(aviso)})</script>` : '') + '</body>'))

// r.respostas: o que o SEI faz a cada "Assinar" ('certo' quando acaba). r.assinados: o id de cada pedido. r.sessao: false = login.
// jaAssinados: ids que outra pessoa assinou antes.
async function prepararAssinatura (numeros, primeiro = numeros[0], jaAssinados = []) {
  r = await abrirNavegador()
  Object.assign(r, { assinados: [], respostas: [], sessao: true })
  const assinaturas = await arvoreComAssinaturas(r, [...jaAssinados])
  await configurar(r, { listaAssinaturas: 'sempre', conferirData: false, conferirProcesso: false, conferirCargo: false })
  await servirLogin()
  await r.contexto.route(url => acaoDe(url) === 'arvore_visualizar', rota => rota.fulfill(html(quadroDoDocumento(idDe(rota.request())))))
  await r.contexto.route(url => acaoDe(url) === 'documento_assinar', rota => {
    const id = idDe(rota.request())
    if (rota.request().method() !== 'POST') return r.sessao ? rota.fulfill(janelaDeAssinar(id)) : FALHAS.semSessao(rota)
    r.assinados.push(id)
    const resposta = r.respostas.shift() || 'certo'
    if (resposta === 'senhaErrada') return rota.fulfill(janelaDeAssinar(id, 'Senha inválida.'))
    if (FALHAS[resposta]) return FALHAS[resposta](rota)
    assinaturas.push(id)
    // soDocumento: a árvore não recarrega; semArvore: ela sai da tela e o teste a traz depois.
    if (resposta !== 'certo') {
      return rota.fulfill(html(`<script>const t = opener.top.document
        ${resposta === 'semArvore' ? 't.getElementById("ifrArvore").contentWindow.location.replace("about:blank")' : ''}
        t.getElementById("ifrConteudoVisualizacao").contentWindow.location.reload(); window.close()</script>`))
    }
    return rota.fulfill(html('<script>opener.top.document.getElementById("ifrArvore").contentWindow.location.reload(); window.close()</script>'))
  })
  // A pesquisa rápida abre o item: aqui a página fica e o teste abre o documento à direita (abrirDocumento).
  r.pesquisas = []
  await r.contexto.route(url => acaoDe(url) === 'protocolo_pesquisa_rapida', async rota => {
    await rota.fulfill({ status: 204, body: '' })
    r.pesquisas.push(new URLSearchParams(rota.request().postData() || '').get('txtPesquisaRapida'))
  })
  const pagina = await abrirSei(r, PROCESSO)
  pagina.on('dialog', d => d.accept())
  await esperar(pagina, async () => (await botoesDaBarra(pagina)).includes('Lista de assinaturas'))
  await pagina.waitForTimeout(500) // o SEI abre a área da direita duas vezes
  await abrirDocumento(pagina, primeiro)
  await r.fundo.evaluate(itens => chrome.storage.local.set({ listaAssinaturas: { itens, posicao: 0, painel: null } }), numeros.map(documento => ({ processo: NUMERO, documento, comentario: '', ciencia: false, feito: false })))
  await painelCom(pagina, /^1\//)
  return pagina
}
async function abrirDocumento (pagina, numero) {
  await pagina.evaluate(id => { document.getElementById('ifrConteudoVisualizacao').src = 'controlador.php?acao=arvore_visualizar&id_documento=' + id }, ID[numero])
  const abriu = () => pagina.frame('ifrConteudoVisualizacao').evaluate(id => document.readyState === 'complete' && document.body.textContent.includes('Documento ' + id), ID[numero]).catch(() => false)
  assert.ok(await ate(abriu, 8000), 'o documento não abriu: ' + numero)
  await pagina.waitForTimeout(700) // a extensão confere 300 ms depois de o quadro carregar
}
const lista = () => r.fundo.evaluate(async () => (await chrome.storage.local.get('listaAssinaturas')).listaAssinaturas)
const feitos = async () => (await lista()).itens.map(item => Boolean(item.feito))
const raizDoPainel = pagina => pagina.locator('[data-extensao-ifto="lista-assinaturas"]')
const noPainel = (pagina, texto) => raizDoPainel(pagina).getByRole('button', { name: texto }).click()
const textoDoPainel = async pagina => ({ contador: await raizDoPainel(pagina).locator('.contador').textContent(), texto: await raizDoPainel(pagina).locator('.corpo').textContent() })
async function painelCom (pagina, contador, texto = /./) {
  let p = null
  const chegou = async () => { p = await textoDoPainel(pagina).catch(() => null); return p && contador.test(p.contador) && texto.test(p.texto) }
  assert.ok(await ate(chegou, 9000), comConsola(r, p))
  return p
}
// Clica em "Assinar e próximo" e devolve a janela do SEI. senha: a que o navegador preenche.
async function assinar (pagina, senha = 'senha-de-teste') {
  const [janela] = await Promise.all([r.contexto.waitForEvent('page'), noPainel(pagina, 'Assinar e próximo')])
  janela.avisos = []
  janela.on('dialog', d => { janela.avisos.push(d.message()); d.accept().catch(() => {}) })
  janela.on('console', m => { if (/^Extensão IFTO/.test(m.text())) r.consola.push(m.text()) })
  if (!senha) { await janela.waitForLoadState('load'); return janela }
  // A extensão espera a senha por 5 s: preenche assim que o campo aparece, sem esperar as imagens da página. O SEI refaz o
  // campo quando a página fica pronta (MaskedPassword) e apaga o que já tinha: se ficou vazio, preenche outra vez.
  const antes = r.assinados.length
  const assinou = async () => {
    if (r.assinados.length > antes) return true
    const campo = janela.locator('#pwdSenha')
    if (await campo.inputValue({ timeout: 500 }).catch(() => null) === '' && r.assinados.length === antes) await campo.fill(senha, { timeout: 500 }).catch(() => null)
    return false
  }
  assert.ok(await ate(assinou, 9000), comConsola(r, 'não assinou'))
  return janela
}
const esperaSemEnvio = () => ate(async () => (await lista()).pendente?.enviado === false, 8000)

test('T959 – Assinar e próximo: senha errada: o item não fica feito, a extensão não tenta sozinha e a senha certa assina', pularAssinar, async () => {
  const pagina = await prepararAssinatura(['3392797', '3391581'])
  r.respostas = ['senhaErrada']
  const janela = await assinar(pagina, 'senha-errada')
  assert.ok(await esperaSemEnvio(), comConsola(r, await lista()))
  assert.deepEqual(janela.avisos, ['Senha inválida.'])
  // O navegador preenche a mesma senha guardada na janela que voltou.
  await janela.fill('#pwdSenha', 'senha-errada')
  await janela.waitForTimeout(1500)
  assert.equal(r.assinados.length, 1, 'enviou a senha errada novamente')
  // A árvore recarrega por outro motivo: nada é dado como feito.
  const recarregou = pagina.waitForEvent('framenavigated', quadro => quadro.name() === 'ifrArvore')
  await pagina.frame('ifrArvore').evaluate(() => { setTimeout(() => location.reload()) })
  await recarregou
  await pagina.waitForTimeout(1500)
  await painelCom(pagina, /^1\/2/, /Aguardando a assinatura/)
  assert.deepEqual(await feitos(), [false, false])
  await janela.fill('#pwdSenha', 'senha-certa')
  await janela.click('#btnAssinar')
  await painelCom(pagina, /^2\/2 · 1 feito$/)
  assert.deepEqual(await feitos(), [true, false])
  assert.deepEqual(r.assinados, [ID[3392797], ID[3392797]])
})

for (const falha of ['erro500', 'paginaDeErro']) {
  test(`T959 – Assinar e próximo: o SEI responde com ${falha === 'erro500' ? 'erro 500' : 'página de erro'}: o item não fica feito ao recarregar a página`, pularAssinar, async () => {
    const pagina = await prepararAssinatura(['3392797', '3391581'])
    r.respostas = [falha]
    const janela = await assinar(pagina)
    assert.ok(await esperaSemEnvio(), comConsola(r, await lista()))
    await janela.close()
    await pagina.reload({ waitUntil: 'load' })
    await painelCom(pagina, /^1\/2/, /Aguardando a assinatura/)
    await pagina.waitForTimeout(1000)
    assert.deepEqual(await feitos(), [false, false])
    assert.deepEqual(r.assinados, [ID[3392797]])
  })
}

for (const [falha, nome] of [['semSessao', 'a sessão termina'], ['semConexao', 'a conexão cai']]) {
  test(`T959 – Assinar e próximo: ${nome} ao assinar: aberto outro documento, o painel pede para conferir e não dá o item como feito`, pularAssinar, async () => {
    const pagina = await prepararAssinatura(['3392797', '3391581'])
    r.respostas = [falha]
    await (await assinar(pagina)).close()
    await abrirDocumento(pagina, '3391581')
    const p = await painelCom(pagina, /^1\/2/, /Não consegui conferir se este documento foi assinado\./)
    assert.doesNotMatch(p.texto, /Aguardando/)
    assert.deepEqual(await feitos(), [false, false])
    assert.deepEqual(r.assinados, [ID[3392797]], 'assinou novamente ou assinou outro')
  })
}

for (const [falha, nome] of [['semSessao', 'a sessão termina'], ['semConexao', 'a conexão cai']]) {
  for (const jaAssinado of [false, true]) {
    test(`T959 – Assinar e próximo: ${nome} ao assinar e o mesmo documento é aberto outra vez${jaAssinado ? ' (outra pessoa já tinha assinado)' : ''}: sem assinatura nova na árvore, o item não fica feito`, pularAssinar, async () => {
      const pagina = await prepararAssinatura(['3392797', '3391581'], undefined, jaAssinado ? [ID[3392797]] : [])
      r.respostas = [falha]
      await (await assinar(pagina)).close()
      await abrirDocumento(pagina, '3392797')
      const p = await painelCom(pagina, /^1\/2/, /Não consegui conferir se este documento foi assinado\./)
      assert.doesNotMatch(p.texto, /Aguardando/)
      assert.deepEqual(await feitos(), [false, false])
      // Tentar novamente assina e avança.
      await assinar(pagina)
      await painelCom(pagina, /^2\/2 · 1 feito$/)
      assert.deepEqual(r.assinados, [ID[3392797], ID[3392797]])
    })
  }
}

test('T959 – Assinar e próximo: a pessoa clica em "Próximo" enquanto a extensão relê a árvore: o ✓ fica no item assinado, não no seguinte', pularAssinar, async () => {
  const pagina = await prepararAssinatura(['3392797', '3391581', '3391594'])
  let soltarArvore
  const espera = new Promise(resolve => { soltarArvore = resolve })
  let pedida = false
  await r.contexto.route(url => acaoDe(url) === 'procedimento_visualizar' || url.search.includes('salvo='), async rota => {
    if (rota.request().resourceType() !== 'fetch') return rota.fallback()
    pedida = true
    await espera
    return rota.fallback()
  })
  r.respostas = ['soDocumento']
  await assinar(pagina)
  assert.ok(await ate(() => pedida, 8000), comConsola(r, 'a extensão não releu a árvore'))
  await noPainel(pagina, /^Próximo/)
  await painelCom(pagina, /^2\/3/)
  soltarArvore()
  await painelCom(pagina, /^2\/3 · 1 feito$/)
  await pagina.waitForTimeout(500)
  assert.deepEqual([await feitos(), (await lista()).posicao], [[true, false, false], 1])
})

test('T959 – Assinar e próximo: o SEI assina e a árvore ainda está carregando: espera a árvore e marca o item', pularAssinar, async () => {
  const pagina = await prepararAssinatura(['3392797', '3391581'])
  const arvore = pagina.frame('ifrArvore').url()
  r.respostas = ['semArvore']
  await assinar(pagina)
  await pagina.waitForTimeout(1500)
  await painelCom(pagina, /^1\/2/, /Aguardando a assinatura/)
  await pagina.evaluate(url => { document.getElementById('ifrArvore').contentWindow.location.replace(url) }, arvore)
  await painelCom(pagina, /^2\/2 · 1 feito$/)
  assert.deepEqual(await feitos(), [true, false])
})

test('T959 – Assinar e próximo: a sessão já terminou: a tela de entrada não recebe clique e o item não fica feito', pularAssinar, async () => {
  const pagina = await prepararAssinatura(['3392797', '3391581'])
  r.sessao = false
  const janela = await assinar(pagina, '')
  await janela.waitForURL(/login\.php/)
  await janela.fill('#pwdSenha', 'senha-de-teste')
  await janela.waitForTimeout(1500)
  assert.match(janela.url(), /login\.php$/)
  await janela.close()
  await abrirDocumento(pagina, '3391581')
  await painelCom(pagina, /^1\/2/, /Aguardando a assinatura/)
  assert.deepEqual([await feitos(), r.assinados], [[false, false], []])
})

test('T959 – Assinar e próximo: a janela fecha sem assinar e a página recarrega: continua esperando e nada é assinado', pularAssinar, async () => {
  const pagina = await prepararAssinatura(['3392797', '3391581'])
  await (await assinar(pagina, '')).close()
  await pagina.reload({ waitUntil: 'load' })
  await painelCom(pagina, /^1\/2/, /Aguardando a assinatura/)
  await pagina.waitForTimeout(1000)
  assert.deepEqual([await feitos(), r.assinados], [[false, false], []])
})

test('T959 – Assinar e próximo: o segundo de três falha: tentar novamente assina só ele, e o terceiro vem depois', pularAssinar, async () => {
  const pagina = await prepararAssinatura(['3392797', '3391581', '3391594'])
  r.respostas = ['certo', 'erro500']
  await assinar(pagina)
  await painelCom(pagina, /^2\/3 · 1 feito$/)
  await abrirDocumento(pagina, '3391581')
  const janela = await assinar(pagina)
  assert.ok(await esperaSemEnvio(), comConsola(r, await lista()))
  await janela.close()
  assert.deepEqual(await feitos(), [true, false, false])
  await noPainel(pagina, 'Cancelar a espera')
  await assinar(pagina)
  await painelCom(pagina, /^3\/3 · 2 feitos$/)
  assert.deepEqual(await feitos(), [true, true, false])
  assert.deepEqual(r.assinados, [ID[3392797], ID[3391581], ID[3391581]])
})

test('T959 – Assinar e próximo: o documento do item não abriu e o anterior continua à direita: não assina o anterior', pularAssinar, async () => {
  const pagina = await prepararAssinatura(['3392797', '3391581'])
  await assinar(pagina)
  await painelCom(pagina, /^2\/2 · 1 feito$/)
  const abas = r.contexto.pages().length
  await noPainel(pagina, 'Assinar e próximo')
  const p = await painelCom(pagina, /^2\/2/, /O documento aberto não é o deste item\./)
  await pagina.waitForTimeout(500)
  assert.equal(r.contexto.pages().length, abas, 'abriu a janela de assinatura de outro documento')
  assert.doesNotMatch(p.texto, /Aguardando/)
  assert.deepEqual([await feitos(), r.assinados], [[true, false], [ID[3392797]]])
})

// ---------- Bloco de assinatura ----------
test('T959 – Bloco de assinatura: o SEI não abre o documento para conferir: a assinatura segue uma vez só, no documento clicado', { skip: faltam(DOCS_BLOCO) }, async () => {
  r = await abrirNavegador()
  await r.contexto.route(url => acaoDe(url) === 'documento_visualizar', async rota => {
    await new Promise(resolve => setTimeout(resolve, 2500))
    return FALHAS.erro500(rota)
  })
  const pagina = await abrirSei(r, DOCS_BLOCO, { acao: 'rel_bloco_protocolo_listar' })
  await anotarAssinar(pagina)
  const icone = pagina.locator('a[onclick*="acaoAssinar(\'3533633-173213\')"]').first()
  await icone.click()
  await icone.click() // a pessoa clica novamente enquanto a extensão lê
  assert.ok(await ate(() => pagina.evaluate(() => window.cliques.length > 0), 15000), comConsola(r, 'a assinatura não seguiu'))
  await pagina.waitForTimeout(500)
  assert.deepEqual(await pagina.evaluate(() => window.cliques), ['3533633-173213'])
})
