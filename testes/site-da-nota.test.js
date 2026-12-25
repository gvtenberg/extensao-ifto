// v0.64.0 (spec dados-da-nota, etapa 7, D13): endereço e textos da consulta no site oficial, e a escolha de onde abrir.
const test = require('node:test')
const assert = require('node:assert')
const portalNfe = require('../comum/portal-nfe.js')
const { PADROES, doArquivo, paraArquivo } = require('../comum/configuracoes.js')

const NFE = '43260919444651000107550010000098521356314140'
const NFSE = '17210002210742006000350000000000009583260912345678'

test('endereço da consulta: Portal para a NF-e, site da NFS-e com a chave para a de 50 números', () => {
  assert.match(portalNfe.enderecoDaConsulta(NFE), /^https:\/\/www\.nfe\.fazenda\.gov\.br\/portal\/consultaRecaptcha\.aspx\?/)
  assert.strictEqual(portalNfe.enderecoDaConsulta(NFSE), 'https://www.nfse.gov.br/ConsultaPublica?tpc=1&chave=' + NFSE)
})

test('textos da janela do site oficial (D13), NF-e e NFS-e', () => {
  assert.deepStrictEqual(portalNfe.textosDaConsulta(NFE, '51'), { titulo: 'Consulta da nota na Receita Federal', texto: 'Nota 51: a Receita pede este desafio para mostrar se a nota foi cancelada. Resolva e clique em Continuar.' })
  assert.deepStrictEqual(portalNfe.textosDaConsulta(NFSE, '9583'), { titulo: 'Consulta da nota no site da NFS-e', texto: 'Nota 9583: o site da NFS-e pede este desafio para mostrar se a nota foi cancelada. Resolva e clique em Consultar.' })
})

test('onde o site abre: a aba é o padrão; o que está em teste só com a escolha da pessoa', () => {
  assert.strictEqual(PADROES.siteDaNota, 'aba')
  const lidas = doArquivo(paraArquivo({ ...PADROES, siteDaNota: 'janela' }))
  assert.strictEqual(lidas.configuracoes.siteDaNota, 'janela')
  const erradas = doArquivo(paraArquivo(PADROES).replace('"siteDaNota": "aba"', '"siteDaNota": "outra"'))
  assert.strictEqual(erradas.configuracoes.siteDaNota, 'aba')
  assert.deepStrictEqual(erradas.ignoradas, ['siteDaNota'])
})
