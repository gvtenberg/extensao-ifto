// Spec testes-no-navegador (rodada H2): Instrumento de Cobrança de nota com número de 1 ou 2 dígitos (T359). A lista do Contratos.gov.br é falsa
// (ic-d-comum.js) e ganha o filtro "Situação" do site: Pendente mostra só as linhas pendentes; "-" mostra todas.
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, comConsola, esperar, FALTAM, abrirProcessoIc, esperarBotao, listaFalsa, respostaHtml, lerSalvo, limpar, VISUALIZAR_1238 } = require('./ic-d-comum.js')

// Imita o filtro "Situação" (DataTables): a mudança do select reduz as linhas e acende "Processando" por um instante; o teste vê cada mudança.
// pendente: número da nota que, nesta lista, está com a Situação "Pendente" (as outras são "Siafi Apropriado", como na lista salva).
const SCRIPT_FILTRO = pendente => `
{
  const corpo = document.querySelector('#crudTable tbody')
  const situacao = document.getElementById('filter_situacao')
  const todas = [...corpo.querySelectorAll('tr')]
  for (const tr of todas) if (tr.cells[5] && tr.cells[5].textContent.trim() === ${JSON.stringify(String(pendente || ''))}) tr.cells[8].textContent = 'Pendente'
  const carregando = document.getElementById('crudTable_processing')
  situacao.addEventListener('change', () => {
    const v = situacao.value
    const linhas = todas.filter(tr => !v || (v === 'PEN' && /Pendente/.test(tr.cells[8].textContent)))
    fetch('/__filtrou?v=' + encodeURIComponent(v) + '&linhas=' + linhas.length).catch(() => {})
    if (carregando) { carregando.style.display = 'block'; setTimeout(() => { carregando.style.display = 'none' }, 300) }
    if (linhas.length) return corpo.replaceChildren(...linhas)
    const tr = document.createElement('tr')
    tr.innerHTML = '<td class="dataTables_empty" colspan="10">Nenhum registro encontrado</td>'
    corpo.replaceChildren(tr)
  })
}`
const listaComFiltro = pendente => listaFalsa('').replace(/<\/body>/i, `<script>${SCRIPT_FILTRO(pendente)}</script></body>`)

// Roda a busca da nota "numero" (valor de situação definido por "pendente") e devolve o que o site falso viu.
async function buscarCurta (numero, pendente) {
  const r = await abrirNavegador()
  try {
    const pag = await abrirProcessoIc(r)
    await esperarBotao(pag, /^Instrumento de Cobrança$/)
    r.filtros = []
    r.paginasContratos['/meus-contratos/144270/instrumento-cobranca'] = () => respostaHtml(listaComFiltro(pendente))
    r.paginasContratos['/__filtrou'] = pedido => { r.filtros.push(new URL(pedido.url()).search); return { status: 200, contentType: 'text/plain', body: '' } }
    // Qualquer "Visualizar" abre a página salva (o PDF sai da nota achada); o que importa é qual linha foi aberta.
    r.visitasContratos = []
    r.paginasContratos['/meus-contratos/144270/instrumento-cobranca/2532566/show'] = () => respostaHtml(limpar(lerSalvo(VISUALIZAR_1238)))
    const abaSei = await r.fundo.evaluate(async () => { const [a] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' }); return a })
    assert.ok(abaSei, 'sem aba do SEI')
    const ini = await r.fundo.evaluate(({ aba, numero }) => iniciarBuscaIc([{ id: '144270', notas: [{ notaId: 'n1', numero, valor: null }] }], aba), { aba: abaSei, numero })
    assert.ok(ini && ini.ok, comConsola(r, JSON.stringify(ini)))
    // A busca termina quando a aba do site fecha (ou vira a tela de cadastro, se não achou).
    await esperar(pag, async () => r.filtros.length >= 1 && (await r.fundo.evaluate(async () => !(await chrome.storage.local.get('icTarefa')).icTarefa)), 240)
    return { r, filtros: r.filtros.slice(), visitas: r.visitasContratos.slice(), pedidos: r.pedidosContratos.slice() }
  } catch (erro) { await r.fechar(); throw erro }
}
const rotulo = f => f.map(x => new URLSearchParams(x).get('v') || '-')

test('T359 – Nota com número de 1 ou 2 dígitos é achada na lista do site: a Situação vai a "Pendente", acha a nota e volta a "-"; nota não pendente: tira o filtro, lê a lista inteira e acha do mesmo jeito', { skip: FALTAM }, async (t) => {
  await t.test('nota pendente', async () => {
    const { r, filtros, visitas } = await buscarCurta('37', '37')
    try {
      assert.deepEqual(rotulo(filtros), ['PEN', '-'], 'filtros: ' + filtros.join(' ') + comConsola(r, ''))
      assert.match(filtros[0], /linhas=6$/, 'com Pendente a lista devia ter as 5 pendentes da lista salva mais a nota 37: ' + filtros[0])
      assert.ok(visitas.some(v => /\/instrumento-cobranca\/\d+\/show$/.test(v)), comConsola(r, 'não abriu o Visualizar da nota: ' + visitas.join(', ')))
    } finally { await r.fechar() }
  })
  await t.test('nota não pendente (paga)', async () => {
    // A nota 32 está "Siafi Apropriado"; a nota não está entre as 5 pendentes da lista salva.
    const { r, filtros, visitas } = await buscarCurta('32', '')
    try {
      assert.deepEqual(rotulo(filtros), ['PEN', '-'], 'filtros: ' + filtros.join(' ') + comConsola(r, ''))
      assert.match(filtros[0], /linhas=5$/, 'só as 5 pendentes da lista salva: ' + filtros[0])
      assert.match(filtros[1], /linhas=306$/, 'sem filtro devia mostrar a lista inteira: ' + filtros[1])
      assert.ok(visitas.some(v => /\/instrumento-cobranca\/\d+\/show$/.test(v)), comConsola(r, 'não abriu o Visualizar da nota: ' + visitas.join(', ')))
    } finally { await r.fechar() }
  })
})
