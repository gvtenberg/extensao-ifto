// v0.59.0 (spec ordens-bancarias-pendentes): "Ver notas sem Ordem Bancária" no processo salvo 23236.000808/2025-95 (15
// pastas, só a última aberta). As pastas fechadas saem da árvore completa salva; os atestes são escritos só no teste.
// Na árvore salva todas as notas com número têm OB: o teste renomeia duas (a 2022 e a 1543) para faltarem.
const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { abrirNavegador, abrirSei, configurar, faltam, comConsola, hoje, SALVOS } = require('./ajudantes.js')
const { esperarBotao, clicarNaBarra, janelasDosSites, esperarJanelaComTexto, clicarNaJanelaComTexto } = require('./ajudantes-janelas.js')
const { pastasDaArvoreCompleta } = require('./ic-e4-comum.js')

const PROCESSO = 'paginas-sei/SEI - 23236.000808_2025-95.html'
const ARVORE = 'paginas-sei/SEI - 23236.000808_2025-95_files/controlador_28SO.html'
const ABERTA = 'paginas-sei/SEI - 23236.000808_2025-95_files/controlador_9wiF.html'
const SEM_PAGINA = faltam(PROCESSO, ARVORE, ABERTA)
const SEM_OB_DA_2022_E_1543 = [['CORP TRAVEL - NF 2022', 'CORP TRAVEL - NF 9001'], ['CORP TRAVEL - NF 1543', 'CORP TRAVEL - NF 9002']]

// Ateste mínimo: as notas que ele cita e o dia da assinatura.
function escreverAteste (notas, data) {
  const nome = `paginas-sei/ateste-ob-${process.pid}-${Math.random().toString(36).slice(2, 6)}.html`
  fs.writeFileSync(path.join(SALVOS, nome), `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><p>Empresa: CORP TRAVEL VIAGENS LTDA</p><p>Número da nota fiscal: ${notas}</p><p>Documento assinado eletronicamente por Maria Exemplo, Servidor, em ${data}.</p></body></html>`, 'utf8')
  return nome
}

// Abre o processo com os atestes pedidos ({ número SEI: [notas, data] }); os outros citam duas notas que não existem.
async function abrir (r, atestes, trocas = SEM_OB_DA_2022_E_1543, falhaNaPasta = '') {
  await configurar(r, { ordensBancarias: 'sempre' })
  await pastasDaArvoreCompleta(r, trocas, ARVORE)
  if (falhaNaPasta) {
    await r.contexto.route(url => /acao=procedimento_paginar/.test(url.href), rota => (rota.request().postData() || '').includes(`hdnPastaAtual=${falhaNaPasta}&`)
      ? rota.fulfill({ status: 200, contentType: 'text/html', body: '' })
      : rota.fallback())
  }
  // A pasta aberta da página tem um ateste a mais que a árvore completa (foi salva depois).
  const html = [ARVORE, ABERTA].map(rel => fs.readFileSync(path.join(SALVOS, rel), 'latin1')).join('')
  const seis = [...new Set([...html.matchAll(/"Ateste [^"]*?(\d{7})\)?"/g)].map(achado => achado[1]))]
  const escritos = []
  const outro = escreverAteste('1111, 2222', hoje())
  escritos.push(outro)
  const arquivos = {}
  for (const sei of seis) {
    if (atestes[sei] === null) continue // não abre
    const arquivo = atestes[sei] ? escreverAteste(...atestes[sei]) : outro
    if (arquivo !== outro) escritos.push(arquivo)
    arquivos[sei] = arquivo
  }
  const pagina = await abrirSei(r, PROCESSO, { arquivos })
  await esperarBotao(pagina, /^Ordens Bancárias$/)
  await clicarNaBarra(pagina, /^Ordens Bancárias$/)
  await esperarJanelaComTexto(pagina, /Ver notas sem Ordem Bancária/, 10000, janelasDosSites)
  await clicarNaJanelaComTexto(pagina, 'Ver notas sem Ordem Bancária', janelasDosSites)
  return { pagina, apagar: () => escritos.forEach(arquivo => fs.rmSync(path.join(SALVOS, arquivo), { force: true })) }
}

const ATESTE_1543 = '2747850'
const ATESTE_2022 = '3324240'
const DOIS = () => ({ [ATESTE_1543]: ['1543', '05/02/2020'], [ATESTE_2022]: ['2022', hoje()] })

async function procurar (pagina, r) {
  await clicarNaJanelaComTexto(pagina, 'Procurar', janelasDosSites)
  const { janela, janelas } = await esperarJanelaComTexto(pagina, /Criar|Voltar Procurar|Não consegui ler o processo|Todas as notas|Nas que li/, 30000, janelasDosSites)
  assert.ok(janela, comConsola(r, janelas))
  return janela
}
// Linhas da lista: título, marcada, nome na árvore.
const linhas = pagina => pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="janela"]').shadowRoot.querySelectorAll('.cartao')].map(c => ({
  titulo: c.querySelector('h2').textContent,
  detalhe: c.querySelector('.detalhe').textContent,
  marcada: c.querySelector('input[type="checkbox"]').checked,
  nome: c.querySelector('input[type="text"]').value
})))
const pedidasAsPastas = r => r.pedidos.filter(p => p.acao === 'procedimento_paginar').map(p => Number((/hdnPastaAtual=PASTA(\d+)/.exec(p.dados) || [])[1])).sort((a, b) => a - b)

test('Processo todo: lê as 14 pastas fechadas e lista as duas notas sem OB, a atestada há mais de 12 meses desmarcada', { skip: SEM_PAGINA }, async () => {
  const r = await abrirNavegador()
  let apagar = () => {}
  try {
    const aberto = await abrir(r, DOIS())
    apagar = aberto.apagar
    const janela = await procurar(aberto.pagina, r)
    assert.deepEqual(await linhas(aberto.pagina), [
      { titulo: 'NF 2022 - CORP TRAVEL VIAGENS', detalhe: `ateste em ${hoje()}`, marcada: true, nome: 'CORP TRAVEL VIAGENS - NF 2022' },
      { titulo: 'NF 1543 - CORP TRAVEL VIAGENS', detalhe: 'ateste em 05/02/2020', marcada: false, nome: 'CORP TRAVEL VIAGENS - NF 1543' }
    ], comConsola(r, janela))
    assert.ok(janela.botoes.includes('Criar 1 documento vazio'), janela.botoes.join(', '))
    assert.deepEqual(janela.amarelos, [])
    assert.deepEqual(pedidasAsPastas(r), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14])
    await clicarNaJanelaComTexto(aberto.pagina, 'Voltar', janelasDosSites)
    assert.deepEqual(r.pedidos.filter(p => /documento_(escolher_tipo|receber)/.test(p.acao || '')), [], 'gravou no SEI')
  } finally { apagar(); await r.fechar() }
})

test('Últimas 3 pastas: lê também a anterior e só lista a nota com o ateste nas escolhidas; ateste que não abre fica no aviso', { skip: SEM_PAGINA }, async () => {
  const r = await abrirNavegador()
  let apagar = () => {}
  try {
    const aberto = await abrir(r, { ...DOIS(), 3324327: null })
    apagar = aberto.apagar
    await aberto.pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="janela"]').shadowRoot.querySelectorAll('input[type="radio"]')][1].click())
    const janela = await procurar(aberto.pagina, r)
    assert.deepEqual((await linhas(aberto.pagina)).map(l => l.titulo), ['NF 2022 - CORP TRAVEL VIAGENS'], comConsola(r, janela))
    assert.deepEqual(pedidasAsPastas(r), [12, 13, 14])
  } finally { apagar(); await r.fechar() }
})

test('Uma pasta que o SEI não abre para a leitura com o motivo, sem listar nada', { skip: SEM_PAGINA }, async () => {
  const r = await abrirNavegador()
  let apagar = () => {}
  try {
    const aberto = await abrir(r, DOIS(), SEM_OB_DA_2022_E_1543, 'PASTA9')
    apagar = aberto.apagar
    const janela = await procurar(aberto.pagina, r)
    assert.match(janela.texto, /Não consegui ler o processo: o SEI não abriu a pasta 9 do processo\./)
    assert.ok(!/Criar \d/.test(janela.texto), janela.texto)
  } finally { apagar(); await r.fechar() }
})
