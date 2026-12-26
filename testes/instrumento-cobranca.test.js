const { test } = require('node:test')
const assert = require('node:assert/strict')
const manifesto = require('../manifest.json')
const ic = require('../comum/instrumento-cobranca.js')
const { PADROES } = require('../comum/configuracoes.js')

// v0.40.0 (spec instrumento-cobranca, etapa 1).
const RG = { processo: '23236.010039/2022-91', id: '144270', tipoLista: 'PRESTAÇÃO DE SERVIÇOS', contrato: '00011/2022', fornecedor: 'RG SEGURANCA E VIGILANCIA LTDA', cnpj: '13.019.295/0002-70', uasg: '158131' }

test('instrumento de cobrança: desligado no início, sem contratos salvos', () => {
  assert.equal(PADROES.instrumentoCobranca, false)
  assert.deepEqual([...PADROES.contratosIc], [])
})

test('instrumento de cobrança: endereço da tela de cadastro e ID lido dela', () => {
  assert.equal(ic.enderecoCadastro('144270'), 'https://contratos.comprasnet.gov.br/autenticarautomatica-v2?destino=meus-contratos/144270/instrumento-cobranca/create')
  assert.equal(ic.idDaTelaDeCadastro('https://contratos.sistema.gov.br/meus-contratos/144270/instrumento-cobranca/create'), '144270')
  assert.equal(ic.idDaTelaDeCadastro('https://contratos.sistema.gov.br/meus-contratos/144270/instrumento-cobranca/create?aba=1'), '144270')
  assert.equal(ic.idDaTelaDeCadastro('https://contratos.sistema.gov.br/meus-contratos/144270/instrumento-cobranca'), null)
  assert.equal(ic.idDaTelaDeCadastro('https://contratos.sistema.gov.br/meus-contratos/144270/instrumento-cobranca/665587/edit'), null)
})

test('instrumento de cobrança: cabeçalho da tela (unidade, contrato, CNPJ e empresa)', () => {
  assert.deepEqual(ic.lerCabecalho({ unidade: '158131 - IF DO TOCANTINS', contrato: ' 00011/2022 ', fornecedor: '13.019.295/0002-70 - RG SEGURANCA E VIGILANCIA LTDA' }),
    { uasg: '158131', contrato: '00011/2022', cnpj: '13.019.295/0002-70', fornecedor: 'RG SEGURANCA E VIGILANCIA LTDA' })
  assert.deepEqual(ic.lerCabecalho({}), { uasg: '', contrato: '', cnpj: '', fornecedor: '' })
})

test('instrumento de cobrança: Tipo Lista aceita maiúsculas, acentos e o começo do texto do site', () => {
  assert.equal(ic.tipoListaConhecido('Prestação de serviços'), 'PRESTAÇÃO DE SERVIÇOS')
  assert.equal(ic.tipoListaConhecido('PEQUENOS CREDORES (Inciso II, 24, 8.666 e paragrafo 1º)'), 'PEQUENOS CREDORES')
  assert.equal(ic.tipoListaConhecido('outro'), '')
})

test('instrumento de cobrança: contratos do processo, com o número escrito de qualquer jeito', () => {
  const lista = [RG, { ...RG, processo: '23236.000001/2026-00', id: '1' }]
  assert.deepEqual(ic.contratosDoProcesso(lista, '23236010039202291'), [RG])
  assert.deepEqual(ic.contratosDoProcesso(lista, ''), [])
})

test('instrumento de cobrança: salvar de novo troca o mesmo contrato do mesmo processo', () => {
  const uma = ic.guardarContrato([], { ...RG, processo: '23236010039202291', id: 144270 })
  assert.equal(uma[0].processo, '23236.010039/2022-91')
  assert.equal(uma[0].id, '144270')
  const duas = ic.guardarContrato(uma, { ...RG, tipoLista: 'FORNECIMENTO DE BENS' })
  assert.equal(duas.length, 1)
  assert.equal(duas[0].tipoLista, 'FORNECIMENTO DE BENS')
  assert.equal(ic.guardarContrato(duas, { ...RG, id: '999' }).length, 2)
})

test('instrumento de cobrança: quando perguntar na tela de cadastro (D40)', () => {
  const agora = 1_000_000_000
  const pendente = { processo: RG.processo, quando: agora - 60_000 }
  assert.deepEqual(ic.perguntaNaTela([], '144270', pendente, agora), { processo: RG.processo })
  assert.equal(ic.perguntaNaTela([RG], '144270', pendente, agora), null, 'já salvo para esse processo')
  assert.deepEqual(ic.perguntaNaTela([RG], '144270', { processo: '23236.000001/2026-00', quando: agora }, agora), { processo: '23236.000001/2026-00' })
  assert.deepEqual(ic.perguntaNaTela([], '144270', null, agora), { processo: '' }, 'sem clique no SEI: a pessoa digita')
  assert.deepEqual(ic.perguntaNaTela([], '144270', { ...pendente, material: true }, agora), { processo: RG.processo, tipoLista: 'FORNECIMENTO DE BENS' }, 'D36: nota de material sugere Fornecimento de bens')
  assert.equal(ic.perguntaNaTela([RG], '144270', null, agora), null, 'salvo e sem clique: não pergunta')
  const velho = { processo: '23236.000001/2026-00', quando: agora - ic.VALIDADE_PENDENTE_MS - 1 }
  assert.equal(ic.perguntaNaTela([RG], '144270', velho, agora), null, 'clique antigo não vale')
})

test('instrumento de cobrança: lista das configurações, uma linha por contrato', () => {
  const texto = ic.contratosEmTexto([RG])
  assert.equal(texto, '23236.010039/2022-91 = 144270 = PRESTAÇÃO DE SERVIÇOS = Contrato 00011/2022 – RG SEGURANCA E VIGILANCIA LTDA – 13.019.295/0002-70 – UASG 158131')
  assert.deepEqual(ic.lerContratos(texto, [RG]), [RG], 'a descrição continua a mesma')
  const digitada = ic.lerContratos('23236010039202291 = 144270 = prestação de serviços\nlinha errada\n23236.000001/2026-00 = abc')
  assert.deepEqual(digitada, [{ processo: '23236.010039/2022-91', id: '144270', tipoLista: 'PRESTAÇÃO DE SERVIÇOS' }])
  assert.equal(ic.contratosEmTexto([{ processo: '23236.010039/2022-91', id: '144270', tipoLista: '' }]), '23236.010039/2022-91 = 144270')
})

test('instrumento de cobrança: scripts no SEI e só na tela de cadastro do Contratos.gov.br', () => {
  const doSite = manifesto.content_scripts.find(c => c.js.includes('sites/contratos/instrumento-cobranca.js'))
  assert.deepEqual(doSite.matches, ['*://contratos.sistema.gov.br/meus-contratos/*/instrumento-cobranca/create*'])
  assert.ok(doSite.js.indexOf('comum/conferir-documento.js') < doSite.js.indexOf('comum/instrumento-cobranca.js'))
  const doSei = manifesto.content_scripts.find(c => c.js.includes('sites/sei/instrumento-cobranca.js'))
  for (const precisa of ['comum/conferir-documento.js', 'comum/instrumento-cobranca.js', 'comum/sicaf.js', 'sites/sei/barra-extensao.js', 'sites/sei/sicaf-janela.js']) {
    assert.ok(doSei.js.indexOf(precisa) > -1 && doSei.js.indexOf(precisa) < doSei.js.indexOf('sites/sei/instrumento-cobranca.js'), precisa)
  }
  assert.ok(!manifesto.host_permissions.some(origem => origem.includes('contratos.sistema.gov.br')))
})

// v0.40.0 (spec instrumento-cobranca, etapa 2): PDF do Instrumento de Cobrança já cadastrado.
const sicaf = require('../comum/sicaf.js')

test('instrumento de cobrança: permissão cobre os dois endereços do site (entrada e contratos)', () => {
  assert.deepEqual([...ic.ORIGENS_CONTRATOS], ['*://contratos.sistema.gov.br/*', '*://contratos.comprasnet.gov.br/*'])
})

test('instrumento de cobrança: endereço da lista e ID lido dela (com filtros, sem cadastro nem ver)', () => {
  assert.equal(ic.enderecoLista('144270'), 'https://contratos.sistema.gov.br/meus-contratos/144270/instrumento-cobranca')
  assert.equal(ic.idDaLista('https://contratos.sistema.gov.br/meus-contratos/144270/instrumento-cobranca'), '144270')
  assert.equal(ic.idDaLista('https://contratos.sistema.gov.br/meus-contratos/144270/instrumento-cobranca/?situacao=PEN'), '144270')
  assert.equal(ic.idDaLista('https://contratos.sistema.gov.br/meus-contratos/144270/instrumento-cobranca/create'), null)
  assert.equal(ic.idDaLista('https://contratos.sistema.gov.br/meus-contratos/144270/instrumento-cobranca/2532566/show'), null)
})

test('instrumento de cobrança: número da nota pelo nome na árvore (ano + número da NFS-e de Palmas)', () => {
  assert.equal(sicaf.numeroDoIc('Nota fiscal nº 2026-1238 Outubro/2026 (3388681)'), '1238')
  assert.equal(sicaf.numeroDoIc('Anexo Instrumento de Cobrança NF nº 2026 1238 (3400100)'), '1238')
  assert.equal(sicaf.numeroDoIc('Nota fiscal nº 063 CHC SOLUÇOES (3375105)'), '63')
  assert.equal(sicaf.numeroDoIc('Fatura nº 12/2026 ACME'), '12')
  assert.equal(sicaf.numeroDoIc('NF 3.626 X'), '3626')
  // v0.47.1: número que parece ano, seguido do período da fatura.
  assert.equal(sicaf.numeroDoIc('Fatura nº 2094 - 01-30/10/2026 (3388597)'), '2094')
  assert.equal(sicaf.numeroDoIc('Fatura nº 2126 - 01-15/11/2026 (3388605)'), '2126')
  assert.equal(sicaf.numeroDoIc('Fatura nº 2026 - 01-15/11/2026 (3388605)'), '2026')
  assert.equal(sicaf.numeroDoIc('Ateste'), '')
})

test('instrumento de cobrança: número da lista escrito de vários jeitos', () => {
  assert.ok(ic.numerosDaLista('202400000000896').includes('896'))
  assert.ok(ic.numerosDaLista('00001202').includes('1202'))
  assert.ok(ic.numerosDaLista('576.1').includes('576'))
  assert.deepEqual(ic.numerosDaLista(''), [])
  assert.equal(ic.centavos('R$ 42.705,02'), 4270502)
  assert.equal(ic.centavos('914,60'), 91460)
  assert.equal(ic.centavos('sem valor'), null)
})

test('instrumento de cobrança: linha da lista pelos cabeçalhos e busca da nota (empate pelo valor)', () => {
  const cabecalhos = ['Contrato', 'UG do Contrato', 'Fornecedor', 'Tipo Lista', 'Tipo de Instrumento', 'Número - Série', 'Dt. Limite de Pagamento', 'Valor', 'Situação', 'Ações']
  const linha = (numero, valor, ver) => ic.lerLinhaDaLista(['00011/2022', '158131', 'RG SEGURANCA', 'PRESTAÇÃO DE SERVIÇOS', 'Nota Fiscal', numero, '02/12/2026', valor, 'Pendente', ''], cabecalhos, ver)
  const lista = [linha('1126', 'R$ 42.705,02', 'v1'), linha('1238', 'R$ 42.705,02', 'v2'), linha('202400000000896', 'R$ 23.631,88', 'v3')]
  assert.deepEqual(ic.acharIc(lista, { numero: '1238' }).ic, { contrato: '00011/2022', fornecedor: 'RG SEGURANCA', tipo: 'Nota Fiscal', numero: '1238', valor: 'R$ 42.705,02', situacao: 'Pendente', ver: 'v2' })
  assert.equal(ic.acharIc(lista, { numero: '896' }).ic.ver, 'v3')
  assert.deepEqual(ic.acharIc(lista, { numero: '999' }), { nenhum: true })
  assert.deepEqual(ic.acharIc(lista, {}), { nenhum: true })
  // v0.55.5 (usuário, 15/12/2026): número de boleto com barra e traço ("109/69057787-1") também é achado na lista
  const boletos = [{ numero: '109/69057787-1', valor: 'R$ 886,38', ver: 'b1' }, { numero: '109/69033573-4', valor: 'R$ 782,10', ver: 'b2' }]
  assert.equal(ic.acharIc(boletos, { numero: '109/69057787-1' }).ic.ver, 'b1')
  assert.deepEqual(ic.acharIc(boletos, { numero: '109/69999999-9' }), { nenhum: true })
  const repetida = [...lista, linha('1238', 'R$ 1,00', 'v4')]
  assert.equal(ic.acharIc(repetida, { numero: '1238', valor: '1,00' }).ic.ver, 'v4')
  assert.equal(ic.acharIc(repetida, { numero: '1238' }).varios.length, 2)
  // Sem cabeçalhos: a ordem das colunas de hoje.
  assert.equal(ic.lerLinhaDaLista(['c', 'u', 'f', 't', 'NF', '77', 'd', 'R$ 1,00', 'Pendente']).numero, '77')
})

test('instrumento de cobrança: PDF igual à impressão da página Visualizar (cabeçalho, tabela, links) (v0.41.1)', async () => {
  const pares = [
    { campo: 'Contrato:', valor: '00011/2022' },
    { campo: 'Número:', valor: '1238' },
    { campo: 'Empenhos:', valor: '', tabela: { cabecalho: ['Número', 'Subelemento', 'Valor'], linhas: [['2026NE000013', '03 - VIGILANCIA OSTENSIVA', 'R$ 42.705,02']] } },
    { campo: 'Mês / Ano Referência:', valor: ['10 / 2026 - R$ 42.705,02'] },
    { campo: 'Arquivo do Instrumento do Cobrança:', valor: 'Baixar Arquivo', links: [{ texto: 'Baixar Arquivo', endereco: 'https://x/nota.pdf' }] },
    { campo: 'Ações', valor: '' }
  ]
  const opcoes = { endereco: 'https://x/2532566/show', editar: 'https://x/2532566/edit', lista: 'https://x/lista', cabecalho: ['FULANO - UASG: 158131', 'CNPJ: 10742006000198 - Órgão: 26424'] }
  const paragrafos = ic.paragrafosDoIc(pares, opcoes)
  assert.equal(paragrafos[0].texto, 'FULANO - UASG: 158131')
  assert.equal(paragrafos[2].texto, 'Instrumentos de cobrança')
  assert.equal(paragrafos[3].partes[0].link, 'https://x/lista')
  assert.deepEqual(paragrafos[4].colunas.map(c => c.partes[0].texto), ['Contrato:', '00011/2022'])
  assert.equal(paragrafos[4].fundo, '0.95 0.95 0.95')
  assert.equal(paragrafos[5].fundo, '')
  assert.deepEqual(paragrafos[6].colunas.map(c => (c.partes[0] || {}).texto), ['Empenhos:', 'Número', 'Subelemento', 'Valor'])
  assert.deepEqual(paragrafos[7].colunas.map(c => (c.partes[0] || {}).texto), [undefined, '2026NE000013', '03 - VIGILANCIA OSTENSIVA', 'R$ 42.705,02'])
  assert.deepEqual(paragrafos[8].colunas[1].partes[0].texto, '10 / 2026 - R$ 42.705,02')
  assert.deepEqual(paragrafos[9].colunas[1].partes, [{ texto: 'Baixar Arquivo', link: 'https://x/nota.pdf' }])
  assert.deepEqual(paragrafos[10].colunas[1].partes.map(p => p.link || p.texto), ['https://x/2532566/edit', ' · ', 'https://x/2532566/show'])
  assert.equal(ic.nomeDoArquivoIc('01238', new Date(2026, 11, 1)), 'InstrumentoCobranca_1238_2026-12-01.pdf')
  const folha = ic.folhaDoPdfIc('https://x/2532566/show', new Date(2026, 11, 1, 9, 5))
  assert.deepEqual(folha.rodape, ['{pagina} de {total}', '01/12/2026, 09:05'])
  const pdf = require('../comum/pdf-texto.js').gerarPdf(paragrafos, { titulo: 'IC', ...folha })
  const texto = Buffer.from(pdf).toString('latin1')
  assert.ok(texto.startsWith('%PDF-1.4'))
  assert.match(texto, /\/Subtype \/Link .*\/URI \(https:\/\/x\/nota\.pdf\)/)
  assert.match(texto, /\(1 de 1\) Tj/)
})

test('instrumento de cobrança: contratos da nota (com mais de um no processo, o do CNPJ da nota)', () => {
  const outro = { ...RG, id: '2', cnpj: '07.783.734/0001-33' }
  assert.deepEqual(ic.contratosDaNota([RG], RG.processo, '07783734000133'), [RG])
  assert.deepEqual(ic.contratosDaNota([RG, outro], RG.processo, '07783734000133'), [outro])
  assert.deepEqual(ic.contratosDaNota([RG, outro], RG.processo, '99999999000199').length, 2)
  assert.deepEqual(ic.contratosDaNota([RG], '23236.000000/2026-00', ''), [])
})

// Árvore do processo 23236.010039/2022-91 (01/12/2026): Anexo com nome e sem PDF.
const doc = (id, rotulo, extra = {}) => ({ id, rotulo, link: 'l' + id, temArquivo: true, linkAlterar: 'a' + id, ...extra })
const ARVORE = [
  doc('1', 'Folha de Encaminhamento 248 (3356712)'),
  doc('2', 'Nota fiscal nº 2026-1238 Outubro/2026 (3388681)'),
  doc('3', 'Ateste Fatura Serviços 3388682', { temArquivo: false, feitoNoSei: true }),
  doc('4', 'Sicaf RG SEGURANCA E VIGILANCIA LTDA (3400098)'),
  doc('5', 'Consulta Simples Nacional RG SEGURANCA E VIGILANCIA LTDA (3400099)'),
  doc('6', 'Anexo Instrumento de Cobrança NF nº 2026 1238 (3400100)', { temArquivo: false })
]
const CNPJ_RG = '13019295000270'
const situacaoRg = comIc => sicaf.situacaoDoProcesso(ARVORE, { atestes: { 3: [{ empresa: 'RG', cnpj: CNPJ_RG, notas: ['1238'], seis: ['3388681'], empenhos: [], valores: ['42.705,02'] }] }, cnpjsDosSicafs: { 4: [CNPJ_RG] }, cnpjsDasConsultas: { 5: [CNPJ_RG] }, comIc })

test('instrumento de cobrança: Anexo com nome e sem PDF é achado; a nota conta como pendente só com a função ligada', () => {
  const desligada = situacaoRg(false)
  assert.equal(desligada.pendentes.length, 0)
  const ligada = situacaoRg(true)
  assert.equal(ligada.pendentes.length, 1)
  const nota = ligada.notas[0]
  assert.equal(nota.numeroIc, '1238')
  assert.equal(nota.anexoFeito, false)
  assert.equal(nota.anexoSemPdf.id, '6')
  // Com o PDF no Anexo, nada falta.
  const comPdf = sicaf.situacaoDoProcesso(ARVORE.map(item => item.id === '6' ? { ...item, temArquivo: true } : item), { cnpjsDasNotas: { 2: [CNPJ_RG] }, cnpjsDosSicafs: { 4: [CNPJ_RG] }, cnpjsDasConsultas: { 5: [CNPJ_RG] }, comIc: true })
  assert.equal(comPdf.notas[0].anexoFeito, true)
  assert.equal(comPdf.pendentes.length, 0)
})

test('instrumento de cobrança: textos do aviso e do botão contam o Instrumento de Cobrança', () => {
  const soIc = [{ cnpj: '1', temSicaf: true, temConsulta: true, anexoFeito: false }, { cnpj: '1', temSicaf: true, temConsulta: true, anexoFeito: false }]
  assert.equal(sicaf.textoDoAviso(soIc, { comIc: true }), '2 notas sem Instrumento de Cobrança')
  assert.equal(sicaf.textoDoAviso([soIc[0]], { comIc: true }), '1 nota sem Instrumento de Cobrança')
  assert.equal(sicaf.textoDoAviso([{ cnpj: '1', temSicaf: false, anexoFeito: false }, soIc[0]], { comIc: true }), '1 empresa sem SICAF, Simples ou Instrumento de Cobrança (2 notas)')
  assert.equal(sicaf.textoDoAviso([{ cnpj: '1', temSicaf: false, anexoFeito: true }], { comIc: true }), '1 empresa sem SICAF ou Simples')
  assert.equal(sicaf.textoDoAviso(soIc), '1 empresa sem SICAF ou Simples (2 notas)')
  const marcadas = [{ cnpjEscolhido: '1' }]
  assert.equal(sicaf.textoDaBusca(marcadas, { anexo: true, icNoSite: true }), 'Buscar Instrumento de Cobrança de 1 empresa (1 nota)')
  assert.equal(sicaf.textoDaBusca(marcadas, { sicaf: true, simples: true, anexo: true, icNoSite: true }), 'Buscar SICAF, Simples e Instrumento de Cobrança de 1 empresa (1 nota)')
})

test('instrumento de cobrança: Anexo com nome e sem PDF recebe o PDF (mantém o nome); sem PDF achado, nada novo', () => {
  const nota = situacaoRg(true).notas[0]
  const fornecedor = { cnpj: CNPJ_RG, nome: 'RG', notas: [nota], jaTemSicaf: true, jaTemConsulta: true }
  const oQue = { sicaf: false, simples: false, anexo: true, ordem: true }
  assert.deepEqual(sicaf.documentosParaIncluir([fornecedor], oQue), [])
  nota.ic = { bytes: new Uint8Array([1]) }
  const itens = sicaf.aproveitarEmBranco(sicaf.documentosParaIncluir([fornecedor], oQue), ARVORE)
  assert.equal(itens.length, 1)
  assert.equal(itens[0].nomeArvore, '')
  assert.equal(itens[0].notaId, '2')
  assert.deepEqual(itens[0].emBranco, { id: '6', sei: '3400100', linkAlterar: 'a6' })
  // Anexo criado por outra unidade (sem "Alterar"): não mexe nem cria outro.
  nota.anexoSemPdf = { ...nota.anexoSemPdf, linkAlterar: null }
  assert.deepEqual(sicaf.documentosParaIncluir([fornecedor], oQue), [])
})

// v0.40.0 (spec instrumento-cobranca, etapa 3): conferências com aviso duplo (D14, D15).
test('instrumento de cobrança: CNPJ da nota × contrato salvo (diferente = vermelho com duas confirmações)', () => {
  assert.deepEqual(ic.conferirContrato(RG, '13019295000270'), [])
  const diferente = ic.conferirContrato(RG, '07783734000133')
  assert.equal(diferente.length, 1)
  assert.equal(diferente[0].nivel, 'vermelho')
  assert.equal(diferente[0].duplo, true)
  assert.match(diferente[0].texto, /nota 07\.783\.734\/0001-33, contrato 00011\/2022, RG SEGURANCA E VIGILANCIA LTDA 13\.019\.295\/0002-70/)
  assert.equal(ic.conferirContrato({ ...RG, cnpj: '' }, '07783734000133')[0].nivel, 'amarelo')
  assert.equal(ic.conferirContrato(RG, null)[0].nivel, 'amarelo')
  assert.deepEqual(ic.conferirContrato(null, '1'), [])
})

test('instrumento de cobrança: quantas confirmações os avisos pedem (CNPJ ou valor = 2)', () => {
  assert.equal(sicaf.confirmacoesNecessarias([]), 0)
  assert.equal(sicaf.confirmacoesNecessarias([{ nivel: 'amarelo', texto: 'x' }]), 0)
  assert.equal(sicaf.confirmacoesNecessarias([{ nivel: 'vermelho', texto: 'x' }]), 1)
  assert.equal(sicaf.confirmacoesNecessarias([{ nivel: 'vermelho', texto: 'x' }, { nivel: 'vermelho', duplo: true, texto: 'y' }]), 2)
  // Na nota × ateste, CNPJ e valor diferentes são "duplos"; número diferente, não.
  const texto = 'NOTA FISCAL Prestador 07.783.734/0001-33 Tomador 10.742.006/0003-50 Número 55 Valor R$ 100,00 '.repeat(2)
  const ateste = { empresa: '', cnpj: '13019295000270', notas: ['55'], seis: [], empenhos: [], valores: ['200,00'] }
  const avisos = sicaf.conferirNota(texto, ateste).avisos.filter(aviso => aviso.nivel === 'vermelho')
  assert.ok(avisos.find(aviso => /^CNPJ diferente/.test(aviso.texto)).duplo)
  assert.ok(avisos.find(aviso => /^Valor diferente/.test(aviso.texto)).duplo)
  const soNumero = sicaf.conferirNota(texto, { ...ateste, cnpj: '07783734000133', valores: ['100,00'], notas: ['56'] }).avisos.filter(aviso => aviso.nivel === 'vermelho')
  assert.equal(soNumero.length, 1)
  assert.equal(soNumero[0].duplo, undefined)
})

// v0.40.0 (spec instrumento-cobranca, etapa 2b, D43): Consulta Consolidada do TCU e caixas por processo.
const tcu = require('../comum/tcu.js')

test('TCU: endereço público, permissão no mesmo botão do SICAF e nome do arquivo igual ao do site', () => {
  assert.equal(tcu.enderecoCertidao('25.086.034/0001-71'), 'https://certidoes-apf.apps.tcu.gov.br/api/rest/publico/certidoes/25086034000171')
  assert.deepEqual([...tcu.ORIGENS_TCU], ['https://certidoes-apf.apps.tcu.gov.br/*'])
  assert.ok(manifesto.optional_host_permissions.includes('*://*/*'))
  assert.equal(tcu.nomeDoArquivo('25.086.034/0001-71', new Date(2026, 11, 1)), 'ConsultaConsolidada_25086034000171_1-12-2026.pdf')
})

test('TCU: resultado com o CNJ fora do ar = aviso amarelo com o link; o resto não avisa', () => {
  const lido = tcu.lerCertidaoTcu({ cnpj: '25.086.034/0001-71', razaoSocial: ' CIA. DE EN.ELÉTRICA DO ESTADO DO TO ', certidoes: [
    { tipo: 'INIDONEOS', situacao: 'NADA_CONSTA' },
    { tipo: 'CNIA', situacao: 'SISTEMA_INDISPONIVEL', linkConsultaManual: 'https://cnj/x' },
    { tipo: 'CEIS', situacao: 'NADA_CONSTA' }
  ] })
  assert.equal(lido.valido, true)
  assert.equal(lido.cnpj, '25086034000171')
  assert.equal(lido.razaoSocial, 'CIA. DE EN.ELÉTRICA DO ESTADO DO TO')
  assert.equal(lido.avisos.length, 1)
  assert.equal(lido.avisos[0].nivel, 'amarelo')
  assert.equal(lido.avisos[0].link, 'https://cnj/x')
  assert.match(lido.avisos[0].texto, /CNIA com sistema indisponível/)
  assert.equal(tcu.lerCertidaoTcu(null).valido, false)
  assert.equal(tcu.lerCertidaoTcu({ certidoes: 'x' }).valido, false)
})

test('TCU: Consulta Consolidada entra com o PDF quando veio; sem PDF, em branco como antes', () => {
  const fornecedor = { cnpj: '25086034000171', nome: 'ENERGISA', nomeNoTcu: 'CIA. DE EN.ELÉTRICA DO ESTADO DO TO', notas: [], jaTemSicaf: true, jaTemConsulta: true, temTcu: true }
  const [item] = sicaf.documentosParaIncluir([fornecedor], { sicaf: false, simples: false, tcu: true, anexo: false, ordem: true })
  assert.equal(item.tcu, true)
  assert.equal(item.semPdf, false)
  assert.equal(item.nomeArvore, 'Consolidada TCU CIA. DE EN.ELÉTRICA DO ESTADO DO') // 50 letras
  assert.equal(sicaf.documentosParaIncluir([{ ...fornecedor, temTcu: false }], { sicaf: false, simples: false, tcu: true, anexo: false, ordem: true })[0].semPdf, true)
})

test('caixas da janela das notas: só o que falta; com caixas guardadas para o processo, só as guardadas', () => {
  const notas = [{ temSicaf: true, temConsulta: false, anexoFeito: false }]
  assert.deepEqual(sicaf.caixasIniciais(notas, {}), { sicaf: false, simples: true, tcu: false, anexo: true })
  assert.deepEqual(sicaf.caixasIniciais(notas, { comIc: true }), { sicaf: false, simples: true, tcu: false, anexo: true })
  assert.deepEqual(sicaf.caixasIniciais([{ temSicaf: true, temConsulta: true, anexoFeito: true }], { comIc: true }), { sicaf: false, simples: false, tcu: false, anexo: false })
  const salvas = { sicaf: false, simples: true, tcu: true, anexo: true }
  assert.deepEqual(sicaf.caixasIniciais([{ temSicaf: false, temConsulta: false, anexoFeito: false }], { salvas, comIc: true }), { sicaf: false, simples: true, tcu: true, anexo: true })
  assert.equal(sicaf.caixasIniciais(notas, { salvas, temTcu: true }).tcu, false)
  const lista = sicaf.guardarCaixas([], '23236.010039/2022-91', salvas)
  assert.deepEqual(sicaf.caixasDoProcesso(lista, '23236010039202291'), { processo: '23236.010039/2022-91', ...salvas })
  assert.deepEqual(sicaf.guardarCaixas(lista, '23236.010039/2022-91', null), [])
  assert.deepEqual(sicaf.guardarCaixas([], 'abc', salvas), [])
  // v0.40.0: guardar sozinho; botão não tocado mantém a intenção (guardada ou padrão).
  assert.equal(sicaf.caixasParaGuardar({ sicaf: false, simples: true, tcu: false, anexo: true }, [], null), null)
  assert.deepEqual(sicaf.caixasParaGuardar({ sicaf: false, simples: true, tcu: true, anexo: true }, ['tcu'], null), { sicaf: true, simples: true, tcu: true, anexo: true })
  assert.deepEqual(sicaf.caixasParaGuardar({ sicaf: false, simples: false, tcu: true, anexo: true }, [], salvas), { sicaf: false, simples: true, tcu: true, anexo: true })
  assert.equal(sicaf.caixasParaGuardar({ sicaf: true, simples: true, tcu: false, anexo: true }, ['sicaf', 'tcu'], salvas), null)
  assert.deepEqual([...PADROES.caixasPorProcesso], [])
})

test('instrumento de cobrança (D45): CNPJ do clique do SEI e contratos do CNPJ na lista do site', () => {
  const agora = 1000000
  assert.equal(ic.cnpjPendente({ processo: '23236.010039/2022-91', cnpj: '13.019.295/0002-70', quando: agora }, agora), '13019295000270')
  assert.equal(ic.cnpjPendente({ processo: '23236.010039/2022-91', quando: agora }, agora), '', 'sem CNPJ não procura')
  assert.equal(ic.cnpjPendente({ processo: '23236.010039/2022-91', cnpj: '13019295000270', quando: 0 }, agora + ic.VALIDADE_PENDENTE_MS + 1), '', 'clique antigo não vale')
  const linhas = [
    { numero: ' 00011/2022 ', fornecedor: '13.019.295/0002-70 - RG SEGURANCA E VIGILANCIA LTDA', href: 'https://contratos.comprasnet.gov.br/gescon/contrato/144270' },
    { numero: '00002/2023', fornecedor: '13.019.295/0001-90 - RG SEGURANCA E VIGILANCIA LTDA', href: 'https://contratos.comprasnet.gov.br/gescon/contrato/150000' },
    { numero: '00011/2022', fornecedor: '13.019.295/0002-70 - RG SEGURANCA E VIGILANCIA LTDA', href: 'https://contratos.comprasnet.gov.br/gescon/contrato/144270' }
  ]
  assert.deepEqual(ic.contratosDoCnpjNaLista(linhas, '13.019.295/0002-70'), [{ id: '144270', contrato: '00011/2022', cnpj: '13.019.295/0002-70', fornecedor: 'RG SEGURANCA E VIGILANCIA LTDA' }])
  assert.deepEqual(ic.contratosDoCnpjNaLista(linhas, '00000000000000'), [])
  assert.ok(manifesto.content_scripts.some(c => c.js.includes('sites/contratos/lista-contratos.js') && c.matches.some(m => m.includes('contratos.comprasnet.gov.br/gescon/contrato'))))
})

// v0.41.0 (spec instrumento-cobranca-preencher, etapa 4a): leitura da nota (trechos de notas de verdade, no texto
// que o pdf.js entrega: rótulos e valores podem vir em ordem diferente da página).
const NFSE_PALMAS = `NOTA FISCAL DE SERVIÇOS ELETRÔNICA - NFS-e
Emissão (Horário de Brasília) Período de Competência Município de Prestação do Serviço
11/11/2026 18:05:09 11/2026 Palmas - TO
Campus PALMAS
Período: OUTUBRO/2026
Valor dos Serviços (R$) Deduções (R$) Desc. Cond. (R$)
42.705,02 0,00 0,00 0,00 42.705,02 5,00 ***** 2.135,25
31.836,60 42.705,02
Chave de Acesso da NFS-e Nacional: 17210001213019295000270202600000123826110371271676`
const DANFE_63 = `Recebemos de CHC SOLUCOES os produtos
NF-e Nº 000.000.063 DATA DO RECEBIMENTO Série 001 DANFE Documento Auxiliar da Nota Fiscal Eletrônica
CHAVE DE ACESSO 5326 1031 3029 0700 0139 5500 1000 0000 6311 5862 5875
DESTINATÁRIO / REMETENTE NOME / RAZÃO SOCIAL CNPJ / CPF DATA DA EMISSÃO
INSTITUTO FEDERAL 10.742.006/0003-50 13/10/2026
DATA DA SAÍDA 20/10/2026
CÁLCULO DO IMPOSTO BASE DE CÁLCULO DO ICMS VALOR DO ICMS VALOR TOTAL DOS PRODUTOS
0,00 0,00 0,00 0,00 1.995,00
VALOR DO FRETE DESCONTO VALOR TOTAL DA NOTA
0,00 0,00 0,00 0,00 1.995,00
TRANSPORTADOR / VOLUMES TRANSPORTADOS`
const FATURA = `FATURA
Nº FATURA EMISSÃO VALOR Nº DE ORDEM VENCIMENTO
2094 18/10/2026 R$ 4.299,28 2094 30/10/2026
RESUMO : TOTAL DA FATURA Nº 2094 R$ 4.299,28`
const NFSE_NACIONAL = `DANFSe v2.0 Documento Auxiliar da NFS-e
CHAVE DE ACESSO DA NFS-e 17210002215267066000110000000000012126110406694662
NÚMERO DA NFS-e 121 COMPETÊNCIA DA NFS-e 03/11/2026
DATA E HORA DA EMISSÃO DA NFS-e 03/11/2026 09:38:40 NÚMERO DA DPS 27
referente 01/10/2026 a 31/10/2026 . Processo N° 23236.017220/2025-71 VALOR 3.589,00
VALOR DA OPERAÇÃO / SERVIÇO R$ 3.589,00
Simples Nacional na Data de Competência Optante - Microempreendedor Individual`

test('instrumento de cobrança (4a): NFS-e de Palmas: número pela chave, período pelo texto, valor bruto', () => {
  const nota = ic.lerNotaParaIc(NFSE_PALMAS)
  assert.equal(nota.modelo, 'nfse')
  assert.equal(nota.tipoInstrumento, 'Nota Fiscal')
  assert.equal(nota.emissao, '11/11/2026')
  assert.equal(nota.numero, '1238')
  assert.equal(nota.serie, '')
  assert.equal(nota.chave, '')
  assert.equal(ic.referenciaEmTexto(nota.referencia), '10/2026')
  assert.equal(nota.referencia.origem, 'periodo')
  assert.equal(nota.valor, '42.705,02')
  assert.deepEqual(nota.faltando, [])
})

test('instrumento de cobrança (4a): DANFE/NF-e: número, série, chave de 44 números, emissão e total da nota', () => {
  const nota = ic.lerNotaParaIc(DANFE_63)
  assert.equal(nota.modelo, 'nfe')
  assert.equal(nota.tipoInstrumento, 'Nota Fiscal Eletrônica')
  assert.equal(nota.numero, '63')
  assert.equal(nota.serie, '1')
  assert.equal(nota.chave, '53261031302907000139550010000000631158625875')
  assert.equal(nota.emissao, '13/10/2026')
  assert.equal(nota.valor, '1.995,00')
  assert.equal(ic.referenciaEmTexto(nota.referencia), '10/2026')
  assert.equal(nota.referencia.origem, 'emissao')
})

test('instrumento de cobrança (4a): Fatura e NFS-e nacional (período em datas)', () => {
  const fatura = ic.lerNotaParaIc(FATURA)
  assert.deepEqual([fatura.modelo, fatura.tipoInstrumento, fatura.numero, fatura.emissao, fatura.valor], ['fatura', 'Fatura', '2094', '18/10/2026', '4.299,28'])
  const nacional = ic.lerNotaParaIc(NFSE_NACIONAL)
  assert.deepEqual([nacional.numero, nacional.emissao, nacional.valor, ic.referenciaEmTexto(nacional.referencia)], ['121', '03/11/2026', '3.589,00', '10/2026'])
})

test('instrumento de cobrança (v0.47.2): fatura de passagens aéreas vale o "Bruto s/imp.", não o líquido', () => {
  const resumo = (numero, liquido, bruto) => `${FATURA.replace(/2094/g, numero).replace(/4\.299,28/g, liquido)}
RESUMO : TARIFA 3.161,08+ TAXA 98,36+ -------------- Bruto s/imp. ${bruto}= -------------- KANDIR-TAR 107,48- KANDIR-TX 6,94- -------------- Líquido ${liquido}= Página 1`
  const a = ic.lerNotaParaIc(resumo('2094', '4.299,28', '4.455,65'))
  const b = ic.lerNotaParaIc(resumo('2126', '3.145,02', '3.259,44'))
  assert.deepEqual([a.numero, a.valor, a.origemDoValor], ['2094', '4.455,65', 'bruto'])
  assert.deepEqual([b.numero, b.valor, b.origemDoValor], ['2126', '3.259,44', 'bruto'])
  assert.equal(ic.lerNotaParaIc(FATURA).origemDoValor, 'total')
})

test('instrumento de cobrança (4a): número da NFS-e nacional pela chave (com e sem o ano de Palmas)', () => {
  assert.equal(ic.numeroDaChaveNfse('17210001213019295000270202600000123826110371271676'), '1238')
  assert.equal(ic.numeroDaChaveNfse('52188051203817702000150000000085856526115850200990'), '858565')
  assert.equal(ic.numeroDaChaveNfse('123'), '')
})

test('instrumento de cobrança (4a): período em outras escritas e quando faltam os dados', () => {
  assert.equal(ic.referenciaEmTexto(ic.referenciaDaNota('PERÍODO: 25.08.26 a 25.09.26')), '09/2026')
  assert.equal(ic.referenciaDaNota('PERÍODO: 25.08.26 a 25.09.26').viraMes, true)
  assert.equal(ic.referenciaEmTexto(ic.referenciaDaNota('PERIODO DE 01/10/2026 A 31/10/2026 - CONTRATO 30/2023')), '10/2026')
  assert.equal(ic.referenciaEmTexto(ic.referenciaDaNota('Competência 11/2026')), '11/2026')
  assert.equal(ic.referenciaDaNota('nada', ''), null)
  const vazia = ic.lerNotaParaIc('texto qualquer sem nota')
  assert.equal(vazia.modelo, null)
  assert.deepEqual(vazia.faltando, ['modelo da nota'])
})

test('instrumento de cobrança (4a): optante pelo Simples: Consulta primeiro, depois a nota, senão Não com aviso (F10)', () => {
  const sim = 'Situação Atual Situação no Simples Nacional: Optante pelo Simples Nacional Situação no SIMEI: NÃO enquadrado'
  const nao = 'Situação no Simples Nacional: NÃO optante pelo Simples Nacional Situação no SIMEI: NÃO enquadrado no SIMEI'
  assert.equal(ic.optanteDaConsulta(sim), 'Sim')
  assert.equal(ic.optanteDaConsulta(nao), 'Não')
  assert.equal(ic.optanteDaConsulta('outro texto'), null)
  assert.equal(ic.optanteDaConsulta('Situação no\nSimples  Nacional:\nNÃO optante pelo Simples Nacional'), 'Não')
  assert.equal(ic.optanteDaNota('Optante do Simples Nacional.Trib. aprox. R$ 1.043,44'), 'Sim')
  assert.equal(ic.optanteDaNota('DOCUMENTO EMITIDO POR ME OU EPP OPTANTE PELO SIMPLES NACIONAL'), 'Sim')
  assert.equal(ic.optanteDaNota('Simples Nacional na Data de Competência Não Optante'), 'Não')
  // v0.54.6 (revisão): o campo com a resposta ao lado vale a resposta.
  assert.equal(ic.optanteDaNota('Optante pelo Simples Nacional: Não'), 'Não')
  assert.equal(ic.optanteDaNota('Optante pelo Simples Nacional : Sim'), 'Sim')
  assert.equal(ic.optanteDaNota('Optante do Simples: ( ) Sim (X) Não'), null, 'caixas de marcar: não dá para saber')
  assert.deepEqual(ic.optanteDoPagamento(nao, 'Optante do Simples Nacional'), { valor: 'Não', origem: 'consulta' })
  assert.deepEqual(ic.optanteDoPagamento('', 'Optante do Simples Nacional'), { valor: 'Sim', origem: 'nota' })
  assert.deepEqual(ic.optanteDoPagamento('', NFSE_PALMAS), { valor: 'Não', origem: 'nenhuma' })
})

test('instrumento de cobrança (4a): resumo da nota para a janela (linhas e avisos amarelos)', () => {
  const bom = ic.resumoDaNota(ic.lerNotaParaIc(NFSE_PALMAS), { valor: 'Não', origem: 'consulta' }, { numeroDaArvore: '1238', valoresDoAteste: ['42.705,02'] })
  assert.deepEqual(bom.avisos, [])
  assert.deepEqual(bom.linhas.map(linha => linha[0]), ['Tipo', 'Emissão', 'Número', 'Mês de referência', 'Valor', 'Optante pelo Simples'])
  const ruim = ic.resumoDaNota(ic.lerNotaParaIc(DANFE_63), { valor: 'Não', origem: 'nenhuma' }, { numeroDaArvore: '64', valoresDoAteste: ['1.079,00'] })
  const textos = ruim.avisos.map(aviso => aviso.texto).join(' | ')
  assert.match(textos, /número lido da nota \(63\).*\(64\)/)
  assert.match(textos, /valor lido da nota \(R\$ 1\.995,00\).*1\.079,00/)
  assert.match(textos, /usei o mês da emissão/)
  assert.match(textos, /optante pelo Simples Nacional/)
  assert.ok(ruim.avisos.every(aviso => aviso.nivel === 'amarelo'))
  // Número e valor que a nota não deu vêm do nome na árvore e do ateste.
  const sem = ic.resumoDaNota({ modelo: 'nfse', tipoInstrumento: 'Nota Fiscal', emissao: '01/11/2026', numero: '', valor: '', referencia: { mes: 10, ano: 2026, origem: 'periodo' }, faltando: ['número', 'valor'] }, { valor: 'Sim', origem: 'nota' }, { numeroDaArvore: '5', valoresDoAteste: ['9,00'] })
  assert.deepEqual(sem.linhas.slice(2, 3), [['Número', '5']])
  assert.deepEqual(sem.avisos, [])
  assert.equal(ic.resumoDaNota({ modelo: null, faltando: ['modelo da nota'] }, null).linhas.length, 0)
})

test('instrumento de cobrança (4a): Fatura Agrupada de água (valor sem ponto de milhar, número no rótulo)', () => {
  const texto = `Fatura Agrupada CIA DE SANEAMENTO DO TOCANTINS Nome Endereço Nº da fatura Referência
28942859 11/2026 IFTO - CAMPUS DE PALMAS
Quantidade Total Água Total Esgoto Total da fatura 0.0 29430,00
Vencimento 22/12/2026 Emissão 26/11/2026 08:44 Valor da Retenção 2781,13`
  const nota = ic.lerNotaParaIc(texto)
  assert.deepEqual([nota.modelo, nota.numero, nota.emissao, nota.valor, ic.referenciaEmTexto(nota.referencia)], ['fatura', '28942859', '26/11/2026', '29430,00', '11/2026'])
})

// v0.41.0 (etapas 4b e 4c): pacote guardado pelo SEI e regras de escolha nas listas do site.
test('instrumento de cobrança (4b): pacote só vale com processo, contrato e nota lida, por 2 horas', () => {
  const nota = ic.lerNotaParaIc(NFSE_PALMAS)
  const agora = 1000000
  assert.equal(ic.montarPacote({ processo: 'x', contratoId: '1', nota }), null)
  assert.equal(ic.montarPacote({ processo: '23236.010039/2022-91', contratoId: '1', nota: { modelo: null } }), null)
  const pacote = ic.montarPacote({ processo: '23236010039202291', contratoId: 144270, nota, optante: { valor: 'Sim', origem: 'consulta' }, empenho: '2026 NE 000013', recebimento: '17/11/2026', tipoLista: 'prestação de serviços', arquivo: { base64: 'AAAA', nome: 'n.pdf' }, agora })
  assert.equal(pacote.processo, '23236.010039/2022-91')
  assert.equal(pacote.empenho, '2026NE13')
  assert.equal(pacote.tipoLista, 'PRESTAÇÃO DE SERVIÇOS')
  assert.equal(pacote.optante, 'Sim')
  assert.equal(ic.pacoteValido(pacote, '144270', agora + 60 * 60 * 1000), true)
  // v0.60.15: os valores por subelemento da nota de empenho chegam ao plano da tela.
  const subelementosDosPdfs = { '2026NE13': [{ codigo: '26', valor: 100 }, { codigo: '24', valor: 200 }] }
  assert.deepEqual(ic.planoDoCadastro({ ...pacote, subelementosDosPdfs }).subelementosDosPdfs, subelementosDosPdfs)
  assert.deepEqual(ic.planoDoCadastro(ic.montarPacote({ processo: '23236010039202291', contratoId: 1, nota, subelementosDosPdfs })).subelementosDosPdfs, subelementosDosPdfs)
  assert.equal(ic.pacoteValido(pacote, '144270', agora + 3 * 60 * 60 * 1000), false)
  assert.equal(ic.pacoteValido(pacote, '999', agora), false)
  assert.equal(ic.pacoteValido(null, '1'), false)
})

test('instrumento de cobrança (4b): plano do cadastro com valor no formato do site e itens guardados', () => {
  const pacote = ic.montarPacote({ processo: '23236.010039/2022-91', contratoId: '1', nota: ic.lerNotaParaIc(FATURA.replaceAll('4.299,28', '29430,00')), optante: null, recebimento: '17/11/2026', tipoLista: '' })
  const plano = ic.planoDoCadastro(pacote, { tipoLista: 'LOCAÇÕES', empenhoIc: '2026NE7', itemIc: '24015 - SERVIÇO' })
  assert.equal(plano.valor, '29.430,00')
  assert.equal(plano.tipoLista, 'LOCAÇÕES')
  // v0.41.2: o empenho guardado de antes não vale (cada nota pode ser de um empenho).
  assert.equal(plano.empenho, '')
  assert.equal(plano.itemSalvo, '24015 - SERVIÇO')
  assert.equal(plano.optante, 'Não')
  assert.equal(pacote.optanteSemFonte, true)
  assert.equal(plano.liquidacao, '17/11/2026')
  assert.deepEqual(plano.referencia, { mes: 10, ano: 2026 })
})

test('instrumento de cobrança (4b): listas do site (unidade, termo mais recente, mês, ano, empenho e saldo)', () => {
  const unidades = [{ valor: '', texto: '' }, { valor: '9298', texto: '158336 - IFTO/CAMPUS PALMAS' }, { valor: '1', texto: '158131 - IF DO TOCANTINS' }]
  assert.equal(ic.acharOpcao(unidades, '158336').valor, '9298')
  assert.equal(ic.acharOpcao(unidades, '999'), null)
  const tipos = [{ valor: '3', texto: 'Nota Fiscal Eletrônica' }, { valor: '4', texto: 'Nota Fiscal' }]
  assert.equal(ic.acharOpcao(tipos, 'Nota Fiscal').valor, '4')
  const termos = [{ valor: '1', texto: 'Contrato - 00082/2024 - Data Assinatura: 12/12/2024' }, { valor: '2', texto: 'Termo Aditivo - 1 - Data Assinatura: 05/03/2026' }, { valor: '3', texto: 'Apostila - Data Assinatura: 30/01/2025' }]
  assert.equal(ic.historicoMaisRecente(termos).valor, '2')
  assert.equal(ic.historicoMaisRecente([]), null)
  assert.equal(ic.opcaoDoMes([{ valor: '', texto: '' }, { valor: '10', texto: 'Outubro' }], 10).valor, '10')
  assert.equal(ic.opcaoDoMes([{ valor: 'a', texto: 'Outubro' }], 10).valor, 'a')
  assert.equal(ic.opcaoDoAno([{ valor: '2026', texto: '2026' }], 2026).valor, '2026')
  assert.equal(ic.empenhoCombina('2026NE000013 - (UG 158336) - Saldo Empenho a Liquidar R$ 1.000,00', '2026NE13'), true)
  assert.equal(ic.empenhoCombina('2026NE000014 - (UG 158336)', '2026NE13'), false)
  assert.equal(ic.empenhoCombina('2026NE000013', ''), false)
  assert.equal(ic.empenhoLongo('2026NE25'), '2026NE000025')
  assert.equal(ic.empenhoLongo('2026 ne 000025'), '2026NE000025')
  assert.equal(ic.empenhoLongo('2026NE1234567'), '2026NE1234567')
  assert.equal(ic.empenhoLongo(''), '')
  assert.equal(ic.saldoDoEmpenho('2026NE000013 - Saldo Empenho a Liquidar: R$ 1.000,50'), 100050)
  assert.equal(ic.saldoDoEmpenho('2026NE000013 - sem saldo'), null)
})

test('instrumento de cobrança (4b): o fundo, o manifesto e o site conhecem o preenchimento', () => {
  const doSite = manifesto.content_scripts.find(item => item.matches.some(endereco => endereco.includes('instrumento-cobranca/create')))
  assert.ok(doSite.js.includes('sites/contratos/instrumento-cobranca-preencher.js'))
  assert.ok(manifesto.background.scripts.includes('fundo/preencher-ic.js'))
  const fundo = require('node:fs').readFileSync(require('node:path').join(__dirname, '../fundo/fundo.js'), 'utf8')
  assert.ok(fundo.includes("case 'icPreencher'") && fundo.includes('/fundo/preencher-ic.js'))
})

test('instrumento de cobrança (4b): vários pacotes guardados, um por nota; cada aba leva o do seu contrato', () => {
  const agora = 5000000
  const nota = numero => ({ ...ic.lerNotaParaIc(NFSE_PALMAS), numero })
  const um = ic.montarPacote({ processo: '23236.010039/2022-91', contratoId: '1', nota: nota('10'), agora })
  const dois = ic.montarPacote({ processo: '23236.010039/2022-91', contratoId: '2', nota: nota('20'), agora })
  const velho = { ...um, quando: agora - 3 * 60 * 60 * 1000, nota: nota('9') }
  let lista = ic.juntarPacote([velho], um, agora)
  lista = ic.juntarPacote(lista, dois, agora)
  assert.equal(lista.length, 2)
  assert.equal(ic.juntarPacote(lista, { ...um, quando: agora + 1 }, agora).length, 2)
  // Guardado antigo (um objeto só, de antes desta versão) também vale.
  assert.equal(ic.tirarPacote(um, '1', agora).pacote, um)
  const { pacote, resto } = ic.tirarPacote(lista, '2', agora)
  assert.equal(pacote, dois)
  assert.deepEqual(resto, [um])
  assert.equal(ic.tirarPacote(resto, '2', agora).pacote, null)
  // v0.54.6 (revisão): a lista é lida de novo no fim do preenchimento e só o pacote usado sai; o que foi guardado no meio fica.
  const durante = ic.juntarPacote(lista, ic.montarPacote({ processo: '23236.010039/2022-91', contratoId: '3', nota: nota('30'), agora: agora + 5 }), agora)
  assert.deepEqual(ic.semPacote(durante, dois, agora).map(item => item.contratoId), ['1', '3'])
  assert.equal(ic.semPacote(durante, null, agora).length, 3)
})

// v0.41.0 (correção): pedaços reais da Fatura Agrupada da Saneatins como o pdf.js entrega (fora de ordem no texto).
test('instrumento de cobrança (4a): fatura lida pela posição dos pedaços na página', () => {
  const itens = [
    { t: 'Nº da fatura', x: 464, y: 480.4, w: 44.7, h: 8, p: 1 }, { t: 'Emissão', x: 620, y: 481.4, w: 32.9, h: 8, p: 1 },
    { t: '22/12/2026', x: 686, y: 470.3, w: 30, h: 6, p: 1 }, { t: '26/11/2026 08:44', x: 609, y: 470.3, w: 46.7, h: 6, p: 1 },
    { t: '28942859', x: 466, y: 470.3, w: 26.7, h: 6, p: 1 }, { t: '11/2026', x: 540, y: 470.3, w: 21.7, h: 6, p: 1 },
    { t: 'Referência', x: 544, y: 481.4, w: 40.9, h: 8, p: 1 }, { t: 'Total da fatura', x: 573, y: 136.3, w: 38.7, h: 6, p: 1 },
    { t: 'Total Crédito', x: 525.8, y: 136.3, w: 34.3, h: 6, p: 1 }, { t: '29430,00', x: 603, y: 125.3, w: 25, h: 6, p: 1 },
    { t: '0.0', x: 540, y: 125.3, w: 10, h: 6, p: 1 }, { t: '2781,13', x: 700, y: 125.3, w: 20, h: 6, p: 1 }
  ]
  const texto = 'Nome Nº da fatura Emissão Vencimento Página\n22/12/2026 1 26/11/2026 08:44 28942859 IFTO - CAMPUS DE PALMAS 11/2026\nReferência\nFatura Agrupada\nVencimento 22/12/2026'
  const nota = ic.lerNotaParaIc(texto, itens)
  assert.deepEqual([nota.modelo, nota.numero, nota.emissao, nota.valor, ic.referenciaEmTexto(nota.referencia)], ['fatura', '28942859', '26/11/2026', '29430,00', '11/2026'])
  // Sem os pedaços, a data do vencimento enganaria a leitura: por isso a posição vale primeiro.
  assert.equal(ic.lerNotaParaIc(texto).emissao, '22/12/2026')
})

test('instrumento de cobrança (4a): sem o texto da nota, o que se sabe pelo SEI', () => {
  const fatura = ic.notaPeloSei({ rotulo: 'Fatura nº 28942859 Novembro/2026 (3401234)', numeroIc: '28942859' })
  assert.deepEqual([fatura.modelo, fatura.tipoInstrumento, fatura.numero], ['fatura', 'Fatura', '28942859'])
  assert.ok(fatura.faltando.includes('valor'))
  const resumo = ic.resumoDaNota(fatura, { valor: 'Não', origem: 'nenhuma' }, { numeroDaArvore: '28942859', valoresDoAteste: ['29.430,00'] })
  assert.equal(resumo.nota.valor, '29.430,00')
  assert.equal(ic.notaPeloSei({ rotulo: 'Nota fiscal nº 1238 RG (3400100)', numeroIc: '1238' }).modelo, 'nfse')
})

test('v0.41.2: empenho só da UG do campus, anos da procura e opção "Todos"', () => {
  const textos = ['2026NE000001 - (UG 158336) - 25.089.509/0001-83 - 15/01/2026', '2026NE000002 - (UG 158366) - 15.833.600/0001-00 - 20/01/2026', '2025NE000099 - (UG 158336) - 25.089.509/0001-83 - 10/02/2025']
  assert.deepEqual(ic.empenhosDoAno(textos, '2026'), [textos[0]])
  assert.deepEqual(ic.empenhosDoAno(textos, '2025'), [textos[2]])
  // De outra unidade (ou sem a UG no texto) nunca serve.
  assert.deepEqual(ic.empenhosDoAno([textos[1]], '2026'), [])
  assert.deepEqual(ic.empenhosDoAno(['2026NE000001', '2026NE000002'], '2026'), [])
  assert.deepEqual(ic.empenhosDoAno(['2025NE000001'], '2026'), [])
  assert.equal(ic.empenhoDoCampus('2026NE000013 - (UASG 158336) - x'), true)
  assert.equal(ic.empenhoDoCampus('2026NE000013 - (UG 158131) - x'), false)
  assert.deepEqual(ic.anosDoEmpenho(new Date(2026, 11, 3)), ['2026', '2025', '2024'])
  assert.equal(ic.valorDeCentavos(123456), '1.234,56')
  assert.equal(ic.valorDeCentavos(null), '')
  assert.equal(ic.ehOpcaoTodos(' Todos '), true)
  assert.equal(ic.ehOpcaoTodos('Item 1 - Todos os serviços'), false)
})

// v0.41.0: nome de cada contrato na escolha "De qual contrato é cada nota?".
test('nomeParaEscolha mostra o número, o tipo e a empresa do contrato', () => {
  const { nomeParaEscolha } = require('../comum/instrumento-cobranca.js')
  assert.equal(nomeParaEscolha({ id: '123', contrato: '05/2024', tipoLista: 'Serviços', fornecedor: 'Bela Vista' }), 'Contrato 05/2024 – Serviços – Bela Vista')
  assert.equal(nomeParaEscolha({ id: '123' }), 'Contrato ID 123')
})

// v0.41.2 (etapa 4e, F18–F21): conferências de unidade, quantidade e valores
test('mesmoValor compara em centavos, com qualquer máscara', () => {
  assert.equal(ic.mesmoValor('1.234,56', '1234,56'), true)
  assert.equal(ic.mesmoValor('1.234,5600', '1.234,56'), true)
  assert.equal(ic.mesmoValor('1.234,55', '1.234,56'), false)
  assert.equal(ic.mesmoValor('', '1.234,56'), false)
})

test('quantidadeEhUm: vazia ou 1 passa; outra não', () => {
  for (const ok of ['', '1', '1,00', '1,00000000000000000']) assert.equal(ic.quantidadeEhUm(ok), true, ok)
  for (const nao of ['2', '0,5', '12,00']) assert.equal(ic.quantidadeEhUm(nao), false, nao)
})

test('problemasAoSalvar avisa unidade errada e valor que não dá o da nota', () => {
  const certo = { unidade: '158336 - IFTO/CAMPUS PALMAS', valorNota: '100,00', grupos: [{ rotulo: 'Item', valores: ['100,00'] }, { rotulo: 'Empenho', valores: ['60,00', '40,00'] }, { rotulo: 'Vazio', valores: [] }] }
  assert.deepEqual(ic.problemasAoSalvar(certo), [])
  const errado = ic.problemasAoSalvar({ ...certo, unidade: '158337 - OUTRA', grupos: [{ rotulo: 'Item', valores: ['99,00'] }] })
  assert.equal(errado.length, 2)
  assert.match(errado[0], /Unidade/)
  assert.match(errado[1], /Item: R\$ 99,00 \(a nota é R\$ 100,00\)/)
  assert.equal(ic.problemasAoSalvar({ ...certo, unidade: '' }).length, 1)
})

// v0.41.2: a procura do CNPJ na lista de contratos expira em 10 minutos e "parar" apaga todos os recados
test('cnpjPendente só vale por 10 minutos e a lista de recados a apagar cobre o fluxo', () => {
  const clique = { processo: '23236.010039/2022-91', cnpj: '13019295000270', quando: 1000 }
  assert.equal(ic.cnpjPendente(clique, 1000 + 5 * 60 * 1000), '13019295000270')
  assert.equal(ic.cnpjPendente(clique, 1000 + ic.VALIDADE_BUSCA_CNPJ_MS + 1), '', 'depois de 10 minutos não procura mais')
  for (const chave of ['icProcessoPendente', 'icAbrindo', 'icPreencher', 'icTarefa', 'icListaTarefa', 'icEsperaSalvar', 'icSubmetido']) assert.ok(ic.CHAVES_PENDENTES_IC.includes(chave), chave)
})

// v0.45.0 (etapas 4d1–4d3, F15, F22–F25): nota de material e contrato do tipo Empenho
test('ateste de material e empenho pendente (forma longa, só com CNPJ e dentro de 10 minutos)', () => {
  assert.equal(ic.ehAtesteDeMaterial('Ateste Fatura Materiais 3375110'), true)
  assert.equal(ic.ehAtesteDeMaterial('Ateste Fatura Material'), true)
  assert.equal(ic.ehAtesteDeMaterial('Ateste Fatura Serviços 3388682'), false)
  const clique = { processo: '23236.010039/2022-91', cnpj: '53.885.047/0001-46', empenho: '2026NE105', quando: 1000 }
  assert.equal(ic.empenhoPendente(clique, 2000), '2026NE000105')
  assert.equal(ic.empenhoPendente({ ...clique, empenho: '' }, 2000), '')
  assert.equal(ic.empenhoPendente(clique, 1000 + ic.VALIDADE_BUSCA_CNPJ_MS + 1), '')
  assert.equal(ic.perguntaNaTela([], '922393', clique, 2000), null, 'contrato do tipo Empenho não é salvo no processo')
})

test('lista de contratos: o mesmo empenho de vários fornecedores vale só com o CNPJ da nota (F25)', () => {
  const linhas = [
    { numero: '2026NE000105', fornecedor: '42.188.247/0001-23 - VILAS BOAS - COM. ATAC. DE AL...', href: 'https://contratos.comprasnet.gov.br/gescon/contrato/1065599' },
    { numero: '2026NE000105', fornecedor: '53.885.047/0001-46 - VAMIX REPRESENTACOES E SERVIC...', href: 'https://contratos.comprasnet.gov.br/gescon/contrato/922393' },
    { numero: '2026NE000106', fornecedor: '53.885.047/0001-46 - VAMIX REPRESENTACOES E SERVIC...', href: 'https://contratos.comprasnet.gov.br/gescon/contrato/922400' }
  ]
  const achados = ic.contratosDoEmpenhoNaLista(linhas, '2026NE105', '53885047000146')
  assert.deepEqual(achados.map(item => item.id), ['922393'])
  assert.deepEqual(ic.contratosDoEmpenhoNaLista(linhas, '2026NE105', '00000000000000'), [])
})

test('lista de contratos: contrato do tipo Empenho separado pela UG de origem (v0.43.0)', () => {
  const href = id => 'https://contratos.comprasnet.gov.br/gescon/contrato/' + id
  const linhas = [
    { numero: '2026NE000174', ug: '158336 - IFTO/CAMPUS PALMAS', fornecedor: '14.159.957/0006-02 - HM COMERCIO', href: href('1086787') },
    { numero: '2026NE000174', ug: '158131 - IFTO/REITORIA', fornecedor: '14.159.957/0006-02 - HM COMERCIO', href: href('1086790') },
    { numero: '2026NE000174', fornecedor: '14.159.957/0006-02 - HM COMERCIO', href: href('1086791') }
  ]
  const grupos = ic.separarPelaUg(ic.contratosDoEmpenhoNaLista(linhas, '2026NE174', '14159957000602'))
  assert.deepEqual(grupos.doCampus.map(item => item.id), ['1086787'])
  assert.deepEqual(grupos.outros.map(item => item.id), ['1086790'])
  assert.deepEqual(grupos.semUg.map(item => item.id), ['1086791'])
})

test('empenho da lista no CNPJ de outra empresa (incorporada)', () => {
  const linhas = [
    { numero: '2026NE000103', ug: '158336 - IFTO/CAMPUS PALMAS', fornecedor: '34.386.298/0001-31 - PLUS SPORT COMERCIO', href: 'https://contratos.comprasnet.gov.br/gescon/contrato/500/show' },
    { numero: '2026NE000103', ug: '158633 - IFTO-C. COLINAS TO', fornecedor: '09.664.031/0001-11 - A A COSTA', href: 'https://contratos.comprasnet.gov.br/gescon/contrato/501/show' }
  ]
  assert.deepEqual(ic.contratosDoEmpenhoNaLista(linhas, '2026NE103', '19444651000100'), [])
  const outros = ic.separarPelaUg(ic.contratosDoEmpenhoOutroCnpj(linhas, '2026NE103', '19444651000100')).doCampus
  assert.deepEqual(outros.map(item => item.id), ['500'])
  assert.equal(outros[0].cnpj, '34.386.298/0001-31')
  assert.deepEqual(ic.contratosDoEmpenhoOutroCnpj(linhas, '2026NE103', '34386298000131').map(item => item.id), ['501'])
  assert.equal(ic.contratosDoCnpjNaLista(linhas, '34386298000131')[0].id, '500')
  assert.deepEqual(ic.contratosDoCnpjNaLista(linhas, ''), [])
})

test('janela de minutas substitutivas: empenho e CNPJ', () => {
  const linhas = [{ numero: '2026NE000053', cnpj: '60.310.783/0001-31', minuta: '7179946' }, { numero: '2026NE000632', cnpj: '06.343.763/0001-11', minuta: '7806078' }]
  assert.equal(ic.minutaNoModal(linhas, '2026NE632', '06343763000111').minuta, '7806078')
  assert.equal(ic.minutaNoModal(linhas, '2026NE632', '60310783000131'), null)
  assert.equal(ic.minutaNoModal(linhas, '2026NE632', ''), null)
  // v0.43.0: nota de outra filial da mesma empresa (mesmos 8 primeiros dígitos)
  assert.equal(ic.minutaNoModal(linhas, '2026NE632', '06343763000202').minuta, '7806078')
  assert.equal(ic.minutaNoModal(linhas, '2026NE53', '06343763000202'), null)
})

test('janela de minutas substitutivas: CNPJ diferente vale pelo mesmo nome do fornecedor (v0.58.0)', () => {
  const linhas = [{ numero: '2026NE000053', cnpj: '60.310.783/0001-31', nome: 'INOVE EVENTOS E TREINAMENTOS LTDA', minuta: '7179946' }]
  const achar = empresa => (ic.minutaNoModal(linhas, '2026NE53', '11222333000181', empresa) || {}).minuta
  assert.equal(achar('Inove Eventos e Treinamentos - ME'), '7179946', 'sem acento, maiúsculas, pontuação nem LTDA/ME')
  assert.equal(achar('Inovação Eventos e Treinamentos'), undefined, 'nome só parecido não vale')
  assert.equal(achar(''), undefined)
  assert.equal(ic.minutaNoModal([{ ...linhas[0], nome: '' }], '2026NE53', '11222333000181', 'LTDA'), null, 'nomes sem palavra principal não são iguais')
})

test('minutas de empenho: só a do campus e a situação pelo menu Ações', () => {
  const linhas = [
    { emitente: '158628 - IFTO-C. DIANOPOLIS', empenho: '2026NE000105' },
    { emitente: '158336 - IFTO/CAMPUS PALMAS', empenho: '2026NE000105' },
    { emitente: '158336 - IFTO/CAMPUS PALMAS', empenho: '2026NE000106' }
  ]
  assert.deepEqual(ic.minutasDoEmpenho(linhas, '2026NE105').map(linha => linha.emitente), ['158336 - IFTO/CAMPUS PALMAS'])
  assert.equal(ic.estadoDaMinuta([{ texto: 'Definir substitutivo de contrato', ativo: true }]), 'definir')
  assert.equal(ic.estadoDaMinuta([{ texto: 'Definir substitutivo de contrato', ativo: false }]), 'usada')
  assert.equal(ic.estadoDaMinuta([{ texto: 'Remover substitutivo de contrato', ativo: true }]), 'substitutivo')
  assert.equal(ic.estadoDaMinuta([{ texto: 'Remover substitutivo de contrato', ativo: false }]), 'contrato')
  assert.equal(ic.estadoDaMinuta([{ texto: 'PDF Empenho', ativo: true }]), '')
})

test('manifesto: a página Minutas de empenho tem o script da etapa 4d3', () => {
  const entrada = manifesto.content_scripts.find(c => c.js.includes('sites/contratos/minutas-empenho.js'))
  assert.ok(entrada && entrada.matches.some(m => m.includes('/empenho/minuta')))
  assert.ok(entrada.js.indexOf('sites/contratos/quadro-contratos.js') < entrada.js.indexOf('sites/contratos/minutas-empenho.js'))
  const lista = manifesto.content_scripts.find(c => c.js.includes('sites/contratos/lista-contratos.js'))
  assert.ok(lista.js.indexOf('sites/contratos/quadro-contratos.js') < lista.js.indexOf('sites/contratos/lista-contratos.js'))
})

// v0.47.0 (spec ic-produtos-da-nota, etapa 1): produtos do DANFE e linhas do item. Amostras sem nomes (só números e
// cabeçalhos) tiradas de duas notas reais (ferramentas-de-teste/notas-fiscais).
const DANFES = require('./dados/danfe-produtos.json')

test('produtos da nota: lê quantidade, unitário, desconto e total de cada produto do DANFE', () => {
  assert.deepEqual(ic.produtosDaNota(DANFES.refeicoes), [
    { quantidade: '2.859,00', unitario: '20,05', desconto: '0,00', total: '57.322,95' },
    { quantidade: '7.210,00', unitario: '12,05', desconto: '0,00', total: '86.880,50' }
  ])
  // 4 casas decimais, cabeçalhos QTDE. e LÍQUIDO, descrição em duas linhas.
  assert.deepEqual(ic.produtosDaNota(DANFES.cameras), [{ quantidade: '7,0000', unitario: '285,0000', desconto: '0,00', total: '1.995,00' }])
  assert.deepEqual(ic.produtosDaNota([]), [])
  assert.deepEqual(ic.produtosDaNota(null), [])
})

test('linhas do item: uma por produto; unitário menor que o do contrato avisa', () => {
  const plano = ic.planoDosItens(ic.produtosDaNota(DANFES.refeicoes), '144.203,45', '20,0500')
  assert.deepEqual(ic.planoDosItens(ic.produtosDaNota(DANFES.refeicoes), '144.203,45', '20.05').avisos, plano.avisos)
  assert.match(ic.planoDosItens(ic.produtosDaNota(DANFES.refeicoes), '144.203,45', '12.05').erro, /maior que o do contrato \(R\$ 12,05\)/)
  assert.equal(plano.erro, '')
  assert.deepEqual(plano.linhas, [{ quantidade: '2859', unitario: '20,05', total: '57.322,95' }, { quantidade: '7210', unitario: '12,05', total: '86.880,50' }])
  assert.deepEqual(plano.avisos, ['valor unitário da nota (R$ 12,05) menor que o do contrato (R$ 20,05): usei o da nota'])
  const cameras = ic.planoDosItens(ic.produtosDaNota(DANFES.cameras), '1.995,00', '285,00')
  assert.deepEqual(cameras.linhas, [{ quantidade: '7', unitario: '285,00', total: '1.995,00' }])
  assert.deepEqual(cameras.avisos, [])
})

test('linhas do item: motivos de não preencher (D3, D5, D6, D7)', () => {
  const produtos = ic.produtosDaNota(DANFES.refeicoes)
  assert.match(ic.planoDosItens(produtos, '144.203,45', '15,00').erro, /^valor unitário da nota \(R\$ 20,05\) maior que o do contrato \(R\$ 15,00\)/)
  assert.match(ic.planoDosItens(produtos, '144.203,46', '20,05').erro, /^os produtos da nota somam R\$ 144\.203,45 e a nota é R\$ 144\.203,46/)
  assert.match(ic.planoDosItens([], '1,00').erro, /^não consegui ler os produtos da nota/)
  const comDesconto = [{ quantidade: '1,00', unitario: '10,00', desconto: '1,00', total: '9,00' }]
  assert.match(ic.planoDosItens(comDesconto, '9,00', '10,00').motivo, /desconto/)
  const contaErrada = [{ quantidade: '2,00', unitario: '10,00', desconto: '0,00', total: '21,00' }]
  assert.match(ic.planoDosItens(contaErrada, '21,00', '10,00').motivo, /não dá/)
  assert.equal(ic.planoDosItens(contaErrada, '21,00', '10,00').erro, 'a conta de um item da nota não fecha: preencha o item à mão')
  assert.deepEqual(ic.planoDosItens(produtos, '144.203,45', '').avisos, ['não li o valor unitário do contrato para comparar: confira se a nota não passa dele'])
})

test('contrato do tipo Empenho: número de empenho ou caminho do empenho', () => {
  assert.equal(ic.contratoTipoEmpenho({ numero: '2026NE000105' }), true)
  assert.equal(ic.contratoTipoEmpenho({ contrato: '2026 NE 000105' }), true)
  assert.equal(ic.contratoTipoEmpenho({ numero: '00011/2022', viaEmpenho: true }), true)
  assert.equal(ic.contratoTipoEmpenho({ numero: '00011/2022' }), false)
  assert.equal(ic.contratoTipoEmpenho(null), false)
})

test('pacote e plano: produtos só na nota de material de contrato comum (etapa 2, D2)', () => {
  const nota = { modelo: 'nfe', tipoInstrumento: 'Nota Fiscal', numero: '1', valor: '144.203,45' }
  const base = { processo: '23236.010039/2022-91', contratoId: '1', nota, optante: { valor: 'Não' } }
  const produtos = ic.produtosDaNota(DANFES.refeicoes)
  const comum = ic.montarPacote({ ...base, material: true, produtos })
  assert.equal(ic.planoDoCadastro(comum).produtos.length, 2)
  assert.equal(ic.planoDoCadastro(ic.montarPacote({ ...base, material: true, tipoEmpenho: true, produtos })).produtos, null)
  assert.equal(ic.planoDoCadastro(ic.montarPacote({ ...base, produtos })).produtos, null)
  assert.deepEqual(ic.planoDoCadastro(ic.montarPacote({ ...base, material: true, produtos: [] })).produtos, [])
})

// v0.42.1: DANFE 3.626 da HM (2026NE174.pdf): o pdf.js separa os grupos da chave com 3 espaços.
test('lerNotaParaIc: chave da NF-e com grupos separados por vários espaços', () => {
  const texto = 'N.   3.626\nSÉRIE 1\nNF-e\nCHAVE   DE   ACESSO \n4226   0914   1599   5700   0602   5500   1000   0036 2614   4481   7420 \nDANFE\n'
  assert.equal(ic.lerNotaParaIc(texto).chave, '42260914159957000602550010000036261444817420')
})

// v0.43.0 (spec unidade-descentralizada-ic, etapa 1): trechos das páginas salvas do Contratos.gov.br (contrato 1086787).
test('unidade descentralizada: endereços do site', () => {
  assert.equal(ic.enderecoUnidades('1086787'), 'https://contratos.comprasnet.gov.br/gescon/contrato/1086787/contratounidadedescentralizada')
  assert.equal(ic.enderecoNovaUnidade('1086787'), 'https://contratos.comprasnet.gov.br/gescon/contrato/1086787/contratounidadedescentralizada/create')
  assert.equal(ic.enderecoBuscaUnidade(), 'https://contratos.comprasnet.gov.br/api/unidade?q=158336')
  assert.equal(ic.enderecoBuscaUnidade('158336', 'https://contratos.sistema.gov.br'), 'https://contratos.sistema.gov.br/api/unidade?q=158336')
  assert.equal(ic.enderecoNovaUnidade('1086787', 'https://contratos.sistema.gov.br'), 'https://contratos.sistema.gov.br/gescon/contrato/1086787/contratounidadedescentralizada/create')
  assert.equal(ic.enderecoCadastroDireto('1086787', 'https://contratos.sistema.gov.br'), 'https://contratos.sistema.gov.br/meus-contratos/1086787/instrumento-cobranca/create')
})

test('unidade descentralizada: código do site vem da busca, só com a UASG 158336 (D3)', () => {
  const resposta = { current_page: 1, last_page: 1, data: [{ id: 9299, codigo: '158337', nomeresumido: 'IFTO/CAMPUS ARAGUAT' }, { id: 9298, codigo: '158336', nomeresumido: 'IFTO/CAMPUS PALMAS' }] }
  assert.equal(ic.codigoDaUnidade(resposta), '9298')
  assert.equal(ic.codigoDaUnidade({ data: [{ id: 9299, codigo: '158337' }] }), '')
  assert.equal(ic.codigoDaUnidade({ data: [{ id: 'x', codigo: '158336' }] }), '')
  assert.equal(ic.codigoDaUnidade(null), '')
  assert.equal(ic.codigoDaUnidade({ erro: 'x' }), '')
})

test('unidade descentralizada: _token do formulário e corpo do envio (D4)', () => {
  const html = '<form method="post" action="https://contratos.comprasnet.gov.br/gescon/contrato/1086787/contratounidadedescentralizada">\n<input type="hidden" name="_token" value="OnREWFtxHAxjVV27syQ6n8qbCDh6EWZIxK8NkIwP">'
  assert.equal(ic.tokenDoFormulario(html), 'OnREWFtxHAxjVV27syQ6n8qbCDh6EWZIxK8NkIwP')
  assert.equal(ic.tokenDoFormulario('<input value="abc" name="_token">'), 'abc')
  assert.equal(ic.tokenDoFormulario('<p>sem formulário</p>'), '')
  const corpo = new URLSearchParams(ic.corpoNovaUnidade({ token: 'abc', contratoId: '1086787', codigo: '9298' }))
  assert.equal(new URLSearchParams(ic.corpoNovaUnidade({ token: 'abc', contratoId: '1', codigo: '9298', origem: 'https://contratos.sistema.gov.br' })).get('http_referrer'), 'https://contratos.sistema.gov.br/gescon/contrato/1/contratounidadedescentralizada')
  assert.deepEqual([...corpo.entries()], [['_token', 'abc'], ['http_referrer', 'https://contratos.comprasnet.gov.br/gescon/contrato/1086787/contratounidadedescentralizada'], ['contrato_id', '1086787'], ['unidades[]', '9298'], ['save_action', 'save_and_back']])
})

test('unidade descentralizada: 158336 nas opções da Unidade do cadastro (D1, D5)', () => {
  const sem = '<select name="unidade_id" style="width: 100%" class="form-control select2_from_array">\n<option value="">-</option>\n<option value="9105">158131 - IF DO TOCANTINS</option>\n<option value="9299" data-select2-id="39">158337 - IFTO/CAMPUS ARAGUAT</option>\n</select>'
  const com = sem.replace('</select>', '<option value="9298" data-select2-id="40">158336 - IFTO/CAMPUS PALMAS</option>\n</select>')
  assert.equal(ic.unidadeNasOpcoes(sem), false)
  assert.equal(ic.unidadeNasOpcoes(com), true)
  assert.equal(ic.unidadeNasOpcoes('<form>login</form>'), null)
  // Outro campo com a 158336 não conta.
  assert.equal(ic.unidadeNasOpcoes('<select name="outro"><option>158336 - X</option></select>' + sem), false)
  assert.equal(ic.unidadeNosTextos(['-', '158131 - IF DO TOCANTINS', '158336 - IFTO/CAMPUS PALMAS']), true)
  assert.equal(ic.unidadeNosTextos(['-', '158131 - IF DO TOCANTINS', '1583361 - X']), false)
})

test('unidade descentralizada: erros que o site mostra no formulário', () => {
  const html = '<div class="callout callout-danger">\n<h4>Por favor, corrija os seguintes erros:</h4>\n<ul>\n<li>O campo unidades é obrigatório.</li>\n</ul>\n</div>'
  assert.deepEqual(ic.errosDoFormulario(html), ['O campo unidades é obrigatório.'])
  assert.deepEqual(ic.errosDoFormulario('<p>ok</p>'), [])
})

test('v0.43.0: nota de material sem texto vira NF-e; plano diz que é material', () => {
  assert.equal(ic.notaPeloSei({ rotulo: 'Nota fiscal nº 002.195 ARNOU ARAUJO ROCHA (3387366)', numeroIc: '2195', ateste: { material: true } }).modelo, 'nfe')
  const nota = { ...ic.notaPeloSei({ rotulo: 'Nota fiscal nº 2195 (3387366)', numeroIc: '2195', ateste: { material: true } }), valor: '273,70' }
  const pacote = ic.montarPacote({ processo: '23236.023830/2025-11', contratoId: '1086789', nota, material: true, tipoEmpenho: true, produtos: [] })
  const plano = ic.planoDoCadastro(pacote)
  assert.equal(plano.material, true)
  assert.deepEqual(plano.produtosDaNota, [])
  assert.equal(plano.produtos, null)
})

// v0.43.2 (usuário, 05/12/2026): NOTA_12.pdf (DANFE com "SÉRIE : 1") ficava sem a série no cadastro do IC.
test('instrumento de cobrança: DANFE com "SÉRIE : 1" (NOTA_12.pdf) e série pela chave', () => {
  const texto = 'DANFE Nº 000.007.600 SÉRIE : 1 CHAVE DE ACESSO 1726 1106 1449 2200 0159 5500 1000 0076 0010 0007 6011 VALOR TOTAL DA NOTA 15.974,15'
  assert.equal(ic.lerNotaParaIc(texto).serie, '1')
  assert.equal(ic.lerNotaParaIc(texto.replace('SÉRIE : 1 ', '')).serie, '1')
})

// Notas reais lidas com o pdf.js, como em sites/sei/pdf-texto.js (texto e pedaços com a posição); puladas sem os arquivos.
const { lerPdf, pastaDasNotas } = require('./ler-pdf-como-no-navegador.js')
test('instrumento de cobrança: NOTA_12.pdf (série 1) e NOTA_1_ATUALIZADA.pdf (série 91) lidas como no navegador', async () => {
  const path = require('node:path')
  const fs = require('node:fs')
  const pasta = pastaDasNotas()
  if (!pasta || !fs.existsSync(path.join(pasta, 'NOTA_12.pdf'))) return
  const ler = async arquivo => {
    const { texto, itens } = await lerPdf(arquivo, pasta)
    const nota = ic.lerNotaParaIc(texto, itens)
    return [nota.numero, nota.serie, nota.emissao, nota.valor]
  }
  assert.deepEqual(await ler('NOTA_12.pdf'), ['7600', '1', '26/11/2026', '15.974,15'])
  if (fs.existsSync(path.join(pasta, 'NOTA_1_ATUALIZADA.pdf'))) assert.deepEqual(await ler('NOTA_1_ATUALIZADA.pdf'), ['4', '91', '27/11/2026', '6.238,06'])
})

// v0.51.1 (spec ic-total-danfe-sem-ponto, T432): DANFE com os valores do quadro antes do título "CÁLCULO DO IMPOSTO" e
// cabeçalhos "VLR UNIT." / "VLR TOT" + "AL": total 4391,80 (sem ponto) e 2 produtos que somam o total.
test('instrumento de cobrança: NOTA_1-SEI-3400582.pdf (valores antes do título) dá o total e os 2 produtos', async () => {
  const path = require('node:path')
  const fs = require('node:fs')
  const pasta = pastaDasNotas()
  if (!pasta || !fs.existsSync(path.join(pasta, 'NOTA_1-SEI-3400582.pdf'))) return
  const { texto, itens } = await lerPdf('NOTA_1-SEI-3400582.pdf', pasta)
  const nota = ic.lerNotaParaIc(texto, itens)
  assert.equal(ic.valorNoSite(nota.valor), '4.391,80')
  const produtos = require('../comum/ic-preencher.js').produtosDaNota(itens)
  assert.deepEqual(produtos.map(p => [p.quantidade, p.unitario, p.total]), [['260,00', '9,53', '2477,80'], ['200,00', '9,57', '1914,00']])
})

// v0.47.0 (spec ic-valor-bruto): tabela com o valor que cada nota salva deve dar (bruto) e o aviso de "valor maior".
// valor, e se o texto tem valor maior (a nota deve avisar). Notas certas antes da mudança não podem mudar.
const NOTAS_REAIS_VALOR = [
  // Já certas (etapa 1)
  ['NF_Volus_Servicos.pdf', '4.598,49', true], ['NF_Volus_Produtos.pdf', '6.663,50', true], ['NFSe_24___IFTO_PALMAS.pdf', '6.352,24', true],
  ['fatura-agua-28942859.pdf', '29430,00', false], ['00_NF_16866_IFTO_PALMAS_MOT._AGO.pdf', '19.530,03', false],
  ['Fatura_2094.pdf', '4.455,65', false], ['Fatura_2126.pdf', '3.259,44', false],
  ['009852.pdf', '24.868,02', false], ['DANFE_16_10_A_15_11.pdf', '144.203,45', false], ['NOTA_12.pdf', '15.974,15', false], ['NOTA_1_ATUALIZADA.pdf', '6.238,06', false],
  ['NOTA_1238___IFTO_PALMAS.pdf', '42.705,02', false], ['NF_IFTO_NOV2026.pdf', '3.589,00', false], ['NFe___63___CHC_Solucoes___Empenho_1.pdf', '1.995,00', false],
  ['16___2026000001624___IFTO_PALMAS.pdf', '146.207,51', false], ['16___2026000001800___IFTO_PALMAS.pdf', '146.564,89', false],
  ['NF_10.2026___IFTO_Palmas_03.pdf', '141.615,37', false], ['NF_10.2026___IFTO_Palmas_04.pdf', '29.899,60', false], ['NF_E_IFTO_PALMAS__1_.pdf', '2.492,96', false],
  ['NF_IFTO_PALMAS_VALOR_RESTANTE_360_00.pdf', '360,00', false], ['Nota_Fiscal_Qualividros-pdf.pdf', '1.894,53', false],
  // Novas (etapa 1)
  ['nota-965.pdf', '344,12', false], ['CAMPUS_PALMAS__8_.pdf', '330,78', false],
  ['NF_n__547022_Abastecimento_Outubro_2026.pdf', '10.369,32', false], ['NotaFiscal.pdf', '16.290,76', false], ['boleto-ciee.pdf', '782,10', false], ['Boleto__CIEE___dez._2026.pdf', '886,38', false],
  // Novas (etapa 2: pela posição)
  ['5971_IF_PALMAS_TO.pdf', '1.708,00', false], ['fatura-energia-008.979.801.pdf', '158.468,19', false]
]
test('instrumento de cobrança (v0.47.0): valor bruto de cada nota real salva e aviso de valor maior', async () => {
  const path = require('node:path')
  const fs = require('node:fs')
  const pasta = pastaDasNotas()
  if (!pasta) return
  for (const [arquivo, esperado, avisa] of NOTAS_REAIS_VALOR) {
    if (!fs.existsSync(path.join(pasta, arquivo))) continue
    const { texto, itens } = await lerPdf(arquivo, pasta)
    const dados = ic.lerNotaParaIc(texto, itens)
    assert.equal(dados.valor, esperado, arquivo)
    const aviso = ic.resumoDaNota(dados, null).avisos.some(item => /^Confira o valor: a nota tem/.test(item.texto))
    assert.equal(aviso, avisa, `${arquivo}: aviso de valor maior`)
  }
  // Os que não têm texto ou não são nota não avisam nada e não quebram.
  if (fs.existsSync(path.join(pasta, '2026NE174.pdf'))) {
    const { texto, itens } = await lerPdf('2026NE174.pdf', pasta)
    assert.equal(ic.resumoDaNota(ic.lerNotaParaIc(texto, itens), null).avisos.some(item => /^Confira o valor/.test(item.texto)), false)
  }
})
test('instrumento de cobrança (v0.47.0): ateste com o valor líquido não gera aviso de diferença (notas reais)', async () => {
  const path = require('node:path')
  const fs = require('node:fs')
  const pasta = pastaDasNotas()
  if (!pasta) return
  for (const [arquivo, liquido] of [['NF_n__547022_Abastecimento_Outubro_2026.pdf', '9.996,02'], ['fatura-energia-008.979.801.pdf', '147.845,09'], ['NotaFiscal.pdf', '15.704,29']]) {
    if (!fs.existsSync(path.join(pasta, arquivo))) continue
    const { texto, itens } = await lerPdf(arquivo, pasta)
    const dados = ic.lerNotaParaIc(texto, itens)
    const diferente = valores => ic.resumoDaNota(dados, null, { valoresDoAteste: valores }).avisos.some(item => /diferente do ateste/.test(item.texto))
    assert.equal(diferente([liquido]), false, arquivo)
    assert.equal(diferente(['1,23']), true, arquivo)
  }
})

// v0.47.0: as mesmas regras com textos curtos (rodam sem as notas salvas).
test('instrumento de cobrança (v0.47.0): rótulos de valor bruto pelo texto', () => {
  const nota = (modelo, resto) => ic.lerNotaParaIc(`${modelo} ${resto}`)
  assert.equal(nota('NOTA FISCAL ELETRONICA DE SERVICOS', 'VL BRUTO R$ 10.369,32 - VL DESCONTO R$ 373,30 - VL LIQUIDO R$ 9.996,02 VALOR TOTAL DA NOTA 9.996,02').valor, '10.369,32')
  assert.equal(nota('FATURA DE SERVIÇO', 'VL. BRUTO FATURA........R$ 19.530,03').valor, '19.530,03')
  const fone = nota('FATURA DE SERVIÇO DE COMUNICAÇÃO', 'TOTAL A PAGAR: R$ 344,12 ITENS VALOR UNIT 0,16 VALOR TOTAL NF TOTAL BASE VALOR ICMS 344,12 0,00')
  assert.deepEqual([fone.valor, fone.rotuloDoValor], ['344,12', 'VALOR TOTAL NF'])
  // "VALOR TOTAL NFS-e" não é rótulo de bruto
  assert.notEqual(nota('NFS-e', 'VALOR TOTAL NFS-e R$ 100,00').rotuloDoValor, 'VALOR TOTAL NF')
  // Valor zero nunca vale
  assert.equal(nota('NOTA FISCAL DE SERVIÇO', 'VL BRUTO R$ 0,00 VALOR DOS SERVIÇOS (R$) 50,00').valor, '50,00')
})
test('instrumento de cobrança (v0.55.5): boleto é "Boleto Bancário", com Nosso Número, Data do Documento e "Valor do Documento"', () => {
  const boleto = ic.lerNotaParaIc('Banco Itaú Beneficiário (=) Valor do Documento REAL 782,10 Valor cobrado 782,10')
  assert.deepEqual([boleto.modelo, boleto.tipoInstrumento, boleto.valor], ['boleto', 'Boleto Bancário', '782,10'])
  const completo = ic.lerNotaParaIc('Vencimento 29/12/2026 Nro. Documento Nosso Número 0002157704 109/69057787-1 (=) Valor do Documento REAL 886,38 Data do Documento 10/12/2026 Aceite N')
  assert.deepEqual([completo.numero, completo.emissao, completo.valor], ['109/69057787-1', '10/12/2026', '886,38'])
  assert.deepEqual(ic.resumoDaNota(completo, null).linhas.find(([nome]) => nome === 'Tipo'), ['Tipo', 'Boleto Bancário'])
  // Fatura que também tem "(=)VALOR DO DOCUMENTO" (energia): o rótulo só vale no boleto
  const energia = ic.lerNotaParaIc('FATURA DE ENERGIA TOTAL DA FATURA Nº 12 R$ 500,00 (=)VALOR DO DOCUMENTO 450,00')
  assert.equal(energia.valor, '500,00')
})
test('instrumento de cobrança (v0.47.0): aviso de valor maior no resumo; ateste e valor normalizado', () => {
  const nota = { modelo: 'nfse', tipoInstrumento: 'Nota Fiscal', numero: '5', valor: '4.598,49', maiorValor: '11.261,99', valoresLiquidos: [], faltando: [] }
  const avisos = dados => ic.resumoDaNota(dados, null).avisos.map(item => item.texto)
  assert.ok(avisos(nota).includes('Confira o valor: a nota tem R$ 11.261,99.'))
  assert.deepEqual(avisos({ ...nota, maiorValor: '4.598,49' }), [])
  assert.deepEqual(avisos({ ...nota, maiorValor: '' }), [])
  // sem texto da nota (pelo SEI): nada a comparar
  assert.deepEqual(avisos({ ...nota, valor: '', maiorValor: '' }), [])
  // valor do ateste também é comparado
  const doAteste = ic.resumoDaNota({ ...nota, valor: '' }, null, { valoresDoAteste: ['100,00'] })
  assert.ok(doAteste.avisos.some(item => /Confira o valor: a nota tem R\$ 11\.261,99\./.test(item.texto)))
  // ateste = valor líquido: sem aviso de diferença; outro valor: avisa
  const bruto = { ...nota, valor: '10.369,32', maiorValor: '10.369,32', valoresLiquidos: ['9.996,02'] }
  const diferente = valor => ic.resumoDaNota(bruto, null, { valoresDoAteste: [valor] }).avisos.some(item => /diferente do ateste/.test(item.texto))
  assert.equal(diferente('9.996,02'), false)
  assert.equal(diferente('5.000,00'), true)
  // valor sem ponto de milhar aparece normalizado na linha do resumo
  assert.deepEqual(ic.resumoDaNota({ ...nota, valor: '29430,00', maiorValor: '29.430,00' }, null).linhas.find(([nome]) => nome === 'Valor'), ['Valor', 'R$ 29.430,00'])
})

test('divisão (v0.50.1): as partes não repetem nome e a fachada junta todas', () => {
  const partes = [require('../comum/ic-contratos.js'), require('../comum/ic-nota.js'), require('../comum/ic-preencher.js')]
  const nomes = partes.flatMap(parte => Object.keys(parte))
  assert.deepEqual(nomes.filter((nome, i) => nomes.indexOf(nome) !== i), [])
  for (const nome of nomes) assert.ok(nome in ic, nome)
})

// v0.53.0 (spec documentos-vazios-ic, R6): duas notas do mesmo contrato (798 e 965): a tela aberta leva só os dados da nota dela.
test('instrumento de cobrança (R6): duas notas do mesmo contrato não ficam guardadas juntas; a aba leva a nota da vez', () => {
  const agora = 5000000
  const nota = (numero, valor) => ({ ...ic.lerNotaParaIc(NFSE_PALMAS), numero, valor })
  const n798 = ic.montarPacote({ processo: '23236.010366/2024-12', contratoId: '77', nota: nota('798', '330,78'), agora })
  const n965 = ic.montarPacote({ processo: '23236.010366/2024-12', contratoId: '77', nota: nota('965', '344,12'), agora: agora + 10 })
  // A 965 guardada antes de a 798 abrir (o jeito antigo) trocava os dados: agora o pacote novo troca o do contrato.
  let lista = ic.juntarPacote([], n965, agora + 10)
  lista = ic.juntarPacote(lista, n798, agora + 20)
  assert.equal(lista.length, 1)
  const { pacote, resto } = ic.tirarPacote(lista, '77', agora + 30)
  assert.equal(pacote.nota.numero, '798')
  assert.equal(pacote.nota.valor, '330,78')
  assert.deepEqual(resto, [])
  // A 965 só é guardada depois de a 798 ter sido tirada (salva); ganha a vez sem misturar.
  const depois = ic.juntarPacote(resto, n965, agora + 40)
  assert.equal(ic.tirarPacote(depois, '77', agora + 50).pacote.nota.numero, '965')
  // Contrato de outra nota não é tocado.
  const outro = ic.montarPacote({ processo: '23236.010366/2024-12', contratoId: '88', nota: nota('1', '1,00'), agora })
  assert.equal(ic.juntarPacote([outro], n798, agora).length, 2)
})

test('nota de material sem contrato salvo (tipo Empenho): Tipo Lista "Fornecimento de bens"; o salvo vale mais; serviço fica para escolher', () => {
  const base = { processo: '23236.010039/2022-91', contratoId: '1109322', nota: { modelo: 'NF-e', valor: '6.146,00' } }
  assert.equal(ic.planoDoCadastro(ic.montarPacote({ ...base, material: true, tipoEmpenho: true })).tipoLista, 'FORNECIMENTO DE BENS')
  assert.equal(ic.planoDoCadastro(ic.montarPacote({ ...base, material: true }), { tipoLista: 'PEQUENOS CREDORES' }).tipoLista, 'PEQUENOS CREDORES')
  assert.equal(ic.planoDoCadastro(ic.montarPacote(base)).tipoLista, '')
})
