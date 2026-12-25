// v0.60.18: Folha de Encaminhamento com as notas 9750 e 9751, só em imagem: a data vem do Portal da NF-e (página salva da nota
// 9852, servida com a chave de cada uma) e fica guardada quando a página do SEI recarrega.
const test = require('node:test')
const assert = require('node:assert')
require('./ajudantes.js').liberarPermissoesOpcionais()
const { servirPortal, NOTA_9750, PORTAL, CHAVE_9750, portalCom, pastasDaArvoreCompleta, abrirNavegador, abrirSei, faltam, comConsola, esperar } = require('./ic-e4-comum.js')
const { clicarNaBarra, esperarBotao, janelasDosSites } = require('./ajudantes-janelas.js')

const PROCESSO = 'paginas-sei/SEI - 23236.023830_2025-11-dezembro.html'
const FOLHA = 'paginas-sei/SEI_IFTO - 3412522 - Folha de Encaminhamento.html'
const NOTA_9751 = 'notas-fiscais/Digitalizacao_em_23_de_dez._de_2026__08_54_25.pdf'
const CHAVE_9751 = '53261120900592000105550010000097511441020637'
const ATESTE = 'paginas-sei/3435831.html'
// O mesmo processo com o PDF do Instrumento de Cobrança das duas notas e todas as pastas abertas.
const COM_IC = 'paginas-sei/SEI - 23236.023830_2025-11-arvore.html'
const ARVORE_INTEIRA = 'paginas-sei/SEI - 23236.023830_2025-11-arvore_files/controlador_KkIm.html'
const FOLHA_281 = 'paginas-sei/3400095.html'
const ICS = { 'NF nº 9.750 ELETROSIA': 'paginas-sei/InstrumentoCobranca_9750_2026_12_23.pdf', 'NF nº 9.751 ELETROSIA': 'paginas-sei/InstrumentoCobranca_9751_2026_12_24.pdf' }
const SEM = faltam(PROCESSO, COM_IC, ARVORE_INTEIRA, ATESTE, FOLHA_281, ...Object.values(ICS), FOLHA, NOTA_9750, NOTA_9751, PORTAL)
const TITULO = /^Folha de Encaminhamento$/

const datas = texto => (texto.match(/emitida em 24\/09\/2026/g) || []).length
const janelaDaFolha = async pag => (await janelasDosSites(pag)).find(j => TITULO.test(j.titulo))
async function pedirFolha (r, processo = PROCESSO, outros = {}) {
  const pag = await abrirSei(r, processo, { arquivos: { 'Nota fiscal nº 9750': NOTA_9750, 'Nota fiscal nº 9751': NOTA_9751, 'Folha de Encaminhamento 281': FOLHA, ...outros } })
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
    assert.doesNotMatch(texto, /não li a data de emissão|preencha a competência/i)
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

test('T727 – Com o Instrumento de Cobrança no processo, a data vem dele, sem abrir o Portal', { skip: SEM, timeout: 240000 }, async () => {
  const r = await abrirNavegador()
  try {
    await servirPortal(r, () => portalCom(r.portalAbriu === 1 ? CHAVE_9750 : CHAVE_9751))
    const texto = await esperarFolha(r, await pedirFolha(r, COM_IC, { ...ICS, 'Ateste Fatura Materiais 3435831': ATESTE, 'Folha de Encaminhamento 281': FOLHA_281 }))
    assert.equal((texto.match(/emitida em 16\/11\/2026/g) || []).length, 2, comConsola(r, texto))
    // v0.65.0 (F13): o site é consultado para ver se a nota foi cancelada; a data continua a do IC.
    assert.equal(r.portalAbriu, 2, comConsola(r, texto))
    assert.doesNotMatch(texto, /Comprovante SUAP|Assunto|ponha o número do SEI/, texto)
  } finally { await r.fechar() }
})

test('T727 – Empenho citado no ateste e guardado numa pasta antiga: a extensão abre as pastas até ele e para', { skip: SEM, timeout: 240000 }, async () => {
  const r = await abrirNavegador()
  try {
    await servirPortal(r, () => portalCom(r.portalAbriu === 1 ? CHAVE_9750 : CHAVE_9751))
    await pastasDaArvoreCompleta(r, [], ARVORE_INTEIRA)
    const texto = await esperarFolha(r, await pedirFolha(r, PROCESSO, { 'Ateste Fatura Materiais 3435831': ATESTE, 'Folha de Encaminhamento 281': FOLHA_281 }))
    const linhas = r.consola.join('\n')
    assert.match(linhas, /documentos da árvore com 2026NE166 no nome: Empenho Nº 2026NE166 - ELETROSIA \(3333075\)/, comConsola(r, texto))
    assert.match(linhas, /pasta 6 aberta/)
    assert.doesNotMatch(linhas, /pasta 5 aberta/)
    assert.match(texto, /Empenho 3333075 da NF 9750: nº SEI do ateste/, 'o PDF do empenho não está salvo: vale o número do ateste')
    assert.doesNotMatch(texto, /ponha o número do SEI/)
  } finally { await r.fechar() }
})
