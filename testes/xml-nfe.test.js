const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { lerXmlNfe } = require('../comum/xml-nfe.js')

const arquivo = path.join(__dirname, '..', 'ferramentas-de-teste', 'notas-fiscais', 'NFE-31261106003551000195550010000372031398157958.xml')

test('XML do meudanfe (NF-e 37203): campos iguais aos do Portal', { skip: !fs.existsSync(arquivo) && 'sem ferramentas-de-teste/' }, () => {
  const nota = lerXmlNfe(fs.readFileSync(arquivo, 'utf8'))
  assert.strictEqual(nota.chave, '31261106003551000195550010000372031398157958')
  assert.strictEqual(nota.numero, '37203')
  assert.strictEqual(nota.serie, '1')
  assert.strictEqual(nota.modelo, '55')
  assert.strictEqual(nota.emissao, '11/11/2026')
  assert.strictEqual(nota.valor, '1.894,53')
  assert.strictEqual(nota.cnpjEmitente, '06003551000195')
  assert.strictEqual(nota.documentoDestinatario, '10742006000350')
  assert.strictEqual(nota.situacao, 'AUTORIZADA')
  assert.strictEqual(nota.cancelada, false)
  assert.match(nota.informacoes, /EMPENHO: 2026NE195/)
})

test('XML mínimo e texto que não é NF-e', () => {
  const chave = '4'.repeat(44)
  const xml = `<nfeProc><protNFe><infProt><chNFe>${chave}</chNFe><cStat>100</cStat></infProt></protNFe><NFe><infNFe><ide><mod>55</mod><nNF>000012</nNF><serie>002</serie><dhEmi>2026-01-05T10:00:00-03:00</dhEmi></ide><emit><CNPJ>11222333000144</CNPJ></emit><dest><CPF>12345678901</CPF></dest><total><ICMSTot><vNF>1234567.5</vNF></ICMSTot></total></infNFe></NFe></nfeProc>`
  const nota = lerXmlNfe(xml)
  assert.deepStrictEqual([nota.numero, nota.serie, nota.valor, nota.documentoDestinatario], ['12', '2', '1.234.567,50', '12345678901'])
  assert.strictEqual(lerXmlNfe('<html>nada</html>'), null)
  assert.strictEqual(lerXmlNfe(''), null)
})
