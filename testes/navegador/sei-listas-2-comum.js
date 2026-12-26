// Peças comuns de sei-listas-2.navegador.js e dos arquivos divididos dele. Não é teste.
// Spec testes-no-navegador (etapa 5): configurações da extensão, janela do ícone, extensão desativada no SEI,
// janelas das listas e do SICAF no SEI. Páginas da extensão (chrome-extension://) e páginas do SEI salvas.
/* global chrome, document, getSelection, getComputedStyle */
const fs = require('fs')

const { menuDoCnpj, abrirNavegador, abrirSei, abrirSeiPronto, botoesDaBarra, configurar, faltam, hoje, comConsola, seiFalso, soltar, lerJanela, NOVO_EXTERNO, ESCOLHER, respostaHtml, lerSalvo, reescrever, SEI } = require('./ajudantes.js')

const ABERTO = 'paginas-sei/SEI - 23236.005567_2026-51.html' // processo aberto na GAC (nenhuma função na Automática)

// Abre uma página da própria extensão (configuracoes/index.html, janela/index.html). Confirmações (confirm) aceitas.
async function abrirDaExtensao (r, caminho, { aceitar = true } = {}) {
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  pagina.on('dialog', d => { r.dialogos = [...(r.dialogos || []), d.message()]; return aceitar ? d.accept() : d.dismiss() })
  await pagina.goto(`chrome-extension://${r.extensaoId}/${caminho}`, { waitUntil: 'load' })
  await pagina.waitForTimeout(400)
  return pagina
}
const lerGuardado = (r, chave) => r.fundo.evaluate(async chave => (await chrome.storage.local.get(chave))[chave], chave)
const marcada = (pagina, id) => pagina.evaluate(id => document.getElementById(id).checked, id)
// Grupos visíveis das configurações (só um por vez).
const gruposVisiveis = pagina => pagina.evaluate(() => [...document.querySelectorAll('main > .grupo[id]')].filter(g => g.checkVisibility()).map(g => g.id))

// v0.28.0: SEI numa versão não testada. A extensão lê a versão do script "js/sei.js?…"; o processo salvo não o tem:
// põe um (que não roda) antes de a extensão ler.
const VERSAO_NOVA = `document.addEventListener('DOMContentLoaded', () => {
  const s = document.querySelector('script[src^="js/sei.js?"]') || document.head.appendChild(Object.assign(document.createElement('script'), { type: 'text/x-teste' }))
  s.setAttribute('src', 'js/sei.js?5.1.0')
}, { capture: true, once: true })`

// Seleciona um CNPJ num texto posto na página (como a pessoa faria com o mouse) e devolve o botão que aparece ao lado.
async function selecionarCnpj (pagina, cnpj = '07.783.734/0001-33') {
  await pagina.evaluate(cnpj => {
    const s = document.createElement('p')
    s.id = 'cnpj-teste'
    s.textContent = cnpj
    Object.assign(s.style, { position: 'fixed', top: '300px', left: '300px', background: '#fff', zIndex: 5 })
    document.body.append(s)
    const faixa = document.createRange()
    faixa.selectNodeContents(s)
    getSelection().removeAllRanges()
    getSelection().addRange(faixa)
  }, cnpj)
  await pagina.waitForTimeout(800)
  return pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="cnpj-selecionado"]')].map(h => [...h.shadowRoot.querySelectorAll('button')].map(b => b.textContent.replace(/\s+/g, ' ').trim()).join(' | ')))
}
const NOTAS_CGOC = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html' // CGOC, notas sem SICAF

// Clica num botão visível da barra da extensão pelo texto.
async function clicarNaBarra (pagina, texto) {
  for (let i = 0; i < 40 && !(await botoesDaBarra(pagina)).includes(texto); i++) await pagina.waitForTimeout(250)
  await pagina.locator('[data-extensao-ifto="barra"] .botoes button', { hasText: texto }).first().click()
}

const ARQUIVOS_FATURAS = {
  'Ateste Fatura Serviços 3388648': 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html',
  'Fatura nº 2094': 'notas-fiscais/Fatura_2094.pdf',
  'Fatura nº 2126': 'notas-fiscais/Fatura_2126.pdf'
}
// Cartões das notas na janela das notas: caixa à esquerda do título, título, botões, apagada/riscada, altura.
const cartoesDasNotas = pagina => pagina.evaluate(() => {
  const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
  const raiz = h.shadowRoot
  return {
    largura: raiz.querySelector('.janela, [role="dialog"]') ? raiz.querySelector('.janela, [role="dialog"]').getBoundingClientRect().width : null,
    cartoes: [...raiz.querySelectorAll('.cartao')].filter(c => c.querySelector('input.marcar')).map(c => {
      const linha = c.querySelector('.linha')
      const h2 = c.querySelector('h2')
      return {
        caixaPrimeiro: linha.firstElementChild.matches('input.marcar'),
        caixaAEsquerda: c.querySelector('input.marcar').getBoundingClientRect().right <= h2.getBoundingClientRect().left,
        marcada: c.querySelector('input.marcar').checked,
        titulo: h2.textContent,
        botoes: [...c.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()),
        opacidade: Number(getComputedStyle(c).opacity),
        riscado: /line-through/.test(getComputedStyle(h2).textDecorationLine + getComputedStyle(c).textDecorationLine),
        altura: c.getBoundingClientRect().height
      }
    })
  }
})

// Lista para a direção: só vale na PAL/REI/IFTO; o processo salvo é de outra unidade: o nome da unidade aberta é trocado
// antes de a extensão ler (como em sei-arvore.navegador.js).
const PASTAS = 'paginas-sei/SEI - 23236.023830_2025-11.html'
const NA_DIRECAO = `document.addEventListener('DOMContentLoaded', () => {
  const campo = window.top === window && document.getElementById('lnkInfraUnidade')
  if (campo) campo.textContent = 'PAL/REI/IFTO'
}, { once: true })`
const FOLHA = '3678881' // Folha de Encaminhamento 281: feita no SEI, pode ser assinada
const CONSULTA = '3678806' // Consulta Simples Nacional: PDF, só para ciência
async function abrirNaDirecao (r) {
  const pagina = await abrirSeiPronto(r, PASTAS)
  return { pagina, arvore: pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url())) }
}
// Opções da extensão no menu do ícone de um documento, sem a etiqueta IFTO (o menu salvo vem repetido: só as visíveis).
async function opcoesDoMenu (pagina, arvore, id) {
  await arvore.click(`#anchorImg${id}`)
  await pagina.waitForTimeout(600)
  return arvore.$$eval('#serialtip a[data-extensao-ifto]', as => as.filter(a => a.checkVisibility()).map(a => a.textContent.trim().replace(/^IFTO\s*/, '')))
}
async function escolherNoMenu (pagina, arvore, id, texto) {
  await arvore.click(`#anchorImg${id}`)
  const escolha = arvore.locator('#serialtip a[data-extensao-ifto="lista-direcao"]:visible', { hasText: texto }).first()
  await escolha.waitFor({ timeout: 8000 })
  await escolha.evaluate(e => e.click())
  await pagina.waitForTimeout(800)
}

// Retângulo da janela da extensão (o elemento fixo dentro do shadow DOM) e dos botões do SEI no quadro da direita,
// em coordenadas da página principal.
const retangulos = (pagina, tipo) => pagina.evaluate(tipo => {
  const caixa = e => { const b = e.getBoundingClientRect(); return { top: b.top, left: b.left, right: b.right, bottom: b.bottom } }
  const h = [...document.querySelectorAll(`[data-extensao-ifto="${tipo}"]`)].pop()
  const janela = h && [...h.shadowRoot.querySelectorAll('*')].find(e => getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().width > 50)
  const quadro = document.getElementById('ifrConteudoVisualizacao')
  const fora = quadro ? quadro.getBoundingClientRect() : { top: 0, left: 0 }
  const doc = quadro && quadro.contentDocument
  const botoes = doc ? [...doc.querySelectorAll('#divArvoreAcoes a, #divArvoreAcoes img')].filter(b => b.getBoundingClientRect().width).map(b => { const c = caixa(b); return { top: c.top + fora.top, bottom: c.bottom + fora.top, left: c.left + fora.left, right: c.right + fora.left } }) : []
  return { janela: janela && caixa(janela), botoes, titulo: janela && caixa(janela.firstElementChild) }
}, tipo)
const cobre = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

// Quadro da direita do processo (arvore_visualizar) feito pelo teste: a barra com "Assinar Documento" e "Editar
// Conteúdo" (anotam o clique em vez de agir) e o documento salvo no quadro ifrArvoreHtml.
const CAPA_ERRADA = 'paginas-sei/SEI_IFTO - 3392584 - Capa de Processo.htm' // processo errado no texto, não assinado
const ASSINADO = 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html' // já assinado
const quadroDaArvore = (doc, quadro = 'ifrArvoreHtml') => `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>
<div id="divArvoreAcoes"><a href="#" onclick="window.cliques.push('assinar'); return false"><img title="Assinar Documento" alt="Assinar"></a>
<a href="#" onclick="editarConteudo(); return false">Editar Conteúdo</a></div>
<script>window.cliques = []; function editarConteudo () { window.cliques.push('editar') }</script>
<iframe id="${quadro}" style="width:900px;height:500px" src="controlador.php?acao=documento_visualizar&amp;salvo=${encodeURIComponent(doc)}"></iframe>
</body></html>`
// acao bloco_navegar: janela do documento aberta pelo número dentro do Bloco de assinatura (quadro ifrSeiConteudo).
async function abrirArvoreCom (r, doc, acao = 'arvore_visualizar') {
  const quadro = acao === 'bloco_navegar' ? 'ifrSeiConteudo' : 'ifrArvoreHtml'
  await r.contexto.route(u => u.searchParams.get('acao') === acao && u.searchParams.get('teste') === doc, rota => rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: quadroDaArvore(doc, quadro) }))
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  await pagina.goto(`${SEI}/sei/controlador.php?acao=${acao}&teste=${encodeURIComponent(doc)}`)
  await pagina.waitForTimeout(2000)
  return pagina
}
const pergunta = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="janela-assinar"]')
  return h ? { texto: h.shadowRoot.textContent, botoes: [...h.shadowRoot.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()) } : null
})
const clicarNaPergunta = (pagina, texto) => pagina.evaluate(texto => [...document.querySelector('[data-extensao-ifto="janela-assinar"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === texto).click(), texto)

// Bloco de assinatura 173213 (um documento, 3533633). O SEI devolve o documento pelo link da lista: o teste responde
// com a Capa de processo errado (ou com um documento sem divergência) e a lista do bloco pela página salva.
const BLOCOS = 'paginas-sei/SEI - Blocos de Assinatura.html'
const DOCS_BLOCO = 'paginas-sei/SEI - Documentos do Bloco de Assinatura 173213.html'
async function blocoCom (r, doc) {
  await r.contexto.route(u => u.searchParams.get('acao') === 'documento_visualizar' && u.searchParams.get('id_documento') === '3533633', rota => rota.fulfill(respostaHtml(lerSalvo(doc))))
  await r.contexto.route(u => u.searchParams.get('acao') === 'rel_bloco_protocolo_listar' && !u.searchParams.get('salvo') && u.searchParams.get('id_bloco') === '173213', rota => rota.fulfill(respostaHtml(lerSalvo(DOCS_BLOCO))))
}
// O "assinar" do SEI (acaoAssinar, acaoAssinaturaMultipla) só anota, no mundo da página.
const anotarAssinar = pagina => pagina.evaluate(() => { window.cliques = []; window.acaoAssinar = id => window.cliques.push(id); window.acaoAssinaturaMultipla = () => window.cliques.push('varios') })

// A árvore do processo do Despacho 3392797 mostra quem assinou, como o SEI: ids = um id de documento por assinatura (mudar a
// lista = alguém assinou; vale na próxima leitura ou recarga da árvore).
const ARVORE_DO_DESPACHO = 'paginas-sei/Despacho-3392797-arvore_files/controlador_drzH.html'
async function arvoreComAssinaturas (r, ids = []) {
  await r.contexto.route(url => (url.searchParams.get('salvo') || '') === ARVORE_DO_DESPACHO, rota => {
    const acoes = [...new Set(ids)].map((id, i) => {
      const quem = ids.filter(outro => outro === id).map((_, n) => `\\nPessoa ${n + 1}\\nCargo\\nUnidade\\n`).join('')
      return `NosAcoes[${900 + i}] = new infraArvoreAcao("ASSINATURA","A${id}","${id}","#",null,"Assinado por:${quem}","svg/assinatura2.svg",true);`
    })
    const texto = reescrever(lerSalvo(ARVORE_DO_DESPACHO), ARVORE_DO_DESPACHO, new Set())
    // Só o leitor da extensão usa estas linhas: num script à parte, para o do SEI não tropeçar nelas.
    return rota.fulfill(respostaHtml(texto.replace('</body>', () => `<script type="text/plain">${acoes.join('\n')}</script></body>`)))
  })
  return ids
}

// Botões do painel da lista de assinaturas (shadow DOM).
const botoesDaLista = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="lista-assinaturas"]')
  return h ? [...h.shadowRoot.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()) : []
})

module.exports = { ABERTO, abrirDaExtensao, lerGuardado, marcada, gruposVisiveis, VERSAO_NOVA, selecionarCnpj, NOTAS_CGOC, clicarNaBarra, ARQUIVOS_FATURAS, cartoesDasNotas, PASTAS, NA_DIRECAO, FOLHA, CONSULTA, abrirNaDirecao, opcoesDoMenu, escolherNoMenu, retangulos, cobre, CAPA_ERRADA, ASSINADO, quadroDaArvore, abrirArvoreCom, pergunta, clicarNaPergunta, BLOCOS, DOCS_BLOCO, blocoCom, anotarAssinar, arvoreComAssinaturas, botoesDaLista, fs, menuDoCnpj, abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, hoje, comConsola, seiFalso, soltar, lerJanela, NOVO_EXTERNO, ESCOLHER, respostaHtml, lerSalvo, SEI }
