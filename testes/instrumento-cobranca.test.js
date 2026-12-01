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
  assert.equal(ic.enderecoCadastro('144270'), 'https://contratos.sistema.gov.br/meus-contratos/144270/instrumento-cobranca/create')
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
