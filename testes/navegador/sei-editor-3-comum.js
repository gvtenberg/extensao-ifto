// Peças comuns de sei-editor-3 e sei-editor-3a. Não é teste.
// O editor salvo (CKEditor 5) roda de verdade: o carregador do SEI pede os arquivos do editor pelos endereços
// /infra_js/editor/…, servidos aqui da pasta _files da página salva.
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { SALVOS, SEI, comConsola, esperar } = require('./ajudantes.js')

const UNIDADE = '110001'

// Abre o editor salvo. Sem os <script> salvos (o carregador do SEI os põe de novo: em dobro o CKEditor quebra).
// trocar: [[texto, novo]] no HTML salvo (ex.: a data do documento). A unidade aberta é a CGOC (Campus Palmas).
async function abrirEditor (r, rel, { trocar = [] } = {}) {
  const pasta = rel.replace(/\.html?$/i, '_files')
  const arquivos = fs.readdirSync(path.join(SALVOS, pasta))
  await r.contexto.route(u => /^\/(infra_js|infra_css)\/editor\/|\/editor\/ck5\/dist\//.test(u.pathname), rota => {
    const nome = path.basename(new URL(rota.request().url()).pathname)
    // Chrome salva "ckeditor5.umd_XB2z.js"; Firefox, "ckeditor5.umd.js.download" ou o nome igual.
    const achado = arquivos.find(f => f === nome || f === nome + '.download' || f.startsWith(nome.replace(/\.(js|css)$/, '') + '_'))
    if (!achado) return rota.fulfill({ status: 404, body: '' })
    return rota.fulfill({ status: 200, contentType: nome.endsWith('.css') ? 'text/css' : 'text/javascript', body: fs.readFileSync(path.join(SALVOS, pasta, achado)) })
  })
  await r.contexto.route(u => u.searchParams.get('acao') === 'editor_montar', rota => {
    let html = fs.readFileSync(path.join(SALVOS, rel), 'latin1')
    html = html.replace(/<script[^>]*src="[^"]*_files\/[^"]*"[^>]*>\s*<\/script>/g, '')
    html = html.replace(/(src|href)="([^"]*_files\/[^"]*)"/g, (t, a, v) => `${a}="/__salvo/${path.posix.dirname(rel)}/${v.split('/').map(encodeURIComponent).join('/')}"`)
    for (const [de, para] of trocar) html = html.split(de).join(para)
    return rota.fulfill({ status: 200, contentType: 'text/html', body: Buffer.from(html, 'latin1') })
  })
  await r.fundo.evaluate(u => chrome.storage.local.set({ unidadesSei: { [u]: 'CGOC/GAC/DAP/PAL/REI/IFTO' } }), UNIDADE) // eslint-disable-line no-undef
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  const id = (rel.match(/(\d{7})/) || [])[1] || '1'
  await pagina.goto(`${SEI}/sei/controlador.php?acao=editor_montar&id_documento=${id}&infra_unidade_atual=${UNIDADE}`, { waitUntil: 'load' })
  return pagina
}

// Avisos da janela do editor: nome, texto, botão principal e se a explicação está à vista.
const lerAvisos = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="avisos"]')
  if (!h) return []
  return [...h.shadowRoot.querySelectorAll('.aviso-item')].map(i => ({
    nome: i.dataset.nome,
    texto: i.querySelector('.corpo').textContent,
    botao: (i.querySelector('.principal') || {}).textContent,
    cinza: Boolean(i.querySelector('.principal.neutro')),
    estado: (i.querySelector('.estado') || {}).textContent,
    fraseVisivel: i.querySelector('.estado') ? i.querySelector('.estado').checkVisibility() : null,
    resolvido: Boolean(i.dataset.resolvido),
    // v0.56.4: a frase "✓ …" (.estado) fica sempre à vista; a explicação é o primeiro outro parágrafo.
    explicacao: i.querySelector('.corpo p:not(.estado)') ? i.querySelector('.corpo p:not(.estado)').checkVisibility() : null
  }))
})
const esperarAviso = async (pagina, nome, vezes = 120) => {
  let avisos = []
  await esperar(pagina, async () => (avisos = await lerAvisos(pagina)).some(a => a.nome === nome), vezes)
  return avisos
}
const clicarNoAviso = (pagina, nome, seletor = '.principal') => pagina.evaluate(({ nome, seletor }) => {
  const h = document.querySelector('[data-extensao-ifto="avisos"]')
  h.shadowRoot.querySelector(`.aviso-item[data-nome="${nome}"] ${seletor}`).click()
}, { nome, seletor })

const MINUTA_EDITAL = 'paginas-sei/SEI_IFTO - 3384558 - Minuta de Edital.html'
// Cabeçalho do editor: linhas (parágrafos IFTO_Cabeçalho…), quantas em branco e se o brasão (imagem) está lá.
const lerCabecalho = pagina => pagina.evaluate(() => {
  const secao = [...document.querySelectorAll('.ck-editor__editable')].find(e => e.getAttribute('aria-label') === 'Cabeçalho')
  const linhas = [...secao.querySelectorAll('p')].filter(p => /Cabe/.test(p.className))
  const vazio = html => !/<img/i.test(html) && !html.replace(/<[^>]*>|&nbsp;|[\s\u00a0\u200b\u2060]/g, '')
  // Linha em branco: parágrafo vazio ou pedaço vazio antes/entre <br> ("<br>Secretaria…" nesta Minuta).
  const vazias = linhas.reduce((n, p) => n + (vazio(p.innerHTML) ? 1 : p.innerHTML.split(/<br[^>]*>/i).filter(vazio).length), 0)
  return { brasao: Boolean(secao.querySelector('img')), vazias }
})

// Abre a Minuta e espera a remoção automática; devolve quantas linhas saíram.
async function abrirComVazias (r) {
  const pagina = await abrirEditor(r, MINUTA_EDITAL)
  const avisos = await esperarAviso(pagina, 'cabecalho-vazias')
  const aviso = avisos.find(a => a.nome === 'cabecalho-vazias')
  assert.ok(aviso && aviso.botao === 'Desfazer' && aviso.cinza, comConsola(r, avisos.map(a => a.botao)))
  // Esta Minuta salva tem 2 linhas em branco no cabeçalho (o teste manual põe 1).
  const tiradas = Number((r.consola.join(' ').match(/linhas em branco tiradas do cabeçalho: (\d+)/) || [])[1])
  assert.ok(tiradas >= 1, comConsola(r, tiradas))
  return { pagina, tiradas }
}

// ---------- v0.56.4 (spec desfazer-refazer-correcao-automatica, etapa 1): Desfazer e Refazer das 2 correções automáticas ----------
// Os títulos "Tx…" ganham o número de cartão (Tnnn) na hora do merge.
const temEspaco = pagina => pagina.evaluate(() => { const e = window.infraEditor.editor; return e.model.document.getRootNames().some(n => e.getData({ rootName: n }).includes('extensao-ifto: espacamento')) })
const esperarEstado = async (pagina, nome, frase, vezes = 100) => {
  let achado = null
  await esperar(pagina, async () => (achado = (await lerAvisos(pagina)).find(a => a.nome === nome && a.estado === frase)), vezes)
  return achado
}
const ESPACO = { feito: '✓ Espaço entre seções ajustado.', desfeito: 'Espaço entre seções desfeito.' }

module.exports = { abrirEditor, lerAvisos, esperarAviso, clicarNoAviso, MINUTA_EDITAL, lerCabecalho, abrirComVazias, temEspaco, esperarEstado, ESPACO }
