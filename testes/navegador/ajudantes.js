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
  // Pedidos do fundo da extensão (service worker) também passam pela rota do teste; e, se algo escapar,
  // o próprio Chromium não acha nenhum endereço (host-resolver-rules): nada chega aos sites reais.
  process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1'
  // Uma cópia por processo: arquivos de teste rodando ao mesmo tempo não apagam a cópia um do outro.
  const pastaExtensao = path.join(raiz, 'web-ext-artifacts', 'teste-navegador', 'extensao-' + process.pid)
  montarPasta(pastaExtensao)
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'extensao-ifto-perfil-'))
  const contexto = await chromium.launchPersistentContext(perfil, {
    channel: 'chromium',
    headless: true,
    viewport: { width: 1400, height: 900 },
    args: [`--disable-extensions-except=${pastaExtensao}`, `--load-extension=${pastaExtensao}`, '--host-resolver-rules=MAP * ~NOTFOUND']
  })
  const r = { contexto, pedidos: [], bloqueados: [], consola: [], soltos: new Map(), arquivos: new Map() }
  await contexto.addInitScript(LIMPAR_SOBRAS)
  await contexto.route('**/*', rota => responder(rota, r))
  let [fundo] = contexto.serviceWorkers()
  if (!fundo) fundo = await contexto.waitForEvent('serviceworker')
  r.fundo = fundo
  r.extensaoId = new URL(fundo.url()).host
  // Ao instalar, o fundo grava as configurações padrão; esperar isso, senão ele apaga o que o teste mudou.
  for (let i = 0; i < 50 && !(await fundo.evaluate(async () => Boolean((await chrome.storage.local.get('configuracoes')).configuracoes))); i++) await new Promise(res => setTimeout(res, 100))
  await new Promise(res => setTimeout(res, 300))
  r.fechar = async () => { await contexto.close(); for (const p of [perfil, pastaExtensao]) fs.rmSync(p, { recursive: true, force: true }) }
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
  // Arquivo de um documento da árvore (PDF da nota etc.), pelo id do documento ou do anexo.
  const arquivo = r.arquivos.get(url.searchParams.get('id_anexo')) || r.arquivos.get(url.searchParams.get('id_documento'))
  if (arquivo && /download_anexo|documento_visualizar/.test(url.searchParams.get('acao') || '')) {
    r.pedidos.push({ metodo: pedido.method(), acao: url.searchParams.get('acao'), url: pedido.url(), arquivo })
    const corpo = fs.readFileSync(path.join(SALVOS, arquivo))
    // Documento HTML salvo (ateste etc.): o SEI responde com o charset da própria página (windows-1252 no IFTO).
    const tipo = ehHtml(arquivo) ? 'text/html; charset=' + ((corpo.toString('latin1', 0, 2000).match(/charset=["']?([\w-]+)/i) || [])[1] || 'windows-1252') : TIPOS[path.extname(arquivo).toLowerCase()] || 'application/octet-stream'
    return rota.fulfill({ status: 200, contentType: tipo, body: corpo })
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
// arquivos: { 'nome na árvore': 'notas-fiscais/x.pdf' }: o PDF (ou a página HTML salva, como o ateste) que o SEI
// devolveria para esse documento.
function idsNaArvore (rel, nome) {
  for (const q of [rel, ...quadrosSoltos(rel)]) {
    const html = fs.readFileSync(path.join(SALVOS, q), 'latin1')
    for (const m of html.matchAll(/Nos\[(\d+)\]\s*=\s*new infraArvoreNo\(([^;]*)\);/g)) {
      if (!m[2].includes(nome)) continue
      const ids = [(m[2].match(/"DOCUMENTO"\s*,\s*"(\d+)"/) || [])[1]]
      const src = html.match(new RegExp(`Nos\\[${m[1]}\\]\\.src\\s*=\\s*'[^']*id_anexo=(\\d+)`))
      if (src) ids.push(src[1])
      return ids.filter(Boolean)
    }
  }
  throw new Error('documento não encontrado na árvore salva: ' + nome)
}

async function abrirSei (r, rel, { acao = 'procedimento_trabalhar', arquivos = {} } = {}) {
  r.soltos.clear()
  r.arquivos.clear()
  for (const [nome, arq] of Object.entries(arquivos)) for (const id of idsNaArvore(rel, nome)) r.arquivos.set(id, arq)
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

// Botões visíveis da barra da extensão (no alto à direita da página principal).
async function botoesDaBarra (pagina) {
  return pagina.evaluate(() => {
    const barra = document.querySelector('[data-extensao-ifto="barra"]')
    if (!barra || !barra.shadowRoot) return []
    return [...barra.shadowRoot.querySelectorAll('.botoes button')].filter(b => b.checkVisibility()).map(b => b.textContent.replace(/\s+/g, ' ').trim())
  })
}

// Muda configurações da extensão (storage.local "configuracoes") antes de abrir a página.
async function configurar (r, valores) {
  await r.fundo.evaluate(async v => {
    const { configuracoes = {} } = await chrome.storage.local.get('configuracoes')
    await chrome.storage.local.set({ configuracoes: { ...configuracoes, ...v } })
  }, valores)
}

module.exports = { botoesDaBarra, configurar, abrirNavegador, abrirSei, esperarEmQuadro, itensDaExtensao, existe, faltam, SALVOS }
