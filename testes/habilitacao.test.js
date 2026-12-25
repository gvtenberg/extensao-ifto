const { test } = require('node:test')
const assert = require('node:assert/strict')
const h = require('../comum/habilitacao.js')

// v0.55.0 (spec consulta-habilitacao-licitacao): regras puras da consulta de habilitação.
// CPFs de exemplo: números de teste conhecidos, não são de pessoas.
const CPF_A = '111.444.777-35'
const CPF_B = '529.982.247-25'

test('lista de verificações: tudo marcado, menos o Simples (D4)', () => {
  assert.deepEqual(h.idsMarcadosAoAbrir(), ['sicaf-situacao', 'sicaf-ativas', 'sicaf-impeditivas', 'sicaf-indiretos', 'tcu', 'cgu-cnpj', 'cgu-cpf', 'cnj-cpf', 'receita'])
  assert.equal(h.porId('simples').marcada, false)
  assert.deepEqual(h.emOrdem(['receita', 'tcu', 'nao-existe']), ['tcu', 'receita'])
})

test('só as linhas por CPF pedem o CPF do responsável legal (D9)', () => {
  assert.equal(h.precisaDeCpf(['tcu', 'cgu-cpf']), true)
  assert.equal(h.precisaDeCpf(['tcu', 'cgu-cnpj']), false)
  assert.equal(h.precisaDeCpf(['cnj-cpf']), true)
})

test('CPF: dígitos, máscara e console sem o número inteiro (D9a, D15)', () => {
  assert.equal(h.cpfValido(CPF_A), true)
  assert.equal(h.cpfValido('111.444.777-36'), false)
  assert.equal(h.cpfValido('111.111.111-11'), false)
  assert.equal(h.formatarCpf('11144477735'), CPF_A)
  assert.equal(h.cpfParaConsole(CPF_A), '111.***.***-35')
  assert.ok(!h.cpfParaConsole('11144477735').includes('444'))
})

test('CPFs do responsável legal na página do Nível I, não o do responsável pelo cadastro (D9)', () => {
  const um = `Principal e Endereço CEP 51.150-000 Responsável Legal CPF ${CPF_A} Nome FULANA Responsável pelo Cadastro CPF ${CPF_B} Nome OUTRA`
  assert.deepEqual(h.cpfsDoNivel1(um), [CPF_A])
  const dois = `Responsável Legal CPF ${CPF_A} Nome A CPF ${CPF_B} Nome B Responsável pelo Cadastro CPF 390.533.447-05`
  assert.deepEqual(h.cpfsDoNivel1(dois), [CPF_A, CPF_B])
  assert.deepEqual(h.cpfsDoNivel1('Responsável Legal CPF 111.111.111-11 Nome X Linhas de Fornecimento'), [])
  assert.deepEqual(h.cpfsDoNivel1(''), [])
})

test('pasta da empresa: 8 primeiros números e nome sem caracteres proibidos (D6)', () => {
  assert.equal(h.pastaDaEmpresa('Habilitação', '10742006000350', 'EMPRESA LTDA'), 'Habilitação/10.742.006 EMPRESA LTDA')
  assert.equal(h.pastaDaEmpresa('Habilitação', '10.742.006/0003-50', 'EMPRESA LTDA.'), 'Habilitação/10.742.006 EMPRESA LTDA')
  assert.equal(h.pastaDaEmpresa('Habilitação', '10742006000350', 'A/B: "C" <D> | E? * F\\G'), 'Habilitação/10.742.006 AB C D E FG')
  assert.equal(h.pastaDaEmpresa('', '10742006000350', 'X'), 'Habilitação/10.742.006 X')
  // v0.66.3: cada site escreve o nome de um jeito (o TCU com acento, a Receita sem); a pasta é a mesma.
  assert.equal(h.pastaDaEmpresa('Habilitação', '10742006000350', 'Gestão e Serviços Ltda'), h.pastaDaEmpresa('Habilitação', '10742006000350', 'GESTAO E SERVICOS LTDA'))
  assert.equal(h.pastaDaEmpresa('Minha/pasta', '10742006000350', 'X'), 'Minhapasta/10.742.006 X')
})

test('sem o nome da empresa, a pasta leva só o CNPJ (D6)', () => {
  assert.equal(h.pastaDaEmpresa('Habilitação', '10.742.006/0003-50', ''), 'Habilitação/10742006000350')
})

test('nome da empresa: SICAF, depois Receita, depois CGU (D6)', () => {
  assert.equal(h.nomeDaEmpresa({ cgu: 'C', receita: 'R' }), 'R')
  assert.equal(h.nomeDaEmpresa({ sicaf: 'S', receita: 'R' }), 'S')
  assert.equal(h.nomeDaEmpresa({ cgu: ' C ' }), 'C')
  assert.equal(h.nomeDaEmpresa({}), '')
})

test('nomes dos arquivos (D7)', () => {
  assert.equal(h.nomeDoArquivoDaConsulta('sicaf-ativas'), 'SICAF - Ocorrências Ativas.pdf')
  assert.equal(h.nomeDoArquivoDaConsulta('tcu'), 'TCU - CNPJ.pdf')
  assert.equal(h.nomeDoArquivoDaConsulta('cgu-cpf', '11144477735'), `CGU - CPF ${CPF_A}.pdf`)
  assert.equal(h.nomeDoArquivoDaConsulta('nivel1'), 'SICAF - Nível I.pdf')
  assert.equal(h.nomeDoArquivoDaConsulta('cnjCnpj'), 'CNJ - CNPJ.pdf')
  assert.equal(h.nomeDoArquivoDaConsulta('cnj-cpf', '11144477735'), `CNJ - CPF ${CPF_A}.pdf`)
  assert.equal(h.nomeDoPortal('39252780000100'), 'Portal - Sanções CNPJ.pdf')
  assert.equal(h.nomeDoPortal('11144477735'), `Portal - Sanções CPF ${CPF_A}.pdf`)
  assert.equal(h.nomeDoArquivoDaConsulta('nao-existe'), '')
})

test('conflitos: só arquivos que a extensão já salvou e que continuam lá (D8)', () => {
  const novos = ['Habilitação/10.742.006 X/TCU - CNPJ.pdf', 'Habilitação/10.742.006 X/CGU - CNPJ.pdf']
  const salvos = ['/home/a/Downloads/Habilitação/10.742.006 X/TCU - CNPJ.pdf', '/home/a/Downloads/Outra/CGU - CNPJ.pdf']
  assert.deepEqual(h.conflitos(novos, salvos), ['Habilitação/10.742.006 X/TCU - CNPJ.pdf'])
  assert.deepEqual(h.conflitos(novos, ['C:\\Users\\a\\Downloads\\Habilitacao\\10.742.006 X\\CGU - CNPJ.pdf']), ['Habilitação/10.742.006 X/CGU - CNPJ.pdf'])
  assert.deepEqual(h.conflitos(novos, []), [])
})

test('CGU: link da sanção leva ao Portal da Transparência (D12)', () => {
  const achado = h.portalDaSancao(['https://x.com', 'https://portaltransparencia.gov.br/sancoes/consulta?cpfCnpj=39252780000100'])
  assert.deepEqual(achado, { endereco: 'https://portaltransparencia.gov.br/sancoes/consulta?cpfCnpj=39252780000100', documento: '39252780000100' })
  assert.equal(h.portalDaSancao(['https://x.com']), null)
  assert.equal(h.enderecoDoPortal(CPF_A), 'https://portaltransparencia.gov.br/sancoes/consulta?cpfCnpj=11144477735')
})

test('Receita: nome e porte lidos das seções da página (D16)', () => {
  const secoes = [{ titulo: 'NÚMERO DE INSCRIÇÃO', linhas: ['39.252.780/0001-00', 'MATRIZ'] }, { titulo: 'NOME EMPRESARIAL', linhas: ['EMPRESA EXEMPLO LTDA'] }, { titulo: 'PORTE', linhas: ['ME'] }]
  assert.deepEqual(h.dadosDoComprovante(secoes), { nome: 'EMPRESA EXEMPLO LTDA', porte: 'ME', cnpj: '39252780000100' })
  assert.deepEqual(h.dadosDoComprovante([]), { nome: '', porte: '', cnpj: '' })
})

test('resumo da janela: prontas e falhas (D18)', () => {
  const linhas = [{ ...h.linhaNova('tcu', 'TCU'), estado: 'salvo' }, { ...h.linhaNova('receita', 'R'), estado: 'erro', motivo: 'x' }, h.linhaNova('simples', 'S')]
  assert.deepEqual(h.resumoDaConsulta(linhas), { prontas: 1, falhas: 1, total: 3 })
  assert.deepEqual(h.idsComFalha(linhas), ['receita'])
})
