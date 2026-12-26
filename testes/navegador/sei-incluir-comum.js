// Peças comuns dos testes que incluem documentos no SEI (não é um arquivo de teste): o SEI de mentira das cópias
// ("Duplicar vários"), o das peças do Compras IFTO e as falhas do SEI postas num passo da inclusão (falharEm).
/* global chrome */
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirSei, abrirSeiPronto, configurar, faltam, SALVOS, ate, responderAcao, respostaHtml, comConsola, lerSalvo, ESCOLHER } = require('./ajudantes.js')
const { esperarBotao, clicarNaBarra, esperarJanela } = require('./sei-listas-b-ajuda.js')

// ---------- Duplicar vários documentos ----------
// Processo 23236.023277/2026-90: a "Capa de Processo" (3391581) e o "Despacho 71" (3392797) são feitos no SEI.
const DESPACHO = 'paginas-sei/SEI - 23236.023277_2026-90.html'
const ARVORE = 'paginas-sei/SEI - 23236.023277_2026-90_files/controlador_wvLy.html'
const CADASTRO = 'paginas-sei/formulario-documento.html'
const GERAR = 'paginas-sei/pagina-sei-adicionar-edital-gabinete.html'
const PROCESSO = '3669881'
const CAPA = '3669883'
const DESPACHO_71 = '3671153'
const SEM_COPIAS = faltam(DESPACHO, ARVORE, ESCOLHER, CADASTRO, GERAR)

// SEI de mentira. respostas: o que cada Salvar faz, na ordem: 'criar', 'recusar', 'calar' (não se sabe se criou) ou
// 'cair' (a sessão termina antes do Salvar).
async function seiFalsoDeCopias (r, respostas) {
  const salvos = []
  const criados = []
  let caiu = false
  const formulario = () => lerSalvo(GERAR).replace(/<input[^>]*id="hdnIdSerie"[^>]*>/, c => c.replace(/value="\d*"/, 'value="315"'))
    .replace(/<input[^>]*id="hdnIdProcedimento"[^>]*>/, c => c.replace(/value="\d*"/, `value="${PROCESSO}"`))
  await responderAcao(r, 'documento_escolher_tipo', pedido => {
    if (pedido.method() !== 'POST') return lerSalvo(ESCOLHER)
    if (respostas[salvos.length] === 'cair') caiu = true
    return formulario()
  })
  await responderAcao(r, 'documento_alterar', pedido => lerSalvo(CADASTRO).replace(/<input[^>]*id="hdnIdDocumento"[^>]*>/, c => c.replace(/value="\d*"/, `value="${new URL(pedido.url()).searchParams.get('id_documento')}"`)))
  await responderAcao(r, 'documento_gerar', pedido => {
    if (pedido.method() !== 'POST' || !/hdnFlagDocumentoCadastro=2/.test(pedido.postData() || '')) return formulario()
    salvos.push(new URLSearchParams(pedido.postData()))
    const resposta = respostas[salvos.length - 1] || 'criar'
    if (resposta === 'recusar') return formulario()
    if (resposta === 'calar') return '<!DOCTYPE html><html><body></body></html>'
    const id = String(9000000 + salvos.length)
    criados.push(id)
    return `<!DOCTYPE html><html><body><script>var u = 'controlador.php?acao=editor_montar&id_documento=${id}&infra_hash=x';</script></body></html>`
  })
  // A árvore lida de novo no SEI: a salva, mais um documento para cada cópia criada.
  await arvoreRelida(r, ARVORE, DESPACHO_71, criados, () => caiu)
  return salvos
}
// A árvore salva, quando a extensão a lê de novo: com um documento a mais para cada id de criados (mudar a lista = o SEI
// mudou), copiado do documento "molde"; { id, nome } troca também o nome dele. caiu(): a sessão terminou.
async function arvoreRelida (r, arquivo, idMolde, criados, caiu = () => false) {
  await r.contexto.route(url => url.search.includes('salvo=') && url.search.includes(path.basename(arquivo, '.html')), async rota => {
    if (rota.request().resourceType() === 'document' || !(criados.length || caiu())) return rota.fallback()
    if (caiu()) return rota.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><html><body><input id="pwdSenha" type="password"></body></html>' })
    const linhas = fs.readFileSync(path.join(SALVOS, arquivo), 'latin1')
    const indice = (new RegExp(`Nos\\[(\\d+)\\] = new infraArvoreNo\\("DOCUMENTO","${idMolde}"`).exec(linhas) || [])[1]
    const molde = linhas.split('\n').filter(l => l.startsWith(`Nos[${indice}]`)).join('\n')
    const nomeDoMolde = (/"ifrConteudoVisualizacao","([^"]*)"/.exec(molde) || [])[1]
    const novas = criados.map((criado, i) => {
      const { id, nome } = typeof criado === 'string' ? { id: criado } : criado
      return molde.replaceAll(`Nos[${indice}]`, `Nos[${900 + i}]`).replaceAll(idMolde, id).replaceAll(nomeDoMolde, nome || nomeDoMolde)
    }).join('\n')
    return rota.fulfill({ status: 200, contentType: 'text/html; charset=iso-8859-1', body: Buffer.from(linhas.replace(molde, () => molde + '\n' + novas), 'latin1') })
  })
}

async function duplicar (r, ids) {
  const pagina = await abrirSeiPronto(r, DESPACHO)
  const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
  await arvore.click(`#anchorImg${PROCESSO}`)
  const escolha = arvore.locator('#serialtip a[data-extensao-ifto="duplicar-varios"]:visible').first()
  await escolha.waitFor({ timeout: 8000 })
  await escolha.evaluate(e => e.click())
  const caixa = id => arvore.locator(`#anchorImg${id}`).first().locator('xpath=preceding-sibling::input[1]')
  for (const id of ids) {
    assert.ok(await ate(async () => (await caixa(id).count()) > 0, 8000), comConsola(r, 'sem caixa de ' + id))
    await caixa(id).check()
  }
  const janela = pagina.locator('[data-extensao-ifto="janela"]', { hasText: 'Duplicar vários documentos' })
  await janela.locator('button', { hasText: `Duplicar ${ids.length} documentos` }).click()
  return { pagina, janela }
}
const resumo = async (r, janela, texto) => assert.ok(await ate(async () => (await janela.getByText(texto).count()) > 0, 30000), comConsola(r, 'sem o resumo: ' + texto))

// ---------- Peças do Compras IFTO ----------
const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const FORMULARIO = 'paginas-sei/incluir-documento-restrito.html' // formulário de um documento do editor, com a lista de hipóteses legais
const NUP_DO_PROCESSO = '23236.000808/2025-95'
const TEXTO_DA_PECA = 'Texto da peca de teste para o corpo do documento'
const peca = (fase, extra = {}) => ({ id: '1-' + fase, titulo: fase + ' – Pregão 90001/2026', fase, processo: '90001/2026', nup: NUP_DO_PROCESSO, html: `<p>${TEXTO_DA_PECA}</p>`, chegou: Date.now(), ...extra })

// SEI falso do "Incluir Documento" de documento do editor: lista de tipos, formulário e o Salvar (anotado em r.criados).
// semLink: a resposta do Salvar não traz o endereço do documento criado. linkEditor: ela traz também o do editor.
async function seiFalsoDoEditor (r, { semLink = false, linkEditor = '' } = {}) {
  r.criados = []
  await r.contexto.route(u => /acao=(documento_escolher_tipo|documento_gerar|documento_alterar)(&|$)/.test(u.search) && !u.searchParams.get('salvo'), async rota => {
    const pedido = rota.request()
    const acao = new URL(pedido.url()).searchParams.get('acao')
    if (acao === 'documento_escolher_tipo') return rota.fulfill(respostaHtml(lerSalvo(pedido.method() === 'GET' ? ESCOLHER : FORMULARIO)))
    const campos = Object.fromEntries(new URLSearchParams(pedido.postData() || ''))
    r.criados.push(campos)
    return rota.fulfill(respostaHtml(semLink ? 'ok' : `<a href="controlador.php?acao=documento_visualizar&id_procedimento=2855478&id_documento=9100${r.criados.length}">ok</a>` + (linkEditor && `<a href="${linkEditor}">Editar</a>`)))
  })
}

async function abrirListaDePecas (r, pecas) {
  await configurar(r, { comprasIfto: 'sempre' })
  await r.fundo.evaluate(p => chrome.storage.local.set({ pecasCompras: p }), pecas)
  const pagina = await abrirSei(r, DUAS_FATURAS)
  const { achado, lista } = await esperarBotao(pagina, /peças? do Compras IFTO/)
  assert.ok(achado, comConsola(r, 'barra: ' + lista.join(', ')))
  await clicarNaBarra(pagina, /peças? do Compras IFTO/)
  const { janela, janelas } = await esperarJanela(pagina, /Escolha a peça/)
  assert.ok(janela, 'lista de peças não abriu: ' + JSON.stringify(janelas))
  return pagina
}
// Espera a janela e, se ela não abrir, para aqui dizendo qual faltou.
async function abriu (r, pagina, padrao, tempo) {
  const { janela, janelas } = await esperarJanela(pagina, padrao, tempo)
  assert.ok(janela, 'a janela não abriu: ' + padrao + ' ' + comConsola(r, janelas))
}
// Clica em "Incluir neste processo" da primeira peça da lista.
const incluirPrimeira = pagina => pagina.evaluate(() => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('button.pequeno')].find(b => b.textContent === 'Incluir neste processo').click())

// ---------- Falhas do SEI ----------
const LOGIN = 'paginas-sei/Pagina Inicial SEI.html' // a tela de entrada, que o SEI devolve quando a sessão termina
const ERRO_DO_SEI = 'O protocolo foi alterado por outro usuario.'
const FALHAS = {
  erro500: rota => rota.fulfill({ status: 500, contentType: 'text/html', body: 'Internal Server Error' }),
  paginaDeErro: rota => rota.fulfill(respostaHtml(`<!DOCTYPE html><html><head><title>SEI</title></head><body><div id="divInfraExcecao" class="infraExcecao"><span>${ERRO_DO_SEI}</span></div></body></html>`)),
  login: rota => rota.fulfill(respostaHtml(lerSalvo(LOGIN))),
  semRede: rota => rota.abort('connectionreset'),
  manutencao: rota => rota.fulfill(respostaHtml('<!DOCTYPE html><html><head><title>Aviso</title></head><body>Sistema em manutencao</body></html>'))
}
// O passo da inclusão que um pedido ao SEI é (null: outro pedido).
function passoDaInclusao (pedido) {
  const acao = new URL(pedido.url()).searchParams.get('acao')
  if (acao === 'documento_upload_anexo') return 'arquivo'
  if (!/^documento_(escolher_tipo|receber|gerar|alterar|alterar_recebido)$/.test(acao || '')) return null
  if (pedido.method() === 'GET') return acao === 'documento_escolher_tipo' ? 'abrir' : 'cadastro'
  return /hdnFlagDocumentoCadastro=2/.test(pedido.postData() || '') ? 'salvar' : 'tipo'
}
// falhas: { 'salvar 2': 'erro500' } = o 2º Salvar dá erro 500; os outros pedidos seguem para o SEI de mentira (chamar depois
// dele); no lugar do nome, uma função (rota) => … responde o que o teste quiser. Apagar uma falha do objeto = o SEI voltou. Devolve os passos que o SEI recebeu, na ordem: ['abrir 1', 'tipo 1', …].
async function falharEm (r, falhas) {
  const passos = []
  await r.contexto.route(u => /acao=documento_/.test(u.search) && !u.searchParams.get('salvo'), rota => {
    const passo = passoDaInclusao(rota.request())
    if (!passo) return rota.fallback()
    const vez = `${passo} ${passos.filter(outro => outro.startsWith(passo + ' ')).length + 1}`
    passos.push(vez)
    const falha = typeof falhas[vez] === 'function' ? falhas[vez] : FALHAS[falhas[vez]]
    return falha ? falha(rota) : rota.fallback()
  })
  return passos
}

module.exports = { seiFalsoDeCopias, arvoreRelida, duplicar, resumo, DESPACHO, PROCESSO, CAPA, DESPACHO_71, SEM_COPIAS, DUAS_FATURAS, FORMULARIO, TEXTO_DA_PECA, peca, seiFalsoDoEditor, abrirListaDePecas, abriu, incluirPrimeira, falharEm, FALHAS, LOGIN, ERRO_DO_SEI }
