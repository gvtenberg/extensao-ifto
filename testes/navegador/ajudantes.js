// Spec testes-no-navegador: abre as páginas salvas de ferramentas-de-teste/ num Chromium escondido, com a
// extensão (pasta do Chrome, scripts/empacotar-chrome.js), como se fossem os sites reais. Nenhum pedido sai do
// navegador: endereços sem página salva são bloqueados e anotados; o que a extensão gravaria é pego e anotado.
// Ajudantes: abrirNavegador/abrirSei/configurar, copiarProcesso, esperarJanela (por título ou condição), naJanela,
// fingirPermissao, liberarPermissoesOpcionais (permissões opcionais já na cópia da extensão), menuDoCnpj, copiado.
// Janelas e barra da extensão (clicarNaBarra, esperarBotao, esperarJanelaComTexto, clicarNaJanelaComTexto, marcarCaixas,
// janelasDosSites): ajudantes-janelas.js. Antes de copiar uma função para um teste novo, procure aqui.
/* global ExtensaoIFTO, levarParaOSei, DataTransfer, File, DragEvent, KeyboardEvent, Event, chrome, navigator */
const fs = require('fs')
const os = require('os')
const path = require('path')
const { isUtf8 } = require('buffer')
const { chromium } = require('playwright')
const empacotar = require('../../scripts/empacotar-chrome.js')
const { medirPaginas, cronometrar, anotarPausa, TROCA_DA_PAUSA } = require('./medir.js')
const { trocarNaCopia, quebrar } = require('./copia-da-extensao.js')
const { PAUSAS } = require('./pausas.js')
const { marcarCopia, anotarUso, anotarUsoDoFundo } = require('./uso.js')
const { guardarParaFalha } = require('./falhas.js')
const { anotarCopia, nomeDaCopia, gravarCopia, apagarCopia } = require('./copias.js')
const { pastaDaExtensao, prefixoDoPerfil, apagar } = require('../../scripts/limpeza-dos-testes.js')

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

// pausasReais: a extensão espera o tempo de verdade (testes/navegador/pausas.js diz quando é preciso).
async function abrirNavegador ({ pausasReais = Boolean(process.env.PAUSAS_REAIS) } = {}) {
  // Pedidos do fundo da extensão (service worker) também passam pela rota do teste; e, se algo escapar,
  // o próprio Chromium não acha nenhum endereço (host-resolver-rules): nada chega aos sites reais.
  process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1'
  // Uma cópia por processo: arquivos de teste rodando ao mesmo tempo não apagam a cópia um do outro.
  const pastaExtensao = pastaDaExtensao(process.pid)
  empacotar.montarPasta(pastaExtensao)
  if (process.env.MEDIR_PAUSAS) trocarNaCopia(pastaExtensao, ...TROCA_DA_PAUSA)
  if (!pausasReais) for (const pausa of PAUSAS) trocarNaCopia(pastaExtensao, ...pausa)
  quebrar(pastaExtensao)
  marcarCopia(pastaExtensao)
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), prefixoDoPerfil(process.pid)))
  let contexto
  // Apaga as pastas mesmo quando abrir ou fechar falha.
  const fechar = async () => { try { if (contexto) await cronometrar('fechar navegador', '-', () => contexto.close()) } finally { for (const p of [perfil, pastaExtensao]) apagar(p) } }
  try {
    return await cronometrar('abrir navegador', '-', async () => {
      contexto = await abrirContexto(perfil, pastaExtensao)
      medirPaginas(contexto.pages()[0])
      return prepararNavegador(contexto, fechar)
    })
  } catch (erro) { await fechar().catch(() => {}); throw erro }
}

const abrirContexto = (perfil, pastaExtensao) => chromium.launchPersistentContext(perfil, {
  channel: 'chromium',
  headless: true,
  viewport: { width: 1400, height: 900 },
  args: [`--disable-extensions-except=${pastaExtensao}`, `--load-extension=${pastaExtensao}`, '--host-resolver-rules=MAP * ~NOTFOUND']
})

async function prepararNavegador (contexto, fechar) {
  const r = { contexto, pedidos: [], bloqueados: [], consola: [], linhas: [], soltos: new Map(), arquivos: new Map() }
  r.fechar = async () => { await guardarParaFalha(r, itensDaExtensao).catch(() => {}); await fechar() }
  // r.linhas: tudo o que as páginas e o fundo escrevem no console (r.consola: só as linhas da extensão nas páginas do SEI).
  contexto.on('console', m => { if (!anotarPausa(m.text()) && !anotarUso(m.text())) r.linhas.push(m.text()) })
  await contexto.addInitScript(LIMPAR_SOBRAS)
  await contexto.route('**/*', rota => responder(rota, r))
  let [fundo] = contexto.serviceWorkers()
  if (!fundo) fundo = await contexto.waitForEvent('serviceworker')
  r.fundo = fundo
  r.extensaoId = new URL(fundo.url()).host
  // Ao instalar, o fundo grava as configurações padrão, e "documentosCnpj" é a última delas (fundo/fundo.js): esperar por ela,
  // senão o fundo apaga o que o teste mudou.
  const instalou = () => fundo.evaluate(async () => Boolean(((await chrome.storage.local.get('configuracoes')).configuracoes || {}).documentosCnpj))
  if (!await ate(instalou, 20000)) throw new Error('a extensão não terminou de gravar as configurações da instalação')
  await anotarUsoDoFundo(fundo)
  await abasNascemEmBranco(r)
  // v0.54.0 (spec nota-imagem): os testes não abrem o Portal da NF-e (site de fora, com desafio); quem testa a conferência liga a opção. // v0.54.5: o OCR (lento) também fica desligado; quem testa o OCR liga a opção
  await fundo.evaluate(async () => { const { configuracoes = {} } = await chrome.storage.local.get('configuracoes'); await chrome.storage.local.set({ configuracoes: { ...configuracoes, debug: true, conferirNotaSite: 'desligada', lerNotaImagem: 'desligada', cargosPorUnidade: [{ unidade: 'PAL/REI/IFTO', nome: 'Maria Exemplo Souza', cargo: 'Diretora-Geral do Campus Palmas' }] } }) })
  // v0.64.0 (D6): antes do Instrumento de Cobrança o site oficial é consultado mesmo com a opção desligada. Nos testes, com
  // ela desligada o site "responde" sem nada de diferente; quem testa a conferência liga a opção e usa o caminho de verdade.
  await fundo.evaluate(() => {
    const deVerdade = globalThis.conferirNoPortalNaAba
    globalThis.conferirNoPortalNaAba = async (...pedido) => (await chrome.storage.local.get('configuracoes')).configuracoes.conferirNotaSite !== 'desligada'
      ? deVerdade(...pedido)
      : { portal: { origem: 'portal', cartas: [] } }
  })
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
    // Página salva pelo navegador pode estar em UTF-8 mesmo dizendo iso-8859-1 no meta (o ateste da HM): vale o que os bytes são.
    const emUtf8 = () => { try { new TextDecoder('utf-8', { fatal: true }).decode(corpo); return /[\u0080-\uffff]/.test(corpo.toString('utf8')) } catch (e) { return false } }
    const tipo = ehHtml(arquivo) ? 'text/html; charset=' + (emUtf8() ? 'utf-8' : (corpo.toString('latin1', 0, 2000).match(/charset=["']?([\w-]+)/i) || [])[1] || 'windows-1252') : TIPOS[path.extname(arquivo).toLowerCase()] || 'application/octet-stream'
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
  // A cópia "-aberto" (processoAberto) usa os quadros da pasta _files do processo original.
  for (const q of [rel, ...quadrosSoltos(rel.replace(/-aberto(\.html?)$/i, '$1'))]) {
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

// v0.49.0 (spec ateste-nao-confiavel): cópia de um processo salvo com nomes da árvore trocados, para pôr documentos que a
// página salva não tem (ex.: uma nota de empenho). Copia só os .html (a página e os quadros), edita o quadro da árvore
// (o que tem "infraArvoreNo") e devolve { rel, apagar }; apagar() remove a cópia. trocas: [[expressão, texto novo], …].
function copiarProcesso (rel, sufixo, trocas) {
  const base = rel.replace(/\.html?$/i, '')
  const novo = nomeDaCopia(`${base}-${sufixo}.html`).slice(0, -5)
  const principal = fs.readFileSync(path.join(SALVOS, rel), 'latin1')
  // O nome da pasta _files pode estar codificado no HTML (%20 no lugar de espaço): troca as três formas.
  const nomeBase = path.basename(base)
  const nomeNovo = path.basename(novo)
  const comPasta = [x => x, encodeURI, encodeURIComponent].reduce((texto, cod) => texto.split(cod(nomeBase) + '_files').join(cod(nomeNovo) + '_files'), principal)
  anotarCopia(novo + '_files')
  gravarCopia(novo + '.html', comPasta, 'latin1')
  const copiar = (de, para) => {
    for (const item of fs.readdirSync(de, { withFileTypes: true })) {
      if (item.isDirectory()) { fs.mkdirSync(path.join(para, item.name), { recursive: true }); copiar(path.join(de, item.name), path.join(para, item.name)) } else if (/\.html?$/i.test(item.name)) fs.copyFileSync(path.join(de, item.name), path.join(para, item.name))
    }
  }
  fs.mkdirSync(path.join(SALVOS, novo + '_files'), { recursive: true })
  copiar(path.join(SALVOS, base + '_files'), path.join(SALVOS, novo + '_files'))
  let mudou = false
  for (const q of quadrosSoltos(novo + '.html')) {
    const arquivo = path.join(SALVOS, q)
    const html = fs.readFileSync(arquivo, 'latin1')
    if (!/infraArvoreNo/.test(html)) continue
    const editado = trocas.reduce((texto, [de, para]) => texto.replace(de, para), html)
    if (editado !== html) { fs.writeFileSync(arquivo, editado, 'latin1'); mudou = true }
  }
  const apagar = () => apagarCopia(novo + '.html', novo + '_files')
  if (!mudou) { apagar(); throw new Error('copiarProcesso: nenhuma troca valeu na árvore salva') }
  return { rel: novo + '.html', apagar }
}

// Páginas de processo salvas de novo (06/12/2026) vêm "fechadas" (sem "Incluir Documento"): a extensão não mostra o botão do CNPJ.
// Devolve o caminho de uma cópia da página principal que usa os quadros antigos (abertos), que continuam na pasta _files.
// Sem quadro antigo, devolve o caminho original.
function processoAberto (rel) {
  const base = rel.replace(/\.html?$/i, '')
  const pasta = path.join(SALVOS, base + '_files')
  if (!fs.existsSync(path.join(SALVOS, rel)) || !fs.existsSync(pasta)) return rel
  const aberto = fs.readdirSync(pasta).map(f => f.match(/^controlador_002_(.+)\.html$/)).find(m => m && /Incluir Documento/.test(fs.readFileSync(path.join(pasta, m[0]), 'latin1')))
  if (!aberto || !fs.existsSync(path.join(pasta, `controlador_${aberto[1]}.html`))) return rel
  let html = fs.readFileSync(path.join(SALVOS, rel), 'latin1')
  const nomePasta = path.basename(base) + '_files'
  html = html.replace(/(controlador_002_)[A-Za-z0-9]+(\.html)/, `$1${aberto[1]}$2`)
    .replace(/(id="ifrArvore"[^>]*?\ssrc=")[^"]*(")/, (t, a, b) => `${a}${encodeURI(nomePasta)}/controlador_${aberto[1]}.html${b}`)
  const novoRel = `${base}-aberto.html`
  fs.renameSync(path.join(SALVOS, gravarCopia(`${novoRel}.${process.pid}.tmp`, html, 'latin1')), path.join(SALVOS, novoRel))
  return novoRel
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

// Abre um processo e espera a tela parar: ao abrir, o SEI carrega a área da direita duas vezes e termina no documento
// (arvore_processar_html). Medido em 26/12/2026: até 0,3 s depois do "load". Não serve para telas sem a árvore.
async function abrirSeiPronto (r, rel, opcoes) {
  let voltas = 0
  let parou = false
  r.contexto.once('page', nova => nova.on('framenavigated', quadro => {
    if (quadro.name() === 'ifrConteudoVisualizacao') { voltas++; parou = false }
    if (quadro.name() === 'ifrVisualizacao') parou = voltas >= 2 && /acao=arvore_processar_html/.test(quadro.url())
  }))
  const pagina = await abrirSei(r, rel, opcoes)
  const pronta = async () => parou &&
    await pagina.evaluate(() => Boolean(document.querySelector('[data-extensao-ifto="barra"]'))) &&
    await pagina.frame('ifrVisualizacao').evaluate(() => document.readyState === 'complete').catch(() => false)
  if (!await ate(pronta, 20000)) throw new Error('o processo não terminou de abrir: ' + voltas + ' carga(s) da área da direita. ' + comConsola(r, rel))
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
// "tudo": também os botões da barra recolhida (ela se recolhe sozinha enquanto há janela da extensão aberta, v0.55.5).
async function botoesDaBarra (pagina, { tudo = false } = {}) {
  return pagina.evaluate(tudo => {
    const barra = document.querySelector('[data-extensao-ifto="barra"]')
    if (!barra || !barra.shadowRoot) return []
    return [...barra.shadowRoot.querySelectorAll('.botoes button')].filter(b => tudo || b.checkVisibility()).map(b => b.textContent.replace(/\s+/g, ' ').trim())
  }, tudo)
}

// Muda configurações da extensão (storage.local "configuracoes") antes de abrir a página.
async function configurar (r, valores) {
  await r.fundo.evaluate(async v => {
    const { configuracoes = {} } = await chrome.storage.local.get('configuracoes')
    await chrome.storage.local.set({ configuracoes: { ...configuracoes, ...v } })
  }, valores)
}

// v0.64.0: apaga as leituras guardadas. Para o teste que troca o conteúdo de um documento e mantém o número SEI.
const esquecerLeituras = r => r.fundo.evaluate(() => chrome.storage.local.remove('leituras'))

// ---------- Peças comuns dos arquivos de teste (etapa 3: estavam copiadas em vários arquivos) ----------

const hoje = () => { const d = new Date(); const dois = n => String(n).padStart(2, '0'); return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}` }
// Data de hoje por extenso, como a extensão escreve: "1º de janeiro de 2027", "05 de dezembro de 2026"; dia: outro dia escrito, se dado.
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const porExtenso = (dia = hoje().slice(0, 2).replace(/^01$/, '1º')) => { const [, mes, ano] = hoje().split('/'); return `${dia} de ${MESES[mes - 1]} de ${ano}` }
// Mensagem de erro com as linhas "Extensão IFTO:" do console.
const comConsola = (r, x) => JSON.stringify(x) + ' Console: ' + r.consola.join(' | ')
// Espera uma condição (até vezes × 150 ms).
const esperar = async (pagina, condicao, vezes = 60) => { for (let i = 0; i < vezes && !(await condicao()); i++) await pagina.waitForTimeout(150) }
// Espera uma condição por até "tempo" ms, sem página (ex.: o SEI anima o fechamento do menu).
async function ate (condicao, tempo = 1500) {
  const fim = Date.now() + tempo
  while (Date.now() < fim) { if (await condicao()) return true; await new Promise(resolve => setTimeout(resolve, 50)) }
  return false
}
// Página salva como texto latin1 (só trechos ASCII mudam); textoSalvo lê UTF-8 quando a página é UTF-8 ("±", "¥" das listas).
const lerSalvo = rel => fs.readFileSync(path.join(SALVOS, rel), 'latin1')
const textoSalvo = rel => { const b = fs.readFileSync(path.join(SALVOS, rel)); const u = b.toString('utf8'); return u.includes('�') ? b.toString('latin1') : u }
// Resposta HTML do SEI falso. Páginas salvas pelo Firefox vêm em UTF-8 (o meta diz ISO-8859-1): o charset segue os bytes.
const respostaHtml = texto => { const body = Buffer.from(texto, 'latin1'); return { status: 200, contentType: 'text/html; charset=' + (isUtf8(body) ? 'utf-8' : 'iso-8859-1'), body } }

// v0.60.5: lista de Instrumentos de Cobrança de um contrato, vazia (a extensão procura a nota nela antes de abrir o cadastro).
const LISTA_IC_VAZIA = '<!DOCTYPE html><html><body><table id="crudTable"><tbody><tr><td class="dataTables_empty">Nenhum registro encontrado</td></tr></tbody></table></body></html>'

// Abre uma página salva num endereço qualquer do SEI (a tela de entrada é login.php, não controlador.php).
async function abrirEndereco (r, rel, endereco) {
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  await pagina.goto(`${SEI}${endereco}&salvo=${encodeURIComponent(rel)}`, { waitUntil: 'load' })
  return pagina
}

// Responde no lugar do SEI os pedidos de uma "acao" (rotas novas valem antes das deste arquivo); anota em r.pedidos.
async function responderAcao (r, acao, responder) {
  await r.contexto.route(url => new URL(url).searchParams.get('acao') === acao, async rota => {
    const pedido = rota.request()
    r.pedidos.push({ metodo: pedido.method(), acao, url: pedido.url(), dados: pedido.postData() })
    await rota.fulfill({ status: 200, contentType: 'text/html; charset=iso-8859-1', body: Buffer.from(await responder(pedido), 'latin1') })
  })
}

// O que o SEI devolve ao Salvar um documento que já existia: o link da árvore com ele.
const linkDoSalvo = pedido => `<a href="controlador.php?acao=procedimento_visualizar&id_procedimento=1&id_documento=${new URLSearchParams(pedido.postData()).get('hdnIdDocumento')}">ok</a>`

// SEI falso para incluir documentos (Incluir Documento, enviar o arquivo, Salvar): cada resposta é uma página salva.
// Grava cada Salvar em r.salvos e cada arquivo enviado em r.enviados; r.demora deixa o Salvar lento (dá tempo de "Parar").
const ESCOLHER = 'paginas-sei/SEI-gerar-documento.html' // Incluir Documento (lista de tipos)
const NOVO_EXTERNO = 'paginas-sei/SEI-registrar-documento-externo.html' // Incluir Documento › Externo (formulário novo)
const ALTERAR_EXTERNO = 'paginas-sei/pagina-consultar-alterar-documento-externo.html' // Alterar Documento Externo (Fatura com PDF)
async function seiFalso (r, { processo = 1 } = {}) {
  r.salvos = []
  r.enviados = []
  await r.contexto.route(u => /acao=(documento_escolher_tipo|documento_receber|documento_alterar_recebido|documento_upload_anexo)/.test(u.search) && !u.searchParams.get('salvo'), async rota => {
    const pedido = rota.request()
    const acao = new URL(pedido.url()).searchParams.get('acao')
    if (acao === 'documento_escolher_tipo') return rota.fulfill(respostaHtml(lerSalvo(pedido.method() === 'GET' ? ESCOLHER : NOVO_EXTERNO)))
    // Alterar Documento Externo do documento em branco: o formulário salvo da Fatura, sem a linha do PDF que ela tinha.
    if (acao === 'documento_alterar_recebido' && pedido.method() === 'GET') return rota.fulfill(respostaHtml(lerSalvo(ALTERAR_EXTERNO).replace(/(id="hdnAnexos"[^>]*value=")[^"]*/, '$1')))
    if (acao === 'documento_upload_anexo') {
      const nome = Buffer.from((pedido.postDataBuffer().toString('latin1').match(/filename="([^"]*)"/) || [])[1] || '', 'latin1').toString('utf8')
      r.enviados.push(nome)
      return rota.fulfill(respostaHtml(`up${r.enviados.length}.pdf#${nome}#application/pdf#2000#${hoje()} 10:00:00`))
    }
    const campos = new URLSearchParams(pedido.postData() || '')
    if (campos.get('hdnFlagDocumentoCadastro') === '2') {
      if (r.demora) await new Promise(resolve => setTimeout(resolve, r.demora))
      r.salvos.push(Object.fromEntries(campos))
      return rota.fulfill(respostaHtml(`<a href="controlador.php?acao=procedimento_visualizar&id_procedimento=${processo}&id_documento=${900000 + r.salvos.length}">ok</a>`))
    }
    // Troca de tipo: o SEI devolve o formulário com o tipo escolhido.
    return rota.fulfill(respostaHtml(lerSalvo(NOVO_EXTERNO).replace(/(id="hdnIdSerie"[^>]*value=")[^"]*/, '$1' + campos.get('selSerie'))))
  })
}

// Solta arquivos num quadro como se viessem do computador. arquivos: nomes ou { nome, tamanho }.
// Devolve o texto da área de soltar e se a extensão tomou o arquivo (dragover com preventDefault).
async function soltar (quadro, arquivos, { soltar = true } = {}) {
  const lista = arquivos.map(a => typeof a === 'string' ? { nome: a } : a)
  await quadro.evaluate(({ lista, soltar }) => {
    const dados = new DataTransfer()
    for (const a of lista) dados.items.add(new File([new Uint8Array(a.tamanho || 2000)], a.nome, { type: 'application/pdf' }))
    const alvo = document.body
    const passou = new DragEvent('dragover', { dataTransfer: dados, bubbles: true, cancelable: true })
    alvo.dispatchEvent(passou)
    window.soltura = { area: (document.querySelector('[data-extensao-ifto="soltar"]') || {}).textContent || '', tomou: passou.defaultPrevented }
    if (soltar) alvo.dispatchEvent(new DragEvent('drop', { dataTransfer: dados, bubbles: true, cancelable: true }))
  }, { lista, soltar })
  return quadro.evaluate(() => window.soltura)
}

// Documento aberto à direita (id_documento). Pelo texto do endereço: o nó de pasta aberta traz "&amp;" no link.
const documentoAberto = pagina => { try { return (/[?&;]id_documento=(\d+)/.exec(pagina.frame('ifrConteudoVisualizacao').url()) || [])[1] || null } catch (e) { return null } }

// Última janela da extensão (data-extensao-ifto="janela", shadow DOM): título, texto, botões visíveis e cartões
// (lista de arquivos arrastados: nome, tipo escolhido, grupos da lista de tipos, Nome na Árvore, aviso vermelho).
const lerJanela = pagina => pagina.evaluate(() => {
  const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
  if (!h) return null
  const raiz = h.shadowRoot
  return {
    titulo: h.dataset.titulo,
    texto: raiz.textContent,
    botoes: [...raiz.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => ({ texto: b.textContent.trim(), apagado: b.disabled })),
    cartoes: [...raiz.querySelectorAll('.cartao')].map(c => {
      const lista = c.querySelector('select')
      return {
        nome: c.querySelector('h2').textContent,
        texto: c.textContent,
        tipo: lista ? lista.value : null,
        grupos: lista ? [...lista.querySelectorAll('optgroup')].map(g => g.label + ': ' + [...g.children].slice(0, 6).map(o => o.value).join(', ')) : [],
        nomeArvore: (c.querySelector('input[type="text"]') || {}).value,
        vermelho: !!c.querySelector('.aviso.vermelho')
      }
    })
  }
})
// Espera a janela: pelo título (texto) ou por uma condição (função que recebe a janela lida).
const esperarJanela = async (pagina, quer, vezes = 40) => {
  const serve = typeof quer === 'function' ? quer : j => j.titulo === quer
  let j = null
  for (let i = 0; i < vezes && !(j && serve(j)); i++) { await pagina.waitForTimeout(150); j = await lerJanela(pagina) }
  return j
}
// Age na última janela: clicar (botão que começa com o texto), ou no cartão n: escolher o tipo / Enter no Nome na Árvore.
const naJanela = (pagina, acao) => pagina.evaluate(({ clicar, cartao, tipo, enter }) => {
  const raiz = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot
  if (clicar) return [...(cartao === undefined ? raiz : raiz.querySelectorAll('.cartao')[cartao]).querySelectorAll('button')].find(b => b.textContent.trim().startsWith(clicar)).click()
  const c = raiz.querySelectorAll('.cartao')[cartao]
  if (tipo) { const l = c.querySelector('select'); l.value = tipo; l.dispatchEvent(new Event('change')) }
  if (enter) c.querySelector('input[type="text"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
}, acao)

// O navegador do teste não tem a permissão opcional dos sites (o Chromium só dá com clique da pessoa): o fundo
// passa a dizer que tem. Os sites continuam bloqueados.
async function fingirPermissao (r) {
  await r.fundo.evaluate(() => { chrome.permissions.contains = async () => true })
}

// O Chromium do teste não dá as permissões opcionais (só com o clique da pessoa): a cópia da extensão deste processo já
// vem com elas. Chamar logo depois do require, antes de abrirNavegador. hosts: só esses endereços (sem isso, todas as opcionais).
function liberarPermissoesOpcionais (hosts) {
  const montarOriginal = empacotar.montarPasta
  empacotar.montarPasta = destino => {
    montarOriginal(destino)
    const arq = path.join(destino, 'manifest.json')
    const m = JSON.parse(fs.readFileSync(arq, 'utf8'))
    m.host_permissions = [...m.host_permissions, ...(hosts || m.optional_host_permissions || [])]
    if (!hosts) m.permissions = [...m.permissions, ...(m.optional_permissions || [])]
    fs.writeFileSync(arq, JSON.stringify(m))
  }
}

// v0.66.2: limite dos pedidos aos sites (ajudas.noLimite, 2 minutos) mais curto na cópia da extensão deste processo.
function encurtarLimiteDosSites (ms) {
  const montarOriginal = empacotar.montarPasta
  empacotar.montarPasta = destino => {
    montarOriginal(destino)
    trocarNaCopia(destino, 'comum/ajudas.js', 'LIMITE_DO_SITE_MS = 120000', 'LIMITE_DO_SITE_MS = ' + ms)
  }
}

// Menu do botão direito "Incluir documentos deste CNPJ": o fundo leva o CNPJ para a aba do SEI (textoDoDocumento: texto do quadro).
async function menuDoCnpj (r, texto, textoDoDocumento = '') {
  await r.fundo.evaluate(async ([texto, textoDoDocumento]) => {
    const achado = ExtensaoIFTO.sicaf.cnpjDaSelecao(texto)
    const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' })
    // eslint-disable-next-line no-undef
    await levarParaOSei({ tipo: 'sicafCnpj', cnpj: achado ? achado.cnpj : null, valido: Boolean(achado && achado.valido), texto, origem: 'menu', endereco: aba.url, textoDoDocumento }, aba)
  }, [texto, textoDoDocumento])
}

// Área de transferência do navegador de teste (ex.: a lista copiada para colar no WhatsApp).
async function copiado (r, pagina) {
  await r.contexto.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: SEI })
  return pagina.evaluate(() => navigator.clipboard.readText())
}

// "Copiar diagnóstico" da janela do ícone, como a pessoa faz. O Chromium não dá permissão de área de transferência a
// páginas da extensão: o texto copiado é anotado (v0.57.2: pela cópia direta, que ajudas.copiarTexto tenta primeiro, ou
// pela área de transferência). null se o botão não aparece.
async function copiarDiagnostico (r) {
  const pagina = await r.contexto.newPage()
  try {
    await pagina.addInitScript(() => {
      const setData = DataTransfer.prototype.setData
      DataTransfer.prototype.setData = function (tipo, texto) { window.copiadoPeloBotao = texto; return setData.call(this, tipo, texto) }
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async texto => { window.copiadoPeloBotao = texto } } })
    })
    await pagina.goto(`chrome-extension://${r.extensaoId}/janela/index.html`)
    await pagina.waitForTimeout(500)
    const botao = pagina.locator('#copiar-diagnostico')
    if (!(await botao.isVisible())) return null
    await botao.click()
    await pagina.waitForTimeout(400)
    return await pagina.evaluate(() => window.copiadoPeloBotao)
  } finally { await pagina.close() }
}
// Diagnóstico copiado até ter a linha pedida (as linhas chegam ao fundo aos poucos).
async function diagnosticoComLinha (r, padrao, vezes = 30) {
  let texto = ''
  for (let i = 0; i < vezes; i++) { texto = await copiarDiagnostico(r); if (texto && padrao.test(texto)) break; await new Promise(resolve => setTimeout(resolve, 300)) }
  return texto
}
// Sem senha nem CPF (000.000.000-00) nas linhas do diagnóstico.
const semDadosPessoais = texto => !/\d{3}\.\d{3}\.\d{3}-\d{2}|senha\s*[:=]\s*\S/i.test(texto)

// v0.56.4: aviso "Corrigir…" do editor do SEI, ciclo completo: Corrigir, Desfazer, Refazer. Devolve o texto das partes do editor
// (sem o data-c, que o editor numera de novo, e sem a classe que o editor põe sozinha em parágrafo vazio) e o aviso (frase, botão, cor) depois de cada passo.
async function cicloDeCorrigir (pagina, nome) {
  const sem = o => Object.fromEntries(Object.entries(o).map(([n, h]) => [n, h.replace(/ data-c="\d+"/g, '').replace(/ class="IFTO_Tabela_Texto_Justificado"/g, '')]))
  const partes = () => pagina.evaluate(() => { const e = window.infraEditor.editor; return Object.fromEntries(e.model.document.getRootNames().map(n => [n, e.getData({ rootName: n })])) })
  const aviso = () => pagina.evaluate(n => {
    const i = [...document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelectorAll('.aviso-item')].find(x => x.dataset.nome === n)
    const f = i && i.querySelector('.estado')
    return i && { botao: (i.querySelector('.principal') || {}).textContent, frase: f ? f.textContent : '', fraseVisivel: Boolean(f && f.checkVisibility()), cinza: Boolean(i.querySelector('.principal.neutro')), resolvido: Boolean(i.dataset.resolvido) }
  }, nome)
  const clicar = () => pagina.evaluate(n => [...document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelectorAll('.aviso-item')].find(x => x.dataset.nome === n).querySelector('.principal').click(), nome)
  const passo = async botao => {
    await clicar()
    let a = null
    await esperar(pagina, async () => (a = await aviso()) && a.botao === botao, 100)
    return { aviso: a, partes: sem(await partes()) }
  }
  const antes = { aviso: await aviso(), partes: sem(await partes()) }
  return { antes, feito: await passo('Desfazer'), desfeito: await passo('Refazer'), refeito: await passo('Desfazer') }
}

// O que todo aviso "Corrigir…" cumpre: corrigir muda o texto e vira "✓ …" com "Desfazer" cinza; Desfazer devolve o texto de antes
// e mostra "Refazer" verde; Refazer põe a correção de novo. Em todos os passos o aviso não conta no número do ícone.
// Primeiro ponto em que dois textos diferem, com um pedaço de cada um.
const diferenca = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return `em ${i}: [${a.slice(Math.max(0, i - 60), i + 120)}] contra [${b.slice(Math.max(0, i - 60), i + 120)}]` }
function exigirCiclo (c, dica) {
  const assert = require('node:assert/strict')
  const m = JSON.stringify(dica || '').slice(0, 800)
  // Só as partes que a correção mudou: as outras (o espaçamento automático, por exemplo) têm os seus próprios avisos.
  const partes = Object.keys(c.feito.partes).filter(n => c.feito.partes[n] !== c.antes.partes[n])
  const so = (passo, o) => JSON.stringify(partes.map(n => o[passo].partes[n]))
  assert.ok(partes.length, 'Corrigir não mudou o texto ' + m)
  assert.ok(/^✓ /.test(c.feito.aviso.frase) && c.feito.aviso.fraseVisivel && c.feito.aviso.cinza && c.feito.aviso.resolvido, 'depois de Corrigir: ' + JSON.stringify(c.feito.aviso) + m)
  assert.equal(so('desfeito', c), so('antes', c), 'Desfazer não devolveu o texto de antes ' + diferenca(so('antes', c), so('desfeito', c)))
  assert.ok(c.desfeito.aviso.frase && !c.desfeito.aviso.cinza && c.desfeito.aviso.resolvido, 'depois de Desfazer: ' + JSON.stringify(c.desfeito.aviso))
  assert.equal(so('refeito', c), so('feito', c), 'Refazer não pôs a correção de novo ' + diferenca(so('feito', c), so('refeito', c)))
  assert.ok(c.refeito.aviso.cinza && c.refeito.aviso.resolvido, 'depois de Refazer: ' + JSON.stringify(c.refeito.aviso))
}

const pedeListaDeIc = (pedido, url) => pedido.method() === 'GET' && /^\/meus-contratos\/\d+\/instrumento-cobranca$/.test(url.pathname)
// O site valida a chave (44 dígitos) e troca o campo pela resposta: aqui devolve o campo de novo, com a chave.
const validaChaveNfe = url => /\/validar\/chave-nfe\//.test(url.pathname)
const campoDaChaveNfe = url => `<label for="input_chave_nfe">Chave NFE</label><input name="chave_nfe" id="input_chave_nfe" value="${url.pathname.split('/').pop()}" maxlength="50">`

// O Playwright nem sempre segura o primeiro endereço de uma aba nova (nunca, se ela nasce atrás): a aba iria para a rede, que é
// bloqueada. Com isto ela nasce em branco e segue depois. Vale em todos os testes. A que a
// extensão já abre em branco só espera: sem isso a do TCU às vezes caía numa página de erro (T954, 26/12/2026).
async function abasNascemEmBranco (r) {
  await r.fundo.evaluate(() => {
    const criar = chrome.tabs.create.bind(chrome.tabs)
    chrome.tabs.create = async dados => {
      const aba = await criar({ ...dados, url: 'about:blank' })
      await new Promise(resolve => setTimeout(resolve, 300))
      if (dados.url && dados.url !== 'about:blank') await chrome.tabs.update(aba.id, { url: dados.url })
      return aba
    }
    // O mesmo na janela própria (editor do Compras IFTO, 26/12/2026: abria numa página de erro).
    const criarJanela = chrome.windows.create.bind(chrome.windows)
    chrome.windows.create = async dados => {
      const janela = await criarJanela({ ...dados, url: 'about:blank' })
      await new Promise(resolve => setTimeout(resolve, 300))
      if (dados.url) await chrome.tabs.update(janela.tabs[0].id, { url: dados.url })
      return janela
    }
  })
}

// v0.66.6: a próxima aba só nasce depois do clique da pessoa. clicar() roda com o pedido da aba já feito e a aba ainda por abrir.
async function clicarAntesDaAba (r, abrir, clicar) {
  await r.fundo.evaluate(() => {
    const criar = chrome.tabs.create
    globalThis.abaPedida = false
    const espera = new Promise(resolve => { globalThis.soltarAba = resolve })
    chrome.tabs.create = async dados => { globalThis.abaPedida = true; await espera; return criar(dados) }
  })
  await abrir()
  if (!await ate(() => r.fundo.evaluate(() => globalThis.abaPedida), 30000)) throw new Error(comConsola(r, 'a extensão não pediu a aba do site'))
  await clicar()
  // O clique chega ao fundo antes de a aba nascer.
  if (!await ate(() => r.linhas.some(linha => /site ainda abrindo/.test(linha)), 10000)) throw new Error(comConsola(r, 'a extensão não anotou o clique'))
  await r.fundo.evaluate(() => globalThis.soltarAba())
}

// A aba do Contratos.gov.br (bloqueado no teste) já pediu o endereço: a extensão conhece a aba.
async function contratosPedido (r) {
  if (!await ate(() => r.bloqueados.some(url => /^https:\/\/contratos\./.test(url)), 30000)) throw new Error('a aba do Contratos.gov.br não abriu. ' + comConsola(r, r.bloqueados.slice(-3)))
}

module.exports = { abrirSeiPronto, clicarAntesDaAba, contratosPedido, esquecerLeituras, reescrever,
  LISTA_IC_VAZIA,
  pedeListaDeIc,
  validaChaveNfe,
  campoDaChaveNfe,
  copiarDiagnostico,
  diagnosticoComLinha,
  semDadosPessoais,
  cicloDeCorrigir,
  exigirCiclo,
  copiarProcesso,
  processoAberto,
  botoesDaBarra,
  configurar,
  abrirNavegador,
  abrirSei,
  esperarEmQuadro,
  itensDaExtensao,
  existe,
  faltam,
  SALVOS,
  SEI,
  hoje,
  porExtenso,
  comConsola,
  esperar,
  ate,
  lerSalvo,
  textoSalvo,
  respostaHtml,
  abrirEndereco,
  responderAcao, linkDoSalvo,
  seiFalso,
  ESCOLHER,
  NOVO_EXTERNO,
  ALTERAR_EXTERNO,
  soltar,
  documentoAberto,
  lerJanela,
  esperarJanela,
  naJanela,
  fingirPermissao,
  liberarPermissoesOpcionais,
  encurtarLimiteDosSites,
  menuDoCnpj,
  copiado
}
