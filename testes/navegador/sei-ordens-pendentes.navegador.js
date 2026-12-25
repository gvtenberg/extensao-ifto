// v0.59.0 (spec ordens-bancarias-pendentes): "Ver notas sem Ordem Bancária" no processo salvo 23236.000808/2025-95 (15
// pastas, só a última aberta). As pastas fechadas saem da árvore completa salva; os atestes são escritos só no teste.
// Na árvore salva todas as notas com número têm OB: o teste renomeia duas (a 2022 e a 1543) para faltarem.
const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { abrirNavegador, abrirSei, configurar, faltam, comConsola, hoje, seiFalso, esperar, SALVOS } = require('./ajudantes.js')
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
async function abrir (r, atestes, trocas = SEM_OB_DA_2022_E_1543, falhaNaPasta = '', outros = {}) {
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
  const pagina = await abrirSei(r, PROCESSO, { arquivos: { ...arquivos, ...outros } })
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
    assert.deepEqual(janela.amarelos, ['ateste há mais de 12 meses'])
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
    await aberto.pagina.evaluate(() => {
      // v0.60.20: escrever o número já escolhe "Últimas pastas".
      const campo = document.querySelector('[data-extensao-ifto="janela"]').shadowRoot.querySelector('input[type="number"]')
      campo.focus()
      campo.value = '3'
      campo.dispatchEvent(new Event('input'))
    })
    const janela = await procurar(aberto.pagina, r)
    assert.deepEqual((await linhas(aberto.pagina)).map(l => l.titulo), ['NF 2022 - CORP TRAVEL VIAGENS'], comConsola(r, janela))
    assert.deepEqual(pedidasAsPastas(r), [12, 13, 14])
    // O campo que tinha o foco saiu com a troca de tela: o Esc continua a fechar a janela.
    await aberto.pagina.keyboard.press('Escape')
    assert.equal(await aberto.pagina.locator('[data-extensao-ifto="janela"]').count(), 0, 'o Esc não fechou')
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

// Folha salva de outro processo com os links das duas primeiras linhas trocados pelas notas 2022 e 1543 deste.
const MODELO = 'paginas-sei/SEI-folha-encaminhamento-1.html'
const DESTA_ARVORE = [['lnkSei3649900', 'lnkSei3598430'], ['lnkSei3651012', 'lnkSei3598744'], ['lnkSei3649913', 'lnkSei2977687'], ['lnkSei3651021', 'lnkSei2986100']]
const FOLHA_290 = 'Folha de Encaminhamento 290 (3400150)'

test('Folha de Encaminhamento: acha as notas da tabela pelos links, abrindo as pastas de trás para a frente, e avisa as que não estão na árvore', { skip: SEM_PAGINA || faltam(MODELO) }, async () => {
  const folha = `paginas-sei/folha-ob-${process.pid}.html`
  const html = DESTA_ARVORE.reduce((texto, [de, para]) => texto.replace(de, para), fs.readFileSync(path.join(SALVOS, MODELO), 'utf8'))
  fs.writeFileSync(path.join(SALVOS, folha), html, 'utf8')
  const r = await abrirNavegador()
  let apagar = () => {}
  try {
    const aberto = await abrir(r, DOIS(), SEM_OB_DA_2022_E_1543, '', { [FOLHA_290]: folha })
    apagar = aberto.apagar
    await aberto.pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="janela"]').shadowRoot.querySelectorAll('input[type="radio"]')][2].click())
    await aberto.pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="janela"]').shadowRoot.querySelectorAll('input[type="checkbox"]')][0].click())
    const janela = await procurar(aberto.pagina, r)
    assert.deepEqual((await linhas(aberto.pagina)).map(l => [l.titulo, l.marcada]), [['NF 2022 - CORP TRAVEL VIAGENS', true], ['NF 1543 - CORP TRAVEL VIAGENS', false]], comConsola(r, janela))
    assert.ok(janela.amarelos.includes('Não encontrei a nota 63 da Folha de Encaminhamento 290 na árvore.'), janela.amarelos.join(' | '))
  } finally { apagar(); fs.rmSync(path.join(SALVOS, folha), { force: true }); await r.fechar() }
})

test('Folhas de Encaminhamento: "Mostrar mais antigas" abre uma pasta por vez até aparecer outra Folha', { skip: SEM_PAGINA }, async () => {
  const r = await abrirNavegador()
  let apagar = () => {}
  try {
    const aberto = await abrir(r, DOIS())
    apagar = aberto.apagar
    await aberto.pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="janela"]').shadowRoot.querySelectorAll('input[type="radio"]')][2].click())
    await clicarNaJanelaComTexto(aberto.pagina, 'Mostrar mais antigas', janelasDosSites)
    const { janela, janelas } = await esperarJanelaComTexto(aberto.pagina, /Folha de Encaminhamento 247/, 20000, janelasDosSites)
    assert.ok(janela, comConsola(r, janelas))
    assert.deepEqual(pedidasAsPastas(r), [14])
  } finally { apagar(); await r.fechar() }
})

const salvos = r => r.salvos.map(campos => ({ nome: campos.txtNomeArvore, data: campos.txtDataElaboracao, formato: campos.rdoFormato, nivel: campos.rdoNivelAcesso, anexo: campos.hdnAnexos || '' }))
const vazio = nome => ({ nome, data: hoje(), formato: 'N', nivel: '0', anexo: '' })

test('Criar: um documento "Ordem Bancária" vazio por nota marcada (data de hoje, Nato-digital, Público), com o nome mudado na lista', { skip: SEM_PAGINA }, async () => {
  const r = await abrirNavegador()
  let apagar = () => {}
  try {
    await seiFalso(r)
    const aberto = await abrir(r, DOIS())
    apagar = aberto.apagar
    await procurar(aberto.pagina, r)
    await aberto.pagina.evaluate(() => {
      const raiz = document.querySelector('[data-extensao-ifto="janela"]').shadowRoot
      ;[...raiz.querySelectorAll('a')].find(a => a.textContent === 'Marcar todas').click()
      const campo = raiz.querySelectorAll('input[type="text"]')[1]
      campo.value = 'CORP TRAVEL - NF 1543 ANTIGA'
      campo.dispatchEvent(new Event('input'))
    })
    assert.deepEqual(r.salvos, [], 'criou antes do clique')
    await clicarNaJanelaComTexto(aberto.pagina, 'Criar 2 documentos vazios', janelasDosSites)
    await esperar(aberto.pagina, async () => r.salvos.length === 2, 200)
    assert.deepEqual(salvos(r), [vazio('CORP TRAVEL VIAGENS - NF 2022'), vazio('CORP TRAVEL - NF 1543 ANTIGA')], comConsola(r, r.pedidos.slice(-5)))
    assert.deepEqual(r.enviados, [], 'enviou arquivo')
  } finally { apagar(); await r.fechar() }
})

test('Criar: a nota que ganhou uma Ordem Bancária depois da lista é pulada', { skip: SEM_PAGINA }, async () => {
  const r = await abrirNavegador()
  let apagar = () => {}
  try {
    await seiFalso(r)
    const aberto = await abrir(r, DOIS())
    apagar = aberto.apagar
    await procurar(aberto.pagina, r)
    await pastasDaArvoreCompleta(r, [], ARVORE)
    await clicarNaJanelaComTexto(aberto.pagina, 'Criar 1 documento vazio', janelasDosSites)
    const { janela, janelas } = await esperarJanelaComTexto(aberto.pagina, /foi pulada/, 20000, janelasDosSites)
    assert.ok(janela, comConsola(r, janelas))
    assert.match(janela.texto, /NF 2022 - CORP TRAVEL VIAGENS ganhou uma Ordem Bancária nesse meio tempo e foi pulada\./)
    assert.deepEqual(r.salvos, [])
  } finally { apagar(); await r.fechar() }
})

test('Criar com a árvore fora do ar: diz que nada foi criado e "Voltar" traz a lista como estava', { skip: SEM_PAGINA }, async () => {
  const r = await abrirNavegador()
  let apagar = () => {}
  try {
    await seiFalso(r)
    const aberto = await abrir(r, DOIS())
    apagar = aberto.apagar
    await procurar(aberto.pagina, r)
    await aberto.pagina.evaluate(() => {
      const campo = document.querySelector('[data-extensao-ifto="janela"]').shadowRoot.querySelectorAll('input[type="text"]')[0]
      campo.value = 'CORP - NF 2022'
      campo.dispatchEvent(new Event('input'))
    })
    await r.contexto.route(url => /acao=procedimento_(paginar|visualizar)/.test(url.href), rota => rota.fulfill({ status: 200, contentType: 'text/html', body: '' }))
    await clicarNaJanelaComTexto(aberto.pagina, 'Criar 1 documento vazio', janelasDosSites)
    const { janela, janelas } = await esperarJanelaComTexto(aberto.pagina, /Nenhum documento foi criado: /, 20000, janelasDosSites)
    assert.ok(janela, comConsola(r, janelas))
    await clicarNaJanelaComTexto(aberto.pagina, 'Voltar', janelasDosSites)
    assert.deepEqual((await linhas(aberto.pagina)).map(l => [l.marcada, l.nome]), [[true, 'CORP - NF 2022'], [false, 'CORP TRAVEL VIAGENS - NF 1543']])
    assert.deepEqual(r.salvos, [])
  } finally { apagar(); await r.fechar() }
})
