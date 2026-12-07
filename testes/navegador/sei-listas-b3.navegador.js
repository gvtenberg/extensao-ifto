// Spec testes-no-navegador (etapa 5, grupo B, parte 1): lista de assinaturas (barra, "Assinar e próximo" com divergência,
// data errada no Bloco), lista para a direção e o primeiro documento incluído do SICAF que abre.
/* global chrome, Event */
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, esperar, esperarEmQuadro, faltam, comConsola, lerSalvo, respostaHtml, SALVOS, SEI, ate, documentoAberto, fingirPermissao, seiFalso } = require('./ajudantes.js')

const DESPACHO = 'paginas-sei/Despacho-3392797-arvore.html'
const CAPA_ERRADA = 'paginas-sei/SEI_IFTO - 3392584 - Capa de Processo.htm'
const DIRECAO = 'paginas-sei/SEI - 23236.022473_2026-47.html'

// Quadro da direita do processo (arvore_visualizar) feito pelo teste: a barra com "Assinar Documento" e "Editar Conteúdo"
// (anotam o clique em vez de agir) e o documento salvo no quadro ifrArvoreHtml.
const quadroDaArvore = doc => `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>
<div id="divArvoreAcoes"><a href="#" onclick="window.cliques.push('assinar'); return false"><img title="Assinar Documento" alt="Assinar"></a>
<a href="#" onclick="editarConteudo(); return false">Editar Conteúdo</a></div>
<script>window.cliques = []; function editarConteudo () { window.cliques.push('editar') }</script>
<iframe id="ifrArvoreHtml" style="width:900px;height:500px" src="controlador.php?acao=documento_visualizar&amp;salvo=${encodeURIComponent(doc)}"></iframe>
</body></html>`
async function servirDocumento (r, doc) {
  await r.contexto.route(u => { const q = new URL(u).searchParams; return q.get('acao') === 'arvore_visualizar' && !q.get('salvo') }, rota =>
    rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: quadroDaArvore(doc) }))
}
// Pesquisa rápida do SEI (abrir o item): responde 204, para a página ficar onde está (já é o processo do item).
async function pegarPesquisa (r) {
  r.pesquisas = []
  await r.contexto.route(u => new URL(u).searchParams.get('acao') === 'protocolo_pesquisa_rapida', async rota => {
    r.pesquisas.push(new URLSearchParams(rota.request().postData() || '').get('txtPesquisaRapida'))
    await rota.fulfill({ status: 204, body: '' })
  })
}
const listaGuardada = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('listaAssinaturas')).listaAssinaturas || null)
const lerPainel = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="lista-assinaturas"]')
  const p = h && h.shadowRoot.querySelector('.painel')
  if (!p || h.style.display === 'none' || p.classList.contains('fechado')) return null
  return { texto: p.textContent, botoes: [...p.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()) }
})
const noPainel = (pagina, texto) => pagina.evaluate(texto => {
  const p = document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot
  const b = [...p.querySelectorAll('button')].find(b => b.checkVisibility() && b.textContent.trim().startsWith(texto))
  if (!b) throw new Error('botão não encontrado no painel: ' + texto)
  b.click()
}, texto)
// Quadro do documento aberto à direita (onde os cliques do SEI são anotados em window.cliques).
async function quadroDoDocumento (pagina) {
  const achado = await esperarEmQuadro(pagina, '#divArvoreAcoes a > img[title="Assinar Documento"]')
  assert.ok(achado, 'quadro do documento não abriu')
  return achado.quadro
}
async function colar (r, pagina, texto) {
  await esperar(pagina, async () => (await botoesDaBarra(pagina)).includes('Lista de assinaturas'))
  await pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(b => b.textContent.trim() === 'Lista de assinaturas').click())
  await pagina.waitForTimeout(300)
  await pagina.evaluate(texto => {
    const raiz = document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot
    const caixa = raiz.querySelector('textarea')
    caixa.value = texto
    caixa.dispatchEvent(new Event('input'))
    ;[...raiz.querySelectorAll('button')].find(b => b.textContent === 'Conferir e começar').click()
  }, texto)
  await esperar(pagina, async () => Boolean(await listaGuardada(r)))
}
const { esperarJanela, clicarNaJanela, comecarBusca, entregar, menuDoCnpj } = require('./sei-listas-b-ajuda.js')

// A pergunta "Assinar mesmo assim?" nasce no quadro do documento (onde o clique é parado): procura em todos os quadros.
async function perguntaDaLista (pagina) {
  for (const quadro of pagina.frames()) {
    const p = await quadro.evaluate(() => {
      const h = document.querySelector('[data-extensao-ifto="janela-assinar"]')
      return h ? { texto: h.shadowRoot.textContent, botoes: [...h.shadowRoot.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()) } : null
    }).catch(() => null)
    if (p) return p
  }
  return null
}
async function clicarNaPergunta (pagina, texto) {
  for (const quadro of pagina.frames()) {
    const ok = await quadro.evaluate(texto => {
      const h = document.querySelector('[data-extensao-ifto="janela-assinar"]')
      const b = h && [...h.shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === texto)
      if (b) b.click()
      return Boolean(b)
    }, texto).catch(() => false)
    if (ok) return
  }
  assert.fail('botão da pergunta não encontrado: ' + texto)
}

test('T138 – "Assinar e próximo" com o número do processo errado: a pergunta vem antes da assinatura; "Não, corrigir antes" não assina e o painel avisa que não foi assinado', { skip: faltam(DESPACHO, CAPA_ERRADA) }, async () => {
  const r = await abrirNavegador()
  try {
    // O documento aberto à direita é a capa de outro processo: o número do texto não bate.
    await servirDocumento(r, CAPA_ERRADA)
    await pegarPesquisa(r)
    await configurar(r, { listaAssinaturas: 'sempre', conferirProcesso: true })
    const pagina = await abrirSei(r, DESPACHO)
    pagina.on('dialog', d => d.accept())
    await colar(r, pagina, '23236.023277/2026-90 - 3392797')
    await esperar(pagina, async () => Boolean(await lerPainel(pagina)))
    const quadro = await quadroDoDocumento(pagina)
    await noPainel(pagina, 'Assinar e próximo')
    let p = null
    await esperar(pagina, async () => { p = await perguntaDaLista(pagina); return Boolean(p) }, 100)
    assert.ok(p, comConsola(r, 'sem a pergunta antes da assinatura'))
    assert.match(p.texto, /Assinar mesmo assim\?/)
    assert.deepEqual(await quadro.evaluate(() => window.cliques), [], 'assinou antes de perguntar')
    await clicarNaPergunta(pagina, 'Não, corrigir antes')
    await pagina.waitForTimeout(600)
    assert.deepEqual(await quadro.evaluate(() => window.cliques), ['editar'], '"Não, corrigir antes" assinou ou não abriu o editor')
    const painel = await (async () => { let x = null; await esperar(pagina, async () => { x = await lerPainel(pagina); return x && /não foi assinado/.test(x.texto) }, 60); return x })()
    assert.ok(painel && /Este documento não foi assinado/.test(painel.texto), comConsola(r, painel))
    assert.ok(!/Aguardando a assinatura/.test(painel.texto), 'o painel ficou esperando a assinatura')
    assert.equal((await listaGuardada(r)).pendente, undefined, 'a espera ficou guardada')
  } finally { await r.fechar() }
})

// ---------- Bloco de assinatura com documento de data errada (T156) ----------
const BLOCOS = 'paginas-sei/SEI - Blocos de Assinatura.html'
const DOCS_BLOCO = 'paginas-sei/SEI - Documentos do Bloco de Assinatura 173213.html'
// Ateste 3412529 não assinado, "Palmas, 27 de novembro de 2026.": a data é errada fora de novembro de 2026.
const ATESTE_DATA_PAGINA = 'paginas-sei/SEI_IFTO - 3412529 - Ateste Fatura Materiais-data-incorreta-iframe.html'
const [, MES_HOJE, ANO_HOJE] = new Date().toLocaleDateString('pt-BR').split('/').map(Number)
const anotarAssinar = pagina => pagina.evaluate(() => { window.cliques = []; window.acaoAssinar = id => window.cliques.push(id); window.acaoAssinaturaMultipla = () => window.cliques.push('varios') })

test('T156 – Bloco de assinatura com documento de data errada: a janela mostra a data do texto e pergunta se quer assinar mesmo assim', { skip: faltam(BLOCOS, DOCS_BLOCO, ATESTE_DATA_PAGINA) || (MES_HOJE === 11 && ANO_HOJE === 2026 && 'a data do Ateste é deste mês') }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { conferirData: true, conferirProcesso: false, conferirCargo: false })
    await r.contexto.route(u => u.searchParams.get('acao') === 'documento_visualizar' && u.searchParams.get('id_documento') === '3533633', rota => rota.fulfill(respostaHtml(lerSalvo(ATESTE_DATA_PAGINA))))
    await r.contexto.route(u => u.searchParams.get('acao') === 'rel_bloco_protocolo_listar' && !u.searchParams.get('salvo') && u.searchParams.get('id_bloco') === '173213', rota => rota.fulfill(respostaHtml(lerSalvo(DOCS_BLOCO))))
    const dentro = await abrirSei(r, DOCS_BLOCO, { acao: 'rel_bloco_protocolo_listar' })
    await dentro.waitForTimeout(1500)
    await anotarAssinar(dentro)
    await dentro.locator('a[onclick*="acaoAssinar(\'3533633-173213\')"]').first().click()
    let p = null
    for (let i = 0; i < 30 && !p; i++) { await dentro.waitForTimeout(200); p = await perguntaDaLista(dentro) }
    assert.ok(p, comConsola(r, 'sem a pergunta no ícone do documento'))
    assert.match(p.texto, /Este documento do bloco tem possíveis divergências\. Assinar mesmo assim\?/)
    assert.match(p.texto, /Data: o texto diz 27 de novembro de 2026, mas hoje é/, p.texto)
    assert.deepEqual(await dentro.evaluate(() => window.cliques), [], 'assinou antes de responder')
    assert.ok(p.botoes.includes('Assinar mesmo assim') && p.botoes.includes('Não, corrigir antes'), p.botoes.join(', '))
    await clicarNaPergunta(dentro, 'Assinar mesmo assim')
    await dentro.waitForTimeout(400)
    assert.deepEqual(await dentro.evaluate(() => window.cliques), ['3533633-173213'], '"Assinar mesmo assim" não seguiu para a assinatura do SEI')
  } finally { await r.fechar() }
})

// T156, segunda parte do cartão: "Assinar e próximo" da lista da extensão. A frase "da lista" do cartão é do caminho de vários
// documentos marcados (lista-assinaturas.js); aqui, com um documento aberto, a pergunta é a do documento.
test('T156 – Lista de assinaturas com documento de data errada: "Este documento tem uma possível divergência. Assinar mesmo assim?", data do texto e os dois botões; "Assinar mesmo assim" segue para a assinatura', { skip: faltam(DESPACHO, ATESTE_DATA_PAGINA) || (MES_HOJE === 11 && ANO_HOJE === 2026 && 'a data do Ateste é deste mês') }, async () => {
  const r = await abrirNavegador()
  try {
    await servirDocumento(r, ATESTE_DATA_PAGINA)
    await pegarPesquisa(r)
    await configurar(r, { listaAssinaturas: 'sempre', conferirData: true, conferirProcesso: false, conferirCargo: false })
    const pagina = await abrirSei(r, DESPACHO)
    pagina.on('dialog', d => d.accept())
    await colar(r, pagina, '23236.023277/2026-90 - 3392797')
    await esperar(pagina, async () => Boolean(await lerPainel(pagina)))
    const quadro = await quadroDoDocumento(pagina)
    await noPainel(pagina, 'Assinar e próximo')
    let p = null
    await esperar(pagina, async () => { p = await perguntaDaLista(pagina); return Boolean(p) }, 100)
    assert.ok(p, comConsola(r, 'sem a pergunta antes da assinatura'))
    assert.match(p.texto, /Este documento tem uma possível divergência\. Assinar mesmo assim\?/, p.texto)
    assert.match(p.texto, /Data: o texto diz 27 de novembro de 2026, mas hoje é/, p.texto)
    assert.ok(p.botoes.includes('Assinar mesmo assim') && p.botoes.includes('Não, corrigir antes'), p.botoes.join(', '))
    assert.deepEqual(await quadro.evaluate(() => window.cliques), [], 'assinou antes de perguntar')
    await clicarNaPergunta(pagina, 'Assinar mesmo assim')
    await pagina.waitForTimeout(600)
    assert.deepEqual(await quadro.evaluate(() => window.cliques), ['assinar'], '"Assinar mesmo assim" não seguiu para a assinatura')
  } finally { await r.fechar() }
})

// T246, outras telas do cartão: "Assinar e próximo" da lista (na PAL/REI/IFTO) com o cargo da diretora-geral errado.
// O documento é uma página mínima escrita na pasta de teste e apagada no fim.
test('T246 – Lista de assinaturas na PAL/REI/IFTO com o cargo da diretora-geral errado: "Assinar e próximo" pergunta "Assinar mesmo assim?" com o cargo; "Não, corrigir antes" não assina', { skip: faltam(DESPACHO) }, async () => {
  const copia = 'paginas-sei/cargo-errado-t246.html'
  fs.writeFileSync(path.join(SALVOS, copia), '<html><head><meta charset="utf-8"></head><body><p>Despacho</p><p>Noemi Barreto Sales Zukowski</p><p>Diretora-geral do Campus Palmas</p></body></html>')
  const r = await abrirNavegador()
  try {
    await r.contexto.addInitScript(`document.addEventListener('DOMContentLoaded', () => { const c = window.top === window && document.getElementById('lnkInfraUnidade'); if (c) c.textContent = 'PAL/REI/IFTO' }, { once: true })`)
    await servirDocumento(r, copia)
    await pegarPesquisa(r)
    await configurar(r, { listaAssinaturas: 'sempre', conferirCargo: true, conferirData: false, conferirProcesso: false })
    const pagina = await abrirSei(r, DESPACHO)
    pagina.on('dialog', d => d.accept())
    await colar(r, pagina, '23236.023277/2026-90 - 3392797')
    await esperar(pagina, async () => Boolean(await lerPainel(pagina)))
    const quadro = await quadroDoDocumento(pagina)
    await noPainel(pagina, 'Assinar e próximo')
    let p = null
    await esperar(pagina, async () => { p = await perguntaDaLista(pagina); return Boolean(p) }, 100)
    assert.ok(p, comConsola(r, 'sem a pergunta antes da assinatura'))
    assert.match(p.texto, /Assinar mesmo assim\?/)
    assert.match(p.texto, /Diretora-geral do Campus Palmas|Diretora-Geral do Campus Palmas/, 'a pergunta cita o cargo: ' + p.texto)
    assert.deepEqual(await quadro.evaluate(() => window.cliques), [], 'assinou antes de perguntar')
    await clicarNaPergunta(pagina, 'Não, corrigir antes')
    await pagina.waitForTimeout(600)
    assert.deepEqual(await quadro.evaluate(() => window.cliques), ['editar'], '"Não, corrigir antes" assinou ou não abriu o editor')
  } finally { await r.fechar(); fs.rmSync(path.join(SALVOS, copia), { force: true }) }
})

// T246, botão "Assinar Documento" da árvore (processo aberto, sem a lista) com o cargo errado.
test('T246 – Árvore na PAL/REI/IFTO com o cargo da diretora-geral errado: "Assinar Documento" pergunta "Assinar mesmo assim?" com o cargo; "Não, corrigir antes" não assina', { skip: faltam(DESPACHO) }, async () => {
  const copia = 'paginas-sei/cargo-errado-arvore-t246.html'
  fs.writeFileSync(path.join(SALVOS, copia), '<html><head><meta charset="utf-8"></head><body><p>Despacho</p><p>Noemi Barreto Sales Zukowski</p><p>Diretora-geral do Campus Palmas</p></body></html>')
  const r = await abrirNavegador()
  try {
    await r.contexto.addInitScript(`document.addEventListener('DOMContentLoaded', () => { const c = window.top === window && document.getElementById('lnkInfraUnidade'); if (c) c.textContent = 'PAL/REI/IFTO' }, { once: true })`)
    await servirDocumento(r, copia)
    await configurar(r, { conferirCargo: true, conferirData: false, conferirProcesso: false })
    const pagina = await abrirSei(r, DESPACHO)
    const quadro = await quadroDoDocumento(pagina)
    await pagina.waitForTimeout(2500)
    await quadro.locator('#divArvoreAcoes a > img[title="Assinar Documento"]').click()
    let p = null
    await esperar(pagina, async () => { p = await perguntaDaLista(pagina); return Boolean(p) }, 100)
    assert.ok(p, comConsola(r, 'sem a pergunta antes da assinatura'))
    assert.match(p.texto, /Diretora-geral do Campus Palmas|Diretora-Geral do Campus Palmas/, 'a pergunta cita o cargo: ' + p.texto)
    assert.deepEqual(await quadro.evaluate(() => window.cliques), [], 'assinou antes de perguntar')
    await clicarNaPergunta(pagina, 'Não, corrigir antes')
    await pagina.waitForTimeout(600)
    assert.deepEqual(await quadro.evaluate(() => window.cliques), ['editar'], '"Não, corrigir antes" assinou ou não abriu o editor')
  } finally { await r.fechar(); fs.rmSync(path.join(SALVOS, copia), { force: true }) }
})

// T246, Bloco de assinatura (mesma tela do T156) na PAL/REI/IFTO com o cargo errado.
test('T246 – Bloco de assinatura na PAL/REI/IFTO com o cargo da diretora-geral errado: a pergunta cita o cargo; "Não, corrigir antes" não assina', { skip: faltam(BLOCOS, DOCS_BLOCO) }, async () => {
  const copia = 'paginas-sei/cargo-errado-bloco-t246.html'
  fs.writeFileSync(path.join(SALVOS, copia), '<html><head><meta charset="utf-8"></head><body><p>Despacho</p><p>Noemi Barreto Sales Zukowski</p><p>Diretora-geral do Campus Palmas</p></body></html>')
  const r = await abrirNavegador()
  try {
    await r.contexto.addInitScript(`document.addEventListener('DOMContentLoaded', () => { const c = window.top === window && document.getElementById('lnkInfraUnidade'); if (c) c.textContent = 'PAL/REI/IFTO' }, { once: true })`)
    await configurar(r, { conferirData: false, conferirProcesso: false, conferirCargo: true })
    await r.contexto.route(u => u.searchParams.get('acao') === 'documento_visualizar' && u.searchParams.get('id_documento') === '3533633', rota => rota.fulfill(respostaHtml(lerSalvo(copia))))
    await r.contexto.route(u => u.searchParams.get('acao') === 'rel_bloco_protocolo_listar' && !u.searchParams.get('salvo') && u.searchParams.get('id_bloco') === '173213', rota => rota.fulfill(respostaHtml(lerSalvo(DOCS_BLOCO))))
    const dentro = await abrirSei(r, DOCS_BLOCO, { acao: 'rel_bloco_protocolo_listar' })
    await dentro.waitForTimeout(1500)
    await anotarAssinar(dentro)
    await dentro.locator('a[onclick*="acaoAssinar(\'3533633-173213\')"]').first().click()
    let p = null
    for (let i = 0; i < 30 && !p; i++) { await dentro.waitForTimeout(200); p = await perguntaDaLista(dentro) }
    assert.ok(p, comConsola(r, 'sem a pergunta no ícone do documento'))
    assert.match(p.texto, /Assinar mesmo assim\?/)
    assert.match(p.texto, /Diretora-geral do Campus Palmas|Diretora-Geral do Campus Palmas/, 'a pergunta cita o cargo: ' + p.texto)
    assert.deepEqual(await dentro.evaluate(() => window.cliques), [], 'assinou antes de responder')
    await clicarNaPergunta(dentro, 'Não, corrigir antes')
    await dentro.waitForTimeout(400)
    assert.deepEqual(await dentro.evaluate(() => window.cliques), [], '"Não, corrigir antes" assinou')
  } finally { await r.fechar(); fs.rmSync(path.join(SALVOS, copia), { force: true }) }
})

// ---------- Lista para a direção copiada e colada na Lista de assinaturas (T236) ----------
// O processo salvo é de outra unidade: o nome da unidade aberta é trocado antes de a extensão ler.
const PASTAS = 'paginas-sei/SEI - 23236.023830_2025-11.html'
const NA_DIRECAO = `document.addEventListener('DOMContentLoaded', () => {
  const campo = window.top === window && document.getElementById('lnkInfraUnidade')
  if (campo) campo.textContent = 'PAL/REI/IFTO'
}, { once: true })`
const FOLHA_281 = '3678881' // Folha de Encaminhamento 281 (3400095)
const FOLHA_278 = '3678809' // Folha de Encaminhamento 278 (3400027)
async function escolherNoMenu (pagina, arvore, id, texto) {
  const escolha = arvore.locator('#serialtip a[data-extensao-ifto="lista-direcao"]:visible', { hasText: texto }).first()
  // O menu abre no primeiro ou no segundo clique (o painel da direção pode estar aberto).
  for (let i = 0; i < 3 && !(await escolha.isVisible()); i++) { await arvore.click(`#anchorImg${id}`); await pagina.waitForTimeout(700) }
  await escolha.waitFor({ timeout: 3000 })
  await escolha.evaluate(e => e.click())
  await pagina.waitForTimeout(800)
}
const painelDaDirecao = pagina => pagina.evaluate(() => {
  const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
  if (!h) return null
  const raiz = h.shadowRoot
  return { titulo: h.dataset.titulo, texto: raiz.textContent, itens: [...raiz.querySelectorAll('.linha .detalhe')].map(d => d.textContent.trim()) }
})

test('T236 – Lista para a direção: comentário e ▲ ▼ valem na cópia para o WhatsApp, e o texto colado na Lista de assinaturas abre os mesmos itens sem linha em vermelho', { skip: faltam(PASTAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await r.contexto.addInitScript(NA_DIRECAO)
    await configurar(r, { listaAssinaturas: 'sempre' })
    await r.contexto.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: SEI })
    const pagina = await abrirSei(r, PASTAS)
    await pagina.waitForTimeout(2500)
    const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
    await escolherNoMenu(pagina, arvore, FOLHA_281, 'Adicionar à lista da direção')
    await escolherNoMenu(pagina, arvore, FOLHA_278, 'Adicionar só para ciência')
    let painel = await painelDaDirecao(pagina)
    assert.ok(painel && /Lista para a direção/.test(painel.titulo + painel.texto), comConsola(r, painel))
    assert.deepEqual(painel.itens.map(i => i.match(/Folha de Encaminhamento \d+/)[0]), ['Folha de Encaminhamento 281', 'Folha de Encaminhamento 278'], 'ordem em que foram adicionadas')
    // Comentário no primeiro e ▼ nele: a ordem muda.
    await pagina.evaluate(() => {
      const raiz = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot
      const campo = raiz.querySelector('input[type="text"][placeholder^="Comentário"]')
      campo.value = 'urgente'
      campo.dispatchEvent(new Event('change'))
    })
    await pagina.waitForTimeout(500)
    await pagina.evaluate(() => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('button')].find(b => b.title === 'Descer o documento' && !b.disabled).click())
    await pagina.waitForTimeout(800)
    painel = await painelDaDirecao(pagina)
    assert.deepEqual(painel.itens.map(i => i.match(/Folha de Encaminhamento \d+/)[0]), ['Folha de Encaminhamento 278', 'Folha de Encaminhamento 281'], 'ordem depois do ▼: ' + painel.itens.join(' | '))
    // ▲ no segundo item devolve a ordem; ▼ de novo deixa como no resto do teste.
    const mexer = titulo => pagina.evaluate(titulo => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('button')].find(b => b.title === titulo && !b.disabled).click(), titulo)
    await mexer('Subir o documento')
    await pagina.waitForTimeout(800)
    painel = await painelDaDirecao(pagina)
    assert.deepEqual(painel.itens.map(i => i.match(/Folha de Encaminhamento \d+/)[0]), ['Folha de Encaminhamento 281', 'Folha de Encaminhamento 278'], 'ordem depois do ▲: ' + painel.itens.join(' | '))
    await mexer('Descer o documento')
    await pagina.waitForTimeout(800)
    painel = await painelDaDirecao(pagina)
    assert.deepEqual(painel.itens.map(i => i.match(/Folha de Encaminhamento \d+/)[0]), ['Folha de Encaminhamento 278', 'Folha de Encaminhamento 281'], 'ordem depois do ▼ de novo: ' + painel.itens.join(' | '))
    await pagina.evaluate(() => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Copiar para o WhatsApp').click())
    await pagina.waitForTimeout(800)
    const texto = await pagina.evaluate(() => navigator.clipboard.readText())
    const linhas = texto.split('\n').filter(l => l.trim())
    // Documentos com comentários diferentes saem em linhas separadas, na ordem do painel.
    assert.deepEqual(linhas, ['23236.023830/2025-11 - 3400027 ciência', '23236.023830/2025-11 - 3400095 urgente'], 'texto copiado: ' + JSON.stringify(texto))
    // Cola na Lista de assinaturas: os mesmos itens, sem linha em vermelho.
    await esperar(pagina, async () => (await botoesDaBarra(pagina)).includes('Lista de assinaturas'))
    await pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(b => b.textContent.trim() === 'Lista de assinaturas').click())
    await pagina.waitForTimeout(300)
    const conferido = await pagina.evaluate(texto => {
      const raiz = document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot
      const caixa = raiz.querySelector('textarea')
      caixa.value = texto
      caixa.dispatchEvent(new Event('input'))
      return { vermelhas: [...raiz.querySelectorAll('.erro, .vermelho, .aviso.vermelho')].filter(e => e.checkVisibility()).map(e => e.textContent.trim()) }
    }, texto)
    assert.deepEqual(conferido.vermelhas, [], 'linha em vermelho ao colar')
    await pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent === 'Conferir e começar').click())
    await esperar(pagina, async () => Boolean(await listaGuardada(r)))
    const lista = await listaGuardada(r)
    assert.deepEqual(lista.itens.map(i => i.documento), ['3400027', '3400095'], 'itens da lista: ' + JSON.stringify(lista.itens))
  } finally { await r.fechar() }
})

// ---------- Lista de assinaturas na mesma barra (T31) ----------
// Posição de cada botão da barra da extensão e do painel da lista.
const lugares = pagina => pagina.evaluate(() => {
  const barra = document.querySelector('[data-extensao-ifto="barra"]')
  const botoes = [...barra.shadowRoot.querySelectorAll('.botoes button')].filter(b => b.checkVisibility()).map(b => { const c = b.getBoundingClientRect(); return { texto: b.textContent.replace(/\s+/g, ' ').trim(), top: Math.round(c.top), bottom: Math.round(c.bottom), left: Math.round(c.left) } })
  const h = document.querySelector('[data-extensao-ifto="lista-assinaturas"]')
  const p = h && h.shadowRoot.querySelector('.painel')
  const painel = p && p.checkVisibility() ? Math.round(p.getBoundingClientRect().top) : null
  return { botoes, painel }
})

test('T31 – Lista de assinaturas na mesma barra: o botão fica na barra da extensão e o painel abre ao clicar (a posição abaixo da barra do SEI está no T301); com outras funções ligadas os botões ficam juntos na mesma barra', { skip: faltam(DIRECAO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { listaAssinaturas: 'automatica', incluirSicaf: 'automatica' })
    let pagina = await abrirSei(r, DIRECAO)
    await esperar(pagina, async () => (await botoesDaBarra(pagina)).includes('Lista de assinaturas'))
    await pagina.waitForTimeout(800)
    let l = await lugares(pagina)
    const lista = l.botoes.find(b => b.texto === 'Lista de assinaturas')
    assert.ok(lista, 'sem o botão na barra: ' + JSON.stringify(l.botoes))
    await pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(b => b.textContent.trim() === 'Lista de assinaturas').click())
    await pagina.waitForTimeout(500)
    l = await lugares(pagina)
    assert.ok(l.painel !== null, 'o painel da lista não abriu ao clicar no botão da barra')
    await pagina.close()
    // Com as outras funções ligadas, os botões ficam juntos na mesma barra (um depois do outro).
    await configurar(r, { listaAssinaturas: 'sempre', incluirSicaf: 'sempre', listaDirecao: true })
    pagina = await abrirSei(r, DIRECAO)
    await esperar(pagina, async () => { const b = await botoesDaBarra(pagina); return b.includes('Lista de assinaturas') && b.includes('Lista para a direção') })
    await pagina.waitForTimeout(800)
    l = await lugares(pagina)
    const dois = ['Lista de assinaturas', 'Lista para a direção'].map(t => l.botoes.find(b => b.texto === t))
    assert.ok(dois.every(Boolean), JSON.stringify(l.botoes))
    assert.ok(Math.abs(dois[0].left - dois[1].left) <= 2 && Math.abs(dois[1].top - dois[0].bottom) <= 6, 'os botões não ficaram juntos na barra: ' + JSON.stringify(dois))
  } finally { await r.fechar() }
})

// ---------- Documentos do SICAF também abrem (T260) ----------
// Processo 2272066 salvo depois de incluir um documento: o novo é o Anexo 3412489 (id 3692011). A árvore salva já o tem:
// antes de incluir ele é tirado do texto dos scripts (é dali que a extensão lê a árvore).
const DEPOIS = 'paginas-sei/depois-de-salvar-documento-externo.html'
const ARVORE_DEPOIS = 'paginas-sei/depois-de-salvar-documento-externo_files/controlador_rTXW.html'
const NOVO_ID = '3692011'
const quadroArvore = pagina => pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
async function arvoreSemONovo (pagina) {
  await quadroArvore(pagina).evaluate(id => {
    for (const s of document.scripts) {
      const n = (new RegExp(`Nos\\[(\\d+)\\]\\s*=\\s*new infraArvoreNo\\("DOCUMENTO","${id}"`).exec(s.textContent) || [])[1]
      if (n) s.textContent = s.textContent.split('\n').filter(l => !l.includes(`Nos[${n}]`)).join('\n')
    }
  }, NOVO_ID)
}
// Resposta do SEI ao Salvar (link da árvore com o documento novo) e a árvore salva inteira, que esse link abre.
async function salvarComLink (r) {
  await r.contexto.route(u => /acao=(documento_receber|documento_escolher_tipo)/.test(u.search) && !u.searchParams.get('salvo'), async rota => {
    const pedido = rota.request()
    if (pedido.method() !== 'POST' || new URLSearchParams(pedido.postData() || '').get('hdnFlagDocumentoCadastro') !== '2') return rota.fallback()
    r.salvos.push(Object.fromEntries(new URLSearchParams(pedido.postData())))
    return rota.fulfill(respostaHtml(`<a href="controlador.php?acao=procedimento_visualizar&id_procedimento=2272066&id_documento=${NOVO_ID}">ok</a>`))
  })
  await r.contexto.route(u => u.searchParams.get('acao') === 'procedimento_visualizar' && u.searchParams.get('id_documento') === NOVO_ID && !u.searchParams.get('salvo'), rota => {
    const destino = `${SEI}/sei/controlador.php?acao=procedimento_visualizar&id_procedimento=2272066&id_documento=${NOVO_ID}&salvo=${encodeURIComponent(ARVORE_DEPOIS)}`
    return rota.fulfill(respostaHtml(`<!DOCTYPE html><html><body><script>location.replace(${JSON.stringify(destino)})</script></body></html>`))
  })
}

test('T260 – Incluir o SICAF de um CNPJ: o primeiro documento incluído abre à direita e a mensagem que aparece some sozinha', { skip: faltam(DEPOIS, ARVORE_DEPOIS) }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    await seiFalso(r, { processo: 2272066 })
    await salvarComLink(r)
    await configurar(r, { documentosCnpj: 'sicaf' })
    const pagina = await abrirSei(r, DEPOIS)
    await pagina.waitForTimeout(2000)
    await arvoreSemONovo(pagina)
    await menuDoCnpj(r, '05.929.934/0001-26')
    const aberta = await esperarJanela(pagina, /CNPJ da empresa/)
    assert.ok(aberta.janela, 'a janela do CNPJ não abriu: ' + JSON.stringify(aberta.janelas) + ' Console: ' + r.consola.join(' | '))
    const tarefa = await comecarBusca(r, pagina, 'Incluir')
    await entregar(r, [{ cnpj: '05929934000126', sicaf: 'ok', simples: 'sem' }], tarefa.idAbaSei)
    const lista = await esperarJanela(pagina, /Será incluído/)
    assert.ok(lista.janela, 'janela do que incluir não abriu: ' + JSON.stringify(lista.janelas.map(j => j.texto)))
    await clicarNaJanela(pagina, 'Incluir no processo (1)')
    assert.ok(await ate(() => r.salvos.length === 1, 10000), 'não salvou: ' + comConsola(r, r.salvos))
    assert.ok(await ate(async () => documentoAberto(pagina) === NOVO_ID, 20000), 'o documento incluído não abriu à direita: ' + comConsola(r, documentoAberto(pagina)))
    const temMensagem = () => pagina.evaluate(() => !!document.querySelector('[data-extensao-ifto="mensagem"]'))
    assert.ok(await ate(async () => !(await temMensagem()), 10000), 'a mensagem não sumiu sozinha')
  } finally { await r.fechar() }
})
