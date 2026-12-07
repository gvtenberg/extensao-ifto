// Spec testes-no-navegador (etapa 6, grupo D): depois de salvar o Instrumento de Cobrança no Contratos.gov.br, o PDF
// vai para o Anexo vazio da nota (janela "Instrumento de Cobrança salvo" no SEI). O "Salvar" do site é imitado:
// a aba do cadastro volta à lista do contrato com a nota anotada pela extensão (icEsperaSalvar).
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, lerSalvo, respostaHtml, limpar, listaFalsa, comConsola, esperar, FALTAM, abrirProcessoIc, esperarBotao, clicarNaBarra, faltam, janelasAbertas, esperarJanela, clicarNaJanela, paginaDoContratos, textoDoLink } = require('./ic-d-comum.js')

const PROCESSO = '23236.010039/2022-91'

// Abre a lista do contrato numa aba nova já anotada como "cadastro salvo" (o que o fundo faz ao preencher o cadastro).
async function listaDepoisDeSalvar (r, espera) {
  const id = await r.fundo.evaluate(async () => (await chrome.tabs.create({ url: 'about:blank', active: false })).id)
  await r.fundo.evaluate(async ({ id, espera }) => chrome.storage.local.set({ icEsperaSalvar: { [id]: { contratoId: '144270', numero: '1238', valor: null, processo: '23236.010039/2022-91', ...espera, quando: Date.now() } } }), { id, espera })
  await r.fundo.evaluate(async id => chrome.tabs.update(id, { url: 'https://contratos.sistema.gov.br/meus-contratos/144270/instrumento-cobranca' }), id)
  await esperar({ waitForTimeout: ms => new Promise(f => setTimeout(f, ms)) }, async () => Boolean(paginaDoContratos(r)), 100)
  return paginaDoContratos(r)
}

test('T356 – Depois de salvar o Instrumento de Cobrança: o site avisa que procura o Instrumento salvo; o SEI mostra "Instrumento de Cobrança salvo" com "Ver o PDF" e o Anexo de destino; só ao clicar em "Pôr o PDF no Anexo" o PDF entra; processo não aberto no SEI: o aviso pede para abrir e recarregar (F5)', { skip: FALTAM }, async () => {
  // Processo aberto no SEI.
  let r = await abrirNavegador()
  try {
    const pag = await abrirProcessoIc(r)
    await esperarBotao(pag, /^Instrumento de Cobrança$/)
    const aba = await listaDepoisDeSalvar(r, {})
    assert.ok(aba, comConsola(r, 'aba da lista não abriu'))
    let aviso
    for (let i = 0; i < 80 && !aviso; i++) { aviso = (await janelasAbertas(aba)).find(j => j.tipo === 'aviso-ic'); if (!aviso) await aba.waitForTimeout(150).catch(() => null) }
    assert.match(aviso && aviso.texto, /procurando o Instrumento de Cobrança da nota 1238 que você salvou/, comConsola(r, aviso))
    const { janela, janelas } = await esperarJanela(pag, /Instrumento de Cobrança salvo/, 60000)
    assert.ok(janela, comConsola(r, janelas))
    assert.match(janela.texto, /Nota 1238: Instrumento de Cobrança nº 1238, Pendente, R\$ 42\.705,02 salvo no Contratos\.gov\.br; vai para o Anexo vazio Anexo Instrumento de Cobrança NF nº 2026 1238/)
    assert.equal(janela.pdfs.length, 1, 'link "Ver o PDF"')
    assert.match(await textoDoLink(pag, janela.pdfs[0]), /42\.705,02/)
    assert.deepEqual(r.salvos, [], 'o PDF entrou sem o clique')
    await clicarNaJanela(pag, 'Pôr o PDF no Anexo')
    await esperar(pag, async () => r.salvos.length >= 1, 100)
    assert.equal(r.salvos.length, 1, comConsola(r, 'o PDF não entrou'))
    assert.ok(r.salvos[0].hdnIdDocumento && r.salvos[0].hdnAnexos.includes(r.enviados[0]), 'o Anexo vazio não recebeu o PDF')
    assert.equal(r.enviados.length, 1)
  } finally { await r.fechar() }
  // Processo fechado (ou não aberto) no SEI: o aviso do site diz o que fazer.
  r = await abrirNavegador()
  try {
    await abrirProcessoIc(r, { contratosIc: [] })
    const aba = await listaDepoisDeSalvar(r, { processo: '23236.000001/2099-00' })
    let aviso
    for (let i = 0; i < 400 && !(aviso && /não encontrei o processo/.test(aviso.texto)); i++) { aviso = (await janelasAbertas(aba)).find(j => j.tipo === 'aviso-ic'); await aba.waitForTimeout(150) }
    assert.match(aviso && aviso.texto, /não encontrei o processo 23236\.000001\/2099-00 aberto no SEI\. Abra o processo no SEI e recarregue esta página \(F5\)/, comConsola(r, aviso))
  } finally { await r.fechar() }
})

// Sessão do site: sem entrar (r.logado falso), a lista manda para /login; o botão "Entrar com gov.br" da página de entrada
// (imitado aqui) conclui a entrada e o site vai para o início. r.vencerNaVez: no pedido nº N da lista a sessão vence.
const ENTRAR = 'paginas-contratos-ic-2026-12/Entrar __ Contratos.gov.br.html'
function sessaoFalsa (r, { logado, vencerNaVez = 0 }) {
  r.logado = logado
  r.pedidosLista = 0
  const ir = destino => ({ status: 302, headers: { location: 'https://contratos.sistema.gov.br' + destino } })
  r.paginasContratos['/meus-contratos/144270/instrumento-cobranca'] = () => {
    if (++r.pedidosLista === vencerNaVez) r.logado = false
    return r.logado ? respostaHtml(listaFalsa(r.semNota)) : ir('/login')
  }
  r.paginasContratos['/login'] = () => respostaHtml(limpar(lerSalvo(ENTRAR)).replace(/<\/body>/i, "<script>document.getElementById('acessogov').addEventListener('click', () => fetch('/__entrar').then(() => { location.href = '/' }))</script></body>"))
  r.paginasContratos['/__entrar'] = () => { r.logado = true; r.entradas = (r.entradas || 0) + 1 }
  r.paginasContratos['/'] = () => respostaHtml('<!DOCTYPE html><html><body>Início</body></html>')
}
async function buscarComSessao (r, config) {
  const pag = await abrirProcessoIc(r)
  sessaoFalsa(r, config)
  await esperarBotao(pag, /^Instrumento de Cobrança$/)
  await clicarNaBarra(pag, /^Instrumento de Cobrança$/)
  return pag
}

test('T362 – Sessão vencida ao abrir a lista: a extensão clica sozinha em "Entrar com gov.br", a aba volta à lista do contrato e a busca recomeça; a nota nunca aparece como "sem Instrumento de Cobrança"', { skip: FALTAM || faltam(ENTRAR) }, async () => {
  // Sessão já vencida quando a lista abre.
  const r = await abrirNavegador()
  try {
    const pag = await buscarComSessao(r, { logado: false })
    const { janela, janelas } = await esperarJanela(pag, /Esta nota já tem Instrumento de Cobrança/, 90000)
    assert.ok(janela, comConsola(r, janelas))
    assert.equal(r.entradas, 1, 'a extensão não clicou em "Entrar com gov.br"')
    assert.ok(!/ainda não tem Instrumento/.test(janela.texto), 'apareceu como sem Instrumento: ' + janela.texto)
  } finally { await r.fechar() }
})
