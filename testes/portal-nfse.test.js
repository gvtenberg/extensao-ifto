// v0.54.1 (spec nota-imagem, etapa 4): leitura da Consulta Pública da NFS-e Nacional (nota 9583, página salva em 07/12/2026).
const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { textoDoHtml } = require('../comum/ajudas.js')
const portalNfe = require('../comum/portal-nfe.js')

const pasta = path.join(__dirname, '..', 'ferramentas-de-teste', 'notas-fiscais')
const depois = path.join(pasta, 'NFS-e _ Consulta Pública de NFS-e-depois-pesquisa-somente-html.html')
const antes = path.join(pasta, 'NFS-e _ Consulta Pública de NFS-e-somente-html.html')
const sem = !fs.existsSync(depois) && 'sem ferramentas-de-teste/'

test('NFS-e 9583: todos os campos do resultado', { skip: sem }, () => {
  const nota = portalNfe.lerNfse(textoDoHtml(fs.readFileSync(depois, 'utf8')))
  assert.strictEqual(nota.chave, '41024061215014790000131000000000958326111234567899')
  assert.strictEqual(nota.numero, '9583')
  assert.strictEqual(nota.numeroDps, '9583')
  assert.strictEqual(nota.emissao, '26/11/2026')
  assert.strictEqual(nota.valor, '141.615,37')
  assert.strictEqual(nota.cnpjEmitente, '15014790000131')
  assert.strictEqual(nota.documentoDestinatario, '10742006000350')
  assert.match(nota.situacao, /^100 - NFS-e Gerada/)
  assert.strictEqual(nota.cancelada, false)
})

test('NFS-e: o formulário (antes da consulta) não é resultado nem falha', { skip: !fs.existsSync(antes) && 'sem ferramentas-de-teste/' }, () => {
  const texto = textoDoHtml(fs.readFileSync(antes, 'utf8'))
  assert.strictEqual(portalNfe.lerNfse(texto), null)
  assert.strictEqual(portalNfe.falhaDaNfse(texto), '')
})

test('NFS-e: avisos citam o site da NFS-e e comparam com a nota do SEI', () => {
  const portal = { chave: '1'.repeat(50), numero: '9583', serie: '', emissao: '26/11/2026', valor: '141.615,37', cnpjEmitente: '15014790000131', documentoDestinatario: '10742006000350', cancelada: false, cartas: [] }
  assert.deepStrictEqual(portalNfe.avisosDoPortal({ portal }, { numero: '9583', valor: '141.615,37' }, 'site da NFS-e'), [])
  const [aviso] = portalNfe.avisosDoPortal({ portal }, { valor: '100,00' }, 'site da NFS-e')
  assert.match(aviso.texto, /nota no site da NFS-e: valor total \(nota: R\$ 100,00; site: R\$ 141\.615,37\)/)
  assert.match(portalNfe.avisosDoPortal({ falhou: 'x' }, {}, 'site da NFS-e')[0].texto, /conferir no site da NFS-e se a nota foi cancelada/)
  assert.strictEqual(portalNfe.falhaDaNfse('Serviço indisponível no momento'), 'O site da NFS-e está fora do ar.')
})

// v0.54.3 (spec nota-imagem, etapa 5, D6): nota lida por OCR leva o aviso amarelo; nota normal, não.
test('resumo da nota: aviso "Lido da imagem" só quando veio do OCR', () => {
  const { resumoDaNota } = require('../comum/ic-nota.js')
  const nota = { modelo: 'nfe', tipoInstrumento: 'Nota Fiscal', numero: '10', serie: '1', emissao: '12/10/2026', valor: '440,96', faltando: [], referencia: { mes: 10, ano: 2026, origem: 'periodo' } }
  const textos = dados => resumoDaNota(dados, { valor: 'Não', origem: 'nota' }).avisos.map(a => a.texto)
  assert.ok(textos({ ...nota, doOcr: true }).includes('Lido da imagem: pode estar errado. Confira.'))
  assert.ok(!textos(nota).includes('Lido da imagem: pode estar errado. Confira.'))
})

// v0.54.4 (spec nota-imagem, etapa 4, D5a): nota lida só pelo XML do meudanfe: o cancelamento não foi conferido, a pessoa confirma.
test('meudanfe: aviso vermelho de cancelamento não conferido, com duas confirmações, e a comparação com o SEI continua', () => {
  const { lerXmlNfe } = require('../comum/xml-nfe.js')
  const arquivo = path.join(pasta, 'NFE-31261106003551000195550010000372031398157958.xml')
  if (!fs.existsSync(arquivo)) return
  const portal = lerXmlNfe(fs.readFileSync(arquivo, 'utf8'))
  const avisos = portalNfe.avisosDoPortal({ portal }, { numero: '37203', valor: '1.894,53' })
  assert.strictEqual(avisos.length, 1)
  assert.strictEqual(avisos[0].nivel, 'vermelho')
  assert.strictEqual(avisos[0].duplo, true)
  assert.match(avisos[0].texto, /Não consegui conferir no Portal da NF-e se a nota foi cancelada/)
  const diferente = portalNfe.avisosDoPortal({ portal }, { numero: '37203', valor: '100,00' })
  assert.strictEqual(diferente.length, 2)
})
