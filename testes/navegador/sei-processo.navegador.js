// Spec testes-no-navegador (etapas 1 e 3): páginas do SEI salvas, abertas com a extensão no Chromium.
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, itensDaExtensao, faltam } = require('./ajudantes.js')

const ABERTO = 'paginas-sei/SEI - 23236.005567_2026-51.html'
const FECHADO = 'paginas-sei/SEI - 23236.019425_2022-48.html'
const CONTROLE = 'paginas-sei/SEI - Controle de Processos.html'
const PESQUISA = 'paginas-sei/SEI - Pesquisa.html'

// Uma página por vez, cada uma num navegador limpo; devolve os botões visíveis da barra.
async function botoes (rel, acao, config) {
  const r = await abrirNavegador()
  try {
    if (config) await configurar(r, config)
    const pagina = await abrirSei(r, rel, { acao })
    await pagina.waitForTimeout(3000)
    assert.deepEqual(r.bloqueados, [], 'pedidos para fora do SEI')
    return { lista: await botoesDaBarra(pagina), itens: await itensDaExtensao(pagina), consola: r.consola }
  } finally { await r.fechar() }
}

test('T30 – Barra só onde há função ligada: unidade sem função não tem barra; "Sempre ligada" mostra o botão', { skip: faltam(ABERTO) }, async () => {
  // O processo salvo é da GAC/DAP/PAL/REI/IFTO: no modo "Automática" nenhuma função vale lá.
  const sem = await botoes(ABERTO)
  assert.deepEqual(sem.lista, [], 'barra com botões numa unidade sem função')
  const com = await botoes(ABERTO, 'procedimento_trabalhar', { listaAssinaturas: 'sempre' })
  assert.ok(com.lista.includes('Lista de assinaturas'), 'sem "Lista de assinaturas" com Sempre ligada: ' + com.lista.join(', ') + ' Console: ' + com.consola.join(' | '))
})

const SEMPRE = { consultarHabilitacao: 'sempre', ordensBancarias: 'sempre' } // v0.55.0: o botão "Incluir SICAF" saiu
test('T462 – Botões da extensão só no processo aberto na unidade', { skip: faltam(ABERTO, FECHADO, CONTROLE, PESQUISA) }, async () => {
  const incluir = /SICAF|Folha de Encaminhamento|Instrumento de Cobrança|Compras IFTO/
  const aberto = await botoes(ABERTO, 'procedimento_trabalhar', SEMPRE)
  assert.ok(aberto.lista.some(b => incluir.test(b) || b === 'Consultar habilitação'), 'processo aberto sem botões de incluir: ' + aberto.lista.join(', '))
  // v0.55.0: "Consultar habilitação" também funciona sem processo aberto (salva no computador), por isso fica de fora da regra dos fechados.
  const fechado = await botoes(FECHADO, 'procedimento_trabalhar', SEMPRE)
  assert.deepEqual(fechado.lista.filter(b => incluir.test(b) || /Ordens Bancárias/.test(b)), [], 'processo fechado com botões de incluir')
  const controle = await botoes(CONTROLE, 'procedimento_controlar', SEMPRE)
  assert.ok(controle.lista.includes('Ordens Bancárias'), 'Controle de Processos sem "Ordens Bancárias": ' + controle.lista.join(', '))
  assert.deepEqual(controle.lista.filter(b => incluir.test(b)), [], 'Controle de Processos com botões de incluir')
  const pesquisa = await botoes(PESQUISA, 'protocolo_pesquisar', SEMPRE)
  assert.deepEqual(pesquisa.lista.filter(b => incluir.test(b) || /Ordens Bancárias/.test(b)), [], 'Pesquisa com botões de incluir')
})

test('T225 – Botão Blocos Internos no Controle de Processos', { skip: faltam(CONTROLE) }, async () => {
  const { itens } = await botoes(CONTROLE, 'procedimento_controlar')
  assert.ok(itens.some(i => i.tipo === 'blocos-internos'), 'ícone dos Blocos Internos não apareceu')
})
