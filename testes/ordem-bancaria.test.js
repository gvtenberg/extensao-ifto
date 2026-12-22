const { test } = require('node:test')
const assert = require('node:assert/strict')
const ob = require('../comum/ordem-bancaria.js')
const { lerArvore } = require('../comum/sei.js')

// Trechos do texto como o pdf.js entrega o PDF do SIAFI (CONOB), com os espaços triplos e o cabeçalho repetido.
const PDF_NF = [
  '__   SIAFI2026-DOCUMENTO-CONSULTA-CONOB   (CONSULTA   ORDEM   BANCARIA)_______________',
  'DATA   EMISSAO   :   23Nov26   TIPO   OB:   11   NUMERO   :   2026OB000627',
  'FAVORECIDO   :   34779102/0001-79   -   C   M   S   MATOS   LTDA',
  'NUMERO   BANCARIO   :   006511551-1   PROCESSO   :   23236.019425/2022-48',
  'VALOR   :   152.481,30',
  'OBSERVACAO   DATA   SAQUE   BACEN:   23/11/26',
  'PAGAMENTO   DA   NF:   1299,   CONTRATO   Nº:   08/2022   -   REFERENTE   A   PRESTACAO   DE   SERVICO',
  'CONTINUA   ...',
  '__   SIAFI2026-DOCUMENTO-CONSULTA-CONOB   (CONSULTA   ORDEM   BANCARIA)_______________',
  'DATA   EMISSAO   :   23Nov26   TIPO   OB:   11   NUMERO   :   2026OB000999',
  'FAVORECIDO   :   34779102/0001-79   -   OUTRA   LTDA',
  'VALOR   :   1,00 '
].join('\n')
const PDF_PARCELA = [
  '__   SIAFI2026-DOCUMENTO-CONSULTA-CONOB   (CONSULTA   ORDEM   BANCARIA)_______________',
  'DATA   EMISSAO   :   03Dec26   TIPO   OB:   12   NUMERO   :   2026OB000673',
  'FAVORECIDO   :   00000000/0001-91   -   BANCO   DO   BRASIL   SA',
  'NUMERO   BANCARIO   :   006837599-9   PROCESSO   :   23236.014321/2026-71',
  'VALOR   :   10.200,00',
  'OBSERVACAO   DATA   SAQUE   BACEN:   03/12/26',
  'PAGAMENTO   DA   11ª   (DÉCIMA   PRIMEIRA)   PARCELA   DAS   BOLSAS   DO   PROGRAMA   NACIONAL   DE'
].join('\n')

test('lê os campos da OB pelo primeiro valor do PDF (D3)', () => {
  assert.deepEqual(ob.lerOrdemBancaria(PDF_NF), {
    ob: '2026OB000627', processo: '23236.019425/2022-48', cnpj: '34779102/0001-79', favorecido: 'C M S MATOS LTDA', nf: '1299', parcela: '', valor: 'R$ 152.481,30'
  })
  const parcela = ob.lerOrdemBancaria(PDF_PARCELA)
  assert.equal(parcela.parcela, '11')
  assert.equal(parcela.nf, '')
})

test('NF guardada como escrita e texto que não é OB', () => {
  assert.equal(ob.lerOrdemBancaria(PDF_NF.replace('NF:   1299,', 'NF:   008.724.752,')).nf, '008.724.752')
  assert.equal(ob.lerOrdemBancaria('NOTA FISCAL ELETRÔNICA'), null)
  assert.equal(ob.lerOrdemBancaria(PDF_NF.replace(/PROCESSO {3}: {3}\S+/, '')).processo, '')
})

test('nome da empresa sem LTDA, SA, ME e letra cortada (D4)', () => {
  assert.equal(ob.nomeDoFavorecido('C M S MATOS LTDA'), 'C M S MATOS')
  assert.equal(ob.nomeDoFavorecido('PRIMASOFT INFORMATICA LTDA.'), 'PRIMASOFT INFORMATICA')
  assert.equal(ob.nomeDoFavorecido('BANCO DO BRASIL SA'), 'BANCO DO BRASIL')
  assert.equal(ob.nomeDoFavorecido('FENIX ASSESSORIA & GESTAO EMPRESARIAL L'), 'FENIX ASSESSORIA & GESTAO EMPRESARIAL')
  assert.equal(ob.nomeDoFavorecido('ALFA COMERCIO ME EPP'), 'ALFA COMERCIO')
  assert.equal(ob.nomeDoFavorecido('XYZ S/A'), 'XYZ')
})

test('nome na árvore: NF, parcela ou OB, até 50 letras (D5)', () => {
  assert.equal(ob.nomeDaOrdemNaArvore(ob.lerOrdemBancaria(PDF_NF)), 'C M S MATOS - NF 1299')
  assert.equal(ob.nomeDaOrdemNaArvore(ob.lerOrdemBancaria(PDF_PARCELA)), 'REF PAGAMENTO 11ª PARCELA')
  assert.equal(ob.nomeDaOrdemNaArvore({ favorecido: 'ALFA LTDA', ob: '2026OB000700', nf: '', parcela: '' }), 'ALFA - OB 2026OB000700')
  assert.ok(ob.nomeDaOrdemNaArvore({ favorecido: 'EMPRESA DE NOME MUITO GRANDE MESMO PARA A ARVORE DO SEI LTDA', nf: '123456' }).length <= 50)
})

test('mesma OB em dois arquivos: a cópia fica na lista, desmarcada e com a nota (D6, v0.43.1)', () => {
  const a = { arquivo: 'OB 638.pdf', dados: { ob: '2026OB000638', processo: 'P1' } }
  const b = { arquivo: 'OB 638 (2).pdf', dados: { ob: '2026OB000638', processo: 'P1' } }
  const c = { arquivo: 'OB 640.pdf', dados: { ob: '2026OB000640', processo: 'P1' } }
  const sem = { arquivo: 'escaneado.pdf', dados: null }
  const lista = ob.semRepetidas([a, b, c, sem])
  assert.deepEqual(lista.map(item => item.arquivo), ['OB 638.pdf', 'OB 638 (2).pdf', 'OB 640.pdf', 'escaneado.pdf'])
  assert.equal(lista[0].fora, undefined)
  assert.equal(lista[1].fora, true)
  assert.equal(lista[1].nota, 'Mesma OB do arquivo "OB 638.pdf". Marque se quiser enviar mesmo assim.')
  assert.deepEqual(lista.filter(ob.ehParada).map(item => item.arquivo), ['OB 638.pdf', 'OB 640.pdf'])
  assert.deepEqual(ob.detalheDoResumo(lista[1]), { quem: 'OB 638', situacao: 'Não enviada', nota: 'Desmarcada na lista' })
  // A pessoa marcou a cópia: juntar mais arquivos depois não a desmarca de novo.
  lista[1].fora = false
  const depois = ob.semRepetidas([...lista, { arquivo: 'OB 641.pdf', dados: { ob: '2026OB000641', processo: 'P1' } }])
  assert.equal(depois[1].fora, false)
  assert.equal(depois.filter(ob.ehParada).length, 4)
})

// Árvore do SEI (nós como no SEI 5.0.4): processo aberto (com "Incluir Documento") ou fechado.
const ALTERAR = '<a href="controlador.php?acao=documento_alterar_recebido&id_documento=ID"><img title="Consultar/Alterar Documento Externo"></a>'
const no = (n, id, rotulo, icone, acoes = '', src = '') => `Nos[${n}] = new infraArvoreNo("DOCUMENTO","${id}","10","x","ifrVisualizacao","${rotulo}","Tipo","${icone}",null,null,true,true,null,null,null,"x");\nNos[${n}].src = '${src}';\n` + (acoes ? `Nos[${n}].acoes = '${acoes.replace('ID', id)}';\n` : '')
const arvore = aberto => lerArvore(
  'Nos[0] = new infraArvoreNo("PROCESSO","10",null,"x","ifrVisualizacao","23236.019425/2022-48","Tipo","svg/processo.svg",null,null,true,true,null,null,null,"x");\n' +
  `Nos[0].acoes = '${aberto ? '<a href="x"><img title="Incluir Documento"></a>' : '<a href="x"><img title="Consultar Processo"></a>'}';\n` +
  no(1, '1', 'Ordem Bancária C M S MATOS - NF 1298 (3366156)', 'svg/documento_pdf.svg', ALTERAR, 'controlador.php?acao=documento_download_anexo') +
  no(2, '2', 'Ordem Bancária C M S MATOS - NF 1299 (3366159)', 'svg/documento_sem_conteudo.svg', ALTERAR) +
  no(3, '3', 'Ordem Bancária C M S MATOS - NF 01299 (3366160)', 'svg/documento_sem_conteudo.svg', ALTERAR) +
  no(4, '4', 'Nota Fiscal 1299 (3366100)', 'svg/documento_pdf.svg', ALTERAR) +
  no(5, '5', 'Ordem Bancária REF PAGAMENTO 11ª PARCELA (3366200)', 'svg/documento_sem_conteudo.svg', ALTERAR) +
  no(6, '6', 'Ordem Bancária C M S MATOS - NF 1298 (3366300)', 'svg/documento_sem_conteudo.svg', '')
)

test('processo aberto pela ação "Incluir Documento" (D7)', () => {
  assert.equal(arvore(true).processoAberto, true)
  assert.equal(arvore(false).processoAberto, false)
  const decisao = ob.decidir(ob.candidatos(arvore(false), { nf: '1299' }), { nf: '1299' })
  assert.equal(decisao.acao, 'naoEnviar')
  assert.equal(decisao.motivo, 'O processo não está aberto nesta unidade.')
})

test('ações de incluir, reabrir e concluir vêm do nó do processo', () => {
  const raiz = 'Nos[0] = new infraArvoreNo("PROCESSO","10",null,"x","ifrVisualizacao","23236.019425/2022-48");\n'
  const link = acao => `controlador.php?acao=${acao}&amp;id_procedimento=10`
  const acoes = (...nomes) => `Nos[0].acoes = '${nomes.map(nome => `<a href="${link(nome)}"><img></a>`).join('')}';\n`
  const aberta = lerArvore(raiz + acoes('documento_escolher_tipo', 'procedimento_concluir'))
  assert.equal(aberta.processoAberto, true)
  assert.equal(aberta.linkConcluir, link('procedimento_concluir').replace('&amp;', '&'))
  assert.equal(aberta.linkReabrir, '')
  const fechada = lerArvore(raiz + acoes('procedimento_reabrir'))
  assert.equal(fechada.processoAberto, false)
  assert.equal(fechada.linkReabrir, link('procedimento_reabrir').replace('&amp;', '&'))
})

test('documentos em branco de mesma NF, sem zeros à esquerda; com arquivo à parte (D8, D11)', () => {
  const c = ob.candidatos(arvore(true), { nf: '1299' })
  assert.deepEqual(c.vazios.map(doc => doc.id), ['2', '3'])
  assert.deepEqual(c.comArquivo.map(doc => doc.id), [])
  const c1298 = ob.candidatos(arvore(true), { nf: '1298' })
  assert.deepEqual(c1298.vazios.map(doc => doc.id), [], 'sem "Consultar/Alterar" não serve')
  assert.deepEqual(c1298.comArquivo.map(doc => doc.id), ['1'])
  assert.deepEqual(ob.candidatos(arvore(true), { nf: '', parcela: '11', ob: '2026OB000673' }).vazios.map(doc => doc.id), ['5'])
  assert.equal(ob.mesmaOrdem({ rotulo: 'Ordem Bancária BANCO - OB 673 (1)' }, { nf: '', parcela: '', ob: '2026OB000673' }), true)
  assert.equal(ob.mesmaOrdem({ rotulo: 'Nota Fiscal 1299 (1)' }, { nf: '1299' }), false)
})

test('unidade que criou o documento pela página Alterar (D8)', () => {
  const html = '<input type="hidden" id="hdnIdUnidadeGeradoraProtocolo" name="hdnIdUnidadeGeradoraProtocolo" value="110000228"><a href="controlador.php?acao=x&infra_unidade_atual=110000225">'
  assert.equal(ob.criadoPorEstaUnidade(html), false)
  assert.equal(ob.criadoPorEstaUnidade(html, '110000228'), true)
  assert.equal(ob.criadoPorEstaUnidade('<p>sem campos</p>'), null)
})

test('decisão: usa o primeiro em branco da unidade, avisa os de outra unidade e pergunta se já há arquivo (D9 a D11)', () => {
  const doc = (id, n) => ({ id, rotulo: `Ordem Bancária X - NF 1 (${n})` })
  const dados = { nf: '1301', ob: '2026OB000670' }
  const outra = ob.decidir({ aberto: true, vazios: [{ doc: doc('9', '3400572'), daUnidade: false }] }, dados)
  assert.equal(outra.acao, 'criar')
  assert.deepEqual(outra.avisos, ['O documento vazio 3400572 foi criado por outra unidade; vou criar um novo. Peça à unidade que o criou para excluí-lo.'])
  const duas = ob.decidir({ aberto: true, vazios: [{ doc: doc('1', '11'), daUnidade: true }, { doc: doc('2', '12'), daUnidade: true }] }, dados)
  assert.equal(duas.acao, 'anexar')
  assert.equal(duas.doc.id, '1')
  assert.match(duas.avisos[0], /usei o primeiro \(11\)/)
  const jaTem = ob.decidir({ aberto: true, vazios: [], comArquivo: [doc('3', '13')] }, dados)
  assert.equal(jaTem.acao, 'criar')
  // v0.44.0 (D6): sem pergunta; o número SEI do documento que já está no processo.
  assert.equal(jaTem.jaNoProcesso, '13')
  assert.equal(jaTem.docJaNoProcesso.id, '3')
  assert.equal(ob.decidir({ aberto: true }, dados).jaNoProcesso, '')
})

test('concluir: OB não incluída vira nota, não impede; sem nenhuma feita, não conclui (v0.44.0, D2, D10)', () => {
  const P = '23236.019425/2022-48'
  const paradas = [
    { processo: P, ob: '2026OB000627', estado: 'incluida' },
    { processo: P, ob: '2026OB000670', estado: 'pulada' },
    { processo: 'outro', ob: '2026OB000630', estado: 'jaNoProcesso' },
    { processo: 'nada', ob: '2026OB000631', estado: 'erro' }
  ]
  assert.deepEqual(ob.podeConcluir(paradas, P), { pode: true, faltam: ['670'] })
  assert.equal(ob.textoNaoIncluidas(['670']), 'A OB 670 deste processo não foi incluída.')
  assert.equal(ob.textoNaoIncluidas(['670', '671', '672']), 'As OBs 670, 671 e 672 deste processo não foram incluídas.')
  assert.deepEqual(ob.podeConcluir(paradas, 'outro'), { pode: true, faltam: [] })
  assert.equal(ob.podeConcluir(paradas, 'nada').pode, false)
  assert.equal(ob.podeConcluir(paradas, 'nenhum').pode, false)
})

test('OBs do mesmo processo juntas, no lugar do primeiro arquivo; só a última do processo conclui (v0.44.0, D2)', () => {
  const item = (processo, ob) => ({ dados: processo ? { processo, ob } : null, erro: processo ? '' : 'não é OB', arquivo: ob })
  const itens = ob.agruparPorProcesso([item('A', '1'), item('B', '2'), item(null, 'x'), item('A', '3'), item('B', '4')])
  assert.deepEqual(itens.map(i => i.arquivo), ['1', '3', '2', '4', 'x'])
  assert.equal(ob.ultimaDoProcesso(itens, 0), false)
  assert.equal(ob.ultimaDoProcesso(itens, 1), true)
  assert.equal(ob.ultimaDoProcesso(itens, 3), true)
})

test('botões da parada: reabrir, incluir, concluir só na última do processo, resumo no fim (v0.44.0, D1 a D6)', () => {
  const b = estado => ob.botoesDaParada({ ultimaDoProcesso: true, ultimaDaLista: false, concluido: false, ...estado })
  assert.deepEqual(b({ situacao: 'fechado' }).meio, { texto: 'Reabrir e incluir', acao: 'reabrir' })
  assert.deepEqual(b({ situacao: 'incluir' }).meio, { texto: 'Incluir', acao: 'incluir' })
  assert.deepEqual(b({ situacao: 'incluida' }).meio, { texto: 'Concluir e próximo', acao: 'concluir' })
  assert.deepEqual(b({ situacao: 'jaNoProcesso', ultimaDaLista: true }).meio, { texto: 'Concluir e ver o resumo', acao: 'concluir' })
  assert.equal(b({ situacao: 'incluida', ultimaDoProcesso: false }).meio, null)
  assert.equal(b({ situacao: 'incluida', concluido: true }).meio, null)
  assert.equal(b({ situacao: 'naoAbriu' }).meio, null)
  assert.equal(b({ situacao: 'incluir' }).direita.texto, 'Próximo')
  assert.equal(b({ situacao: 'incluir', ultimaDaLista: true }).direita.texto, 'Ver o resumo')
})

test('PDFs de exemplo do SIAFI: processo, OB e nome na árvore (se existirem no computador)', async () => {
  const fs = require('node:fs')
  const path = require('node:path')
  const pasta = path.join(__dirname, '../ferramentas-de-teste/documentos-externos-sei')
  if (!fs.existsSync(pasta)) return
  const arquivos = fs.readdirSync(pasta).filter(nome => /^OB .*\.pdf$/.test(nome))
  if (!arquivos.length) return
  const { pathToFileURL } = require('node:url')
  globalThis.pdfjsWorker = await import(pathToFileURL(path.join(__dirname, '../bibliotecas/pdfjs/pdf.worker.min.mjs')).href)
  const pdfjs = await import(pathToFileURL(path.join(__dirname, '../bibliotecas/pdfjs/pdf.min.mjs')).href)
  const nomes = {}
  for (const arquivo of arquivos) {
    const documento = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(path.join(pasta, arquivo))), isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise
    let texto = ''
    for (let n = 1; n <= documento.numPages; n++) texto += (await (await documento.getPage(n)).getTextContent()).items.map(item => item.str + (item.hasEOL ? '\n' : ' ')).join('') + '\n'
    const dados = ob.lerOrdemBancaria(texto)
    assert.ok(dados && /^\d{5}\.\d{6}\/\d{4}-\d{2}$/.test(dados.processo), arquivo)
    assert.ok(arquivo.includes(dados.ob), arquivo)
    nomes[dados.ob] = ob.nomeDaOrdemNaArvore(dados)
  }
  const esperados = { '2026OB000627': 'C M S MATOS - NF 1299', '2026OB000667': 'BANCO DO BRASIL - NF 008.724.752', '2026OB000669': 'PRIMASOFT INFORMATICA - NF 3592', '2026OB000671': 'FENIX ASSESSORIA & GESTAO EMPRESARIAL - NF 1800', '2026OB000673': 'REF PAGAMENTO 11ª PARCELA' }
  for (const [numero, nome] of Object.entries(esperados)) if (nomes[numero]) assert.equal(nomes[numero], nome)
})

test('paradas: só OBs lidas com processo; anterior e próxima (D13) e linhas do resumo (D16)', () => {
  const itens = [
    { arquivo: 'a.pdf', dados: { ob: '2026OB000627', processo: 'P1' }, estado: 'incluida', resultado: 'incluída no documento vazio 3412345' },
    { arquivo: 'escaneado.pdf', dados: null, erro: 'Não consegui ler este PDF.' },
    { arquivo: 'c.pdf', dados: { ob: '2026OB000670', processo: 'P1' }, estado: 'erro', resultado: 'O SEI não salvou.', nota: 'arquivo repetido, enviado só uma vez' },
    { arquivo: 'd.pdf', dados: { ob: '2026OB000671', processo: '' }, erro: 'Não encontrei o número do processo no PDF.' }
  ]
  assert.equal(ob.primeiraParada(itens), 0)
  assert.equal(ob.outraParada(itens, 0, 1), 2)
  assert.equal(ob.outraParada(itens, 2, 1), -1)
  assert.equal(ob.outraParada(itens, 2, -1), 0)
  assert.deepEqual(itens.map(ob.detalheDoResumo), [
    { quem: 'OB 627', situacao: 'incluída no documento vazio 3412345', nota: '' },
    { quem: 'escaneado.pdf', situacao: 'Não enviada', nota: 'Não consegui ler este PDF.' },
    { quem: 'OB 670', situacao: 'Não enviada', nota: 'O SEI não salvou. · arquivo repetido, enviado só uma vez' },
    { quem: 'OB 671', situacao: 'Não enviada', nota: 'Não encontrei o número do processo no PDF.' }
  ])
})

test('revisão: NF sem número não casa com todo documento; "NF Nº"; unidade não conferida não é usada', () => {
  assert.equal(ob.lerOrdemBancaria(PDF_NF.replace('NF:   1299,', 'NF:   S/N,')).nf, '')
  assert.equal(ob.lerOrdemBancaria(PDF_NF.replace('NF:   1299,', 'NF   Nº   1299,')).nf, '1299')
  assert.equal(ob.mesmaOrdem({ rotulo: 'Ordem Bancária REF PAGAMENTO (1)' }, { nf: 'S/N', parcela: '', ob: '2026OB000700' }), false)
  const decisao = ob.decidir({ aberto: true, vazios: [{ doc: { id: '1', rotulo: 'Ordem Bancária X - NF 1 (11)' }, daUnidade: null }] }, { nf: '1' })
  assert.equal(decisao.acao, 'criar')
  assert.match(decisao.avisos[0], /Não consegui conferir qual unidade criou o documento vazio 11/)
  assert.equal(ob.criadoPorEstaUnidade('<input id="hdnIdUnidadeGeradoraProtocolo" value="5"><a href="x?infra_unidade_atual=5">', 'https://sei/sem-unidade'), true)
})

test('revisão: nome comprido perde letras da empresa, nunca a NF', () => {
  const nome = ob.nomeDaOrdemNaArvore({ favorecido: 'COMERCIAL DE ALIMENTOS E DISTRIBUIDORA DE PRODUTOS LTDA', nf: '123456' })
  assert.ok(nome.length <= 50)
  assert.match(nome, / - NF 123456$/)
})

// v0.48.0 (spec ordens-bancarias-arrastar, etapa 1): OB arrastada para a árvore.
test('arrastar: OB da NF com documento vazio da unidade vai para ele; sem vazio, documento novo (A3, A4)', () => {
  const dados = ob.lerOrdemBancaria(PDF_NF)
  const c = ob.candidatos(arvore(true), dados)
  const linha = ob.linhaArrastada({ dados, processo: dados.processo, vazios: c.vazios.map(doc => ({ doc, daUnidade: true })), comArquivo: c.comArquivo })
  assert.equal(linha.tipo, 'Ordem Bancária')
  assert.equal(linha.nomeArvore, 'C M S MATOS - NF 1299')
  assert.equal(linha.acao, 'anexar')
  assert.equal(linha.doc.id, '2')
  assert.match(linha.vaiPara, /^Vai para o documento vazio \d+\.$/)
  assert.equal(linha.fora, false)
  const nova = ob.linhaArrastada({ dados, processo: dados.processo })
  assert.equal(nova.acao, 'criar')
  assert.equal(nova.vaiPara, '')
  assert.equal(nova.fora, false)
})

test('arrastar: vazio de outra unidade = documento novo com aviso; vazio não conferido não é usado (A4)', () => {
  const dados = ob.lerOrdemBancaria(PDF_NF)
  const c = ob.candidatos(arvore(true), dados)
  const linha = ob.linhaArrastada({ dados, processo: dados.processo, vazios: c.vazios.map(doc => ({ doc, daUnidade: false })) })
  assert.equal(linha.acao, 'criar')
  assert.match(linha.avisos[0], /criado por outra unidade; vou criar um novo/)
  assert.equal(ob.linhaArrastada({ dados, processo: dados.processo, vazios: c.vazios.map(doc => ({ doc, daUnidade: null })) }).acao, 'criar')
})

test('arrastar: OB de outro processo, já com arquivo e repetida ficam desmarcadas com o motivo (A5 a A7)', () => {
  const dados = ob.lerOrdemBancaria(PDF_NF)
  const outro = ob.linhaArrastada({ dados, processo: '23236.000001/2026-11' })
  assert.equal(outro.fora, true)
  assert.equal(outro.acao, 'criar')
  assert.equal(outro.processoOutro, '23236.019425/2022-48')
  assert.equal(outro.nota, 'Esta OB é do processo 23236.019425/2022-48.')
  const doProcesso = ob.candidatos(arvore(true), { nf: '1298' })
  const ja = ob.linhaArrastada({ dados: { ...dados, nf: '1298' }, processo: dados.processo, vazios: [], comArquivo: doProcesso.comArquivo })
  assert.equal(ja.fora, true)
  assert.equal(ja.nota, 'Já existe a Ordem Bancária da NF 1298 com arquivo neste processo.')
  const repetidas = ob.semRepetidas([{ arquivo: 'a.pdf', dados }, { arquivo: 'b.pdf', dados }])
  const copia = ob.linhaArrastada({ dados, processo: dados.processo, repetida: repetidas[1].nota })
  assert.equal(copia.fora, true)
  assert.match(copia.nota, /Mesma OB do arquivo "a.pdf"/)
  assert.equal(repetidas[0].fora, undefined)
  // sem NF: a referência é a OB
  assert.match(ob.linhaArrastada({ dados: { ...dados, nf: '' }, processo: dados.processo, comArquivo: [{ rotulo: 'x (1)' }] }).nota, /da OB 627 com arquivo/)
})

test('arrastar: PDF de OB solto num documento em branco avisa processo ou NF diferente (A8)', () => {
  const dados = ob.lerOrdemBancaria(PDF_NF)
  const aviso = rotulo => ob.avisoDoVazio({ dados, processo: dados.processo, rotulo })
  assert.equal(aviso('Ordem Bancária C M S MATOS - NF 1299 (3400572)'), '')
  assert.match(aviso('Ordem Bancária C M S MATOS - NF 1300 (3400572)'), /Esta OB é da NF 1299/)
  assert.match(aviso('Anexo (3400572)'), /não é desse tipo/)
  assert.match(ob.avisoDoVazio({ dados, processo: '23236.000001/2026-11', rotulo: 'Ordem Bancária NF 1299 (1)' }), /do processo 23236.019425\/2022-48, não deste/)
  assert.equal(ob.avisoDoVazio({ dados: null, processo: 'x', rotulo: 'x' }), '')
})

// v0.55.1: a árvore não mostra o número da OB; com a mesma NF, a pessoa decide e a extensão não conclui sozinha.
test('OB com a mesma NF já no processo: não conclui sozinha (pode ser outra OB)', () => {
  const paradas = [{ processo: 'p', estado: 'incluida' }, { processo: 'p', estado: 'jaNoProcesso', conferirNf: true }]
  assert.equal(ob.podeConcluirSozinho(paradas, 'p'), false)
  assert.equal(ob.podeConcluirSozinho([{ processo: 'p', estado: 'incluida' }, { processo: 'p', estado: 'jaNoProcesso' }], 'p'), true)
  assert.equal(ob.podeConcluirSozinho([{ processo: 'p', estado: 'pulada' }], 'p'), false)
})

// v0.56.2: o CONDOC gera o mesmo PDF com outro título; os dois contam como OB, e um CONDOC de outro documento não.
test('reconhece a OB do CONOB e do CONDOC', () => {
  const condoc = PDF_NF.replace(/CONSULTA-CONOB   \(CONSULTA   ORDEM   BANCARIA\)/g, 'CONSULTA-CONDOC   (CONSULTA   DOCUMENTO)')
  assert.notEqual(ob.lerOrdemBancaria(condoc), null)
  assert.equal(ob.lerOrdemBancaria(condoc).ob, '2026OB000627')
  const ne = '__ SIAFI2026-DOCUMENTO-CONSULTA-CONDOC (CONSULTA DOCUMENTO)___\nDATA EMISSAO : 23Nov26 NUMERO : 2026NE000084'
  assert.equal(ob.lerOrdemBancaria(ne), null)
})
