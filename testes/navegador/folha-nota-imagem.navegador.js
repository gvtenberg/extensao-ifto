// v0.60.18: Folha de Encaminhamento com as notas 9750 e 9751, só em imagem: a data vem do Portal da NF-e (página salva da nota
// 9852, servida com a chave de cada uma) e fica guardada quando a página do SEI recarrega.
const test = require('node:test')
const assert = require('node:assert')
require('./ajudantes.js').liberarPermissoesOpcionais()
const { servirPortal, NOTA_9750, PORTAL, CHAVE_9750, portalCom, abrirNavegador, abrirSei, faltam, comConsola, esperar } = require('./ic-e4-comum.js')
const { clicarNaBarra, esperarBotao, janelasDosSites } = require('./ajudantes-janelas.js')

const PROCESSO = 'paginas-sei/SEI - 23236.023830_2025-11-dezembro.html'
const FOLHA = 'paginas-sei/SEI_IFTO - 3412522 - Folha de Encaminhamento.html'
const NOTA_9751 = 'notas-fiscais/Digitalizacao_em_23_de_dez._de_2026__08_54_25.pdf'
const CHAVE_9751 = '53261120900592000105550010000097511441020637'
const SEM = faltam(PROCESSO, FOLHA, NOTA_9750, NOTA_9751, PORTAL)
const TITULO = /^Folha de Encaminhamento$/

const datas = texto => (texto.match(/emitida em 24\/09\/2026/g) || []).length
const janelaDaFolha = async pag => (await janelasDosSites(pag)).find(j => TITULO.test(j.titulo))
async function pedirFolha (r) {
  const pag = await abrirSei(r, PROCESSO, { arquivos: { 'Nota fiscal nº 9750': NOTA_9750, 'Nota fiscal nº 9751': NOTA_9751, 'Folha de Encaminhamento 281': FOLHA } })
  await esperarBotao(pag, TITULO)
  await clicarNaBarra(pag, TITULO)
  return pag
}
async function esperarFolha (r, pag) {
  await esperar(pag, async () => /emitida em/.test(((await janelaDaFolha(pag)) || {}).texto || ''), 600)
  const folha = await janelaDaFolha(pag)
  assert.ok(folha, comConsola(r, 'a janela da Folha não abriu'))
  return folha.texto
}

test('T726 – Nota em imagem: a Folha traz a data e a competência das duas notas, e depois de recarregar a página não consulta novamente', { skip: SEM, timeout: 240000 }, async () => {
  const r = await abrirNavegador()
  try {
    await servirPortal(r, () => portalCom(r.portalAbriu === 1 ? CHAVE_9750 : CHAVE_9751))
    const pag = await pedirFolha(r)
    const texto = await esperarFolha(r, pag)
    assert.equal(datas(texto), 2, comConsola(r, texto))
    assert.doesNotMatch(texto, /não li a data de emissão|não consegui calcular a competência/i)
    assert.equal(r.portalAbriu, 2)
    await pag.close()
    assert.equal(datas(await esperarFolha(r, await pedirFolha(r))), 2)
    assert.equal(r.portalAbriu, 2, 'consultou o Portal novamente depois de recarregar')
  } finally { await r.fechar() }
})

test('T726 – A pessoa fecha a aba do Portal: a janela da Folha se fecha', { skip: SEM, timeout: 240000 }, async () => {
  const r = await abrirNavegador()
  try {
    await servirPortal(r, () => '<!DOCTYPE html><html><body>Consulta</body></html>')
    const pag = await pedirFolha(r)
    const doPortal = () => r.contexto.pages().find(p => /nfe\.fazenda/.test(p.url()))
    await esperar(pag, async () => Boolean(doPortal()), 600)
    assert.ok(doPortal(), comConsola(r, 'o Portal não abriu'))
    await doPortal().close()
    await esperar(pag, async () => !(await janelaDaFolha(pag)), 150)
    assert.equal(await janelaDaFolha(pag), undefined, comConsola(r, 'a janela continuou aberta'))
  } finally { await r.fechar() }
})
