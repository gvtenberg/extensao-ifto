// Peças comuns de sei-editor-4 e sei-editor-4a. Não é teste.
/* global infraEditor */
const fs = require('fs')
const path = require('path')
const { SALVOS, SEI, esperar, hoje } = require('./ajudantes.js')
const { DESPACHO, rotasPostas, comTextoGuardado, avisos, usarNavegador: usarNo2 } = require('./sei-editor-2-comum.js')

const trocas = new Map() // [[texto, novo]] no HTML salvo, por página (a data de hoje, o timbre…)
async function abrirEditor (rel, idDocumento, { esperarAvisos = true, trocar = [] } = {}) {
  trocas.set(rel, trocar)
  if (!rotasPostas.has(rel)) {
    rotasPostas.add(rel)
    let pasta = path.join(SALVOS, rel.replace(/\.html?$/i, '_files'))
    // Página sem pasta própria: os arquivos do CKEditor são os mesmos (mesma versão do SEI).
    if (!fs.existsSync(pasta)) pasta = path.join(SALVOS, DESPACHO.replace(/\.html?$/i, '_files'))
    const lista = fs.readdirSync(pasta)
    await r.contexto.route(u => u.searchParams.get('salvo') === rel, rota => {
      let h = comTextoGuardado(fs.readFileSync(path.join(SALVOS, rel), 'latin1'), new URL(rota.request().url()).searchParams.get('id_documento'))
      for (const [de, para] of trocas.get(rel) || []) h = h.replaceAll(de, para)
      h = h.replace(/<script[^>]*src="[^"]*_files\/[^"]*"[^>]*><\/script>/g, '').replace(/<link[^>]*href="[^"]*_files\/[^"]*"[^>]*>/g, '')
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
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  await pagina.goto(`${SEI}/sei/controlador.php?acao=editor_montar&id_procedimento=1&id_documento=${idDocumento}&infra_unidade_atual=110000225&salvo=${encodeURIComponent(rel)}`)
  await esperar(pagina, () => pagina.evaluate(() => Boolean(window.infraEditor && infraEditor.editor && infraEditor.editor.model)), 100)
  if (esperarAvisos) await esperar(pagina, async () => (await avisos(pagina)).length > 0, 60)
  return pagina
}

// ---------- Avisos na página do documento (quadro "documento_visualizar") ----------

const ASSINADO = 'paginas-sei/documento-assinado-sem-extensao_files/controlador_data/controlador_B27S.html'
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const [DIA, MES, ANO] = hoje().split('/').map(Number)
const HOJE_ESCRITO = `${DIA === 1 ? '1º' : String(DIA).padStart(2, '0')} de ${MESES[MES - 1]} de ${ANO}`

// Avisos da janela "Avisos da extensão" na página do documento (qualquer quadro).
async function avisosDaPagina (pagina) {
  const lista = []
  for (const q of pagina.frames()) {
    const itens = await q.evaluate(() => {
      const h = document.querySelector('[data-extensao-ifto="avisos"]')
      if (!h) return []
      return [...h.shadowRoot.querySelectorAll('.aviso-item')].map(i => ({ nome: i.dataset.nome, texto: i.textContent, botoes: [...i.querySelectorAll('button')].map(b => b.textContent.trim()) }))
    }).catch(() => [])
    lista.push(...itens)
  }
  return lista
}
const esperarAvisosDaPagina = async (pagina, vezes = 40) => { await esperar(pagina, async () => (await avisosDaPagina(pagina)).length > 0, vezes); return avisosDaPagina(pagina) }
const CGOC = 'CGOC/DAP/PAL/REI/IFTO'
const avisoDe = async (pagina, nome) => (await avisos(pagina)).find(a => a.nome === nome)
const PORTARIA = 'paginas-sei/SEI_IFTO - 3390422 - Portaria de Pessoal.html'

// Navegador do arquivo de teste que está rodando (cada arquivo abre o seu no before).
let r
const usarNavegador = navegador => { r = navegador; usarNo2(navegador) }

module.exports = { usarNavegador, abrirEditor, ASSINADO, MESES, DIA, MES, ANO, HOJE_ESCRITO, avisosDaPagina, esperarAvisosDaPagina, CGOC, avisoDe, PORTARIA }
