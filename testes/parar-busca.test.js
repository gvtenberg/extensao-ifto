// v0.66.7 (revisão de código): busca parada no meio de um passo, na fila ou com a aba do SEI fechada não deixa nada para trás.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { carregar, CNPJ, ABA, esperar } = require('./fundo-de-mentira.js')

const OUTRO = '06003551000195'
const CHAVE = '43260919444651000107550010000098521356314140'
const enviarPara = m => (recado, aba = ABA) => Promise.resolve(m.rodar('tratarRecado')(recado, { tab: aba, frameId: 0 }))
const entregues = m => m.feito.recados.filter(recado => recado.tipo === 'sicafPronto').length

async function ultimoPdf (aoGuardar) {
  const m = carregar()
  const enviar = enviarPara(m)
  await enviar({ tipo: 'sicafBuscar', cnpjs: [CNPJ], cnpjsSimples: [] })
  await esperar()
  let soltar
  const guardando = new Promise(resolver => { soltar = resolver })
  m.contexto.esperaDoTeste = guardando
  m.rodar('salvarSeConfigurado = async () => { await esperaDoTeste; return false }')
  Object.assign(m.contexto, { cnpj: CNPJ, abaSicaf: { id: m.memoria.sicafTarefa.idAbaSicaf } })
  const passo = m.rodar("receberPdf({ cnpj, arquivo: 'JVBERg==' }, abaSicaf)")
  await esperar()
  await aoGuardar(enviar)
  soltar()
  await passo
  await esperar()
  return m
}
test('SICAF: × enquanto o último PDF é guardado não entrega o resultado', async () => {
  assert.equal(entregues(await ultimoPdf(enviar => enviar({ tipo: 'sicafCancelar' }))), 0)
  assert.equal(entregues(await ultimoPdf(async () => {})), 1, 'sem o ×, o resultado chega')
})
test('SICAF e Simples pulados antes de abrir: o resultado chega assim mesmo', async () => {
  const m = carregar()
  await enviarPara(m)({ tipo: 'sicafBuscar', cnpjs: [CNPJ], cnpjsSimples: [CNPJ], pular: ['sicaf', 'simples'] })
  await esperar()
  assert.equal(entregues(m), 1)
  assert.equal(m.memoria.sicafTarefa, undefined)
})

test('habilitação: a aba do SEI fechada fecha também a do SICAF e a do Simples', async () => {
  for (const id of ['sicaf-situacao', 'simples']) {
    const m = carregar()
    Object.assign(m.contexto, { cnpj: CNPJ, aba: ABA, ids: [id] })
    await m.rodar('iniciarHabilitacao({ cnpj, ids }, aba)')
    await esperar()
    const doSite = m.memoria.sicafTarefa.idAbaSicaf
    await m.eventos.onRemoved.disparar(ABA.id)
    await esperar()
    assert.ok(m.feito.fechadas.includes(doSite), id)
    assert.equal(m.memoria.sicafTarefa, undefined)
  }
})

test('TCU: "Pular" na fila responde na hora, sem esperar a consulta da outra janela', async () => {
  const m = carregar()
  Object.assign(m.contexto, { cnpj: CNPJ, outro: OUTRO })
  m.rodar('consultarNaAba = () => new Promise(() => {})')
  m.rodar("buscarTcu([cnpj], 'primeira')")
  await esperar()
  let resposta = null
  m.rodar("buscarTcu([outro], 'segunda')").then(valor => { resposta = valor })
  await esperar()
  assert.equal(resposta, null)
  m.rodar("cancelarTcu('segunda', true)")
  await esperar()
  assert.equal(JSON.stringify(resposta), '{"resultados":{}}')
  assert.equal(m.feito.abas.length, 1, 'a pulada não abre aba')
})

test('site da nota que não abre depois do clique da pessoa: não tenta o outro site', async () => {
  for (const [clique, campo] of [['portalCancelar', 'cancelado'], ['portalPular', 'pulado']]) {
    const m = carregar()
    const enviar = enviarPara(m)
    let falhar
    let pedidas = 0
    m.contexto.browser.tabs.create = () => { pedidas++; return new Promise((resolver, rejeitar) => { falhar = rejeitar }) }
    const resposta = enviar({ tipo: 'portalConferir', chave: CHAVE, onde: 'aba' })
    await esperar()
    enviar({ tipo: clique })
    await esperar()
    falhar(new Error('sem aba'))
    assert.equal((await resposta)[campo], true, clique)
    assert.equal(pedidas, 1, clique)
  }
})

test('habilitação: um site que acaba enquanto recebe a vez não prende a fila', async () => {
  const m = carregar()
  const resultado = await m.rodar(`(async () => {
    const t = { frente: novaFrente(), linhas: [], cancelado: false, idAbaSei: 1 }
    const [a, b, c] = ['', '', ''].map((linha, i) => Object.assign(novoPedido(linha), { idAba: 201 + i }))
    b.fechada = true // acaba sem esperar nada: passa a vez antes de a primeira terminar
    pedirPessoa(t, a); pedirPessoa(t, b); pedirPessoa(t, c)
    await Promise.all([largarPessoa(t, a), largarPessoa(t, b)])
    return t.frente.vez === c
  })()`)
  assert.equal(resultado, true)
})
