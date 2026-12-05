// Spec testes-no-navegador: abre as páginas salvas de ferramentas-de-teste/ num Chromium escondido, com a
// extensão (pasta do Chrome, scripts/empacotar-chrome.js), como se fossem os sites reais. Nenhum pedido sai do
// navegador: endereços sem página salva são bloqueados e anotados; o que a extensão gravaria é pego e anotado.
const fs = require('fs')
const os = require('os')
const path = require('path')
const { chromium } = require('playwright')
const { montarPasta } = require('../../scripts/empacotar-chrome.js')

const raiz = path.join(__dirname, '..', '..')
const SALVOS = path.join(raiz, 'ferramentas-de-teste')
const SEI = 'https://sei.ifto.edu.br'
const TIPOS = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.gif': 'image/gif', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.pdf': 'application/pdf', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json' }

// Caminho relativo a ferramentas-de-teste/; o teste é pulado quando o arquivo não existe (outro computador).
const existe = rel => fs.existsSync(path.join(SALVOS, rel))
const faltam = (...rels) => { const f = rels.filter(r => !existe(r)); return f.length ? 'falta página: ' + f.join(', ') : false }

// Qual página do SEI um quadro salvo é (os scripts da extensão escolhem pela "acao" do endereço).
function acaoDoArquivo (html) {
  if (/id="frmArvore"/.test(html)) return 'procedimento_visualizar'
  if (/id="ifrVisualizacao"/.test(html)) return 'arvore_visualizar'
  if (/id="frmEditor"|cke_|CKEDITOR/.test(html) && /editor_montar|frmEditor/.test(html)) return 'editor_montar'
  return 'documento_visualizar'
}
const idProcedimento = html => (html.match(/id_procedimento=(\d+)/) || [])[1]
function enderecoQuadro (rel, acao, html) {
  const id = idProcedimento(html)
  return `${SEI}/sei/controlador.php?acao=${acao}${id ? '&id_procedimento=' + id : ''}&salvo=${encodeURIComponent(rel)}`
}
const ehHtml = f => /\.html?$/i.test(f)

// Troca os endereços de arquivos salvos (CSS, JS, imagens, quadros) por endereços servidos pelo teste.
// Lido como latin1 para não estragar nem ISO-8859-1 (SEI) nem UTF-8: só trechos ASCII mudam.
function reescrever (texto, rel, usados) {
  const pasta = path.posix.dirname(rel)
  return texto.replace(/\b(src|href)=(["'])([^"'<>]*)\2/gi, (tudo, attr, aspas, valor) => {
    if (!valor || /^(#|javascript:|data:|about:|mailto:|https?:|\/\/|blob:)/i.test(valor) || /controlador(_ajax|_externo)?\.php/.test(valor)) return tudo
    let alvo
    try { alvo = path.posix.normalize(path.posix.join(pasta, decodeURIComponent(valor.replace(/&amp;/g, '&').split('?')[0]))) } catch (e) { return tudo }
    if (alvo.startsWith('..') || !fs.existsSync(path.join(SALVOS, alvo)) || fs.statSync(path.join(SALVOS, alvo)).isDirectory()) return tudo
    let novo
    if (ehHtml(alvo)) {
      const html = fs.readFileSync(path.join(SALVOS, alvo), 'latin1')
      usados.add(alvo)
      novo = enderecoQuadro(alvo, acaoDoArquivo(html), html)
    } else novo = `${SEI}/__salvo/${alvo.split('/').map(encodeURIComponent).join('/')}`
    return `${attr}=${aspas}${novo.replace(/&/g, '&amp;')}${aspas}`
  })
}

// Quadros salvos que a página não cita pelo nome (o Firefox às vezes guarda o endereço original no src):
// servidos quando a página pede um controlador.php com a mesma acao.
function quadrosSoltos (rel) {
  const base = path.join(SALVOS, rel.replace(/\.html?$/i, '_files'))
  const lista = []
  const andar = d => { if (!fs.existsSync(d)) return; for (const f of fs.readdirSync(d)) { const c = path.join(d, f); if (fs.statSync(c).isDirectory()) andar(c); else if (ehHtml(f)) lista.push(path.relative(SALVOS, c).split(path.sep).join('/')) } }
  andar(base)
  return lista
}

// Remove o que a própria extensão deixou na página quando ela foi salva (botões, marcas), antes de a extensão
// rodar de novo; senão o teste veria os botões da versão antiga.
const LIMPAR_SOBRAS = `document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-extensao-ifto], [id^="extensao-ifto"], [class*="extensao-ifto"]').forEach(e => e.remove())
  document.querySelectorAll('*').forEach(e => { for (const a of [...e.attributes]) if (a.name.startsWith('data-extensao-ifto')) e.removeAttribute(a.name) })
}, { capture: true, once: true })`

async function abrirNavegador () {
  const pastaExtensao = path.join(raiz, 'web-ext-artifacts', 'teste-navegador', 'extensao')
  montarPasta(pastaExtensao)
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'extensao-ifto-perfil-'))
  const contexto = await chromium.launchPersistentContext(perfil, {
    channel: 'chromium',
    headless: true,
    viewport: { width: 1400, height: 900 },
    args: [`--disable-extensions-except=${pastaExtensao}`, `--load-extension=${pastaExtensao}`]
  })
  const r = { contexto, pedidos: [], bloqueados: [], consola: [], soltos: new Map() }
  await contexto.addInitScript(LIMPAR_SOBRAS)
  await contexto.route('**/*', rota => responder(rota, r))
  let [fundo] = contexto.serviceWorkers()
  if (!fundo) fundo = await contexto.waitForEvent('serviceworker')
  r.fundo = fundo
  r.extensaoId = new URL(fundo.url()).host
  r.fechar = async () => { await contexto.close(); fs.rmSync(perfil, { recursive: true, force: true }) }
  return r
}

async function responder (rota, r) {
  const pedido = rota.request()
  const url = new URL(pedido.url())
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return rota.continue()
  if (url.host !== 'sei.ifto.edu.br') { r.bloqueados.push(pedido.url()); return rota.abort() }
  if (url.pathname.startsWith('/__salvo/')) {
    const rel = decodeURIComponent(url.pathname.slice('/__salvo/'.length))
    const arq = path.join(SALVOS, rel)
    if (!fs.existsSync(arq)) return rota.fulfill({ status: 404, body: '' })
    return rota.fulfill({ status: 200, contentType: TIPOS[path.extname(arq).toLowerCase()] || 'application/octet-stream', body: fs.readFileSync(arq) })
  }
  let rel = url.searchParams.get('salvo')
  const acao = url.searchParams.get('acao')
  if (!rel && acao && pedido.method() === 'GET' && pedido.isNavigationRequest() && r.soltos.get(acao)?.length) rel = r.soltos.get(acao)[0]
  if (rel) {
    const usados = new Set()
    const texto = reescrever(fs.readFileSync(path.join(SALVOS, rel), 'latin1'), rel, usados)
    return rota.fulfill({ status: 200, contentType: 'text/html', body: Buffer.from(texto, 'latin1') })
  }
  // Pedido ao SEI de verdade (gravar, abrir outra tela, AJAX): anotado e respondido vazio.
  r.pedidos.push({ metodo: pedido.method(), acao, url: pedido.url(), dados: pedido.postData() })
  return rota.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><html><body></body></html>' })
}

// Abre uma página salva do SEI como se fosse o endereço "acao" do SEI. Quadros com nome são trocados;
// os soltos são guardados para quando a página os pedir pelo endereço original.
async function abrirSei (r, rel, { acao = 'procedimento_trabalhar' } = {}) {
  r.soltos.clear()
  const html = fs.readFileSync(path.join(SALVOS, rel), 'latin1')
  const citados = new Set()
  reescrever(html, rel, citados)
  for (const q of quadrosSoltos(rel)) {
    if (citados.has(q)) continue
    const a = acaoDoArquivo(fs.readFileSync(path.join(SALVOS, q), 'latin1'))
    if (!r.soltos.has(a)) r.soltos.set(a, [])
    r.soltos.get(a).push(q)
  }
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  await pagina.goto(enderecoQuadro(rel, acao, html), { waitUntil: 'load' })
  return pagina
}

// Procura um seletor em todos os quadros (a árvore e o documento do SEI ficam em iframes).
async function esperarEmQuadro (pagina, seletor, tempo = 8000) {
  const fim = Date.now() + tempo
  while (Date.now() < fim) {
    for (const q of pagina.frames()) {
      const el = await q.$(seletor).catch(() => null)
      if (el) return { quadro: q, el }
    }
    await pagina.waitForTimeout(200)
  }
  return null
}

// Janelas e botões da extensão em todos os quadros: tipo (data-extensao-ifto) e texto (também dentro do shadow DOM).
async function itensDaExtensao (pagina) {
  const lista = []
  for (const q of pagina.frames()) {
    const itens = await q.$$eval('[data-extensao-ifto]', es => es.map(e => ({ tipo: e.dataset.extensaoIfto, texto: (function ler (n) { return n.nodeType === 3 ? n.data : n.nodeName === 'STYLE' ? '' : [...(n.shadowRoot || n).childNodes].map(ler).join(' ') })(e).replace(/\\s+/g, ' ').trim() }))).catch(() => [])
    for (const i of itens) lista.push({ ...i, quadro: new URL(q.url()).searchParams.get('acao') })
  }
  return lista
}

module.exports = { abrirNavegador, abrirSei, esperarEmQuadro, itensDaExtensao, existe, faltam, SALVOS }
