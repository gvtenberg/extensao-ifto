// v0.54.x (spec testes-fracos-corrigir): T559 e T561, o fluxo inteiro: janela das notas -> aba do Portal da NF-e (servida pela página salva)
// -> aviso na janela. A nota cancelada: o Portal salvo é o da NF-e 3510; como não há DANFE dela no processo, o teste serve esse resultado
// com a chave da nota 9852 do processo 017252 (cenário montado no teste).
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
require('./ajudantes.js').liberarPermissoesOpcionais()
const { abrirNavegador, faltam, fingirPermissao, comConsola } = require('./ajudantes.js')
const { esperarBotao, clicarNaBarra, esperarJanela, abrirProcesso } = require('./pecas-grupo-c.js')

const { NORMAL, CHAVE_9852, P17252, ARQ_9852, SEM_9852 } = require('./pecas-nota-9852.js')

const PASTA = path.join(__dirname, '..', '..', 'ferramentas-de-teste')
const CANCELADA = 'paginas-sei/Portal da Nota Fiscal Eletronica-nota-cancelada-somente-html.html'
const CHAVE_3510 = '17260945778439000188550010000035101243789800'

// Abre o processo, liga a conferência no Portal e serve o resultado salvo na aba que a extensão abrir.
async function conferir (arquivoPortal, trocarChave) {
  const r = await abrirNavegador()
  await fingirPermissao(r)
  await r.fundo.evaluate(async () => { const { configuracoes = {} } = await chrome.storage.local.get('configuracoes'); await chrome.storage.local.set({ configuracoes: { ...configuracoes, conferirNotaSite: 'sempre' } }) })
  r.portalAbriu = 0
  await r.contexto.route(u => new URL(u).hostname === 'www.nfe.fazenda.gov.br', async rota => {
if (rota.request().resourceType() !== 'document') return rota.abort()
    r.portalAbriu++
    let html = fs.readFileSync(path.join(PASTA, arquivoPortal), 'utf8')
    if (trocarChave) html = html.split(trocarChave[0]).join(trocarChave[1])
    await rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })
  })
  const pagina = await abrirProcesso(r, P17252, { arquivos: ARQ_9852, trocas: SEM_9852 })
  await esperarBotao(pagina, /– Buscar$/, 30000)
  await clicarNaBarra(pagina, /– Buscar$/)
  const { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF e Simples/, 40000)
  return { r, pagina, janela, janelas }
}

// Só a nota 9852 tem PDF: as outras do processo não são lidas e não abrem o Portal (cada abertura esperaria o tempo do Portal).
const falta = [P17252, ...Object.values(ARQ_9852), NORMAL, CANCELADA]

test('T559 – NF-e conferida no Portal: a aba do Portal abre e a janela das notas não mostra aviso de diferença (emissão, número e valor no Instrumento de Cobrança não são testados aqui)', { skip: faltam(...falta), timeout: 120000 }, async () => {
  const { r, janela, janelas } = await conferir(NORMAL)
  try {
    assert.ok(janela, comConsola(r, janelas.map(j => j.texto)))
    assert.ok(r.portalAbriu > 0, 'a aba do Portal não abriu: ' + comConsola(r, janela.texto))
    assert.match(janela.texto, /Nota 9852/, janela.texto)
    assert.doesNotMatch(janela.texto, /Nota fiscal cancelada pelo emitente|diferente da nota no Portal/i, janela.texto)
  } finally { await r.fechar() }
})

test('T561 – NF-e cancelada: aviso vermelho "cancelada pelo emitente em 25/09/2026" na janela das notas (as duas confirmações do Instrumento de Cobrança não são testadas aqui)', { skip: faltam(...falta), timeout: 120000 }, async () => {
  const { r, janela, janelas } = await conferir(CANCELADA, [CHAVE_3510, CHAVE_9852])
  try {
    assert.ok(janela, comConsola(r, janelas.map(j => j.texto)))
    assert.match(janela.texto, /Nota fiscal cancelada pelo emitente em 25\/09\/2026\./, comConsola(r, janela.texto))
  } finally { await r.fechar() }
})
