const { test } = require('node:test')
const assert = require('node:assert/strict')
const { PADROES, comPadroes } = require('../comum/configuracoes.js')

test('documento externo novo começa com o preenchimento ligado (v0.6.0)', () => {
  assert.equal(PADROES.preencherDocumentoExterno, true)
})

test('comPadroes usa o padrão quando nada foi gravado', () => {
  assert.deepEqual(comPadroes(undefined), PADROES)
  assert.deepEqual(comPadroes({}), PADROES)
})

test('comPadroes mantém o que o usuário gravou', () => {
  assert.equal(comPadroes({ preencherDocumentoExterno: false }).preencherDocumentoExterno, false)
})

test('comPadroes ignora opções que não existem mais', () => {
  assert.equal('opcaoAntiga' in comPadroes({ opcaoAntiga: 1 }), false)
  assert.equal('novoDocumentoSempreVisivel' in comPadroes({ novoDocumentoSempreVisivel: true }), false)
})

test('lista de assinaturas começa automática (só na Direção-geral) e guarda a escolha (v0.3.0)', () => {
  assert.equal(PADROES.listaAssinaturas, 'automatica')
  assert.equal(comPadroes({ listaAssinaturas: 'sempre' }).listaAssinaturas, 'sempre')
})

test('documentos do pagamento começam automáticos (só na CGOC) (v0.7.0)', () => {
  assert.equal(PADROES.documentosPagamento, undefined) // v0.18.0: botão dos documentos em branco saiu
})

test('SICAF automático começa automático (só na CGOC) (v0.10.0)', () => {
  assert.equal(PADROES.incluirSicaf, 'automatica')
  assert.equal(comPadroes({ incluirSicaf: 'desligada' }).incluirSicaf, 'desligada')
})

// v0.55.0 (spec consulta-habilitacao-licitacao, D1, D2, D6)
test('consulta de habilitação: padrões e pasta base', () => {
  assert.equal(PADROES.consultarHabilitacao, 'automatica')
  assert.equal(PADROES.habilitacaoPasta, 'Habilitação')
  assert.equal(comPadroes({ consultarHabilitacao: 'desligada' }).consultarHabilitacao, 'desligada')
})

test('"Sempre ligada" do SICAF vira "Automática" e a consulta de habilitação fica "Sempre ligada" (D2)', () => {
  const migrada = comPadroes({ incluirSicaf: 'sempre' })
  assert.equal(migrada.incluirSicaf, 'automatica')
  assert.equal(migrada.consultarHabilitacao, 'sempre')
  // Quem já escolheu a da consulta de habilitação mantém a escolha.
  const escolhida = comPadroes({ incluirSicaf: 'sempre', consultarHabilitacao: 'desligada' })
  assert.equal(escolhida.incluirSicaf, 'automatica')
  assert.equal(escolhida.consultarHabilitacao, 'desligada')
  // Gravar e ler de novo não muda mais nada.
  assert.deepEqual(comPadroes(migrada), migrada)
  // "Automática" e "Desligada" ficam como estão.
  assert.equal(comPadroes({ incluirSicaf: 'desligada' }).consultarHabilitacao, 'automatica')
})

test('arquivo de configurações antigo com "Sempre ligada" também é migrado (D2)', () => {
  const arquivo = JSON.stringify({ marca: 'extensao-ifto-configuracoes', configuracoes: { incluirSicaf: 'sempre' } })
  const { doArquivo } = require('../comum/configuracoes.js')
  const lida = doArquivo(arquivo).configuracoes
  assert.equal(lida.incluirSicaf, 'automatica')
  assert.equal(lida.consultarHabilitacao, 'sempre')
})

test('v0.18.2: cópia em Downloads de cada PDF ligada por padrão', () => {
  assert.equal(PADROES.copiaSicaf, true)
  assert.equal(PADROES.copiaConsulta, true)
  assert.equal(comPadroes({ copiaSicaf: false }).copiaSicaf, false)
})

test('peças do Compras IFTO começam automáticas (só na CCL) (v0.19.0)', () => {
  assert.equal(PADROES.comprasIfto, 'automatica')
  // v0.54.0 (spec nota-imagem, D11)
  assert.equal(PADROES.conferirNotaSite, 'sempre')
  assert.equal(PADROES.lerNotaImagem, 'automatica')
  assert.equal(PADROES.conferirNotaAteste, 'automatica')
  assert.deepEqual([PADROES.conferirDatasConsumo, PADROES.conferirDatasPermanente], [true, false])
  assert.equal(comPadroes({ comprasIfto: 'desligada' }).comprasIfto, 'desligada')
})

test('entrada com SerproID no Gov.br começa desligada (v0.21.3)', () => {
  assert.equal(PADROES.entrarComSerproId, false)
  assert.equal(comPadroes({ entrarComSerproId: true }).entrarComSerproId, true)
  // v0.64.1 (spec serproid-sempre): desligada de início e vai na cópia das configurações.
  assert.equal(PADROES.entrarComSerproIdSempre, false)
  assert.equal(comPadroes({ entrarComSerproIdSempre: true }).entrarComSerproIdSempre, true)
})

test('v0.26.0: conferências do documento ligadas e lista de unidades vazia, sem mexer no padrão', () => {
  for (const chave of ['conferirProcesso', 'conferirCabecalho', 'conferirRodape', 'conferirData', 'espacamentoDocumento']) assert.equal(PADROES[chave], true)
  const lida = comPadroes({})
  assert.deepEqual(lida.unidades, [])
  lida.unidades.push({ sigla: 'X' })
  assert.deepEqual(PADROES.unidades, [])
  assert.deepEqual(comPadroes({ unidades: [{ sigla: 'CGOC/PAL/REI/IFTO' }] }).unidades, [{ sigla: 'CGOC/PAL/REI/IFTO' }])
})

test('v0.26.1: copiar o nome de quem assinou ligado por padrão', () => {
  assert.equal(PADROES.copiarAssinaturas, true)
})

// v0.27.2 (spec base-e-sei, etapa 5): cópia das configurações num arquivo.
const { paraArquivo, doArquivo, nomeDaCopia } = require('../comum/configuracoes.js')
test('cópia das configurações: baixar e ler de volta', () => {
  const minhas = comPadroes({ listaAssinaturas: 'sempre', unidades: [{ sigla: 'CGOC/GAC/DAP/PAL/REI/IFTO' }], externoRegras: [{ contem: 'SICAF', tipo: 'Sicaf' }] })
  const texto = paraArquivo(minhas, '0.27.0', new Date('2026-11-18T12:00:00Z'))
  const lido = doArquivo(texto)
  assert.deepEqual(lido.configuracoes, minhas)
  assert.equal(lido.versao, '0.27.0')
  assert.deepEqual(lido.ignoradas, [])
  assert.equal(nomeDaCopia(new Date(2026, 10, 8)), 'configuracoes-extensao-ifto-2026-11-08.json')
})

test('cópia das configurações: opção de outro tipo ou que não existe é ignorada', () => {
  const texto = JSON.stringify({ marca: 'extensao-ifto-configuracoes', configuracoes: { moverTabelas: 'sim', listaAssinaturas: 'desligada', opcaoAntiga: true, unidades: ['texto'] } })
  const lido = doArquivo(texto)
  assert.equal(lido.configuracoes.moverTabelas, PADROES.moverTabelas)
  assert.equal(lido.configuracoes.listaAssinaturas, 'desligada')
  assert.equal('opcaoAntiga' in lido.configuracoes, false)
  assert.deepEqual(lido.ignoradas, ['moverTabelas', 'unidades'])
})

test('cópia das configurações: arquivo errado dá erro simples', () => {
  assert.throws(() => doArquivo('não é json'), /não é uma cópia das configurações/)
  assert.throws(() => doArquivo('{"configuracoes":{}}'), /não é uma cópia das configurações/)
  assert.throws(() => doArquivo(''), /não é uma cópia/)
})

test('comPadroes mantém ligada a opção gravada com o nome antigo (copiaAutomatica, v0.31.0)', () => {
  assert.equal(comPadroes({ copiaAutomatica: true }).salvamentoAutomatico, true)
  assert.equal(comPadroes({ copiaAutomatica: true, salvamentoAutomatico: false }).salvamentoAutomatico, false)
  assert.equal('copiaAutomatica' in comPadroes({ copiaAutomatica: true }), false)
})

test('v0.46.0: conferir os documentos incluídos vem ligado', () => {
  assert.equal(PADROES.conferirIncluidos, true)
})
