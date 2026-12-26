// Peças comuns de sei-editor-2.navegador.js e dos arquivos divididos dele. Não é teste.
// Spec testes-no-navegador, etapa 4 (parte 2): editor do SEI (CKEditor 5 de verdade, da página salva) com a
// extensão: salvamento automático, avisos do documento (espaço, itálico, data), janela de avisos e ícone.
/* global infraEditor, CustomEvent, chrome, getComputedStyle */
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, configurar, faltam, SALVOS, SEI, comConsola, esperar, hoje, cicloDeCorrigir, exigirCiclo } = require('./ajudantes.js')

const DESPACHO = 'paginas-sei/Despacho-3392797-editor.html' // Despacho não assinado (unidade CGOC), data 19/11/2026
const ID_DESPACHO = '3671153'

// Abre a página salva do editor como acao=editor_montar. A página salva já tem o editor montado (barra, seções) e
// os scripts do CKEditor duas vezes (as tags salvas e o carregador do SEI): tiramos o editor montado e as tags,
// deixamos só as seções vazias (#txaEditor_N) e o carregador do SEI busca os scripts salvos em <nome>_files/.
// Assim o CKEditor monta de verdade, com o texto de INFRA_EDITOR_CONFIG.initialData.
const rotasPostas = new Set()
// Texto que o SEI falso guardou com Salvar (só quando o teste liga r.seiGuarda): id do documento → { seção: html }.
// Ao abrir o editor de novo, ele vem com esse texto, como no SEI.
const guardadoNoSei = new Map()
function comTextoGuardado (h, id) {
  const novo = guardadoNoSei.get(id)
  if (!novo) return h
  return h.replace(/(window\.INFRA_EDITOR_CONFIG = )(\{[\s\S]*?\});<\/script>/, (tudo, ini, json) => {
    const cfg = JSON.parse(json)
    // Seção somente leitura (separadores, identificador): o SEI manda vazia no Salvar, mas guarda a do modelo.
    for (const [secao, html] of Object.entries(novo)) if (!cfg.rootsAttributes?.[secao]?.somenteLeitura) cfg.initialData[secao] = html
    // Página em windows-1252 dentro de <script>: só ASCII e sem "</".
    return ini + JSON.stringify(cfg).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/<\//g, '<\\/') + ';</script>'
  })
}
// Serve a página salva do editor no endereço de enderecoDoEditor. r.trocarNoEditor(html): muda a página antes (opcional).
async function servirEditor (rel) {
  if (!rotasPostas.has(rel)) {
    rotasPostas.add(rel)
    const pasta = path.join(SALVOS, rel.replace(/\.html?$/i, '_files'))
    const lista = fs.readdirSync(pasta)
    await r.contexto.route(u => u.searchParams.get('salvo') === rel, rota => {
      let h = comTextoGuardado(fs.readFileSync(path.join(SALVOS, rel), 'latin1'), new URL(rota.request().url()).searchParams.get('id_documento'))
      h = h.replace(/<script[^>]*src="[^"]*_files\/[^"]*"[^>]*><\/script>/g, '').replace(/<link[^>]*href="[^"]*_files\/[^"]*"[^>]*>/g, '')
      if (r.trocarNoEditor) h = r.trocarNoEditor(h)
      const ids = [...h.matchAll(/"(txaEditor_\d+)":"#/g)].map(m => m[1])
      const ini = h.indexOf('<div class="infra-editor__editor-completo"')
      h = h.slice(0, ini) + ids.map(i => `<div id="${i}"></div>`).join('') + h.slice(h.lastIndexOf('</body>'))
      return rota.fulfill({ status: 200, contentType: 'text/html', body: Buffer.from(h, 'latin1') })
    })
    await r.contexto.route(u => /\/(infra_js|infra_css)\/editor\/|\/editor\/ck5\//.test(u.pathname), rota => {
      const nome = path.basename(new URL(rota.request().url()).pathname).replace(/\.(js|css)$/, '')
      const arq = lista.find(a => a.startsWith(nome + '_'))
      if (!arq) return rota.fulfill({ status: 404, body: '' })
      return rota.fulfill({ status: 200, contentType: arq.endsWith('.css') ? 'text/css' : 'text/javascript', body: fs.readFileSync(path.join(pasta, arq)) })
    })
  }
}
const enderecoDoEditor = (rel, idDocumento) => `${SEI}/sei/controlador.php?acao=editor_montar&id_procedimento=1&id_documento=${idDocumento}&infra_unidade_atual=110000225&salvo=${encodeURIComponent(rel)}`
async function abrirEditor (rel, idDocumento, { esperarAvisos = true } = {}) {
  await servirEditor(rel)
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  await pagina.goto(enderecoDoEditor(rel, idDocumento))
  await esperar(pagina, () => pagina.evaluate(() => Boolean(window.infraEditor && infraEditor.editor && infraEditor.editor.model)), 100)
  if (esperarAvisos) await esperar(pagina, async () => (await avisos(pagina)).length > 0, 60)
  return pagina
}

// Avisos da janela "Avisos da extensão" (shadow DOM): nome, texto, botões, se está escondido; e o ícone.
const avisos = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="avisos"]')
  if (!h) return []
  return [...h.shadowRoot.querySelectorAll('.aviso-item')].map(i => ({ nome: i.dataset.nome, texto: i.textContent, fechado: i.hidden, botoes: [...i.querySelectorAll('button.principal, button.secundario')].map(b => b.textContent) }))
})
const janelaAvisos = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="avisos"]')
  if (!h || !h.isConnected) return null
  const s = h.shadowRoot
  const icone = s.querySelector('.icone')
  return { visivel: getComputedStyle(h).display !== 'none', caixa: !s.querySelector('.caixa').hidden, icone: !icone.hidden, numero: (icone.querySelector('.numero') || {}).textContent || '' }
})
// Clica num botão da janela de avisos: no aviso "nome" (texto do botão começa com "inicio"), ou num seletor do shadow.
const clicarAviso = (pagina, nome, inicio) => pagina.evaluate(({ nome, inicio }) => {
  const s = document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot
  const item = [...s.querySelectorAll('.aviso-item')].find(i => i.dataset.nome === nome)
  const b = [...item.querySelectorAll('button')].find(x => x.textContent.trim().startsWith(inicio))
  b.click()
}, { nome, inicio })
const clicarNaJanela = (pagina, seletor) => pagina.evaluate(s => document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelector(s).click(), seletor)

// Texto das seções editáveis do editor (HTML de getData), por nome da seção.
const conteudo = pagina => pagina.evaluate(() => {
  const ed = infraEditor.editor
  const saida = {}
  for (const raiz of ed.model.document.getRoots()) if (raiz.rootName !== '$graveyard') saida[raiz.rootName] = ed.getData({ rootName: raiz.rootName })
  return saida
})
const textoTodo = async pagina => Object.values(await conteudo(pagina)).join('\n')
// Escreve uma frase no fim da maior seção editável (como a pessoa digitando).
const escrever = (pagina, frase, nome) => pagina.evaluate(({ frase, nome }) => {
  const ed = infraEditor.editor
  const raizes = ed.model.document.getRoots().filter(x => x.rootName !== '$graveyard' && !x.getAttribute('somenteLeitura'))
  const raiz = nome ? ed.model.document.getRoot(nome) : raizes.sort((a, b) => b.childCount - a.childCount)[0]
  ed.model.change(w => { const p = w.createElement('paragraph'); w.insertText(frase, p); w.insert(p, raiz, 'end') })
}, { frase, nome })

// ---------- Salvamento automático ----------

// Texto ao lado do botão Salvar (curto) e a frase inteira (title, ao passar o mouse).
const indicador = pagina => pagina.evaluate(() => {
  const t = document.querySelector('[data-extensao-ifto="copia"] > span')
  return t ? { texto: t.textContent, frase: t.title, junto: Boolean(t.closest('[data-extensao-ifto="copia"]').previousElementSibling?.matches('button.salvar__buttonview')) } : null
})
// O relógio da cópia é de 30 s; o mesmo guardar roda quando o SEI começa a salvar (evento do editor-salvamento.js).
// O teste manda esse evento para não esperar 30 s.
const guardarAgora = pagina => pagina.evaluate(() => document.dispatchEvent(new CustomEvent('extensao-ifto-salvando')))
const botaoSalvar = pagina => pagina.evaluate(() => [...document.querySelectorAll('button.salvar__buttonview')].map(b => ({ ligado: !b.classList.contains('ck-disabled') })))
// SEI falso para o Salvar do editor: confirmação (XML) e gravação (JSON com a versão nova). Cada Salvar vai para r.salvosEditor.
async function seiSalvaEditor () {
  if (r.salvosEditor) return
  r.salvosEditor = []
  // r.perguntaDoSei: o SEI pergunta antes de gravar. r.erroDoSei: a gravação falha com este código.
  await r.contexto.route(u => /acao_ajax=corfirmacao_atualizacao_documento/.test(u.search), rota => rota.fulfill({ status: 200, contentType: 'application/xml', body: `<resultado><complemento nome="Confirmar">${r.perguntaDoSei ? 'S' : 'N'}</complemento><complemento nome="Mensagem">${r.perguntaDoSei || ''}</complemento></resultado>` }))
  await r.contexto.route(u => /acao_rest=editor_salvar_conteudo/.test(u.search), rota => {
    if (r.erroDoSei) return rota.fulfill({ status: r.erroDoSei, body: '' })
    const dados = JSON.parse(rota.request().postData() || '{}')
    r.salvosEditor.push(dados)
    if (r.seiGuarda) guardadoNoSei.set(new URL(rota.request().url()).searchParams.get('id_documento'), Object.fromEntries((dados.secoesConteudo || []).map(x => [x.nome, x.html])))
    return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ versao: 9000 + r.salvosEditor.length }) })
  })
}
const FRASE = 'Frase escrita pelo teste do salvamento automático.'

const copiaGuardada = () => r.fundo.evaluate(async id => (await chrome.storage.local.get('salvamentoAutomatico:' + id))['salvamentoAutomatico:' + id] || null, ID_DESPACHO)
const avisoCopia = async pagina => (await avisos(pagina)).find(a => a.nome === 'salvamento-automatico')
// Escreve e guarda já a cópia neste computador (sem esperar os 30 s).
async function escreverEGuardar (pagina, frase) {
  await esperar(pagina, async () => /ligado|Salvo/.test((await indicador(pagina))?.texto || ''), 60)
  await escrever(pagina, frase)
  await guardarAgora(pagina)
  await esperar(pagina, async () => Boolean(await copiaGuardada()) && /^Salvo neste/.test((await indicador(pagina))?.texto || ''), 40)
}

// ---------- v0.56.4 (spec desfazer-refazer-correcao-automatica, etapa 2): Desfazer e Refazer de Restaurar ----------
// Os títulos "Tx…" ganham o número de cartão (Tnnn) na hora do merge.
const estadoDoAviso = async pagina => {
  const a = await pagina.evaluate(() => {
    const i = document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelector('.aviso-item[data-nome="salvamento-automatico"]')
    const visivel = e => Boolean(e && e.checkVisibility())
    return { estado: (i.querySelector('.estado') || {}).textContent, botoes: [...i.querySelectorAll('button.principal, button.secundario')].filter(visivel).map(b => b.textContent), cinza: Boolean(i.querySelector('.principal.neutro')), resolvido: Boolean(i.dataset.resolvido), vermelho: [...i.querySelectorAll('p.erro')].filter(visivel).map(e => e.textContent) }
  })
  return a
}
const esperarAvisoEstado = async (pagina, frase) => {
  await esperar(pagina, async () => (await estadoDoAviso(pagina).catch(() => ({}))).estado === frase, 100)
  return estadoDoAviso(pagina)
}
// Responde às perguntas do navegador (confirm): aceita, ou recusa quando "modo" é 'recusar'.
function responderPerguntas (pagina) {
  const dados = { modo: 'aceitar', mensagens: [] }
  pagina.on('dialog', d => { dados.mensagens.push(d.message()); return dados.modo === 'recusar' ? d.dismiss() : d.accept() })
  return dados
}
// Deixa uma versão guardada neste computador e abre o editor de novo: o aviso oferece "Restaurar…".
async function abrirComVersaoSalva (frase, mudarCopia) {
  await configurar(r, { salvamentoAutomatico: true })
  await r.fundo.evaluate(id => chrome.storage.local.remove('salvamentoAutomatico:' + id), ID_DESPACHO)
  let p = await abrirEditor(DESPACHO, ID_DESPACHO)
  await escreverEGuardar(p, frase)
  await p.close()
  if (mudarCopia) await mudarCopia()
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  await esperar(p, async () => Boolean(await avisoCopia(p)), 60)
  return p
}
const clicarEEsperar = async (p, botao, estado) => { await clicarAviso(p, 'salvamento-automatico', botao); return esperarAvisoEstado(p, estado) }

// ---------- Todos os estilos ----------

// Clica num parágrafo da seção (aria-label) e abre a lista de estilos (primeiro menu da barra). Devolve os itens:
// nome, negrito, fundo; e a nota do fim.
async function listaDeEstilos (pagina, secao) {
  await pagina.keyboard.press('Escape')
  await pagina.click(`.ck-editor__editable[aria-label="${secao}"] p >> nth=0`)
  await pagina.waitForTimeout(300)
  await pagina.click('.ck-toolbar .ck-dropdown > button >> nth=0')
  await pagina.waitForTimeout(600)
  return pagina.evaluate(() => {
    const painel = [...document.querySelectorAll('.ck-dropdown__panel')].find(x => x.checkVisibility())
    if (!painel) return null
    const itens = [...painel.querySelectorAll('.ck-list__item .ck-button__label')].map(l => {
      const cs = getComputedStyle(l.closest('button'))
      const cl = getComputedStyle(l)
      return { nome: l.textContent.trim(), negrito: Number(cl.fontWeight) >= 600 || Number(cs.fontWeight) >= 600, fundo: [cs.backgroundColor, cl.backgroundColor].find(c => c !== 'rgba(0, 0, 0, 0)') || '' }
    })
    return { itens, nota: (painel.querySelector('[data-extensao-ifto="nota-estilos"]') || {}).textContent || '' }
  })
}

const DESPACHO_T266 = 'paginas-sei/Despacho-T266-antes.html' // Despacho sem linhas em branco perto de quem assina
const clicarSalvar = async pagina => {
  const antes = r.salvosEditor.length
  await pagina.evaluate(() => document.querySelector('button.salvar__buttonview').click())
  await esperar(pagina, () => r.salvosEditor.length > antes, 40)
  assert.ok(r.salvosEditor.length > antes, 'o Salvar não chegou ao SEI')
}

// Aplica "★ Item_nivel_2_Edital" no parágrafo com "trecho", salva no SEI falso e abre o editor de novo. Devolve a página
// aberta de novo (a pessoa fecha) e se o parágrafo voltou com o estilo.
async function estiloDepoisDeAbrir (trecho, { escreverAntes = false, refazEspaco = false } = {}) {
  await configurar(r, { salvamentoAutomatico: false })
  await seiSalvaEditor()
  r.seiGuarda = true
  let p = await abrirEditor(DESPACHO, ID_DESPACHO)
  // O bloco <style> do CSS ★ pode estar dentro do parágrafo, antes do texto: sai antes de procurar o texto.
  const comEstilo = async () => (await conteudo(p)).txaEditor_839?.replace(/<style[\s\S]*?<\/style>/g, '').match(/<p[^>]*>[^<]*/g)?.some(x => x.includes(trecho) && /class="Item_nivel_2_Edital"/.test(x))
  try {
    if (escreverAntes) await escrever(p, trecho, 'txaEditor_839')
    await p.keyboard.press('Escape')
    await p.click(`.ck-editor__editable[aria-label="Corpo"] p:has-text("${trecho}")`)
    await p.click('.ck-toolbar .ck-dropdown > button >> nth=0')
    await esperar(p, () => p.evaluate(() => [...document.querySelectorAll('.ck-dropdown__panel .ck-list__item button')].some(x => x.textContent.trim() === '★ Item_nivel_2_Edital')), 20)
    await p.evaluate(() => [...document.querySelectorAll('.ck-dropdown__panel .ck-list__item button')].find(x => x.textContent.trim() === '★ Item_nivel_2_Edital').click())
    await esperar(p, comEstilo, 20)
    assert.ok(await comEstilo(), 'o estilo não foi aplicado')
    // A extensão põe o CSS do estilo ★ no texto 1 s depois da mudança (como a pessoa, salva um pouco depois): espera ele
    // aparecer (com tempo fixo, às vezes o Salvar ia antes e o CSS só entrava ao abrir de novo, ligando o Salvar).
    const comCss = async () => Object.values(await conteudo(p)).some(h => /extensao-ifto: estilos extras: [^*]*Item_nivel_2_Edital/.test(h || ''))
    await esperar(p, comCss, 40)
    assert.ok(await comCss(), comConsola(r, 'o CSS do estilo ★ não entrou no texto'))
    // v0.54.6: o espaçamento é refeito com a classe nova do parágrafo; espera o bloco novo antes de salvar.
    const espacoNovo = async () => Object.values(await conteudo(p)).some(h => /extensao-ifto: espacamento[^]*Item_nivel_2_Edital\+/.test(h || ''))
    if (refazEspaco) {
      await esperar(p, espacoNovo, 40)
      assert.ok(await espacoNovo(), comConsola(r, 'o espaçamento não foi refeito com o estilo novo'))
    }
    await clicarSalvar(p)
  } finally { await p.close() }
  p = await abrirEditor(DESPACHO, ID_DESPACHO)
  await esperar(p, comEstilo, 40)
  return { p, voltou: await comEstilo() }
}

// Navegador do arquivo de teste que está rodando (cada arquivo abre o seu no before).
let r
const usarNavegador = navegador => { r = navegador }

module.exports = { usarNavegador, DESPACHO, ID_DESPACHO, rotasPostas, guardadoNoSei, comTextoGuardado, servirEditor, enderecoDoEditor, abrirEditor, avisos, janelaAvisos, clicarAviso, clicarNaJanela, conteudo, textoTodo, escrever, indicador, guardarAgora, botaoSalvar, seiSalvaEditor, FRASE, copiaGuardada, avisoCopia, escreverEGuardar, estadoDoAviso, esperarAvisoEstado, responderPerguntas, abrirComVersaoSalva, clicarEEsperar, listaDeEstilos, DESPACHO_T266, clicarSalvar, estiloDepoisDeAbrir, fs, path, abrirNavegador, configurar, faltam, SALVOS, SEI, comConsola, esperar, hoje, cicloDeCorrigir, exigirCiclo }
