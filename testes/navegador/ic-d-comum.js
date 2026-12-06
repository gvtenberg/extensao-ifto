// Peças comuns dos testes do grupo D (Instrumento de Cobrança; arquivos contratos-ic-d*.navegador.js). Não é teste.
// Lado do SEI: botão, aviso na barra, janela da nota, PDF no Anexo. O Contratos.gov.br é falso: a lista salva (306 linhas) ganha um script que imita a caixa "Pesquisar..."
// do site; tudo que não é página salva fica bloqueado e nada é gravado em sistema oficial.
const fs = require('fs')
const path = require('path')
const assert = require('node:assert')

// O navegador do teste não dá as permissões opcionais: a cópia da extensão deste processo já vem com elas.
const empacotar = require('../../scripts/empacotar-chrome.js')
const montarOriginal = empacotar.montarPasta
empacotar.montarPasta = destino => {
  montarOriginal(destino)
  const arq = path.join(destino, 'manifest.json')
  const m = JSON.parse(fs.readFileSync(arq, 'utf8'))
  m.host_permissions = [...m.host_permissions, ...(m.optional_host_permissions || [])]
  m.permissions = [...m.permissions, ...(m.optional_permissions || [])]
  fs.writeFileSync(arq, JSON.stringify(m))
}
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, lerSalvo, respostaHtml, comConsola, seiFalso, esperar } = require('./ajudantes.js')

const PROCESSO_IC = 'paginas-sei/SEI - 23236.010039_2022-91.html' // CGOC, nota 1238 sem PDF no Anexo
const NOTA_1238 = 'notas-fiscais/NOTA_1238___IFTO_PALMAS.pdf'
const LISTA_TODOS = 'paginas-contratos-ic-2026-12/Instrumentos de cobrança 144270 todos __ Contratos.gov.br.html.html'
const VISUALIZAR_1238 = 'pagina-adesao-ata/Visualizar Instrumentos de cobrança 1238 __ Contratos.gov.br.html'
const CONTRATO_SALVO = { id: '144270', processo: '23236.010039/2022-91', tipoLista: 'PRESTAÇÃO DE SERVIÇOS', contrato: '00011/2022', cnpj: '', fornecedor: 'RG SEGURANCA E VIGILANCIA LTDA' }
const ARQUIVOS_IC = { 'Nota fiscal n': NOTA_1238, 'Ateste Fatura Serv': 'paginas-sei/ateste-processo-23236.010039.2022-91.html', 'Sicaf RG': 'notas-fiscais/sicaf-3400098.pdf', 'Consulta Simples Nacional RG': 'notas-fiscais/consulta-3400099.pdf' }
const FALTAM = faltam(PROCESSO_IC, NOTA_1238, 'notas-fiscais/sicaf-3400098.pdf', 'notas-fiscais/consulta-3400099.pdf', 'paginas-sei/ateste-processo-23236.010039.2022-91.html', LISTA_TODOS, VISUALIZAR_1238)

const limpar = html => html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/\son[a-z]+=("[^"]*"|'[^']*')/gi, '')
// Imita o DataTables do site: ao digitar na caixa "Pesquisar...", só ficam as linhas com o texto (ou a linha "vazio").
const SCRIPT_PESQUISA = `
const caixa = document.querySelector('#crudTable_filter input')
const corpo = document.querySelector('#crudTable tbody')
const todas = [...corpo.querySelectorAll('tr')].filter(tr => !window.EXCLUIR || !tr.textContent.replace(/\\s+/g, ' ').includes(window.EXCLUIR))
caixa.addEventListener('input', () => {
  const q = caixa.value.trim()
  fetch('/__pesquisou?q=' + encodeURIComponent(q)).catch(() => {}) // o teste vê o que a extensão digitou
  const achadas = todas.filter(tr => !q || tr.textContent.includes(q))
  if (achadas.length) return corpo.replaceChildren(...achadas)
  const tr = document.createElement('tr')
  tr.innerHTML = '<td class="dataTables_empty" colspan="10">Nenhum registro encontrado</td>'
  corpo.replaceChildren(tr)
})`
// excluir: texto das linhas que o site "não tem" (a nota fica sem Instrumento de Cobrança).
const listaFalsa = excluir => limpar(lerSalvo(LISTA_TODOS)).replace(/<\/body>/i, `<script>window.EXCLUIR = ${JSON.stringify(excluir || '')}\n${SCRIPT_PESQUISA}</script></body>`)

// Contratos.gov.br falso. r.paginasContratos[caminho] = arquivo | função(pedido); o resto é anotado em r.pedidosContratos.
async function servirContratos (r) {
  r.pedidosContratos = []
  r.paginasContratos = {
    '/meus-contratos/144270/instrumento-cobranca': () => respostaHtml(listaFalsa(r.semNota)),
    '/meus-contratos/144270/instrumento-cobranca/2532566/show': () => respostaHtml(limpar(lerSalvo(VISUALIZAR_1238)))
  }
  await r.contexto.route(u => /^contratos\.(comprasnet|sistema)\.gov\.br$/.test(u.host), async rota => {
    const pedido = rota.request()
    const url = new URL(pedido.url())
    const servir = r.paginasContratos[url.pathname]
    r.visitasContratos = (r.visitasContratos || []).concat(url.pathname)
    if (servir) { const resposta = await servir(pedido); if (resposta) return rota.fulfill(resposta) }
    if (!/\.(css|js|png|svg|gif|jpe?g|woff2?|ico)$/i.test(url.pathname)) r.pedidosContratos.push({ metodo: pedido.method(), url: pedido.url(), dados: pedido.postData() })
    return rota.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><html><body></body></html>' })
  })
  r.contexto.on('page', p => p.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) }))
}

// ---------- Janelas da extensão (copiado de ic-sites-folha.navegador.js) ----------
async function esperarBotao (pag, padrao, tempo = 20000) {
  const fim = Date.now() + tempo
  let lista = []
  while (Date.now() < fim) {
    lista = await botoesDaBarra(pag)
    const achado = lista.find(b => padrao.test(b))
    if (achado) return { achado, lista }
    await pag.waitForTimeout(250)
  }
  return { achado: null, lista }
}
async function clicarNaBarra (pag, padrao) {
  const ok = await pag.evaluate(fonte => {
    const re = new RegExp(fonte)
    const barra = document.querySelector('[data-extensao-ifto="barra"]')
    const b = barra && [...barra.shadowRoot.querySelectorAll('.botoes button')].find(b => b.checkVisibility() && re.test(b.textContent.replace(/\s+/g, ' ').trim()))
    if (b) b.click()
    return Boolean(b)
  }, padrao.source)
  assert.ok(ok, 'botão não encontrado na barra: ' + padrao)
}
async function janelasAbertas (pag) {
  return pag.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto]')].filter(q => q.shadowRoot && q.dataset.extensaoIfto !== 'barra').map(q => {
    const raiz = q.shadowRoot
    const ler = n => n.nodeType === 3 ? n.data : n.nodeName === 'STYLE' || n.hidden ? '' : [...(n.shadowRoot || n).childNodes].map(ler).join(' ')
    return {
      tipo: q.dataset.extensaoIfto,
      texto: ler(raiz).replace(/\s+/g, ' ').trim(),
      botoes: [...raiz.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.replace(/\s+/g, ' ').trim()),
      itens: [...raiz.querySelectorAll('li')].map(li => li.textContent.replace(/\s+/g, ' ').trim()),
      vermelhos: [...raiz.querySelectorAll('.aviso.vermelho')].filter(a => !a.hidden).map(a => a.textContent.trim()),
      amarelos: [...raiz.querySelectorAll('.aviso.amarelo')].filter(a => !a.hidden).map(a => a.textContent.trim()),
      pdfs: [...raiz.querySelectorAll('a')].filter(a => a.textContent === 'Ver o PDF').map(a => a.href)
    }
  })).catch(() => [])
}
async function esperarJanela (pag, padrao, tempo = 40000) {
  const fim = Date.now() + tempo
  let janelas = []
  while (Date.now() < fim) {
    janelas = await janelasAbertas(pag)
    const j = janelas.find(j => padrao.test(j.texto))
    if (j) return { janela: j, janelas }
    await pag.waitForTimeout(250)
  }
  return { janela: null, janelas }
}
async function clicarNaJanela (pag, texto) {
  const ok = await pag.evaluate(texto => {
    for (const q of [...document.querySelectorAll('[data-extensao-ifto="janela"], [data-extensao-ifto="quadro"]')].reverse()) {
      const raiz = q.shadowRoot || q
      const b = [...raiz.querySelectorAll('button')].find(b => b.checkVisibility() && b.textContent.replace(/\s+/g, ' ').trim() === texto)
      if (b) { b.click(); return true }
    }
    return false
  }, texto)
  assert.ok(ok, 'botão "' + texto + '" não encontrado: ' + JSON.stringify(await janelasAbertas(pag)))
}
const semAcento = t => String(t).replace(/[^ -~]/g, '?')

async function abrirProcessoIc (r, extra = {}, { semNota = '' } = {}) {
  await configurar(r, { instrumentoCobranca: true, contratosIc: [CONTRATO_SALVO], ...extra })
  await servirContratos(r)
  r.semNota = semNota
  await seiFalso(r)
  return abrirSei(r, PROCESSO_IC, { arquivos: ARQUIVOS_IC })
}

const paginaDoContratos = r => r.contexto.pages().find(p => /contratos\.(sistema|comprasnet)\.gov\.br/.test(p.url()))
// Texto do PDF de um link "Ver o PDF" (endereço blob: da própria página do SEI).
const textoDoLink = async (pag, endereco) => {
  const bytes = await pag.evaluate(async e => Array.from(new Uint8Array(await (await fetch(e)).arrayBuffer())), endereco)
  return Buffer.from(bytes).toString('latin1') // o PDF da extensão não é comprimido: o texto aparece entre parênteses
}


module.exports = {
  abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, lerSalvo, respostaHtml, comConsola, seiFalso, esperar,
  PROCESSO_IC, NOTA_1238, LISTA_TODOS, VISUALIZAR_1238, CONTRATO_SALVO, ARQUIVOS_IC, FALTAM,
  limpar, listaFalsa, servirContratos, esperarBotao, clicarNaBarra, janelasAbertas, esperarJanela, clicarNaJanela, abrirProcessoIc,
  paginaDoContratos, textoDoLink
}
