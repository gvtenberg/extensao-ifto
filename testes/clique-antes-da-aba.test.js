// v0.66.6: "×", "Pular" ou "Seguir sem conferir" clicado enquanto o navegador ainda abre a aba (ou a janela) do site. Antes, o
// fundo ainda não conhecia a aba e o clique se perdia.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { carregar, CNPJ, ABA, esperar } = require('./fundo-de-mentira.js')

const CHAVE = '43260919444651000107550010000098521356314140'
const EDITOR = 'https://sei.ifto.edu.br/sei/controlador.php?acao=editor_montar&id_documento=1'

// O navegador só entrega a aba (ou a janela) quando o teste manda.
function comAbaDemorada () {
  const mundo = carregar()
  const { tabs } = mundo.contexto.browser
  let soltar
  const espera = new Promise(resolver => { soltar = resolver })
  const criar = tabs.create
  tabs.create = async dados => { await espera; return criar(dados) }
  mundo.feito.janelasFechadas = []
  mundo.contexto.browser.windows = {
    create: async dados => { await espera; return { id: 900, tabs: [await criar(dados)] } },
    remove: async id => { mundo.feito.janelasFechadas.push(id) }
  }
  const enviar = (recado, aba = ABA) => Promise.resolve(mundo.rodar('tratarRecado')(recado, { tab: aba, frameId: 0 }))
  return { ...mundo, enviar, soltar }
}
async function clicarAntes (pedido, clique) {
  const mundo = comAbaDemorada()
  const resposta = mundo.enviar(pedido)
  await esperar()
  assert.equal(mundo.feito.abas.length, 0, 'a aba abriu cedo demais: o teste não vale')
  const respostaDoClique = mundo.enviar(clique)
  await esperar()
  mundo.soltar()
  await esperar()
  return { ...mundo, resposta, respostaDoClique }
}
const abaFechou = ({ feito }) => {
  assert.equal(feito.abas.length, 1)
  assert.ok(feito.fechadas.includes(feito.abas[0].id), 'a aba do site ficou aberta')
}

const IC = { tipo: 'icBuscar', pedidos: [{ id: '144270', notas: [{ notaId: 'n1', numero: '1238' }] }] }
test('Contratos.gov.br: "Pular" antes da aba fecha a aba e entrega o resultado ao SEI', async () => {
  const mundo = await clicarAntes(IC, { tipo: 'icPular' })
  abaFechou(mundo)
  const pronto = mundo.feito.recados.find(recado => recado.tipo === 'icPronto')
  assert.match(pronto.resultados.n1.erro, /você pulou/)
  assert.equal(mundo.memoria.icTarefa, undefined)
})
test('Contratos.gov.br: × antes da aba para tudo', async () => {
  const mundo = await clicarAntes(IC, { tipo: 'icCancelar' })
  abaFechou(mundo)
  assert.equal(mundo.memoria.icTarefa, undefined)
})
test('Contratos.gov.br: × antes de a lista de contratos ou o cadastro abrir não deixa a aba acompanhada', async () => {
  for (const pedido of [{ tipo: 'icAbrirLista' }, { tipo: 'icAbrirCadastro', id: '144270' }]) {
    const mundo = await clicarAntes(pedido, { tipo: 'icCancelar' })
    assert.equal(mundo.memoria.icListaTarefa, undefined, pedido.tipo)
  }
})

const SICAF = { tipo: 'sicafBuscar', cnpjs: [CNPJ], cnpjsSimples: [CNPJ] }
test('SICAF: × antes da aba para a busca', async () => {
  const mundo = await clicarAntes(SICAF, { tipo: 'sicafCancelar' })
  abaFechou(mundo)
  assert.equal(mundo.memoria.sicafTarefa, undefined)
})
test('SICAF: "Pular este site" antes da aba segue para o Simples Nacional', async () => {
  const mundo = await clicarAntes(SICAF, { tipo: 'sicafPular' })
  assert.equal(mundo.memoria.sicafTarefa.fase, 'simples')
})
test('E-mail no SICAF: fechar a janela antes da aba para a busca', async () => {
  const mundo = await clicarAntes({ tipo: 'emailSicaf', cnpj: CNPJ, id: 'a' }, { tipo: 'emailSicafCancelar', id: 'a' })
  abaFechou(mundo)
  assert.equal(mundo.memoria.sicafTarefa, undefined)
})

for (const onde of ['aba', 'janela']) {
  test(`Portal da NF-e (${onde}): "Seguir sem conferir" antes de o site abrir`, async () => {
    const mundo = await clicarAntes({ tipo: 'portalConferir', chave: CHAVE, onde }, { tipo: 'portalPular' })
    abaFechou(mundo)
    assert.equal((await mundo.resposta).pulado, true)
    assert.equal((await mundo.respostaDoClique).ok, true)
  })
  test(`Portal da NF-e (${onde}): × antes de o site abrir`, async () => {
    const mundo = await clicarAntes({ tipo: 'portalConferir', chave: CHAVE, onde }, { tipo: 'portalCancelar' })
    abaFechou(mundo)
    assert.equal((await mundo.resposta).cancelado, true)
  })
}
test('Portal da NF-e: a aba do SEI fechada antes de o site abrir para a conferência', async () => {
  const mundo = comAbaDemorada()
  const resposta = mundo.enviar({ tipo: 'portalConferir', chave: CHAVE, onde: 'aba' })
  await esperar()
  await mundo.eventos.onRemoved.disparar(ABA.id)
  mundo.soltar()
  await esperar()
  abaFechou(mundo)
  assert.equal((await resposta).cancelado, true)
})
test('Portal da NF-e: o clique de outra aba não para a conferência', async () => {
  const mundo = comAbaDemorada()
  mundo.enviar({ tipo: 'portalConferir', chave: CHAVE, onde: 'aba' })
  await esperar()
  assert.equal((await mundo.enviar({ tipo: 'portalPular' }, { id: 2 })).fim, true)
  mundo.soltar()
  await esperar()
  assert.equal(mundo.feito.fechadas.length, 0)
})
test('Portal da NF-e: sem permissão ou com a chave incompleta, a próxima conferência não fica presa', async () => {
  const mundo = carregar()
  const enviar = recado => mundo.rodar('tratarRecado')(recado, { tab: ABA, frameId: 0 })
  mundo.contexto.browser.permissions.contains = async () => false
  assert.equal((await enviar({ tipo: 'portalConferir', chave: CHAVE })).semPermissao, true)
  mundo.contexto.browser.permissions.contains = async () => true
  for (let vez = 0; vez < 2; vez++) assert.match((await enviar({ tipo: 'portalConferir', chave: '123' })).falhou, /não está completa/)
})

test('Compras IFTO: × antes de a janela do editor abrir não escreve no documento', async () => {
  const mundo = await clicarAntes({ tipo: 'comprasPreencher', urlEditor: EDITOR, idDocumento: '1', html: '<p>Texto</p>' }, { tipo: 'comprasCancelar' })
  assert.equal(mundo.memoria.comprasTarefa, undefined)
  assert.deepEqual(mundo.feito.janelasFechadas, [900])
})
test('sem aba abrindo, o clique é atendido na hora', async () => {
  const mundo = carregar()
  assert.equal((await mundo.rodar('tratarRecado')({ tipo: 'icPular' }, { tab: ABA })).ok, true)
})
