// v0.64.0 (spec dados-da-nota, etapa 10): as conferências novas aparecem na janela das notas. Processo da nota 9852: nota
// de material já paga (há "Ordem Bancária" com o número dela na árvore).
const test = require('node:test')
const assert = require('node:assert')
require('./ajudantes.js').liberarPermissoesOpcionais()
const { abrirNavegador, configurar, faltam, comConsola } = require('./ajudantes.js')
const { esperarBotao, clicarNaBarra, esperarJanela, abrirProcesso } = require('./pecas-grupo-c.js')
const { ARQ_9852, SEM_9852, P17252 } = require('./pecas-nota-9852.js')

const falta = [P17252, ...Object.values(ARQ_9852)]

async function janelaDasNotas (config) {
  const r = await abrirNavegador()
  await configurar(r, config)
  const pagina = await abrirProcesso(r, P17252, { arquivos: ARQ_9852, trocas: SEM_9852 })
  await esperarBotao(pagina, /– Buscar$/, 30000)
  await clicarNaBarra(pagina, /– Buscar$/)
  const { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF e Simples/, 60000)
  assert.ok(janela, comConsola(r, janelas.map(j => j.texto)))
  return { r, texto: janela.texto }
}

test('T806 – Janela das notas: nota já com Ordem Bancária avisa uma vez, sem repetir o aviso do empenho', { skip: faltam(...falta), timeout: 180000 }, async () => {
  const { r, texto } = await janelaDasNotas({ conferirNotaAteste: 'sempre' })
  try {
    assert.strictEqual((texto.match(/Nota 9852: já tem Ordem Bancária\./g) || []).length, 1, comConsola(r, texto))
    assert.doesNotMatch(texto, /não encontrei o PDF do empenho/, 'o quadro do empenho já diz: ' + texto)
  } finally { await r.fechar() }
})

test('T806 – Com "Conferir a nota com o ateste" desligada, nenhum aviso novo', { skip: faltam(...falta), timeout: 180000 }, async () => {
  const { r, texto } = await janelaDasNotas({ conferirNotaAteste: 'desligada' })
  try {
    assert.doesNotMatch(texto, /já tem Ordem Bancária|comprovante do SUAP/, comConsola(r, texto))
  } finally { await r.fechar() }
})
