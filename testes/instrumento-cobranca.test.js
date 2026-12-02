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
  const repetida = [...lista, linha('1238', 'R$ 1,00', 'v4')]
  assert.equal(ic.acharIc(repetida, { numero: '1238', valor: '1,00' }).ic.ver, 'v4')
  assert.equal(ic.acharIc(repetida, { numero: '1238' }).varios.length, 2)
  // Sem cabeçalhos: a ordem das colunas de hoje.
  assert.equal(ic.lerLinhaDaLista(['c', 'u', 'f', 't', 'NF', '77', 'd', 'R$ 1,00', 'Pendente']).numero, '77')
})

test('instrumento de cobrança: PDF da página Visualizar (título, campos, tabelas em linhas, fonte; sem Ações)', () => {
  const pares = [{ campo: 'Contrato:', valor: '00011/2022' }, { campo: 'Número:', valor: '1238' }, { campo: 'Empenhos:', valor: ['Número – Subelemento – Valor', '2026NE000013 – 03 - VIGILANCIA OSTENSIVA – R$ 42.705,02'] }, { campo: 'Repactuação:', valor: '' }, { campo: 'Ações', valor: '' }]
  const paragrafos = ic.paragrafosDoIc(pares, { endereco: 'https://x/show', agora: new Date(2026, 11, 1, 9, 5) })
  assert.equal(paragrafos[0].texto, 'Instrumento de Cobrança nº 1238 – Contrato 00011/2022')
  assert.deepEqual(paragrafos[2].partes, [{ texto: 'Número: ', negrito: true }, { texto: '1238' }])
  assert.deepEqual(paragrafos[3].partes, [{ texto: 'Empenhos:', negrito: true }])
  assert.equal(paragrafos[5].partes[0].texto.trim(), '2026NE000013 – 03 - VIGILANCIA OSTENSIVA – R$ 42.705,02')
  assert.deepEqual(paragrafos[6].partes[1], { texto: '–' })
  assert.ok(!paragrafos.some(p => (p.partes || []).some(parte => /Ações/.test(parte.texto))))
  assert.equal(paragrafos[paragrafos.length - 1].texto, 'Página "Visualizar" do Contratos.gov.br, lida em 01/12/2026 09:05 (https://x/show).')
  assert.equal(ic.nomeDoArquivoIc('01238', new Date(2026, 11, 1)), 'InstrumentoCobranca_1238_2026-12-01.pdf')
  const pdf = require('../comum/pdf-texto.js').gerarPdf(paragrafos, { titulo: 'IC' })
  assert.ok(Buffer.from(pdf).toString('latin1').startsWith('%PDF-1.4'))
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
  assert.ok(avisos.find(aviso => /^Valor do ateste/.test(aviso.texto)).duplo)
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
  const lido = tcu.lerResultado({ cnpj: '25.086.034/0001-71', razaoSocial: ' CIA. DE EN.ELÉTRICA DO ESTADO DO TO ', certidoes: [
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
  assert.equal(tcu.lerResultado(null).valido, false)
  assert.equal(tcu.lerResultado({ certidoes: 'x' }).valido, false)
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
