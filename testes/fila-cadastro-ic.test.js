// v0.60.20 (revisão): a fila de notas à espera do cadastro (sites/sei/sicaf-ic.js) com o fundo e as janelas de mentira.
const { test } = require('node:test')
const assert = require('node:assert/strict')

function montar () {
  const log = Object.assign(() => {}, { erro () {} })
  const antes = globalThis.ExtensaoIFTO
  globalThis.ExtensaoIFTO = { ...antes, registro: { criar: () => log }, ajudas: require('../comum/ajudas.js'), icSalvo: { receber () {} } }
  delete require.cache[require.resolve('../sites/sei/sicaf-ic.js')]
  require('../sites/sei/sicaf-ic.js')
  const abertos = []
  const contrato = { id: '1' }
  const parte = globalThis.ExtensaoIFTO.sicafIc.criar({
    regras: {},
    seiPedidos: { arvoreAberta: () => null },
    janela: { abrir: () => ({ fechar () {}, botoes: [] }) },
    regrasIc: { contratosDaNota: () => [contrato] },
    navegador: { storage: { local: { set: async () => {}, get: async () => ({}), remove: async () => {} } } },
    criar: () => ({ style: {}, dataset: {}, append () {}, addEventListener () {} }),
    opcoes: () => ({}),
    partes: { notas: { pacoteDoCadastro: async nota => { abertos.push(nota.numeroIc); return null }, avisarAbertura: async () => {} } },
    pedirAoFundo: async recado => {
      if (recado.tipo !== 'icBuscar') return { ok: true }
      const notas = recado.pedidos.flatMap(pedido => pedido.notas)
      setImmediate(() => parte.icPronto({ resultados: Object.fromEntries(notas.map(nota => [nota.notaId, { nenhum: true }])) }))
      return { faltam: notas.length }
    },
    linkDoPdf: () => '', janelaDoResultado: () => null, textoDoDocumento: async () => '', arvoreDoTrecho: async () => ({ documentos: [] })
  })
  globalThis.requestAnimationFrame = () => {}
  return { parte, abertos }
}
const nota = numero => ({ id: 'n' + numero, numeroIc: numero, icSemContrato: {} })

test('fila do cadastro: escolher o contrato do tipo Empenho de outra nota não tira a que espera a vez', async () => {
  const { parte, abertos } = montar()
  const [a, b, c] = ['1', '2', '3'].map(nota)
  await parte.buscarIcs([{ cnpj: 'x', notas: [a, b] }], 'processo')
  assert.deepEqual([abertos, b.icNaFila], [['1'], true])
  await parte.cadastrarNoEmpenho({ nota: c, processo: 'processo', fornecedor: { cnpj: 'x' }, mostrar () {} }, { contrato: { id: '2' }, aba: 5 })
  assert.deepEqual(abertos, ['1', '3'], 'a escolhida abre já')
  assert.equal(await parte.abrirProximoIc('1'), true)
  assert.deepEqual(abertos, ['1', '3', '2'])
})

test('fila do cadastro: uma busca nova começa a fila do zero', async () => {
  const { parte } = montar()
  await parte.buscarIcs([{ cnpj: 'x', notas: [nota('1'), nota('2')] }], 'processo')
  await parte.buscarIcs([{ cnpj: 'x', notas: [nota('3')] }], 'processo')
  assert.equal(await parte.abrirProximoIc(), false)
})
