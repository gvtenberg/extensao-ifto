// v0.66.5 (spec consultas-em-paralelo, etapa 6): o TCU consultado junto com o SICAF, na janela do CNPJ.
// O site do TCU é servido aqui (só responde quando o teste solta); o resultado do SICAF é entregue pelo teste.
const test = require('node:test')
const assert = require('node:assert')
require('./ajudantes.js').liberarPermissoesOpcionais() // o pedido ao TCU roda dentro da aba dele
const { abasNascemEmBranco, abrirNavegador, abrirSei, faltam, configurar, fingirPermissao, seiFalso } = require('./ajudantes.js')
const { marcarCaixas } = require('./ajudantes-janelas.js')
const { esperarBotao, esperarJanela, comecarBusca, entregar, menuDoCnpj, tarefaDoSicaf, clicarNaJanela } = require('./sei-listas-b-ajuda.js')

const PROCESSO = 'paginas-sei/SEI - 23236.003379_2026-99.html'
const CNPJ = '06003551000195'
const NOME = 'QUALIVIDROS DISTRIBUIDORA LTDA'
const ATESTE = `Empresa: ${NOME}\nCNPJ: 06.003.551/0001-95\nNúmero da nota fiscal: 000.037.203\nValor da nota fiscal: R$ 1.894,53\n`

async function comecar () {
  const r = await abrirNavegador()
  const site = { consultas: 0 }
  const solto = new Promise(resolve => { site.soltar = resolve })
  await fingirPermissao(r)
  await seiFalso(r)
  await r.contexto.route(u => u.hostname === 'certidoes-apf.apps.tcu.gov.br', async rota => {
    if (new URL(rota.request().url()).pathname === '/') return rota.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>TCU</body></html>' })
    if (/pdf/.test(rota.request().headers().accept)) return rota.fulfill({ status: 200, contentType: 'application/pdf', body: '%PDF-1.4 teste' })
    site.consultas++
    await solto
    return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ cnpj: CNPJ, razaoSocial: NOME, certidoes: [{ tipo: 'TCU', situacao: 'NADA_CONSTA' }] }) }).catch(() => {})
  })
  await configurar(r, { documentosCnpj: 'sicaf,tcu' })
  const pagina = await abrirSei(r, PROCESSO)
  await abasNascemEmBranco(r)
  await esperarBotao(pagina, /Sem PDF/)
  await menuDoCnpj(r, '06.003.551/0001-95', ATESTE)
  await esperarJanela(pagina, /Consulta TCU/)
  await marcarCaixas(pagina, { 'Consulta TCU': true })
  const tarefa = await comecarBusca(r, pagina, 'Incluir')
  const ver = async padrao => {
    const { janela, janelas } = await esperarJanela(pagina, padrao)
    assert.ok(janela, `${padrao}: ${JSON.stringify(janelas)} Console: ${r.consola.join(' | ')}`)
    return janela
  }
  return { r, site, pagina, ver, chegar: () => entregar(r, [{ cnpj: CNPJ, sicaf: 'ok', simples: 'sem', nome: NOME }], tarefa.idAbaSei) }
}

test('T954 – O TCU corre junto com o SICAF; pronto antes, entra direto na lista; atrasado, abre a janela dele', { skip: faltam(PROCESSO) }, async () => {
  const antes = await comecar()
  try {
    await antes.ver(/TCU: consultando…/)
    antes.site.soltar()
    await antes.ver(/TCU: pronto/)
    await antes.chegar()
    const lista = await antes.ver(/Será incluído/)
    assert.match(lista.texto, /TCU QUALIVIDROS DISTRIBUIDORA LTDA \(com o PDF\)/i)
    assert.equal(antes.site.consultas, 1)
    assert.deepEqual(antes.r.salvos, [], 'nada gravado no SEI antes do clique')
  } finally { await antes.r.fechar() }

  const depois = await comecar()
  try {
    await depois.ver(/TCU: consultando…/)
    await depois.chegar()
    await depois.ver(/Consultando a Consulta Consolidada do TCU de 1 empresa/)
    depois.site.soltar()
    assert.match((await depois.ver(/Será incluído/)).texto, /TCU QUALIVIDROS DISTRIBUIDORA LTDA \(com o PDF\)/i)
    assert.equal(depois.site.consultas, 1)
  } finally { await depois.r.fechar() }

  const cancelada = await comecar()
  try {
    await cancelada.ver(/TCU: consultando…/)
    await clicarNaJanela(cancelada.pagina, 'Cancelar e voltar')
    const abasDoTcu = () => cancelada.r.contexto.pages().filter(aba => aba.url().includes('tcu.gov.br')).length
    for (let vez = 0; vez < 40 && (abasDoTcu() || await tarefaDoSicaf(cancelada.r)); vez++) await cancelada.pagina.waitForTimeout(150)
    assert.deepEqual([abasDoTcu(), await tarefaDoSicaf(cancelada.r)], [0, null], 'a aba do TCU fecha junto')
  } finally { await cancelada.r.fechar() }
})
