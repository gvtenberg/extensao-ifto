const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const sicaf = require('../comum/sicaf.js')
const { textoDoHtml } = require('../comum/ajudas.js')
const textoDaPagina = html => textoDoHtml(html, { linhas: true })
const { lerArvore } = require('../comum/sei.js')
const PASTA = path.join(__dirname, '../ferramentas-de-teste')

// v0.10.0: etapa 1 do SICAF automático.
test('CNPJ: dígitos verificadores, formato e IFTO', () => {
  assert.equal(sicaf.cnpjValido('14.159.957/0006-02'), true)
  assert.equal(sicaf.cnpjValido('14159957000602'), true)
  assert.equal(sicaf.cnpjValido('14.159.957/0006-03'), false)
  assert.equal(sicaf.cnpjValido('11111111111111'), false)
  assert.equal(sicaf.cnpjValido('1415995700060'), false)
  assert.equal(sicaf.formatarCnpj('10742006000350'), '10.742.006/0003-50')
  assert.equal(sicaf.ehDoIfto('10.742.006/0001-98'), true)
  assert.equal(sicaf.ehDoIfto('14.159.957/0006-02'), false)
})

test('acharCnpjs: só formatados e válidos, na ordem, sem repetir', () => {
  const texto = 'Emitente 31.302.907/0001-39 tomador 10.742.006/0003-50 de novo 31.302.907/0001-39 errado 31.302.907/0001-38 chave 53261031302907000139550010000000631158625875'
  assert.deepEqual(sicaf.acharCnpjs(texto), ['31302907000139', '10742006000350'])
})

test('tipo, número SEI e nota pelo nome na árvore', () => {
  assert.equal(sicaf.tipoNaArvore('Nota fiscal nº 063 CHC SOLUÇOES EM SERV. E COM. LTDA (3375105)'), 'nota')
  assert.equal(sicaf.tipoNaArvore('Ateste Fatura Materiais 3375107'), 'ateste')
  assert.equal(sicaf.tipoNaArvore('Fatura 1234 EMPRESA LTDA (3400001)'), 'nota') // v0.37.0
  // v0.55.5: boleto também é nota; sem "nº" no nome, "dez. 2026" não é o número do Instrumento de Cobrança
  assert.equal(sicaf.tipoNaArvore('Boleto CIEE dez. 2026 (3400002)'), 'nota')
  assert.equal(sicaf.numeroDoIc('Boleto CIEE dez. 2026 (3400002)'), '')
  assert.equal(sicaf.numeroDoIc('Boleto nº 55 CIEE (3400002)'), '55')
  // Nome real (usuário, 15/12/2026): o número é o do boleto inteiro, sem empresa no nome
  const boleto = 'Boleto nº 109/69057787-1 - Dez/2026 (3400003)'
  assert.equal(sicaf.tipoNaArvore(boleto), 'nota')
  assert.equal(sicaf.numeroDoIc(boleto), '109/69057787-1')
  assert.deepEqual(sicaf.lerRotuloDaNota(boleto), { numero: '109/69057787-1', fornecedor: '' })
  assert.equal(sicaf.mesmoNumero(sicaf.numeroDoIc(boleto), '109/69057787-1'), true)
  assert.deepEqual(sicaf.lerRotuloDaNota('Fatura nº 1234 EMPRESA LTDA (3400001)'), { numero: '1234', fornecedor: 'EMPRESA LTDA' })
  assert.equal(sicaf.tipoNaArvore('Folha de Encaminhamento 269 (3376800)'), 'folha')
  assert.equal(sicaf.tipoNaArvore('Sicaf CHC SOLUCOES (3376789)'), 'sicaf')
  assert.equal(sicaf.tipoNaArvore('E-mail 3374972'), null)
  assert.equal(sicaf.numeroSei('Ateste Fatura Materiais 3375107'), '3375107')
  assert.deepEqual(sicaf.lerRotuloDaNota('Nota fiscal nº 063 CHC SOLUÇOES EM SERV. E COM. LTDA (3375105)'), { numero: '63', fornecedor: 'CHC SOLUÇOES EM SERV. E COM. LTDA' })
  assert.deepEqual(sicaf.lerRotuloDaNota('Nota fiscal nº 3.626 HM COMERCIO IMPORTACAO E EXPORTACAO LTDA (3384844)'), { numero: '3626', fornecedor: 'HM COMERCIO IMPORTACAO E EXPORTACAO LTDA' })
})

test('textoDoHtml e lerAteste (modelos de materiais e de serviços)', () => {
  const html = '<p>Empresa: HM COMERCIO</p><p>CNPJ: 14.159.957/0006-02</p><p>N&uacute;mero da nota fiscal: 3.626 ( 3384844 )</p>' +
    '<p>Nota de Empenho: 2026NE174 ( 3339685 )</p><p>Valor da nota fiscal: R$&nbsp;914,60 (novecentos)</p>'
  assert.deepEqual(sicaf.lerAteste(textoDaPagina(html)), [{
    empresa: 'HM COMERCIO', cnpj: '14159957000602', notas: ['3626'], seis: ['3384844'], empenhos: ['2026NE174'], valores: ['914,60'], empenhosSei: { '2026NE174': { id: '', numero: '3339685' } }, empenhoDasNotas: ['2026NE174'], data: ''
  }])
  const servicos = 'Empresa: VICENTE FILHO SOARES\nCNPJ: 15.267.066/0001-10\nNúmero da nota fiscal: 121\nNúmero do empenho: 2026NE14\nValor da nota fiscal: 3.589,00 (três mil)'
  assert.deepEqual(sicaf.lerAteste(servicos)[0], {
    empresa: 'VICENTE FILHO SOARES', cnpj: '15267066000110', notas: ['121'], seis: [], empenhos: ['2026NE14'], valores: ['3.589,00'], empenhoDasNotas: ['2026NE14'], data: ''
  })
  // v0.41.0: data do ateste = dia da assinatura no SEI (não o "Palmas, 09 de setembro" digitado).
  const assinado = servicos + '\nPalmas, 09 de setembro de 2026.\nDocumento assinado eletronicamente por Laecio Vieira, Gerente, em 09/11/2026, às 14:26, conforme horário oficial'
  assert.equal(sicaf.lerAteste(assinado)[0].data, '09/11/2026')
  const duasNotas = 'Empresa: CHC\nCNPJ: 31.302.907/0001-39\nNúmero das notas fiscais: 063 ( 3375105 ) e 064 ( 3375106 )'
  const item = sicaf.lerAteste(duasNotas)[0]
  assert.deepEqual([item.notas, item.seis], [['63', '64'], ['3375105', '3375106']])
})

// v0.60.19: o ateste liga o documento do empenho e diz se o material é de consumo imediato.
test('lerAteste: link do empenho no SEI e consumo imediato', () => {
  const html = '<p>Empresa: X</p><p>Nota de Empenho: <strong>2026NE000166</strong> (<a class="ancora_sei" id="lnkSei3608098" href="x">3333075</a>)</p>'
  const ler = (frase = '') => sicaf.lerAteste(textoDaPagina(html + `<p>${frase}</p>`), sicaf.linksDoSei(html))[0]
  assert.deepEqual(ler().empenhosSei, { '2026NE166': { id: '3608098', numero: '3333075' } })
  for (const frase of ['Obs.: o material das referidas notas fiscais é destinado ao consumo imediato e, portanto, não entra no estoque do Almoxarifado.', 'As frutas recebidas são destinadas ao consumo&nbsp;imediato dos estudantes.']) assert.equal(ler(frase).consumoImediato, true, frase)
  for (const frase of ['', 'O material não é destinado ao consumo imediato.']) assert.equal(ler(frase).consumoImediato, undefined, frase)
})

test('nomes parecidos: abreviações e acentos', () => {
  assert.equal(sicaf.nomesParecidos('CHC SOLUÇOES EM SERV. E COM. LTDA', 'CHC SOLUCOES EM SERVICOS E COMERCIO LTDA'), true)
  assert.equal(sicaf.nomesParecidos('HM COMERCIO IMPORTACAO E EXPORTACAO LTDA', 'HM COMERCIO IMPORTACAO E EXPORTACAO LTDA.'), true)
  assert.equal(sicaf.nomesParecidos('CHC Soluções', 'TRIUNFO ILUMINAÇÃO LTDA'), false)
  // v0.43.0: razão social com iniciais (Sicaf) e nome inteiro (nota).
  assert.equal(sicaf.nomesParecidos('ARNOU ARAUJO ROCHA', 'A A ROCHA LTDA'), true)
  assert.equal(sicaf.nomesParecidos('A A ROCHA LTDA', 'ARNOU ARAUJO ROCHA LTDA'), true)
  assert.equal(sicaf.nomesParecidos('B A ROCHA LTDA', 'ARNOU ARAUJO ROCHA'), false)
  assert.equal(sicaf.nomesParecidos('A A ROCHA LTDA', 'ARNOU ARAUJO SILVA'), false)
})

const arvoreExemplo = [
  { id: '1', rotulo: 'Nota fiscal nº 063 CHC SOLUÇOES EM SERV. E COM. LTDA (3375105)', temArquivo: true },
  { id: '2', rotulo: 'Ateste Fatura Materiais 3375107', feitoNoSei: true },
  { id: '3', rotulo: 'Sicaf CHC (3376789)', temArquivo: true },
  { id: '4', rotulo: 'Folha de Encaminhamento 269 (3376800)', feitoNoSei: true },
  { id: '5', rotulo: 'Nota fiscal nº 3.626 HM COMERCIO IMPORTACAO E EXPORTACAO LTDA (3384844)', temArquivo: true },
  { id: '6', rotulo: 'Nota fiscal nº 70 CHC SOLUÇOES EM SERV. E COM. LTDA (3384900)', temArquivo: true },
  { id: '7', rotulo: 'Ateste Fatura Materiais 3384848', feitoNoSei: true },
  { id: '8', rotulo: 'Ateste Fatura Materiais 3384901', feitoNoSei: true },
  { id: '9', rotulo: 'Sicaf CHC SOLUCOES (3384950)', temArquivo: true },
  { id: '10', rotulo: 'Anexo Instrumento de Cobrança NF nº 70 CHC (3384951)', temArquivo: true },
  { id: '11', rotulo: 'Sicaf (3385629)', semConteudo: true }
]

test('situação: só depois da última Folha; Sicaf com o CNPJ no PDF; Anexo pelo número', () => {
  const atestes = {
    7: [{ empresa: 'HM COMERCIO', cnpj: '14159957000602', notas: ['3626'], seis: ['3384844'], empenhos: [], valores: [] }],
    8: [{ empresa: 'CHC SOLUCOES', cnpj: '31302907000139', notas: ['70'], seis: [], empenhos: [], valores: [] }]
  }
  const situacao = sicaf.situacaoDoProcesso(arvoreExemplo, { atestes, cnpjsDosSicafs: { 9: ['31302907000139'] } })
  assert.deepEqual(situacao.notas.map(n => [n.numero, n.cnpj, n.temSicaf, n.anexoFeito]), [['3626', '14159957000602', false, false], ['70', '31302907000139', true, true]])
  // v0.17.6: sem Consulta com o PDF do Simples, a nota 70 também fica pendente.
  assert.deepEqual(situacao.pendentes.map(n => n.numero), ['3626', '70'])
  assert.deepEqual(situacao.sicafs.map(doc => doc.id), ['9'])
  assert.equal(sicaf.textoDoAviso(1), '1 nota sem SICAF ou Simples')
  assert.equal(sicaf.textoDoAviso(2), '2 notas sem SICAF ou Simples')
  // v0.37.0: uma busca por empresa
  assert.equal(sicaf.textoDoAviso([{ cnpj: '1' }, { cnpj: '1' }]), '1 empresa sem SICAF ou Simples (2 notas)')
  assert.equal(sicaf.textoDoAviso([{ cnpj: '1' }, { cnpjNota: '2' }]), '2 empresas sem SICAF ou Simples')
  assert.equal(sicaf.textoDaBusca([{ cnpjEscolhido: '07783734000133' }, { cnpjEscolhido: '07783734000133' }]), 'Buscar SICAF e Simples de 1 empresa (2 notas)')
  assert.equal(sicaf.textoDaBusca([{ cnpjEscolhido: '1' }]), 'Buscar SICAF e Simples de 1 empresa (1 nota)')
  // Sem ateste: a nota fica pendente (o CNPJ vem do PDF da nota, na etapa 3).
  assert.equal(sicaf.situacaoDoProcesso(arvoreExemplo).pendentes.length, 2)
})

test('situacaoDoProcesso: fatura sem número no nome da árvore usa o número e a empresa do ateste (fatura 5971)', () => {
  const documentos = [
    { id: '1', rotulo: 'Fatura (3500001)', temArquivo: true },
    { id: '2', rotulo: 'Ateste Fatura 3500002', feitoNoSei: true }
  ]
  const atestes = { 2: [{ empresa: 'TELECOMUNICACOES BRASILIA', cnpj: '18843645000151', notas: ['5971'], seis: ['3500001'], empenhos: [], valores: [] }] }
  const [nota] = sicaf.situacaoDoProcesso(documentos, { atestes }).notas
  assert.deepEqual([nota.numero, nota.numeroIc, nota.fornecedor], ['5971', '5971', 'TELECOMUNICACOES BRASILIA'])
})

test('árvore guardada do processo 23236.023830/2025-11: HM pendente, CHC feita (se existir no computador)', () => {
  const caminho = path.join(PASTA, 'paginas-sei/SEI - Árvore Montar.html')
  const ateste = path.join(PASTA, 'paginas-sei/SEI-ateste-nota-materiais.html')
  if (!fs.existsSync(caminho) || !fs.existsSync(ateste)) return
  const { documentos } = lerArvore(fs.readFileSync(caminho, 'latin1'))
  const idAteste = documentos.find(doc => doc.rotulo.includes('3384848')).id
  const atestes = { [idAteste]: sicaf.lerAteste(textoDaPagina(fs.readFileSync(ateste, 'utf8'))) }
  const situacao = sicaf.situacaoDoProcesso(documentos, { atestes })
  assert.deepEqual(situacao.pendentes.map(n => [n.numero, n.cnpj, n.sei]), [['3626', '14159957000602', '3384844']])
  assert.match(situacao.pendentes[0].link, /documento_download_anexo/)
  assert.equal(situacao.sicafs.length, 0)
})

// v0.11.0: etapa 2 (CNPJ selecionado).
test('cnpjDaSelecao: só um CNPJ, com ou sem pontos, e confere os dígitos', () => {
  assert.deepEqual(sicaf.cnpjDaSelecao(' 14.159.957/0006-02 '), { cnpj: '14159957000602', valido: true })
  assert.deepEqual(sicaf.cnpjDaSelecao('14159957000602'), { cnpj: '14159957000602', valido: true })
  assert.deepEqual(sicaf.cnpjDaSelecao('CNPJ: 14.159.957/0006-02.'), { cnpj: '14159957000602', valido: true })
  assert.deepEqual(sicaf.cnpjDaSelecao('14.159.957/0006-03'), { cnpj: '14159957000603', valido: false })
  assert.equal(sicaf.cnpjDaSelecao('Nota 14.159.957/0006-02 e 31.302.907/0001-39'), null)
  assert.equal(sicaf.cnpjDaSelecao('030.123.456-06'), null)
  assert.equal(sicaf.cnpjDaSelecao(''), null)
})

// v0.12.0: etapa 3 (CNPJ da nota e conferência com o ateste).
const notaChc = 'DANFE CHC SOLUCOES EM SERVICOS E COMERCIO LTDA Nº 000.000.063 CNPJ 31.302.907/0001-39 ' +
  'INSTITUTO FEDERAL DE EDUCACAO 10.742.006/0003-50 VALOR TOTAL DA NOTA 1.250,00 Empenho 2026NE173 Transportadora 34.028.316/6866-92'
const atesteChc = { empresa: 'CHC SOLUÇOES EM SERV. E COM. LTDA', cnpj: '31302907000139', notas: ['63'], seis: [], empenhos: ['2026NE173'], valores: ['1.250,00'] }

test('conferirNota: tudo igual, sem avisos; emitente antes da transportadora', () => {
  const resultado = sicaf.conferirNota(notaChc, atesteChc)
  assert.equal(resultado.cnpj, '31302907000139')
  assert.equal(resultado.escolher, false)
  assert.deepEqual(resultado.avisos, [])
})

test('conferirNota: diferenças em vermelho; nome só em amarelo', () => {
  const ateste = { ...atesteChc, empresa: 'OUTRA EMPRESA QUALQUER', cnpj: '14159957000602', notas: ['64'], empenhos: ['2026NE999'], valores: ['9,99'] }
  const resultado = sicaf.conferirNota(notaChc, ateste)
  assert.equal(resultado.escolher, true)
  assert.deepEqual(resultado.opcoes, ['31302907000139', '14159957000602'])
  assert.deepEqual(resultado.avisos.map(aviso => aviso.nivel), ['vermelho', 'vermelho', 'vermelho', 'vermelho', 'amarelo'])
  assert.match(resultado.avisos[0].texto, /CNPJ diferente/)
})

test('conferirNota: CNPJs só com algarismos (fatura 5971) contam; fora das notas, não', () => {
  const texto = 'Fatura de telecomunicação CNPJ: 18843645000151 Cliente INSTITUTO FEDERAL CNPJ/CPF 10742006000350 chave 53261031302907000139550010000000631158625875 Nº Nota: 5971'
  const resultado = sicaf.conferirNota(texto, null)
  assert.equal(resultado.cnpj, '18843645000151')
  assert.deepEqual(resultado.avisos.filter(aviso => aviso.nivel === 'vermelho'), [])
  assert.deepEqual(sicaf.acharCnpjs(texto), [])
})

test('conferirNota: tomador de outra unidade do IFTO ou sem o Campus Palmas', () => {
  const reitoria = sicaf.conferirNota(notaChc.replace('10.742.006/0003-50', '10.742.006/0001-98'), atesteChc)
  assert.match(reitoria.avisos[0].texto, /outra unidade do IFTO \(CNPJ 10\.742\.006\/0001-98\)/)
  const sem = sicaf.conferirNota(notaChc.replace('10.742.006/0003-50', ''), atesteChc)
  assert.match(sem.avisos[0].texto, /não tem o CNPJ do Campus Palmas/)
})

test('conferirNota: nota escaneada pede para conferir o CNPJ; sem ateste só avisa', () => {
  const imagem = sicaf.conferirNota('  1 2 ', atesteChc)
  assert.deepEqual([imagem.cnpj, imagem.escolher, imagem.avisos[0].nivel], ['31302907000139', true, 'amarelo'])
  const semAteste = sicaf.conferirNota(notaChc, null)
  assert.deepEqual([semAteste.cnpj, semAteste.escolher, semAteste.avisos.map(a => a.nivel)], ['31302907000139', false, ['amarelo']])
})

test('nota sem empenho escrito não é conferida pelo empenho', () => {
  const resultado = sicaf.conferirNota(notaChc.replace('Empenho 2026NE173', ''), { ...atesteChc, empenhos: ['2026NE1'] })
  assert.deepEqual(resultado.avisos, [])
  assert.deepEqual(sicaf.empenhosDoTexto('NE: 2026 NE 000174 e 2026NE14'), ['2026NE174', '2026NE14'])
})

test('agruparPorFornecedor: um conjunto por CNPJ', () => {
  const grupos = sicaf.agruparPorFornecedor([{ cnpj: 'A', numero: '63', fornecedor: 'CHC' }, { cnpj: 'B', numero: '1' }, { cnpj: 'A', numero: '64' }, { cnpj: null }])
  assert.deepEqual(grupos.map(g => [g.cnpj, g.nome, g.notas.map(n => n.numero)]), [['A', 'CHC', ['63', '64']], ['B', '', ['1']]])
})

test('notas fiscais de exemplo: CNPJ do emitente e Campus Palmas como tomador (se existirem no computador)', async () => {
  const pasta = path.join(PASTA, 'notas-fiscais')
  if (!fs.existsSync(pasta)) return
  const { pathToFileURL } = require('node:url')
  // Igual a sites/sei/pdf-texto.js: o pdf.js trabalha sem "worker" separado.
  globalThis.pdfjsWorker = await import(pathToFileURL(path.join(__dirname, '../bibliotecas/pdfjs/pdf.worker.min.mjs')).href)
  const pdfjs = await import(pathToFileURL(path.join(__dirname, '../bibliotecas/pdfjs/pdf.min.mjs')).href)
  const texto = async arquivo => {
    const documento = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(path.join(pasta, arquivo))), isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise
    let saida = ''
    for (let n = 1; n <= documento.numPages; n++) saida += (await (await documento.getPage(n)).getTextContent()).items.map(item => item.str + (item.hasEOL ? '\n' : ' ')).join('') + '\n'
    return saida
  }
  const esperados = {
    '16___2026000001624___IFTO_PALMAS.pdf': '04795101000157',
    'NFe___63___CHC_Solucoes___Empenho_1.pdf': '31302907000139',
    'NF_IFTO_NOV2026.pdf': '15267066000110',
    'NF_n__547022_Abastecimento_Outubro_2026.pdf': '05340639000130',
    'NF_Volus_Servicos.pdf': '03817702000150',
    '5971_IF_PALMAS_TO.pdf': '18843645000151'
  }
  for (const [arquivo, cnpj] of Object.entries(esperados)) {
    if (!fs.existsSync(path.join(pasta, arquivo))) continue
    const resultado = sicaf.conferirNota(await texto(arquivo), null)
    assert.equal(resultado.cnpj, cnpj, arquivo)
    assert.deepEqual(resultado.avisos.filter(aviso => aviso.nivel === 'vermelho'), [], arquivo)
  }
})

// v0.13.0: etapa 4 (SICAF).
test('paginaDoCompras pelo endereço', () => {
  assert.equal(sicaf.paginaDoCompras('https://www3.comprasnet.gov.br/sicaf-web/private/geral/consultarSituacaoFornecedor.jsf'), 'consulta')
  assert.equal(sicaf.paginaDoCompras('https://www3.comprasnet.gov.br/sicaf-web/private/index.jsf'), 'sicaf')
  assert.equal(sicaf.paginaDoCompras('https://www3.comprasnet.gov.br/sicaf-web/public/pages/acessoNegado.jsf'), 'acessoNegado')
  assert.equal(sicaf.paginaDoCompras('https://comprasnet.gov.br/seguro/loginPortalUASG.asp'), 'login')
  assert.equal(sicaf.paginaDoCompras('https://cnetmobile.estaleiro.serpro.gov.br/comprasnet-area-trabalho-web/seguro/governo/area-trabalho'), 'areaDeTrabalho')
  assert.equal(sicaf.paginaDoCompras('https://sso.acesso.gov.br/login?client_id=comprasnet.gov.br&authorization_id=1a'), 'loginGovBr')
  assert.equal(sicaf.paginaDoCompras('https://sso.acesso.gov.br/authorize'), null)
  assert.equal(sicaf.paginaDoCompras('não é endereço'), null)
})

test('nome do arquivo, linha do resultado e PDF do SICAF', () => {
  assert.equal(sicaf.nomeDoPdfSicaf('14.159.957/0006-02', new Date(2026, 10, 3)), 'consultarSituacaoFornecedor_14159957000602_2026-11-03.pdf')
  assert.deepEqual(sicaf.lerLinhaDoResultado(' 14.159.957/0006-02 - HM COMERCIO IMPORTACAO E EXPORTACAO LTDA. '), { cnpj: '14159957000602', nome: 'HM COMERCIO IMPORTACAO E EXPORTACAO LTDA.' })
  assert.equal(sicaf.lerLinhaDoResultado('Fornecedor'), null)
  // v0.17.5: linha inteira com o script do SICAF não suja o nome
  assert.equal(sicaf.lerLinhaDoResultado('14.159.957/0006-02 - HM COMERCIO LTDA.Relatórios Situação do FornecedorproximoPasso = function() {PrimeFaces.ab({})}').nome, 'HM COMERCIO LTDA.')
  const texto = 'Dados do Fornecedor\nCNPJ: 14.159.957/0006-02 DUNS®: 893438672\nRazão Social: HM COMERCIO IMPORTACAO E EXPORTACAO LTDA.\nNome Fantasia:'
  assert.deepEqual(sicaf.lerPdfDoSicaf(texto), { cnpj: '14159957000602', razaoSocial: 'HM COMERCIO IMPORTACAO E EXPORTACAO LTDA.' })
})

test('base64 vai e volta', () => {
  const bytes = new Uint8Array(70000).map((_, i) => (i * 7) % 256)
  assert.deepEqual(sicaf.deBase64(sicaf.paraBase64(bytes)), bytes)
})

test('resultado guardado do SICAF: linha do fornecedor (se existir no computador)', () => {
  const caminho = path.join(PASTA, 'pagina-compras/SICAF - Sistema de Cadastramento Unificado de Fornecedores3.html')
  if (!fs.existsSync(caminho)) return
  const html = fs.readFileSync(caminho, 'utf8')
  const rotulo = /id="form:fornecedores:0:j_idt202"[^>]*>([^<]*)</.exec(html)[1]
  assert.deepEqual(sicaf.lerLinhaDoResultado(rotulo), { cnpj: '14159957000602', nome: 'HM COMERCIO IMPORTACAO E EXPORTACAO LTDA.' })
})

test('manifest: acesso opcional ao Compras, ao Simples Nacional e ao Compras IFTO (v0.19.0) igual às origens das regras', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '../manifest.json'), 'utf8'))
  assert.deepEqual(manifest.optional_host_permissions, [...sicaf.ORIGENS_COMPRAS, ...require('../comum/simples-nacional.js').ORIGENS_SIMPLES, ...require('../comum/compras-ifto.js').ORIGENS_COMPRAS, ...sicaf.ORIGENS_GOVBR, ...require('../comum/impressao.js').ORIGENS_TODOS, ...require('../comum/portal-nfe.js').ORIGENS_PORTAL])
  assert.deepEqual(manifest.optional_permissions, ['downloads'])
})

// v0.14.0: etapa 5 (inclusão no SEI).
test('nomes na árvore: até 50 letras, sem cortar palavra', () => {
  assert.equal(sicaf.nomeDoSicaf('HM COMERCIO IMPORTACAO E EXPORTACAO LTDA.'), 'HM COMERCIO IMPORTACAO E EXPORTACAO LTDA')
  assert.equal(sicaf.nomeDoAnexo('63', 'CHC Soluções'), 'Instrumento de Cobrança NF nº 63 CHC Soluções')
  assert.equal(sicaf.nomeDoAnexo('12', 'CHC', 'Fatura nº 12 CHC (3400001)'), 'Instrumento de Cobrança Fatura nº 12 CHC') // v0.37.0
  const longo = sicaf.nomeDoAnexo('63', 'CHC SOLUÇOES EM SERV. E COM. LTDA')
  assert.equal(longo, 'Instrumento de Cobrança NF nº 63 CHC SOLUÇOES EM')
  assert.ok(longo.length <= 50)
  assert.equal(sicaf.nomeNaArvore('x'.repeat(60)).length, 50)
})

test('documentos: Sicaf e Consulta (com PDF) por fornecedor, Anexo por nota sem Anexo', () => {
  const fornecedores = [
    { cnpj: 'A', nomeNoSicaf: 'CHC LTDA.', temPdf: true, temSimples: true, nomeConsulta: 'Simples Nacional CHC LTDA', notas: [{ numero: '63', fornecedor: 'CHC' }, { numero: '64', fornecedor: 'CHC' }, { numero: '65', anexoFeito: true }] },
    { cnpj: 'B', nomeNoSicaf: 'SEM PDF', temPdf: false, temSimples: false, notas: [] }
  ]
  assert.deepEqual(sicaf.documentosParaIncluir(fornecedores).map(d => [d.tipo, d.nomeArvore]), [
    ['Sicaf', 'CHC LTDA'], ['Consulta', 'Simples Nacional CHC LTDA'], ['Anexo', 'Instrumento de Cobrança NF nº 63 CHC'], ['Anexo', 'Instrumento de Cobrança NF nº 64 CHC']
  ])
  // Fora da CGOC: só o que o botão pediu.
  assert.deepEqual(sicaf.documentosParaIncluir(fornecedores, { simples: false, anexo: false }).map(d => d.tipo), ['Sicaf'])
  assert.deepEqual(sicaf.documentosParaIncluir(fornecedores, { sicaf: false, anexo: false }).map(d => d.tipo), ['Consulta'])
})

test('situação: Consulta com o PDF do Simples conta pela raiz do CNPJ (matriz ou filial)', () => {
  const atestes = { 8: [{ empresa: 'CHC SOLUCOES', cnpj: '31302907000139', notas: ['70'], seis: [], empenhos: [], valores: [] }] }
  const documentos = [...arvoreExemplo, { id: '12', rotulo: 'Consulta Simples Nacional CHC (3385700)', temArquivo: true }]
  const situacao = sicaf.situacaoDoProcesso(documentos, { atestes, cnpjsDosSicafs: { 9: ['31302907000139'] }, cnpjsDasConsultas: { 12: ['31302907000210'] } })
  assert.deepEqual(situacao.notas.find(n => n.numero === '70').temConsulta, true)
  assert.deepEqual(situacao.pendentes.map(n => n.numero), ['3626'])
  assert.deepEqual(situacao.consultas.map(doc => doc.id), ['12'])
})

test('resposta do envio do arquivo ao SEI e linha da tabela de anexos', () => {
  const upload = sicaf.lerRespostaDoUpload('<html><body>abc123.tmp#consultarSituacaoFornecedor_1.pdf#application/pdf#105000#13/11/2026 10:00:00#</body></html>')
  assert.deepEqual(upload, { nomeUpload: 'abc123.tmp', nome: 'consultarSituacaoFornecedor_1.pdf', tipo: 'application/pdf', tamanho: '105000', dataHora: '13/11/2026 10:00:00' })
  assert.deepEqual(sicaf.lerRespostaDoUpload('ERRO#Arquivo vazio'), { erro: 'Arquivo vazio' })
  const html = "objTabelaAnexos.adicionar([arr['nome_upload'],arr['nome'],arr['data_hora'],arr['tamanho'],infraFormatarTamanhoBytes(arr['tamanho']),'1234567' ,'CGOC/GAC/DAP/PAL/REI/IFTO']);"
  const usuario = sicaf.lerUsuarioDoUpload(html)
  assert.deepEqual(usuario, { idUsuario: '1234567', sigla: 'CGOC/GAC/DAP/PAL/REI/IFTO' })
  assert.equal(sicaf.linhaDoAnexo(upload, usuario), 'abc123.tmp±consultarSituacaoFornecedor_1.pdf±13/11/2026 10:00:00±105000±103 Kb±1234567±CGOC/GAC/DAP/PAL/REI/IFTO')
})

test('página guardada do documento externo: usuário da tabela de anexos (se existir no computador)', () => {
  const caminho = path.join(PASTA, 'paginas-sei/SEI-registrar-documento-externo.html')
  if (!fs.existsSync(caminho)) return
  const lido = sicaf.lerUsuarioDoUpload(fs.readFileSync(caminho, 'latin1'))
  assert.match(lido.idUsuario, /^\d+$/)
  assert.equal(lido.sigla, 'CGOC/GAC/DAP/PAL/REI/IFTO')
})

// v0.16.0: aproveitar Sicaf, Consulta e Anexo em branco.
test('aproveitarEmBranco: só os sem nome, depois da última Folha, na ordem', () => {
  const documentos = [
    { id: '1', rotulo: 'Sicaf (3300001)', linkAlterar: 'a1' },
    { id: '2', rotulo: 'Folha de Encaminhamento 269 (3376800)', feitoNoSei: true },
    { id: '3', rotulo: 'Sicaf (3385629)', semConteudo: true, linkAlterar: 'a3' },
    { id: '4', rotulo: 'Consulta (3385630)', semConteudo: true, linkAlterar: 'a4' },
    { id: '5', rotulo: 'Anexo Instrumento de Cobrança NF nº 9 X (3385631)', linkAlterar: 'a5' },
    { id: '6', rotulo: 'Anexo (3385632)', semConteudo: true, linkAlterar: 'a6' }
  ]
  const itens = [{ tipo: 'Sicaf' }, { tipo: 'Consulta' }, { tipo: 'Anexo', nota: '63' }, { tipo: 'Anexo', nota: '64' }]
  assert.deepEqual(sicaf.aproveitarEmBranco(itens, documentos).map(item => item.emBranco ? item.emBranco.sei + ':' + item.emBranco.linkAlterar : null), ['3385629:a3', '3385630:a4', '3385632:a6', null])
})

test('árvore guardada: link para alterar o Sicaf em branco (se existir no computador)', () => {
  const caminho = path.join(PASTA, 'paginas-sei/SEI - Árvore Montar.html')
  if (!fs.existsSync(caminho)) return
  const { documentos } = lerArvore(fs.readFileSync(caminho, 'latin1'))
  const itens = sicaf.aproveitarEmBranco([{ tipo: 'Sicaf' }, { tipo: 'Consulta' }, { tipo: 'Anexo' }], documentos)
  assert.deepEqual(itens.map(item => item.emBranco.sei), ['3385629', '3385630', '3385631'])
  assert.match(itens[0].emBranco.linkAlterar, /^controlador\.php\?acao=documento_alterar_recebido&.*id_documento=3663596&.*infra_hash=/)
})

// v0.17.3: a página lida sem abrir a tela não tem o endereço do formulário (erro 404 no envio do arquivo).
test('enderecoDoUpload: endereço tirado do script do SEI', () => {
  const html = "<form id=\"frmAnexos\" target=\"ifrfrmAnexos\">\nobjUpload = new infraUpload('frmAnexos','controlador.php?acao=documento_upload_anexo&arvore=1&id_serie=-1&infra_hash=abc', true);"
  assert.equal(sicaf.enderecoDoUpload(html), 'controlador.php?acao=documento_upload_anexo&arvore=1&id_serie=-1&infra_hash=abc')
  assert.equal(sicaf.enderecoDoUpload('<form id="frmAnexos" method="post" action="controlador.php?acao=documento_upload_anexo&amp;x=1">'), 'controlador.php?acao=documento_upload_anexo&x=1')
  assert.equal(sicaf.enderecoDoUpload('<form id="frmAnexos">'), null)
})

test('conferirNota: nota que não abriu não é chamada de imagem', () => {
  const falhou = sicaf.conferirNota('', atesteChc, { naoLeu: true })
  assert.equal(falhou.cnpj, '31302907000139')
  assert.match(falhou.avisos[0].texto, /Não consegui ler a nota/)
  assert.equal(sicaf.paginaDoCompras(sicaf.URL_AREA_DE_TRABALHO), 'areaDeTrabalho')
  assert.equal(sicaf.paginaDoCompras(sicaf.URL_INICIO_SICAF), 'sicaf') // v0.21.6: início do SICAF continua a busca
})

test('v0.18.2: Sicaf e Consulta com o CNPJ lido na nota contam, mesmo com outro CNPJ no ateste', () => {
  const atestes = { 8: [{ empresa: 'CHC SOLUCOES', cnpj: '31302907000139', notas: ['70'], seis: [], empenhos: [], valores: [] }] }
  const documentos = [...arvoreExemplo, { id: '12', rotulo: 'Consulta Simples Nacional CHC (3385700)', temArquivo: true }]
  const idDaNota = sicaf.situacaoDoProcesso(documentos, { atestes }).notas.find(n => n.numero === '70').id
  // Ateste com a matriz (0001-39), nota e SICAF da filial (0002-10): antes ficava "sem SICAF" para sempre.
  const situacao = sicaf.situacaoDoProcesso(documentos, { atestes, cnpjsDosSicafs: { 9: ['31302907000210'] }, cnpjsDasConsultas: { 12: ['31302907000210'] }, cnpjsDasNotas: { [idDaNota]: ['31302907000210'] } })
  const nota = situacao.notas.find(n => n.numero === '70')
  assert.equal(nota.temSicaf, true)
  assert.equal(nota.temConsulta, true)
})

// v0.18.5: site fora do ar — aviso sem resposta, pular o site e fechar a aba quando faltou PDF.
test('andamentoDaBusca: site e CNPJ da vez, aviso depois de 45 s sem passo', () => {
  assert.deepEqual(sicaf.andamentoDaBusca(null), { ativa: false })
  const tarefa = { fase: 'sicaf', faltam: ['11', '22'], posicao: 1, simplesFaltam: ['11'], simplesPosicao: 0, ultimoPasso: 1000 }
  assert.deepEqual(sicaf.andamentoDaBusca(tarefa, 1000 + 44999), { ativa: true, fase: 'sicaf', cnpj: '22', posicao: 1, total: 2, semResposta: false })
  assert.equal(sicaf.andamentoDaBusca(tarefa, 1000 + 45000).semResposta, true)
  const simples = sicaf.andamentoDaBusca({ ...tarefa, fase: 'simples' }, 1000)
  assert.equal(simples.fase, 'simples')
  assert.equal(simples.cnpj, '11')
})

test('pularFase: o que faltava do SICAF fica com o motivo e segue para o Simples; depois termina', () => {
  const tarefa = { fase: 'sicaf', faltam: ['11', '22', '33'], posicao: 1, pesquisado: true, erros: {}, simplesFaltam: ['11', '22'], simplesPosicao: 0, simplesErros: {} }
  assert.equal(sicaf.pularFase(tarefa, 'pulado'), 'simples')
  assert.deepEqual(tarefa.erros, { 22: 'pulado', 33: 'pulado' })
  assert.equal(tarefa.posicao, 3)
  assert.equal(tarefa.pesquisado, false)
  tarefa.fase = 'simples'
  tarefa.simplesPosicao = 1
  assert.equal(sicaf.pularFase(tarefa, 'pulado 2'), 'fim')
  assert.deepEqual(tarefa.simplesErros, { 22: 'pulado 2' })
  assert.equal(tarefa.simplesPosicao, 2)
  // Só SICAF pedido: pular o SICAF termina.
  assert.equal(sicaf.pularFase({ fase: 'sicaf', faltam: ['11'], posicao: 0, erros: {}, simplesFaltam: [] }, 'x'), 'fim')
})

test('buscaComErro: algum CNPJ sem PDF do SICAF ou do Simples', () => {
  assert.equal(sicaf.buscaComErro({ erros: {}, simplesErros: {} }), false)
  assert.equal(sicaf.buscaComErro({ erros: { 11: 'x' }, simplesErros: {} }), true)
  assert.equal(sicaf.buscaComErro({ erros: {}, simplesErros: { 11: 'x' } }), true)
})

// v0.18.6 (spec sicaf-em-branco): ordem Sicaf → Consulta → Anexo mantida com documento sem PDF.
test('documentos: SICAF pulado e Simples certo → Sicaf sem PDF antes da Consulta (R1)', () => {
  const f = { cnpj: 'A', nome: 'CHC', nomeNoSimples: 'CHC SOLUCOES LTDA', temPdf: false, temSimples: true, nomeConsulta: 'Simples Nacional CHC SOLUCOES LTDA', notas: [{ numero: '63', fornecedor: 'CHC' }] }
  assert.deepEqual(sicaf.documentosParaIncluir([f]).map(d => [d.tipo, d.nomeArvore, Boolean(d.semPdf)]), [
    ['Sicaf', 'CHC SOLUCOES LTDA', true], ['Consulta', 'Simples Nacional CHC SOLUCOES LTDA', false], ['Anexo', 'Instrumento de Cobrança NF nº 63 CHC', false]
  ])
})
test('documentos: SICAF e Simples pulados → nada da empresa, nem o Anexo (R2)', () => {
  const f = { cnpj: 'A', nome: 'CHC', temPdf: false, temSimples: false, notas: [{ numero: '63' }] }
  assert.deepEqual(sicaf.documentosParaIncluir([f]), [])
})
test('documentos: Simples pulado → Consulta sem PDF antes do Anexo (R3); sem Anexo, nada em branco', () => {
  const f = { cnpj: 'A', nomeNoSicaf: 'CHC LTDA.', temPdf: true, temSimples: false, nomeConsulta: 'Simples Nacional CHC LTDA', notas: [{ numero: '63' }] }
  assert.deepEqual(sicaf.documentosParaIncluir([f]).map(d => d.tipo + (d.semPdf ? '-' : '')), ['Sicaf', 'Consulta-', 'Anexo'])
  assert.deepEqual(sicaf.documentosParaIncluir([{ ...f, notas: [] }]).map(d => d.tipo + (d.semPdf ? '-' : '')), ['Sicaf'])
})
test('documentos: Consulta já no processo e SICAF pulado → Sicaf sem PDF assim mesmo; sem PDF existente não repete', () => {
  const f = { cnpj: 'A', nome: 'CHC', temPdf: false, temSimples: false, jaTemConsulta: true, notas: [{ numero: '63' }] }
  assert.deepEqual(sicaf.documentosParaIncluir([f]).map(d => d.tipo + (d.semPdf ? '-' : '')), ['Sicaf-', 'Anexo'])
  assert.deepEqual(sicaf.documentosParaIncluir([{ ...f, sicafSemPdf: {} }]).map(d => d.tipo), ['Anexo'])
})
test('documentos: Sicaf sem PDF de outra unidade → nada da empresa (R8); fora da CGOC sem documento em branco', () => {
  const f = { cnpj: 'A', nome: 'CHC', temPdf: true, temSimples: true, outraUnidade: true, notas: [{ numero: '63' }] }
  assert.deepEqual(sicaf.documentosParaIncluir([f]), [])
  assert.deepEqual(sicaf.documentosParaIncluir([{ cnpj: 'B', temPdf: false, temSimples: true }], { simples: false, anexo: false }), [])
})
test('semPdfNomeados e doFornecedor: vizinho com PDF dá o CNPJ; sem ele, o nome; antes da Folha; outra unidade', () => {
  const documentos = [
    { id: '1', rotulo: 'Sicaf HM COMERCIO (3380000)', linkAlterar: 'a1' },
    { id: '2', rotulo: 'Consulta Simples Nacional HM COMERCIO (3380001)', temArquivo: true },
    { id: '3', rotulo: 'Folha de Encaminhamento 270 (3380002)', feitoNoSei: true },
    { id: '4', rotulo: 'Sicaf CHC SOLUCOES LTDA (3385000)' },
    { id: '5', rotulo: 'Anexo Instrumento de Cobrança NF nº 63 CHC (3385001)' },
    { id: '6', rotulo: 'Sicaf (3385002)', linkAlterar: 'a6' }
  ]
  const achados = sicaf.semPdfNomeados(documentos)
  assert.deepEqual(achados.map(a => [a.doc.id, a.nome, a.vizinho && a.vizinho.id, a.antesDaFolha, a.outraUnidade]), [
    ['1', 'HM COMERCIO', '2', true, false], ['4', 'CHC SOLUCOES LTDA', null, false, true]
  ])
  const vizinhos = { 2: ['11222333000181'] }
  assert.equal(sicaf.doFornecedor(achados, 'sicaf', { cnpj: '11222333000262', nome: 'OUTRO NOME' }, vizinhos).doc.id, '1')
  assert.equal(sicaf.doFornecedor(achados, 'sicaf', { cnpj: '99999999000199', nome: 'CHC SOLUÇOES EM SERV. E COM. LTDA' }, vizinhos).doc.id, '4')
  assert.equal(sicaf.doFornecedor(achados, 'sicaf', { cnpj: '99999999000199', nome: 'HM COMERCIO' }, vizinhos), null)
})
test('aproveitarEmBranco: Sicaf sem PDF do fornecedor recebe o PDF e o nome oficial (R5)', () => {
  const nomeado = { doc: { id: '4', rotulo: 'Sicaf CHC (3385000)', linkAlterar: 'a4' } }
  const [item] = sicaf.aproveitarEmBranco([{ tipo: 'Sicaf', nomeArvore: 'CHC SOLUCOES LTDA', semPdfDoProcesso: nomeado }], [])
  assert.deepEqual(item.emBranco, { id: '4', sei: '3385000', linkAlterar: 'a4' })
  assert.equal(item.nomeArvore, 'CHC SOLUCOES LTDA')
})

// v0.36.2: conferir se os sites respondem antes da busca e pular os que não respondem.
test('site responde: qualquer resposta menos erro do próprio site', () => {
  for (const status of [200, 302, 403, 404]) assert.equal(sicaf.siteRespondeu({ status }), true)
  assert.equal(sicaf.siteRespondeu({ type: 'opaqueredirect', status: 0 }), true)
  assert.equal(sicaf.siteRespondeu({ status: 503 }), false)
  assert.equal(sicaf.siteRespondeu(null), false)
})
test('pular antes da busca: o site não abre e cada CNPJ fica com o motivo', () => {
  const nova = () => ({ fase: 'sicaf', faltam: ['1'], erros: {}, simplesFaltam: ['1', '2'], simplesErros: {} })
  const semSicaf = sicaf.pularAntes(nova(), ['sicaf'])
  assert.equal(semSicaf.fase, 'simples')
  assert.deepEqual(semSicaf.faltam, [])
  assert.match(semSicaf.erros['1'], /SICAF não estava respondendo/)
  assert.deepEqual(semSicaf.simplesFaltam, ['1', '2'])
  const semSimples = sicaf.pularAntes(nova(), ['simples'])
  assert.equal(semSimples.fase, 'sicaf')
  assert.deepEqual(semSimples.simplesFaltam, [])
  assert.deepEqual(Object.keys(semSimples.simplesErros), ['1', '2'])
})

// v0.37.0 (T271): máscara do CNPJ enquanto a pessoa digita.
test('máscara do CNPJ ao digitar', () => {
  const { mascaraCnpj } = require('../comum/sicaf.js')
  assert.equal(mascaraCnpj('07783734000133'), '07.783.734/0001-33')
  assert.equal(mascaraCnpj('0778373400'), '07.783.734/00')
  assert.equal(mascaraCnpj('07.783.734/0001-33'), '07.783.734/0001-33')
  assert.equal(mascaraCnpj('077'), '07.7')
  assert.equal(mascaraCnpj('CNPJ: 07.783.734/0001-33'), 'CNPJ: 07.783.734/0001-33')
  assert.equal(mascaraCnpj(''), '')
})
test('cnpjsPeloNome: PDF que não abriu conta pelo nome da nota, do ateste ou do texto da nota (v0.37.0)', () => {
  const sicafDoc = { id: '9', rotulo: 'Sicaf RG SEGURANCA E VIGILANCIA LTDA (3400098)' }
  const nota = { id: '1', fornecedor: '-1238 Outubro/2026', cnpj: null, ateste: null }
  const textos = { 1: 'PRESTADOR RG SEGURANCA E VIGILANCIA LTDA CNPJ 13.019.295/0002-70' }
  assert.deepEqual(sicaf.cnpjsPeloNome(sicafDoc, [nota], { cnpjsDasNotas: { 1: ['13019295000270'] }, textosDasNotas: textos }), ['13019295000270'])
  const comAteste = { ...nota, cnpj: '13019295000270', ateste: { empresa: 'RG SEGURANÇA E VIGILÂNCIA', cnpj: '13019295000270' } }
  assert.deepEqual(sicaf.cnpjsPeloNome(sicafDoc, [comAteste]), ['13019295000270'])
  assert.deepEqual(sicaf.cnpjsPeloNome(sicafDoc, [nota], { textosDasNotas: { 1: 'OUTRA EMPRESA QUALQUER' } }), [])
  assert.deepEqual(sicaf.cnpjsPeloNome({ id: '8', rotulo: 'Sicaf (3400100)' }, [comAteste]), [])
  assert.equal(sicaf.nomeDoDocumento('Consulta Simples Nacional RG SEGURANCA LTDA (3400099)'), 'RG SEGURANCA LTDA')
})

// v0.38.0 (27/11/2026): caixas da janela das notas (SICAF, Simples, TCU, Instrumento de Cobrança).
test('caixas: TCU em branco depois do Simples, um por empresa; só o marcado entra', () => {
  const f = { cnpj: 'A', nomeNoSicaf: 'CHC LTDA.', temPdf: true, temSimples: true, nomeConsulta: 'Simples Nacional CHC LTDA', notas: [{ numero: '63' }, { numero: '64' }] }
  const tudo = { sicaf: true, simples: true, tcu: true, anexo: true, ordem: true }
  assert.deepEqual(sicaf.documentosParaIncluir([f], tudo).map(d => d.tipo + ' ' + d.nomeArvore + (d.semPdf ? ' -' : '')), [
    'Sicaf CHC LTDA', 'Consulta Simples Nacional CHC LTDA', 'Consulta Consolidada TCU CHC LTDA -',
    'Anexo Instrumento de Cobrança NF nº 63', 'Anexo Instrumento de Cobrança NF nº 64'
  ])
  assert.deepEqual(sicaf.documentosParaIncluir([{ ...f, jaTemTcu: true }], tudo).map(d => d.tipo), ['Sicaf', 'Consulta', 'Anexo', 'Anexo'])
  assert.deepEqual(sicaf.documentosParaIncluir([f], { ...tudo, sicaf: false, simples: false }).map(d => d.tipo + (d.tcu ? '-tcu' : '')), ['Consulta-tcu', 'Anexo', 'Anexo'])
  assert.deepEqual(sicaf.documentosParaIncluir([f], { ...tudo, simples: false, tcu: false, anexo: false }).map(d => d.tipo), ['Sicaf'])
  // SICAF e Simples marcados e os dois pulados: nada da empresa (R2), nem TCU.
  assert.deepEqual(sicaf.documentosParaIncluir([{ ...f, temPdf: false, temSimples: false }], tudo), [])
})
test('caixas: nomes na árvore e texto do botão', () => {
  assert.equal(sicaf.tipoNaArvore('Consulta Consolidada TCU CHC LTDA (3400100)'), 'tcu')
  assert.equal(sicaf.tipoNaArvore('Consulta Simples Nacional CHC LTDA (3400100)'), 'consulta')
  assert.equal(sicaf.nomeDoDocumento('Consulta Consolidada TCU CHC LTDA (3400100)'), 'CHC LTDA')
  const notas = [{ cnpjEscolhido: '1' }, { cnpjEscolhido: '1' }]
  assert.equal(sicaf.textoDaBusca(notas, { sicaf: true, simples: false, tcu: true, anexo: true }), 'Buscar SICAF e TCU de 1 empresa (2 notas)')
  assert.equal(sicaf.textoDaBusca(notas, { tcu: true, anexo: true }), 'Buscar TCU de 1 empresa (2 notas)')
  assert.equal(sicaf.textoDaBusca(notas, {}), 'Marque o que incluir')
})

// v0.40.0 (spec documentos-do-cnpj, D2–D5)
test('documentosDoCnpj: escolha das configurações vale em qualquer unidade', () => {
  const outra = 'GLIC/GAC/DAP/PAL/REI/IFTO'
  assert.deepEqual(sicaf.documentosDoCnpj({ documentosCnpj: 'tcu,sicaf', incluirSicaf: 'desligada' }, outra), ['sicaf', 'tcu'])
  assert.deepEqual(sicaf.documentosDoCnpj({ documentosCnpj: 'nenhum', incluirSicaf: 'automatica' }, outra), [])
  // Instrumento de Cobrança só com a função ligada (D5).
  assert.deepEqual(sicaf.documentosDoCnpj({ documentosCnpj: 'sicaf,ic', instrumentoCobranca: false }, outra), ['sicaf'])
  assert.deepEqual(sicaf.documentosDoCnpj({ documentosCnpj: 'sicaf,ic', instrumentoCobranca: true }, outra), ['sicaf', 'ic'])
})

test('documentosDoCnpj: quem atualizou continua com os documentos de antes (D4)', () => {
  const cgoc = 'CGOC/GAC/DAP/PAL/REI/IFTO'
  const outra = 'GLIC/GAC/DAP/PAL/REI/IFTO'
  assert.deepEqual(sicaf.documentosDoCnpj({ documentosCnpj: '', incluirSicaf: 'automatica', instrumentoCobranca: true }, cgoc), ['sicaf', 'simples', 'ic'])
  assert.deepEqual(sicaf.documentosDoCnpj({ documentosCnpj: '', incluirSicaf: 'automatica' }, cgoc), ['sicaf', 'simples'])
  assert.deepEqual(sicaf.documentosDoCnpj({ documentosCnpj: '', incluirSicaf: 'automatica' }, outra), [])
  // v0.55.0 (D2): "Sempre ligada" não existe mais; fora da CGOC, sem escolha gravada, nada é oferecido.
  assert.deepEqual(sicaf.documentosDoCnpj({ documentosCnpj: '', incluirSicaf: 'sempre' }, outra), [])
  assert.deepEqual(sicaf.documentosDoCnpj({ documentosCnpj: '', incluirSicaf: 'desligada' }, cgoc), [])
})

test('documentosEmTexto e textoDoBotaoCnpj (D1)', () => {
  assert.equal(sicaf.documentosEmTexto(['tcu', 'sicaf']), 'sicaf,tcu')
  assert.equal(sicaf.documentosEmTexto([]), 'nenhum')
  assert.equal(sicaf.textoDoBotaoCnpj(['sicaf']), 'Incluir SICAF')
  assert.equal(sicaf.textoDoBotaoCnpj(['sicaf', 'simples']), 'Incluir documentos')
  assert.equal(sicaf.textoDoBotaoCnpj([]), '')
})

// v0.40.0 (spec documentos-do-cnpj, etapa 2: D8, D10)
const arvoreDoCnpj = [
  { id: '10', rotulo: 'Fatura nº 3.626 EMPRESA BETA LTDA (3384844)', temArquivo: true, link: 'controlador.php?acao=documento_download_anexo&id_anexo=900&infra_hash=a' },
  { id: '11', rotulo: 'Ateste de Nota Fiscal (3384850)', temArquivo: false, feitoNoSei: true, link: 'controlador.php?acao=documento_visualizar&id_documento=11' },
  { id: '12', rotulo: 'Anexo Instrumento de Cobrança Fatura nº 3626 EMPRESA BETA (3400117)', temArquivo: false, feitoNoSei: false, linkAlterar: 'x' },
  { id: '13', rotulo: 'Folha de Encaminhamento (3400200)', temArquivo: false, feitoNoSei: true },
  { id: '14', rotulo: 'Nota fiscal nº 70 EMPRESA BETA LTDA (3500000)', temArquivo: true, link: 'controlador.php?acao=documento_download_anexo&id_anexo=901' },
  { id: '15', rotulo: 'Anexo Instrumento de Cobrança NF nº 70 EMPRESA BETA (3500001)', temArquivo: true }
]
const atesteBeta = sicaf.lerAteste('Empresa: EMPRESA BETA LTDA\nCNPJ: 14.159.957/0001-90\nNúmero da nota fiscal: 3.626 (3384844)\nValor da nota fiscal: R$ 914,60')

test('documentoDoEndereco: ateste pelo id_documento, nota pelo id_anexo', () => {
  assert.equal(sicaf.documentoDoEndereco(arvoreDoCnpj, 'https://sei.ifto.edu.br/sei/controlador.php?acao=documento_visualizar&id_documento=11&infra_hash=z').id, '11')
  assert.equal(sicaf.documentoDoEndereco(arvoreDoCnpj, 'https://sei.ifto.edu.br/sei/controlador.php?acao=documento_download_anexo&id_anexo=900&infra_hash=b').id, '10')
  assert.equal(sicaf.documentoDoEndereco(arvoreDoCnpj, 'https://sei.ifto.edu.br/sei/controlador.php?acao=procedimento_trabalhar'), null)
})

test('notasDaSelecao: CNPJ no ateste antes da Folha acha a fatura e o Anexo vazio (D8, D10)', () => {
  const lida = sicaf.notasDaSelecao(arvoreDoCnpj, arvoreDoCnpj[1], '14159957000190', atesteBeta)
  assert.equal(lida.tipo, 'ateste')
  assert.equal(lida.nome, 'EMPRESA BETA LTDA')
  assert.equal(lida.notas.length, 1)
  assert.equal(lida.notas[0].id, '10')
  assert.equal(lida.notas[0].numeroIc, '3626')
  assert.equal(lida.notas[0].anexoFeito, false)
  assert.equal(lida.notas[0].anexoSemPdf.id, '12')
})

// v0.55.5 (usuário, 15/12/2026): processo de contrato com ateste e boleto; o ateste não traz o número do boleto nem o número SEI dele.
test('notasDaSelecao: ateste sem número da nota acha o boleto logo antes dele (não pede o número SEI)', () => {
  const arvore = [
    { id: '20', rotulo: 'Boleto nº 109/69057787-1 - Dez/2026 (3400003)', temArquivo: true, link: 'controlador.php?acao=documento_download_anexo&id_anexo=950' },
    { id: '21', rotulo: 'Ateste de Nota Fiscal (3400010)', temArquivo: false, feitoNoSei: true, link: 'controlador.php?acao=documento_visualizar&id_documento=21' }
  ]
  const itens = sicaf.lerAteste('Empresa: CIEE\nCNPJ: 61.600.839/0001-55\nValor da nota fiscal: R$ 886,38')
  const lida = sicaf.notasDaSelecao(arvore, arvore[1], '61600839000155', itens)
  assert.equal(lida.notas.length, 1)
  assert.equal(lida.notas[0].id, '20')
  assert.equal(lida.notas[0].numeroIc, '109/69057787-1')
})

// v0.42.1: processo 23236.023830/2025-11, CNPJ selecionado no "Ateste Fatura Materiais 3384848".
test('notasDaSelecao: CNPJ no ateste de materiais leva o empenho (Contratos procura pelo empenho)', () => {
  const arvore = [
    { id: '20', rotulo: 'Nota fiscal nº 3.626 HM COMERCIO IMPORTACAO E EXPORTACAO LTDA (3384844)', temArquivo: true, link: 'x' },
    { id: '21', rotulo: 'Ateste Fatura Materiais 3384848', temArquivo: false, feitoNoSei: true, link: 'y' }
  ]
  const itens = sicaf.lerAteste('Empresa: HM COMERCIO IMPORTACAO E EXPORTACAO LTDA\nCNPJ: 14.159.957/0006-02\nNúmero da nota fiscal: 3.626 ( 3384844 )\nNota de Empenho: 2026NE174 ( 3339685 )\nValor da nota fiscal: R$ 914,60')
  const nota = sicaf.notasDaSelecao(arvore, arvore[1], '14159957000602', itens).notas[0]
  assert.equal(nota.ateste.material, true)
  assert.deepEqual(nota.ateste.empenhos, ['2026NE174'])
  assert.equal(sicaf.notasDaSelecao(arvoreDoCnpj, arvoreDoCnpj[1], '14159957000190', atesteBeta).notas[0].ateste.material, false)
})

test('notasDaSelecao: na própria nota; Anexo com PDF = já feito; outro documento = sem notas', () => {
  const lida = sicaf.notasDaSelecao(arvoreDoCnpj, arvoreDoCnpj[4], '14159957000190')
  assert.equal(lida.tipo, 'nota')
  assert.equal(lida.nome, 'EMPRESA BETA LTDA')
  assert.equal(lida.notas[0].anexoFeito, true)
  assert.equal(lida.notas[0].anexoSemPdf, null)
  assert.deepEqual(sicaf.notasDaSelecao(arvoreDoCnpj, arvoreDoCnpj[3], '14159957000190').notas, [])
  assert.equal(sicaf.notasDaSelecao(arvoreDoCnpj, null, '14159957000190').tipo, 'outro')
})

test('notasDaSelecao: único item do ateste só vale sem CNPJ próprio (revisão)', () => {
  const outro = sicaf.notasDaSelecao(arvoreDoCnpj, arvoreDoCnpj[1], '11222333000181', atesteBeta)
  assert.deepEqual(outro.notas, [])
  assert.equal(outro.nome, '')
  const semCnpj = sicaf.lerAteste('Empresa: EMPRESA BETA LTDA\nNúmero da nota fiscal: 3.626 (3384844)')
  const lida = sicaf.notasDaSelecao(arvoreDoCnpj, arvoreDoCnpj[1], '11222333000181', semCnpj)
  assert.equal(lida.nome, 'EMPRESA BETA LTDA')
  assert.equal(lida.notas.length, 1)
})

test('anexosDaNota: mesmo número, outra empresa não vale; mesma empresa ou sem nome vale (revisão)', () => {
  const docs = [
    { id: '19', rotulo: 'Sicaf EMPRESA BETA LTDA (3499999)', temArquivo: true },
    { id: '20', rotulo: 'Anexo Instrumento de Cobrança NF nº 70 EMPRESA BETA (3500001)', temArquivo: true },
    { id: '21', rotulo: 'Anexo Instrumento de Cobrança NF nº 71 (3500002)', temArquivo: true },
    { id: '22', rotulo: 'Anexo Instrumento de Cobrança NF nº 72 EMPRESA BETA (3500003)', temArquivo: false, feitoNoSei: false }
  ]
  assert.equal(sicaf.anexosDaNota(docs, '70', 'EMPRESA GAMA LTDA').anexoFeito, false)
  assert.equal(sicaf.anexosDaNota(docs, '72', 'EMPRESA GAMA LTDA').anexoSemPdf, null)
  assert.equal(sicaf.anexosDaNota(docs, '70', 'EMPRESA BETA LTDA').anexoFeito, true)
  assert.equal(sicaf.anexosDaNota(docs, '72', 'EMPRESA BETA LTDA').anexoSemPdf.id, '22')
  assert.equal(sicaf.anexosDaNota(docs, '71', 'EMPRESA GAMA LTDA').anexoFeito, true)
  assert.equal(sicaf.anexosDaNota(docs, '70', '').anexoFeito, true)
})

test('anexosDaNota: Anexo vazio com o serviço no nome, não a empresa (processo 23236.001586/2022-85)', () => {
  const docs = [
    { id: '3678920', rotulo: 'Sicaf BELA VISTA - GESTAO DE RECURSOS HUMANOS LTDA (3400134)', temArquivo: true },
    { id: '3678921', rotulo: 'Consulta Simples Nacional BELA VISTA - GESTAO DE RECURSOS (3400135)', temArquivo: true },
    { id: '3678922', rotulo: 'Anexo Instrumento de Cobrança NF nº 9583 Apoio Adm (3400136)', temArquivo: false, feitoNoSei: false },
    { id: '3678923', rotulo: 'Anexo Instrumento de Cobrança NF nº 9584 Manutenção (3400137)', temArquivo: false, feitoNoSei: false }
  ]
  const empresa = 'BELA VISTA - GESTAO DE RECURSOS HUMANOS LTDA'
  assert.equal(sicaf.anexosDaNota(docs, '9583', empresa).anexoSemPdf.id, '3678922')
  assert.equal(sicaf.anexosDaNota(docs, '9584', empresa).anexoSemPdf.id, '3678923')
})

test('notaDaArvore: NFS-e sem empresa no nome da nota acha o Anexo pelo número (revisão)', () => {
  const a = [
    { id: '1', rotulo: 'Nota fiscal nº 2026-1238 Outubro/2026 (3300000)', temArquivo: true },
    { id: '2', rotulo: 'Anexo Instrumento de Cobrança NF nº 2026 1238 EMPRESA ALFA (3300001)', temArquivo: false, feitoNoSei: false }
  ]
  assert.equal(sicaf.notaDaArvore(a, a[0]).anexoSemPdf.id, '2')
  const beta = { empresa: 'EMPRESA BETA LTDA', cnpj: '' }
  const b = [a[0], { id: '3', rotulo: 'Anexo Instrumento de Cobrança NF nº 1238 EMPRESA ALFA (3300002)', temArquivo: false, feitoNoSei: false }]
  assert.equal(sicaf.notaDaArvore(b, b[0], beta).anexoSemPdf, null)
})

test('notaPeloNumeroSei (D8)', () => {
  assert.equal(sicaf.notaPeloNumeroSei(arvoreDoCnpj, '3384844').id, '10')
  assert.equal(sicaf.notaPeloNumeroSei(arvoreDoCnpj, '3400200').naoENota, true)
  assert.equal(sicaf.notaPeloNumeroSei(arvoreDoCnpj, '999999'), null)
  assert.equal(sicaf.notaPeloNumeroSei(arvoreDoCnpj, '12'), null)
})

// v0.40.0 (spec documentos-do-cnpj, etapa 3: D13, D15)
test('jaTemNoTrecho: do ateste até a próxima Folha, pelo nome (D13)', () => {
  const arvore = [
    { id: '1', rotulo: 'Fatura nº 3.626 EMPRESA BETA LTDA (3384844)' },
    { id: '2', rotulo: 'Ateste de Nota Fiscal (3384850)' },
    { id: '3', rotulo: 'Sicaf EMPRESA BETA LTDA (3400115)' },
    { id: '4', rotulo: 'Consulta Simples Nacional OUTRA EMPRESA SA (3400116)' },
    { id: '5', rotulo: 'Folha de Encaminhamento (3400200)' },
    { id: '6', rotulo: 'Consulta Consolidada TCU EMPRESA BETA (3500002)' }
  ]
  const doAteste = sicaf.jaTemNoTrecho(arvore, { tipo: 'ateste', doc: arvore[1], nome: 'EMPRESA BETA LTDA' })
  assert.equal(doAteste.sicaf.id, '3')
  assert.equal(doAteste.simples, null)
  assert.equal(doAteste.tcu, null)
  // Sem ateste nem nota: depois da última Folha.
  const depois = sicaf.jaTemNoTrecho(arvore, { tipo: 'outro', doc: null, nome: 'EMPRESA BETA' })
  assert.equal(depois.sicaf, null)
  assert.equal(depois.tcu.id, '6')
  // Sem nome: nada.
  assert.deepEqual(sicaf.jaTemNoTrecho(arvore, { tipo: 'ateste', doc: arvore[1], nome: '' }), { sicaf: null, simples: null, tcu: null })
})

test('matrizDaFilial (D15)', () => {
  assert.equal(sicaf.matrizDaFilial('14.159.957/0006-02'), '14159957000190')
  assert.equal(sicaf.matrizDaFilial('14159957000190'), null)
  assert.equal(sicaf.matrizDaFilial('123'), null)
})

// v0.41.0 (correção, 02/12/2026): Consulta do Simples da nota, no processo 23236.001586/2022-85 (página salva).
test('Consultas da nota: depois da nota, pelo id ou pelo número SEI; senão as outras', () => {
  const arquivo = path.join(PASTA, 'paginas-sei/SEI - 23236.001586_2022-85_files/controlador_rTrd.html')
  if (!fs.existsSync(arquivo)) return
  const { documentos } = lerArvore(fs.readFileSync(arquivo, 'utf8'))
  const consulta = documentos.find(doc => doc.id === '3678921')
  assert.deepEqual(sicaf.consultasDaNota(documentos, { id: '3678632' }).depois, [consulta])
  // Nota vinda do ateste (sem id na árvore): acha pelo número SEI.
  assert.deepEqual(sicaf.consultasDaNota(documentos, { id: 'ateste-3399850', sei: '3399850' }).depois, [consulta])
  // Nem id nem número SEI: as Consultas da árvore, da mais nova para a mais antiga.
  const nada = sicaf.consultasDaNota(documentos, { id: 'ateste-9584' })
  assert.deepEqual(nada.depois, [])
  assert.equal(nada.outras[0], consulta)
})

test('Consultas da nota: lista sintética', () => {
  const doc = (id, rotulo, temArquivo = true) => ({ id, rotulo, temArquivo })
  const docs = [doc('1', 'Consulta Simples Nacional A (111111)'), doc('2', 'Nota fiscal nº 5 A (222222)'), doc('3', 'Ateste (333333)'),
    doc('4', 'Consulta Simples Nacional A (444444)', false), doc('5', 'Consulta Consolidada TCU A (555555)'), doc('6', 'Consulta Simples Nacional A (666666)')]
  const r = sicaf.consultasDaNota(docs, { id: '2' })
  assert.deepEqual(r.depois.map(d => d.id), ['6'])
  assert.deepEqual(r.outras.map(d => d.id), ['1'])
  assert.deepEqual(sicaf.consultasDaNota(null, null), { depois: [], outras: [] })
})

// v0.41.1 (correção, 02/12/2026, processo 23236.021969/2024-31): "2026-1800" no ateste é uma nota só, a 1800.
test('Ateste com nota NFS-e com o ano: uma nota só, achada pelo número SEI ou pelo número', () => {
  const itens = sicaf.lerAteste('Empresa: FENIX ASSESSORIA E GESTÃO EMPRESARIAL LTDA\nCNPJ: 04.795.101/0001-57\nNúmero da nota fiscal: 2026-1800 ( 3398462 )\nValor da nota fiscal: R$ 146.594,89')
  assert.deepEqual(itens[0].notas, ['1800'])
  assert.deepEqual(itens[0].seis, ['3398462'])
  const doc = (id, rotulo) => ({ id, rotulo, temArquivo: true, link: 'x' })
  const nota = doc('1', 'Nota fiscal nº 2026-1800 Outubro/2026 (3398462)')
  const ateste = doc('2', 'Ateste Nota Fiscal Serviço (3398500)')
  const r = sicaf.notasDaSelecao([nota, ateste], ateste, '04795101000157', itens)
  assert.equal(r.notas.length, 1)
  assert.equal(r.notas[0].id, '1')
  assert.equal(r.notas[0].numeroIc, '1800')
  // Sem o número SEI no ateste: acha pelo número depois do ano.
  const semSei = sicaf.lerAteste('Empresa: FENIX\nCNPJ: 04.795.101/0001-57\nNúmero da nota fiscal: 2026-1800')
  assert.equal(sicaf.notasDaSelecao([nota, ateste], ateste, '04795101000157', semSei).notas[0].id, '1')
  // Ateste fora da árvore lida (pasta fechada): vale o texto dele; a nota fora da árvore vem sem endereço.
  const fora = sicaf.notasDaSelecao([doc('9', 'Folha de Encaminhamento 284 (3400127)')], null, '04795101000157', itens)
  assert.equal(fora.tipo, 'ateste')
  assert.equal(fora.notas[0].numeroIc, '1800')
  assert.equal(fora.notas[0].sei, '3398462')
  assert.equal(fora.notas[0].link, '')
  assert.equal(sicaf.notasDaSelecao([], null, '04795101000157', []).tipo, 'outro')
})

// v0.41.1 (usuário, 02/12/2026, nota 965 do 23236.010366/2024-12): o aviso mostra o valor do ateste e o da nota.
test('sicaf: valor diferente mostra o do ateste e o da nota, com a diferença', () => {
  const texto = 'NOTA FISCAL Nº 965 BRIGHT TELECOM 38.292.523/0001-21 Tomador 10.742.006/0003-50 VENCIMENTO: 25/12/2026 TOTAL A PAGAR: R$ 344,12 FIXO-FIXO 0,16 0,00 1,61 VALOR TOTAL NF 344,12'
  assert.equal(sicaf.valorTotalDoTexto(texto), '344,12')
  assert.equal(sicaf.valorTotalDoTexto('VALOR TOTAL DA NFS-E R$ 1.234,56'), '1.234,56')
  assert.equal(sicaf.valorTotalDoTexto('sem rótulo 10,00'), '')
  const ateste = { empresa: '', cnpj: '38292523000121', notas: ['965'], seis: [], empenhos: [], valores: ['334,12'] }
  const aviso = sicaf.conferirNota(texto, ateste).avisos.find(item => /^Valor diferente/.test(item.texto))
  assert.equal(aviso.texto, 'Valor diferente – no ateste: R$ 334,12; na nota: R$ 344,12 (diferença de R$ 10,00).')
  // v0.54.6 (revisão): "20,0500" (preço unitário) não vira o valor "20,05" do ateste.
  const unitario = sicaf.conferirNota('NOTA FISCAL Nº 965 38.292.523/0001-21 preço unitário 20,0500 VALOR TOTAL NF 344,12', { ...ateste, valores: ['20,05'] }).avisos.find(item => /^Valor diferente/.test(item.texto))
  assert.ok(unitario, 'o valor do ateste não pode ser achado dentro de 20,0500')
  const semTotal = sicaf.conferirNota(texto.replace(/TOTAL A PAGAR|VALOR TOTAL NF/g, 'X'), ateste).avisos.find(item => /^Valor diferente/.test(item.texto))
  assert.equal(semTotal.texto, 'Valor diferente – no ateste: R$ 334,12; na nota: não encontrei o valor total.')
})

test('ateste com duas notas: cada nota com o seu empenho (ateste 3388446, v0.43.0)', () => {
  const texto = ['Empresa: ARNOU ARAUJO ROCHA', 'CNPJ: 29.524.989/0001-14', 'Número da nota fiscal: 002.195 ( 3387366 )', 'Nota de Empenho: 2026NE167 ( 3333082 )', 'Valor da nota fiscal: R$ 273,70', 'Número da nota fiscal: 002.190 ( 3387376 )', 'Nota de Empenho: 2026NE171 ( 3339676 )', 'Valor da nota fiscal: R$ 440,96'].join('\n')
  const [item] = sicaf.lerAteste(texto)
  assert.deepEqual(item.empenhoDasNotas, ['2026NE167', '2026NE171'])
  assert.equal(sicaf.empenhoDaNota(item, { numero: '2190' }), '2026NE171')
  assert.equal(sicaf.empenhoDaNota(item, { sei: '3387366', numero: '' }), '2026NE167')
  assert.equal(sicaf.empenhoDaNota(item, { numero: '9999' }), '2026NE167')
  assert.equal(sicaf.empenhoDaNota(null, { numero: '2190' }), '')
})

test('v0.43.0: valor de cada nota do ateste com duas notas (3388446)', () => {
  const item = { notas: ['2195', '2190'], seis: ['3387366', '3387376'], valores: ['273,70', '440,96'] }
  assert.equal(sicaf.valorDaNota(item, { sei: '3387376' }), '440,96')
  assert.equal(sicaf.valorDaNota(item, { numero: '2195' }), '273,70')
  assert.equal(sicaf.valorDaNota(item, { numero: '9999' }), '')
  // v0.49.0 (spec ateste-valores, V1): duas notas e um valor só: sem valor para cada nota.
  assert.equal(sicaf.valorDaNota({ notas: ['1', '2'], valores: ['10,00'] }, {}), '')
  assert.equal(sicaf.valorDaNota({ notas: ['1'], valores: ['10,00'] }, {}), '10,00')
  assert.equal(sicaf.valorDaNota(null, {}), '')
})

test('conferirEmpenho: de onde veio o empenho e se a nota fiscal confirma o do ateste (v0.43.0)', () => {
  assert.deepEqual(sicaf.conferirEmpenho('2026NE104', ['2026NE104']), { empenho: '2026NE104', origem: 'ateste', conferido: true, outro: false, naNota: ['2026NE104'] })
  assert.equal(sicaf.conferirEmpenho('2026NE000104', ['2026NE104']).conferido, true)
  const outro = sicaf.conferirEmpenho('2026NE104', ['2026NE105'])
  assert.equal(outro.conferido, false); assert.equal(outro.outro, true)
  assert.deepEqual(sicaf.conferirEmpenho('2026NE104', []), { empenho: '2026NE104', origem: 'ateste', conferido: false, outro: false, naNota: [] })
  assert.deepEqual(sicaf.conferirEmpenho('', ['2026NE104']), { empenho: '2026NE104', origem: 'nota', conferido: false, naNota: ['2026NE104'] })
  assert.equal(sicaf.conferirEmpenho('', []).origem, '')
})

// v0.43.0 (correção, 04/12/2026): processo 23236.021491/2026-10, nome da nota no SEI com um dígito a menos.
test('notasDaSelecao: nota com outro número no nome do SEI = a única nota logo antes do ateste, com o número do ateste', () => {
  const arvore = [
    { id: '1', rotulo: 'Ateste Fatura Materiais 3397249', link: 'a' },
    { id: '2', rotulo: 'Nota fiscal Nº: 007.921.42 ASSOCIAÇÃO UNIAO (3400582)', temArquivo: true, link: 'nota' },
    { id: '3', rotulo: 'Ateste Fatura Materiais 3400587', link: 'b' },
    { id: '4', rotulo: 'Anexo Instrumento de Cobrança NF nº 7.921.421 (3400820)', temArquivo: false, link: 'c' }
  ]
  const itens = sicaf.lerAteste('Empresa: ASSOCIACAO UNIAO\nCNPJ: 49.169.482/0001-05\nNúmero da nota fiscal: 7.921.421\nNota de Empenho: 2026NE183')
  const nota = sicaf.notasDaSelecao(arvore, arvore[2], '49169482000105', itens).notas[0]
  assert.equal(nota.id, '2')
  assert.equal(nota.link, 'nota')
  assert.equal(nota.numeroIc, '7921421')
  assert.equal(nota.nomeComOutroNumero, arvore[1].rotulo)
  assert.equal(nota.anexoSemPdf.id, '4')
  // Duas notas no trecho, ou nenhuma: não escolhe (fica como antes, sem o arquivo).
  const duas = [arvore[0], arvore[1], { id: '5', rotulo: 'Nota fiscal nº 55 OUTRA (3400583)', link: 'n2' }, arvore[2]]
  assert.equal(sicaf.notasDaSelecao(duas, duas[3], '49169482000105', itens).notas[0].link, '')
  const nenhuma = [arvore[0], arvore[2]]
  assert.equal(sicaf.notasDaSelecao(nenhuma, nenhuma[1], '49169482000105', itens).notas[0].link, '')
})

test('lerRotuloDaNota: "Nº:" com dois-pontos', () => {
  assert.equal(sicaf.lerRotuloDaNota('Nota fiscal Nº: 007.921.42 ASSOCIAÇÃO UNIAO (3400582)').numero, '792142')
  assert.equal(sicaf.lerRotuloDaNota('Nota fiscal nº 063 CHC SOLUÇOES (3375105)').numero, '63')
})

// v0.43.0 (correção, 04/12/2026, processo 23236.021491/2026-10): valor sem ponto de milhar no ateste.
test('lerAteste lê o valor sem ponto de milhar inteiro ("4391,80", não "391,80")', () => {
  const sem = sicaf.lerAteste('Empresa: EMPRESA BETA LTDA\nNúmero da nota fiscal: 3679389 (3400582)\nValor da nota fiscal: R$ 4391,80')
  assert.deepEqual(sem[0].valores, ['4391,80'])
  const com = sicaf.lerAteste('Empresa: EMPRESA BETA LTDA\nNúmero da nota fiscal: 3679389 (3400582)\nValor da nota fiscal: R$ 4.391,80')
  assert.deepEqual(com[0].valores, ['4.391,80'])
})

// v0.43.0 (usuário, 04/12/2026, processo 23236.021489/2026-32): nome do ateste com erro de digitação ("ASSOCIAO").
test('jaTemNoTrecho acha Sicaf e TCU com o nome do ateste digitado errado', () => {
  const docs = ['Ateste Fatura Materiais 3400591', 'Sicaf ASSOCIACAO DOS AGRICULTORES FAMILIARES E (3400868)', 'Consulta Consolidada TCU ASSOCIACAO DOS AGRICULTORES (3400869)', 'Anexo Instrumento de Cobrança NF nº ? (3400870)', 'Folha de Encaminhamento 292 (3400876)'].map(rotulo => ({ rotulo }))
  const jaTem = sicaf.jaTemNoTrecho(docs, { nome: 'ASSOCIAO DOS AGRICULTORES FAMILIARES E AGROINDUSTRIAIS DE PA', doc: docs[0], tipo: 'ateste' })
  assert.equal(jaTem.sicaf, docs[1])
  assert.equal(jaTem.tcu, docs[2])
  // Empresas diferentes continuam diferentes.
  assert.equal(sicaf.jaTemNoTrecho(docs, { nome: 'ASSOCIACAO DOS MORADORES DO JARDIM AURENY', doc: docs[0], tipo: 'ateste' }).sicaf, null)
})

// v0.43.0 (revisão): nomes de empresas diferentes que começam igual não são o mesmo.
test('nomesParecidos não confunde COMERCIAL com COMERCIO', () => {
  assert.equal(sicaf.nomesParecidos('COMERCIAL ALFA NORTE', 'COMERCIO ALFA NORTE'), false)
  assert.equal(sicaf.nomesParecidos('ASSOCIAO DOS AGRICULTORES', 'ASSOCIACAO DOS AGRICULTORES'), true)
})

// v0.43.2 (usuário, 04/12/2026, processo 23236.021489/2026-32): página salva real (a pasta I, fechada na página, entra
// com os nomes que o SEI mostrou). Nota com a empresa antes do número e Anexo do Instrumento vazio "NF nº ?".
test('processo 23236.021489/2026-32: tipo do processo, nota "AGROINDUSTRIAIS n.000.007.600" e Anexo vazio "NF nº ?"', () => {
  const caminho = path.join(PASTA, 'paginas-sei/SEI - 23236.021489_2026-32_files/controlador_izmv.html')
  if (!fs.existsSync(caminho)) return
  const lida = lerArvore(fs.readFileSync(caminho, 'latin1'))
  assert.equal(lida.tipoProcesso, 'Gestão de Contrato: Processo de Pagamento')
  assert.equal(sicaf.processoDeContrato(lida.tipoProcesso), true)
  assert.equal(lida.processoAberto, true)
  const pastaI = [
    { id: 'n', rotulo: 'Nota Fiscal AGROINDUSTRIAIS n.000.007.600 (3400355)', temArquivo: true, link: 'x' },
    { id: 'a', rotulo: 'Ateste Fatura Materiais 3400591', feitoNoSei: true },
    { id: 's', rotulo: 'Sicaf ASSOCIACAO DOS AGRICULTORES FAMILIARES E (3400868)', temArquivo: true },
    { id: 't', rotulo: 'Consulta Consolidada TCU ASSOCIACAO DOS AGRICULTORES (3400869)', temArquivo: true }
  ]
  const documentos = [...pastaI, ...lida.documentos]
  const ateste = [{ cnpj: '06144922000159', empresa: 'ASSOCIACAO DOS AGRICULTORES', notas: ['7600'], seis: ['3400355'], valores: [] }]
  const selecao = sicaf.notasDaSelecao(documentos, documentos[1], '06144922000159', ateste)
  const [nota] = selecao.notas
  assert.equal(nota.numero, '7600')
  assert.equal(sicaf.numeroSei(nota.anexoSemPdf.rotulo), '3400870')
  const destinos = sicaf.destinosNoProcesso(documentos, { cnpj: '06144922000159', nome: selecao.nome, notas: selecao.notas }, ['simples', 'ic'])
  assert.deepEqual(destinos.ic[nota.id], { vazio: '3400870' })
  assert.deepEqual(destinos.simples, { novo: true })
  // O PDF vai para o 3400870, que ganha o nome com o número da nota.
  const [item] = sicaf.documentosParaIncluir([{ cnpj: '06144922000159', notas: [{ ...nota, ic: true }] }], { sicaf: false, simples: false, anexo: true })
  assert.equal(item.anexoDoProcesso.id, nota.anexoSemPdf.id)
  assert.match(item.nomeArvore, /^Instrumento de Cobrança NF nº 7\.600 ASSOCIACAO/)
  assert.match(sicaf.nomeDoItem(item), /^Anexo Instrumento de Cobrança NF nº 7\.600/)
})

test('Anexo vazio sem número: uma nota por Anexo, na ordem; não passa da Folha; nota com Anexo numerado fica fora (v0.43.2)', () => {
  const anexo = (id, rotulo = 'Anexo Instrumento de Cobrança NF nº ?') => ({ id, rotulo: `${rotulo} (34000${id})`, temArquivo: false, feitoNoSei: false })
  const nota = (id, numero) => ({ id, rotulo: `Nota fiscal nº ${numero} EMPRESA ALFA (33000${id})`, temArquivo: true })
  const docs = [nota('1', 10), nota('2', 11), nota('3', 12), anexo('4', 'Anexo Instrumento de Cobrança NF nº 12'), anexo('5'), anexo('6'), { id: '7', rotulo: 'Folha de Encaminhamento 9 (3400007)', feitoNoSei: true }, anexo('8')]
  assert.equal(sicaf.notaDaArvore(docs, docs[0]).anexoSemPdf.id, '5')
  assert.equal(sicaf.notaDaArvore(docs, docs[1]).anexoSemPdf.id, '6')
  assert.equal(sicaf.notaDaArvore(docs, docs[2]).anexoSemPdf.id, '4')
  // Anexo de outra coisa (sem "Instrumento de Cobrança", NF ou Fatura) não vale; nem o de depois da Folha.
  const outros = [nota('1', 10), anexo('2', 'Anexo Relatório fotográfico'), { id: '3', rotulo: 'Folha de Encaminhamento 9 (3400007)' }, anexo('4')]
  assert.equal(sicaf.notaDaArvore(outros, outros[0]).anexoSemPdf, null)
})

test('processo de contrato: só "Gestão de Contrato: Processo de Pagamento" (v0.43.2)', () => {
  assert.equal(sicaf.processoDeContrato('Gestão de Contrato: Processo de Pagamento'), true)
  assert.equal(sicaf.processoDeContrato('Finanças: Execução Financeira'), false)
  assert.equal(sicaf.processoDeContrato(''), false)
})

// v0.43.2 (usuário, 05/12/2026): página salva real; o Anexo traz o nome da nota ("AGRIC. FAMILIAR DO") e o ateste outro.
test('processo 23236.021490/2026-67: Anexo vazio com o nome da nota, não o do ateste', () => {
  const caminho = path.join(PASTA, 'paginas-sei/SEI - 23236.021490_2026-67_files/controlador_data/controlador_002_i5oA.html')
  if (!fs.existsSync(caminho)) return
  const { documentos } = lerArvore(fs.readFileSync(caminho, 'latin1'))
  const ateste = documentos.find(doc => sicaf.tipoNaArvore(doc.rotulo) === 'ateste')
  const { notas } = sicaf.notasDaSelecao(documentos, ateste, '00000000000191', [{ cnpj: '', empresa: 'ASSOCIACAO DOS PRODUTORES RURAIS', notas: ['4'], seis: ['3400627'], valores: [] }])
  assert.equal(sicaf.numeroSei(notas[0].anexoSemPdf.rotulo), '3400884')
  // Anexo com o nome de outra empresa da árvore continua de fora.
  const nota = documentos.find(doc => sicaf.numeroSei(doc.rotulo) === '3400627')
  const outra = [...documentos.filter(doc => sicaf.numeroSei(doc.rotulo) !== '3400884'), { id: 'x', rotulo: 'Anexo Instrumento de Cobrança NF nº 4 EMPRESA BETA LTDA (3400999)', temArquivo: false, feitoNoSei: false }]
  assert.equal(sicaf.anexosDaNota(outra, '4', 'ASSOCIACAO DOS PRODUTORES RURAIS', nota).anexoSemPdf, null)
})

// v0.53.0 (spec documentos-vazios-ic, R1 e R2)
test('jaTemNoTrecho com soComPdf: o Sicaf e a Consulta vazios não contam como "já tem" (R1)', () => {
  const arvore = [
    { id: '1', rotulo: 'Fatura nº 798 BRIGHT TELECOM LTDA (3403054)', temArquivo: true },
    { id: '2', rotulo: 'Ateste de Nota Fiscal (3403060)', feitoNoSei: true },
    { id: '3', rotulo: 'Sicaf BRIGHT TELECOM LTDA (3412490)', temArquivo: false },
    { id: '4', rotulo: 'Consulta Simples Nacional BRIGHT TELECOM LTDA (3412491)', temArquivo: true },
    { id: '5', rotulo: 'Consulta Consolidada TCU BRIGHT TELECOM LTDA (3412493)', temArquivo: false }
  ]
  const selecao = { tipo: 'ateste', doc: arvore[1], nome: 'BRIGHT TELECOM LTDA' }
  const comPdf = sicaf.jaTemNoTrecho(arvore, selecao, { soComPdf: true })
  assert.equal(comPdf.sicaf, null)
  assert.equal(comPdf.simples.id, '4')
  assert.equal(comPdf.tcu, null)
  // Sem a opção (Folha de Encaminhamento): como antes, o vazio com o nome conta.
  assert.equal(sicaf.jaTemNoTrecho(arvore, selecao).sicaf.id, '3')
})

test('destinosNoProcesso: Sicaf vazio com nome vai para o vazio; com "novo" vai para documento novo e o vazio fica (R2)', () => {
  const docs = [
    { id: '1', rotulo: 'Folha de Encaminhamento 1 (3400001)', feitoNoSei: true },
    { id: '3', rotulo: 'Sicaf BRIGHT TELECOM LTDA (3412490)', temArquivo: false, linkAlterar: 'a' },
    { id: '4', rotulo: 'Consulta (3412491)', temArquivo: false, linkAlterar: 'b' }
  ]
  const selecao = { cnpj: '06144922000159', nome: 'BRIGHT TELECOM LTDA', notas: [] }
  const padrao = sicaf.destinosNoProcesso(docs, selecao, ['sicaf', 'simples'])
  assert.deepEqual(padrao.sicaf, { vazio: '3412490' })
  assert.deepEqual(padrao.simples, { vazio: '3412491' })
  const novo = sicaf.destinosNoProcesso(docs, selecao, ['sicaf', 'simples'], { sicaf: true })
  assert.deepEqual(novo.sicaf, { novo: true })
  assert.deepEqual(novo.simples, { vazio: '3412491' })
})

test('destinosNoProcesso: Consulta do TCU vazia com nome recebe o PDF do TCU; não ocupa a do Simples (v0.55.3)', () => {
  const folha = { id: '1', rotulo: 'Folha de Encaminhamento 1 (3400001)', feitoNoSei: true }
  const tcu = { id: '2', rotulo: 'Consulta Consolidada TCU ASSO. DOS PROD. RURAIS DE AGRIC (3400002)', temArquivo: false, linkAlterar: 'a' }
  const simples = { id: '3', rotulo: 'Consulta Simples Nacional ASSO. DOS PROD. RURAIS (3400003)', temArquivo: false, linkAlterar: 'b' }
  const selecao = { cnpj: '06144922000159', nome: 'ASSO. DOS PROD. RURAIS DE AGRIC. FAMILIAR DO ENT. DE PALMAS', notas: [] }
  assert.deepEqual(sicaf.destinosNoProcesso([folha, tcu], selecao, ['tcu']).tcu, { vazio: '3400002' })
  assert.deepEqual(sicaf.destinosNoProcesso([folha, tcu], selecao, ['tcu'], { tcu: true }).tcu, { novo: true })
  assert.deepEqual(sicaf.destinosNoProcesso([folha, simples], selecao, ['tcu']).tcu, { novo: true })
  const ambos = sicaf.destinosNoProcesso([folha, simples, tcu], selecao, ['simples', 'tcu'])
  assert.deepEqual([ambos.simples, ambos.tcu], [{ vazio: '3400003' }, { vazio: '3400002' }])
})

test('vazioDoItem: serve para qualquer tipo de documento, sem lista de tipos (v0.55.3)', () => {
  const docs = [
    { id: '0', rotulo: 'Consulta CNDT CORP TRAVEL (3400000)', linkAlterar: 'z' }, // antes da última Folha: não conta
    { id: '1', rotulo: 'Folha de Encaminhamento 1 (3400001)', feitoNoSei: true },
    { id: '2', rotulo: 'Consulta CGU - CNPJ CORP TRAVEL VIAGENS (3400002)', linkAlterar: 'a' },
    { id: '3', rotulo: 'Certidão Negativa Trabalhista OUTRA EMPRESA SA (3400003)', linkAlterar: 'b' },
    { id: '4', rotulo: 'Certidão Negativa Trabalhista CORP TRAVEL (3400004)', linkAlterar: 'c' },
    { id: '5', rotulo: 'Consulta CNDT CORP TRAVEL (3400005)', linkAlterar: 'd', temArquivo: true },
    { id: '6', rotulo: 'Consulta CNDT CORP TRAVEL (3400006)' }, // de outra unidade: sem link de alterar
    { id: '7', rotulo: 'Consulta Receita (3400007)', linkAlterar: 'e' }
  ]
  const empresas = ['CORP TRAVEL VIAGENS E TURISMO LTDA']
  const achar = (tipo, especie, usados) => (sicaf.vazioDoItem(docs, { tipo, especies: [especie], empresas }, usados) || {}).sei || null
  assert.equal(achar('Consulta', 'CGU - CNPJ'), '3400002')
  assert.equal(achar('Certidão', 'Negativa Trabalhista'), '3400004')
  assert.equal(achar('Certidão', 'Negativa Trabalhista', ['4']), null)
  assert.equal(achar('Consulta', 'CNDT'), null)
  assert.equal(achar('Consulta', 'Receita'), '3400007')
})

test('destinosNoProcesso: Sicaf vazio de outra empresa não é aproveitado (R2, documento novo sem caixa)', () => {
  const docs = [
    { id: '1', rotulo: 'Folha de Encaminhamento 1 (3400001)', feitoNoSei: true },
    { id: '3', rotulo: 'Sicaf OUTRA EMPRESA SA (3412490)', temArquivo: false, linkAlterar: 'a' }
  ]
  const destinos = sicaf.destinosNoProcesso(docs, { cnpj: '06144922000159', nome: 'BRIGHT TELECOM LTDA', notas: [] }, ['sicaf'])
  assert.deepEqual(destinos.sicaf, { novo: true })
})

test('destinosNoProcesso: Anexo vazio sem nome; "novo" por nota deixa o vazio (R2, R3)', () => {
  const docs = [
    { id: '1', rotulo: 'Nota fiscal nº 798 BRIGHT TELECOM (3403054)', temArquivo: true },
    { id: '2', rotulo: 'Nota fiscal nº 965 BRIGHT TELECOM (3403055)', temArquivo: true },
    { id: '3', rotulo: 'Anexo (3412492)', temArquivo: false, linkAlterar: 'a' }
  ]
  const notas = [{ id: '1', numero: '798', fornecedor: 'BRIGHT TELECOM', rotulo: docs[0].rotulo }, { id: '2', numero: '965', fornecedor: 'BRIGHT TELECOM', rotulo: docs[1].rotulo }]
  const selecao = { cnpj: '06144922000159', nome: 'BRIGHT TELECOM', notas }
  const padrao = sicaf.destinosNoProcesso(docs, selecao, ['ic'])
  assert.deepEqual(padrao.ic['1'], { vazio: '3412492' })
  assert.deepEqual(padrao.ic['2'], { novo: true })
  const novo = sicaf.destinosNoProcesso(docs, selecao, ['ic'], { ic: { 1: true } })
  assert.deepEqual(novo.ic['1'], { novo: true })
  assert.deepEqual(novo.ic['2'], { vazio: '3412492' })
  // O nome do documento novo vem da mesma regra que o cria.
  const [item] = sicaf.marcarNovos(sicaf.documentosParaIncluir([{ cnpj: selecao.cnpj, notas: sicaf.notasSemVazio([{ ...notas[0], ic: true, anexoSemPdf: { id: '3', rotulo: 'Anexo (3412492)', linkAlterar: 'a' } }], { ic: { 1: true } }) }], { sicaf: false, simples: false, anexo: true }), { ic: { 1: true } })
  assert.equal(item.novo, true)
  assert.equal(sicaf.nomeDoItem(item), 'Anexo Instrumento de Cobrança NF nº 798 BRIGHT TELECOM')
})

test('textoDaNotaNoCnpj: vazio ou documento novo com o nome (R3)', () => {
  const nota = { id: '1', numero: '798', numeroIc: '798', fornecedor: 'BRIGHT TELECOM', rotulo: 'Nota fiscal 798 (3403054)' }
  assert.equal(sicaf.textoDaNotaNoCnpj(nota, { vazio: '3412492' }, false), 'Nota 798 → vai para o Anexo vazio 3412492')
  assert.equal(sicaf.textoDaNotaNoCnpj(nota, { vazio: '3412492' }, true), 'Nota 798 → novo documento "Anexo Instrumento de Cobrança NF nº 798 BRIGHT TELECOM"')
  assert.equal(sicaf.textoDaNotaNoCnpj(nota, { novo: true }, false), 'Nota 798 → novo documento "Anexo Instrumento de Cobrança NF nº 798 BRIGHT TELECOM"')
  assert.equal(sicaf.textoDaNotaNoCnpj({ ...nota, anexoSemPdf: { rotulo: 'Anexo Instrumento de Cobrança NF nº 798 (3412500)' } }, undefined, false), 'Nota 798 → vai para o Anexo vazio 3412500')
  assert.equal(sicaf.textoDaNotaNoCnpj({ ...nota, anexoFeito: true }, { jaTem: true }, false), 'Nota 798 – o Instrumento de Cobrança já está no processo')
  assert.equal(sicaf.textoDaNotaNoCnpj(nota, undefined, false, false), 'Nota 798')
})

// v0.55.6 (processo 23236.000808/2025-95): o ateste novo citava também a nota que já tinha ido na Folha.
test('notasDaSelecao: nota antes de uma Folha de Encaminhamento = já enviada', () => {
  const docs = [
    { id: '1', rotulo: 'Fatura nº 2126 - 01-15/11/2026 (3388605)', link: 'a' },
    { id: '2', rotulo: 'Folha de Encaminhamento 290 (3400150)' },
    { id: '3', rotulo: 'Fatura nº 2150 - 01-15/12/2026 (3426568)', link: 'b' },
    { id: '4', rotulo: 'Ateste Fatura Serviços 3426736' }
  ]
  const itens = [{ cnpj: '05929934000126', empresa: 'CORP TRAVEL', notas: ['2150', '2126'], seis: [] }]
  const { notas } = sicaf.notasDaSelecao(docs, docs[3], '05929934000126', itens)
  assert.deepEqual(notas.map(nota => [nota.numeroIc, nota.enviadaNaFolha]), [['2150', ''], ['2126', 'Folha de Encaminhamento 290']])
  assert.equal(sicaf.textoDaNotaNoCnpj(notas[1], undefined, false), 'Nota 2126 – já enviada na Folha de Encaminhamento 290')
})

// v0.55.6 (ateste 3388648): empenho na forma longa do SIAFI, com a UG na frente ("1583362026NE000020").
test('lerAteste: empenho com a UG (e a gestão) na frente do ano', () => {
  const [item] = sicaf.lerAteste('Empresa: ALFA\nNúmero da FATURA: 2094\nEmpenho nº 1583362026NE000020\nNúmero da FATURA: 2126\nEmpenho nº 158336264062026NE000120')
  assert.deepEqual(item.empenhos, ['2026NE20', '2026NE120'])
  assert.deepEqual(item.empenhoDasNotas, ['2026NE20', '2026NE120'])
})

// v0.55.2 (Folha de Encaminhamento, processo 23236.021488/2026-98): nota com "Anexo Cancelamento NF nº ..." na árvore.
test('cancelamentoDaNota: acha o documento de cancelamento pelo número da nota', () => {
  const docs = [
    { id: '1', rotulo: 'Nota fiscal 007.938.417 ASSOC. DOS PROD. (3409588)' },
    { id: '2', rotulo: 'Anexo Cancelamento NF nº 7938417 (3413671)' },
    { id: '3', rotulo: 'Nota fiscal 007.947.426 ASSOC. DOS PROD. (3416531)' }
  ]
  assert.equal(sicaf.cancelamentoDaNota(docs, { numeroIc: '7938417' }).id, '2')
  assert.equal(sicaf.cancelamentoDaNota(docs, { numero: '7947426', numeroIc: '7947426' }), null)
  assert.equal(sicaf.cancelamentoDaNota(docs, { numero: null }), null)
})

// v0.55.7: com a função ligada, o Instrumento de Cobrança aparece na janela mesmo sem estar marcado nas configurações.
test('documentosOferecidos: com a função ligada a janela sempre tem o Instrumento de Cobrança', () => {
  assert.deepEqual(sicaf.documentosOferecidos(['sicaf', 'tcu'], { instrumentoCobranca: true }), ['sicaf', 'tcu', 'ic'])
  assert.deepEqual(sicaf.documentosOferecidos(['sicaf', 'ic'], { instrumentoCobranca: true }), ['sicaf', 'ic'])
  assert.deepEqual(sicaf.documentosOferecidos(['sicaf', 'tcu'], { instrumentoCobranca: false }), ['sicaf', 'tcu'])
})
