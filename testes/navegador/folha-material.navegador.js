// v0.65.0 (spec folha-encaminhamento-material, etapa 3): a janela da Folha com notas de material, na árvore salva do
// processo 23236.023830/2025-11 cortada antes da Folha 41. A nota 51 tem os arquivos salvos; o relatório dela perde o
// nome na árvore (vira "Despacho") e é informado pela pessoa; os documentos das notas 2421 e 39855 não estão salvos.
const test = require('node:test')
const assert = require('node:assert')
require('./ajudantes.js').liberarPermissoesOpcionais()
const { abrirNavegador, abrirSei, copiarProcesso, faltam, comConsola, esperar } = require('./ajudantes.js')
const { clicarNaBarra, esperarBotao, janelasDosSites, clicarNaJanelaComTexto } = require('./ajudantes-janelas.js')

const PROCESSO = 'paginas-sei/SEI - 23236.023830_2025-11-arvore.html'
const ARQUIVOS = {
  'Nota fiscal Nº 051': 'notas-fiscais/NF_e_51___CHC_Solucoes.pdf',
  'Ateste Fatura Materiais 3073486': 'paginas-sei/3073486.html',
  'Empenho Nº2026NE32': 'notas-fiscais/NE_158336_2026NE000032_v002_31302907000139_20260126175137.pdf',
  'Despacho (3079998)': 'notas-fiscais/relatorio-entrada-suap.pdf'
}
const SEM = faltam(PROCESSO, ...Object.values(ARQUIVOS))
const TITULO = /^Folha de Encaminhamento$/

// A árvore sem os documentos a partir da Folha 41 e sem o nome do relatório da nota 51 (o quadro salvo é latin1).
const CORTADA = [
  [/\nNos\[(?:5[89]|[6-9]\d|[1-9]\d\d)\](?: = new |\.)[^\n]*/g, ''],
  [/Relat.rio Entrada nota fiscal 051- CHC Solu..es\./g, 'Despacho']
]

const janelaDaFolha = async pag => (await janelasDosSites(pag)).find(j => TITULO.test(j.titulo))

// Caixas das notas e o campo do comprovante ficam dentro da janela (shadow).
const naFolha = (pag, fazer, dado) => pag.evaluate(({ fazer, dado }) => {
  const raiz = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].map(q => q.shadowRoot).find(Boolean)
  const caixa = numero => [...raiz.querySelectorAll('li label')].find(l => l.textContent.includes(`Nota ${numero} `)).querySelector('input')
  if (fazer === 'marcadas') return [...raiz.querySelectorAll('li input')].map(c => c.checked)
  if (fazer === 'marcar') return caixa(dado).click()
  if (fazer === 'campos') return [...raiz.querySelectorAll('input[placeholder="Número SEI do comprovante"]')].map(c => c.closest('label').textContent.trim())
  if (fazer === 'digitar') {
    const campo = raiz.querySelector('input[placeholder="Número SEI do comprovante"]')
    campo.value = dado
    campo.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  }
}, { fazer, dado })

test('T870 – Folha com material: comprovante que falta, nota desmarcada com o motivo e o campo do número SEI', { skip: SEM, timeout: 240000 }, async () => {
  const copia = copiarProcesso(PROCESSO, 't870', CORTADA)
  const r = await abrirNavegador()
  try {
    const pag = await abrirSei(r, copia.rel, { arquivos: ARQUIVOS })
    await esperarBotao(pag, TITULO)
    await clicarNaBarra(pag, TITULO)
    await esperar(pag, async () => /emitida em/.test(((await janelaDaFolha(pag)) || {}).texto || ''), 900)
    let folha = await janelaDaFolha(pag)
    assert.ok(folha, comConsola(r, 'a janela da Folha não abriu'))
    const avisos = () => [...folha.vermelhos, ...folha.amarelos]
    const nota = numero => folha.itens.find(item => item.includes(`Nota ${numero} `)) || ''

    assert.match(nota('51'), /comprovante do SUAP não encontrei/, comConsola(r, folha.texto))
    assert.ok(avisos().includes('Nota 51: falta o comprovante do SUAP.'), avisos().join(' | '))
    assert.ok(avisos().includes('Nota 39855: não encontrei o ateste.'), avisos().join(' | '))
    assert.equal(avisos().length, new Set(avisos()).size, 'aviso repetido: ' + avisos().join(' | '))
    assert.doesNotMatch(folha.texto, /Preencha a coluna/)
    assert.deepEqual(await naFolha(pag, 'campos'), ['Nº SEI do comprovante do SUAP da NF 51'])

    // F7: o número SEI digitado vale. A entrada no SUAP (20/02/2026) já passou: a nota desmarca, com o motivo à vista.
    await naFolha(pag, 'digitar', '3079998')
    await esperar(pag, async () => !(await naFolha(pag, 'campos')).length, 300)
    folha = await janelaDaFolha(pag)
    assert.ok(!avisos().includes('Nota 51: falta o comprovante do SUAP.'), comConsola(r, avisos().join(' | ')))
    assert.match(nota('51'), /comprovante do SUAP 3079998/)
    assert.ok(folha.vermelhos.some(a => /^Nota 51: entrou no SUAP em 02\/2026, e o (mês|ano) já virou\.$/.test(a)), comConsola(r, avisos().join(' | ')))
    assert.equal((await naFolha(pag, 'marcadas'))[0], false)
    await naFolha(pag, 'marcar', '51')
    assert.equal((await naFolha(pag, 'marcadas'))[0], true)
  } finally { await r.fechar(); copia.apagar() }
})

// F13 (etapa 5): a consulta ao site oficial antes da janela, com a opção "conferirNotaSite" desligada (o padrão dos
// testes). A resposta do fundo é trocada no teste: nada sai para o site de verdade.
const responderNoSite = (r, resposta) => r.fundo.evaluate(resposta => { globalThis.conferirNoPortalNaAba = async () => resposta }, resposta)

test('T871 – Folha com o site oficial fora do ar: a janela abre, a nota vem desmarcada e "Conferir novamente" tira o aviso', { skip: SEM, timeout: 240000 }, async () => {
  const copia = copiarProcesso(PROCESSO, 't871', CORTADA)
  const r = await abrirNavegador()
  try {
    await responderNoSite(r, { falhou: 'fora do ar' })
    const pag = await abrirSei(r, copia.rel, { arquivos: ARQUIVOS })
    await esperarBotao(pag, TITULO)
    await clicarNaBarra(pag, TITULO)
    await esperar(pag, async () => /emitida em/.test(((await janelaDaFolha(pag)) || {}).texto || ''), 900)
    let folha = await janelaDaFolha(pag)
    assert.ok(folha.vermelhos.some(a => /^Nota 51: Não consegui consultar (a Receita Federal|o site da NFS-e)\.$/.test(a)), comConsola(r, folha.vermelhos.join(' | ')))
    assert.equal((await naFolha(pag, 'marcadas'))[0], false)
    assert.ok(folha.botoes.includes('Conferir novamente a NF 51'), folha.botoes.join(' | '))

    await responderNoSite(r, { portal: { origem: 'portal', cartas: [] } })
    await clicarNaJanelaComTexto(pag, 'Conferir novamente a NF 51', janelasDosSites)
    await esperar(pag, async () => !((await janelaDaFolha(pag)) || { botoes: [] }).botoes.includes('Conferir novamente a NF 51'), 300)
    folha = await janelaDaFolha(pag)
    assert.ok(!folha.vermelhos.some(a => /^Nota 51: Não consegui consultar/.test(a)), comConsola(r, folha.vermelhos.join(' | ')))
  } finally { await r.fechar(); copia.apagar() }
})

test('T872 – Folha: fechar a consulta ao site oficial para tudo, sem janela e sem nada escrito', { skip: SEM, timeout: 240000 }, async () => {
  const copia = copiarProcesso(PROCESSO, 't872', CORTADA)
  const r = await abrirNavegador()
  try {
    await responderNoSite(r, { cancelado: true })
    const pag = await abrirSei(r, copia.rel, { arquivos: ARQUIVOS })
    await esperarBotao(pag, TITULO)
    await clicarNaBarra(pag, TITULO)
    await esperar(pag, async () => r.consola.some(l => /a pessoa fechou a consulta da nota/.test(l)), 900)
    await esperar(pag, async () => !(await janelaDaFolha(pag)), 100)
    assert.ok(!(await janelaDaFolha(pag)), comConsola(r, 'a janela da Folha continuou aberta'))
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [])
  } finally { await r.fechar(); copia.apagar() }
})

// v0.65.1 (revisão): depois de "Conferir novamente", o empenho digitado vale para a nota lida agora, não para a leitura de antes.
test('Folha: empenho digitado depois de "Conferir novamente" entra na linha da nota', { skip: SEM, timeout: 240000 }, async () => {
  const copia = copiarProcesso(PROCESSO, 'empenho-de-novo', [...CORTADA, [/Empenho N.2026NE32/g, 'Outro']])
  const r = await abrirNavegador()
  try {
    await responderNoSite(r, { falhou: 'fora do ar' })
    const { 'Empenho Nº2026NE32': doEmpenho, ...outros } = ARQUIVOS
    const pag = await abrirSei(r, copia.rel, { arquivos: { ...outros, Outro: doEmpenho } })
    await esperarBotao(pag, TITULO)
    await clicarNaBarra(pag, TITULO)
    await esperar(pag, async () => /emitida em/.test(((await janelaDaFolha(pag)) || {}).texto || ''), 900)
    await responderNoSite(r, { portal: { origem: 'portal', cartas: [] } })
    await clicarNaJanelaComTexto(pag, 'Conferir novamente a NF 51', janelasDosSites)
    await esperar(pag, async () => !((await janelaDaFolha(pag)) || { botoes: [] }).botoes.includes('Conferir novamente a NF 51'), 300)
    assert.match((await janelaDaFolha(pag)).itens[0], / · empenho 3050104 \(outro processo\) /, 'o empenho já estava lido (o teste não prova nada)')
    await pag.evaluate(() => {
      const raiz = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].map(q => q.shadowRoot).find(Boolean)
      const campo = raiz.querySelector('input[placeholder="Ex.: 3384844"]')
      campo.value = '3050104'
      campo.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    await esperar(pag, async () => / · empenho 2026NE32 /.test((await janelaDaFolha(pag)).itens[0]), 200)
    const depois = await janelaDaFolha(pag)
    assert.match(depois.itens[0], / · empenho 2026NE32 /, comConsola(r, depois.texto))
    assert.ok(!depois.vermelhos.some(a => /não encontrei o PDF do empenho/.test(a) && /^Nota 51/.test(a)), depois.vermelhos.join(' | '))
  } finally { await r.fechar(); copia.apagar() }
})
