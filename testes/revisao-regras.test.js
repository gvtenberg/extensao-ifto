const { test } = require('node:test')
const assert = require('node:assert/strict')
const configuracoes = require('../comum/configuracoes.js')
const habilitacao = require('../comum/habilitacao.js')
const registro = require('../comum/registro.js')

// v0.55.1: falhas leves achadas na revisão.
const arquivo = valores => JSON.stringify({ marca: 'extensao-ifto-configuracoes', configuracoes: valores })

test('cópia antiga das configurações: opções que mudaram de nome não se perdem', () => {
  const { configuracoes: lidas } = configuracoes.doArquivo(arquivo({ conferirTimbre: false, copiaAutomatica: true }))
  assert.equal(lidas.conferirCabecalho, false)
  assert.equal(lidas.salvamentoAutomatico, true)
})

test('cópia das configurações: escolha que não existe é ignorada e avisada', () => {
  const lido = configuracoes.doArquivo(arquivo({ listaAssinaturas: 'xyz', ordensBancarias: 'sempre', contratosIc: [{ id: { a: 1 } }] }))
  assert.deepEqual(lido.ignoradas, ['listaAssinaturas', 'contratosIc'])
  assert.equal(lido.configuracoes.ordensBancarias, 'sempre')
})

test('diagnóstico: CPF inteiro nunca é guardado', () => {
  const linha = registro.novaLinha('teste', ['arquivo CPF 111.444.777-35'])
  assert.match(linha.texto, /111\.\*\*\*\.\*\*\*-35/)
  assert.ok(!linha.texto.includes('444.777'))
})

test('Portal da Transparência: avisa quando a tabela mostra só parte das sanções', () => {
  assert.equal(habilitacao.sancoesIncompletas('Exibindo 1 a 10 de 25 registros', 10), true)
  assert.equal(habilitacao.sancoesIncompletas('Exibindo 1 a 2 de 2 registros', 2), false)
  assert.equal(habilitacao.sancoesIncompletas('', 3), false)
})

const tcu = require('../comum/tcu.js')
const tituloVertical = require('../comum/titulo-vertical.js')

test('TCU: só link https vira "Consultar à mão"', () => {
  const lido = tcu.lerCertidaoTcu({ certidoes: [{ situacao: 'ERRO', linkConsultaManual: 'javascript:alert(1)' }] })
  assert.equal(lido.avisos.length, 1)
  for (const aviso of lido.avisos) assert.equal(aviso.link, '')
})

test('HTML guardado no PNG: animate e set do SVG saem', () => {
  let saiu = 0
  tituloVertical.limparNo({ children: ['animate', 'set', 'animateTransform'].map(tagName => ({ tagName, attributes: [], children: [], remove: () => { saiu++ } })) })
  assert.equal(saiu, 3)
})

// v0.65.1 (spec consulta-habilitacao-licitacao, C6): o aviso do cadastro do CNJ fora do ar vem marcado.
test('TCU: só o cadastro do CNJ com erro ou indisponível é marcado; o texto do aviso não muda', () => {
  const lido = certidoes => require('../comum/tcu.js').lerCertidaoTcu({ certidoes }).avisos
  for (const certidao of [{ tipo: 'CNJ', situacao: 'ERRO' }, { tipo: 'CNIA', situacao: 'SISTEMA_INDISPONIVEL' }, { situacao: 'ERRO', linkConsultaManual: 'https://www.cnj.jus.br/improbidade_adm/x' }]) assert.equal(lido([certidao])[0].cnj, true, JSON.stringify(certidao))
  for (const certidao of [{ tipo: 'CEIS', situacao: 'ERRO' }, { tipo: 'CNJ', situacao: 'CNPJ_NAO_ENCONTRADO_NO_TCU' }, { tipo: 'TCU', situacao: 'SISTEMA_INDISPONIVEL', linkConsultaManual: 'https://cnj.jus.br.exemplo.com/' }]) assert.equal(lido([certidao])[0].cnj, undefined, JSON.stringify(certidao))
  assert.equal(lido([{ tipo: 'CNJ', situacao: 'ERRO' }])[0].texto, 'Consulta do TCU: CNJ com erro de processamento. Confira no PDF.')
})
