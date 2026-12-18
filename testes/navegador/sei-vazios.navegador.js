// v0.53.0 (spec documentos-vazios-ic): documentos vazios na janela do CNPJ, barra e árvore. Página salva do processo
// 23236.010366/2024-12 (BRIGHT TELECOM); os documentos vazios são acrescentados à árvore servida (trocas).
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, configurar, faltam, comConsola } = require('./ajudantes.js')
const { esperarJanela, esperarBotao, abrirProcesso, documentoADireita, selecionarCnpj } = require('./pecas-grupo-c.js')

const BRIGHT = 'paginas-sei/SEI - 23236.010366_2024-12.html'
const ATESTE = 'paginas-sei/ateste-3403068.html'
const NOTA = 'notas-fiscais/nota-965.pdf'
const ARQUIVOS = { 'Ateste Fatura Serviços 3403068': ATESTE, 'Nota fiscal 965': NOTA, 'Nota fiscal 798': NOTA }
const SEM = faltam(BRIGHT, ATESTE, NOTA)

// Nó novo da árvore: documento externo sem arquivo (ícone "sem conteúdo", com "Consultar/Alterar" do externo).
const vazio = (n, id, rotulo) => `Nos[${n}] = new infraArvoreNo("DOCUMENTO","${id}","PASTA11","controlador.php?acao=arvore_visualizar&id_procedimento=2590845&id_documento=${id}","ifrConteudoVisualizacao","${rotulo}","${rotulo}","svg/documento_sem_conteudo.svg?25","svg/documento_sem_conteudo.svg?25","svg/documento_sem_conteudo.svg?25",true,true,null,null,"noVisitado","${id}");\n` +
  `Nos[${n}].acoes = '<a href="controlador.php?acao=documento_alterar_recebido&id_procedimento=2590845&id_documento=${id}&arvore=1" tabindex="452" ><img src="svg/documento_alterar.svg?25" alt="Consultar/Alterar Documento" title="Consultar/Alterar Documento"/></a>';\n` +
  `Nos[${n}].src = '';\n`
const VAZIOS = [
  ['Nos[225].html = \'\';', 'Nos[225].html = \'\';\n' + vazio(226, '9000001', 'Sicaf BRIGHT TELECOM EIREL (3412490)') + vazio(227, '9000002', 'Consulta Simples Nacional BRIGHT TELECOM EIREL (3412491)') + vazio(228, '9000003', 'Anexo (3412492)')]
]

test('T551 – CNPJ: Sicaf e Consulta vazios não são "já tem"; cada um tem a caixa "Criar documento novo" (desmarcada); o console diz para onde vai cada PDF', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { documentosCnpj: 'sicaf,simples,ic', instrumentoCobranca: true })
    const pagina = await abrirProcesso(r, BRIGHT, { arquivos: ARQUIVOS, trocas: VAZIOS })
    await documentoADireita(pagina, ATESTE, '3682060')
    await selecionarCnpj(r, pagina, /38\.292\.523\/0001-21/)
    const { janela, janelas } = await esperarJanela(pagina, /Incluir documentos do CNPJ|Incluir no processo/, 25000)
    assert.ok(janela, comConsola(r, janelas))
    const caixas = janela.caixas.map(c => [c.texto, c.marcada])
    assert.ok(caixas.some(([t, m]) => /^SICAF \(documento vazio 3412490\)$/.test(t) && m), comConsola(r, caixas))
    assert.ok(caixas.some(([t, m]) => /^Simples Nacional \(documento vazio 3412491\)$/.test(t) && m), comConsola(r, caixas))
    assert.ok(!caixas.some(([t]) => /já tem/.test(t)), 'o documento vazio apareceu como "já tem": ' + JSON.stringify(caixas))
    assert.equal(caixas.filter(([t, m]) => t === 'Criar documento novo' && !m).length >= 2, true, comConsola(r, caixas))
    // Marcar "Criar documento novo" do SICAF: o texto passa a dizer documento novo; o do Simples fica como está.
    await pagina.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); const c = [...h.shadowRoot.querySelectorAll('label.escolha')].find(l => l.textContent.trim() === 'Criar documento novo'); c.querySelector('input').click() })
    const depois = await esperarJanela(pagina, /SICAF \(novo documento externo\)/, 5000)
    assert.ok(depois.janela && /Simples Nacional \(documento vazio 3412491\)/.test(depois.janela.texto), comConsola(r, depois.janelas))
    assert.ok(r.consola.some(l => /para onde vai cada PDF: .*"sicaf":\{"vazio":"3412490"\}/.test(l)), comConsola(r, 'sem a linha do console com os destinos'))
  } finally { await r.fechar() }
})

// Anexo vazio 3412492 (número do Anexo do cartão): a nota 965 vai para ele; a 798 não tem Anexo vazio.
test('T552 – Instrumento de Cobrança: "PDF do Instrumento de Cobrança (Contratos.gov.br):", a nota 965 "vai para o Anexo vazio 3412492" com a caixa "Criar documento novo" e marcar a caixa troca para documento novo (a nota 798 do cartão não está neste ateste: só a 965 aparece)', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { documentosCnpj: 'sicaf,simples,ic', instrumentoCobranca: true })
    const pagina = await abrirProcesso(r, BRIGHT, { arquivos: ARQUIVOS, trocas: VAZIOS })
    await documentoADireita(pagina, ATESTE, '3682060')
    await selecionarCnpj(r, pagina, /38\.292\.523\/0001-21/)
    const { janela, janelas } = await esperarJanela(pagina, /PDF do Instrumento de Cobrança/, 25000)
    assert.ok(janela, comConsola(r, janelas))
    assert.match(janela.texto, /PDF do Instrumento de Cobrança \(Contratos\.gov\.br\):/, janela.texto)
    assert.match(janela.texto, /Nota 965 → vai para o Anexo vazio 3412492/, janela.texto)
    assert.ok(janela.caixas.filter(c => c.texto === 'Criar documento novo').length >= 3, comConsola(r, janela.caixas))
    await pagina.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); const c = [...h.shadowRoot.querySelectorAll('label.escolha')].filter(l => l.textContent.trim() === 'Criar documento novo').pop(); c.querySelector('input').click() })
    const depois = await esperarJanela(pagina, /Nota 965 → novo documento/, 5000)
    assert.ok(depois.janela && !/Anexo vazio 3412492/.test(depois.janela.texto), comConsola(r, depois.janelas))
  } finally { await r.fechar() }
})

// O Sicaf (3369246) está antes da última Folha (264): vira documento sem conteúdo (ícone e endereço do PDF trocados).
const SEM_PDF = [
  ['"Sicaf BRIGHT TELECOM LTDA (3369246)","Sicaf BRIGHT TELECOM LTDA (3369246)","svg/documento_pdf.svg?25","svg/documento_pdf.svg?25","svg/documento_pdf.svg?25"', '"Sicaf BRIGHT TELECOM LTDA (3369246)","Sicaf BRIGHT TELECOM LTDA (3369246)","svg/documento_sem_conteudo.svg?25","svg/documento_sem_conteudo.svg?25","svg/documento_sem_conteudo.svg?25"'],
  ["Nos[215].src = 'controlador.php?acao=documento_download_anexo", "Nos[215].src = 'controlador.php?acao=arvore_visualizar"]
]
test('T553 – Sicaf sem PDF antes da última Folha: o aviso "Sem PDF: Sicaf …" é o último botão da barra (o clique não é testado)', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { documentosCnpj: 'sicaf,simples,ic', instrumentoCobranca: true })
    const pagina = await abrirProcesso(r, BRIGHT, { arquivos: ARQUIVOS, trocas: SEM_PDF })
    const barra = await esperarBotao(pagina, /Sem PDF/, 20000)
    assert.match(barra[barra.length - 1], /^Sem PDF: Sicaf /, comConsola(r, barra))
    const antes = barra.findIndex(b => /Ordens Banc/.test(b))
    assert.ok(antes < 0 || antes < barra.length - 1, 'o aviso deve vir depois de Ordens Bancárias: ' + JSON.stringify(barra))
  } finally { await r.fechar() }
})

// v0.55.7: Anexo do Instrumento cancelado e "ic" fora das configurações: a caixa aparece desmarcada e o PDF não vai para o cancelado.
const CANCELADO = [[VAZIOS[0][0], VAZIOS[0][0] + '\n' + vazio(226, '9000004', 'Anexo Instrumento de Cobrança NF nº 965 (3412493)').replace(/svg\/documento_sem_conteudo\.svg/g, 'svg/documento_cancelado.svg')]]
test('T613 – CNPJ: "Instrumento de Cobrança" aparece desmarcado mesmo fora das configurações e o Anexo cancelado não recebe o PDF', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { documentosCnpj: 'sicaf,simples,tcu', instrumentoCobranca: true })
    const pagina = await abrirProcesso(r, BRIGHT, { arquivos: ARQUIVOS, trocas: CANCELADO })
    await documentoADireita(pagina, ATESTE, '3682060')
    await selecionarCnpj(r, pagina, /38\.292\.523\/0001-21/)
    const { janela, janelas } = await esperarJanela(pagina, /Incluir documentos do CNPJ/, 25000)
    assert.ok(janela, comConsola(r, janelas))
    assert.ok(janela.caixas.some(c => c.texto === 'Instrumento de Cobrança' && !c.marcada), comConsola(r, janela.caixas))
    await pagina.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); const c = [...h.shadowRoot.querySelectorAll('label.escolha')].find(l => l.textContent.trim() === 'Instrumento de Cobrança'); c.querySelector('input').click() })
    const depois = await esperarJanela(pagina, /PDF do Instrumento de Cobrança/, 5000)
    assert.ok(depois.janela && /Nota 965 → novo documento/.test(depois.janela.texto), comConsola(r, depois.janelas))
    assert.ok(!/3412493/.test(depois.janela.texto), depois.janela.texto)
  } finally { await r.fechar() }
})
