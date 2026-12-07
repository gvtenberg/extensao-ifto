// v0.54.0 (spec nota-imagem, etapa 1): regras da chave de acesso e do achador de faixas de código de barras.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const chave = require('../comum/chave-nota.js')
const barras = require('../comum/codigo-barras.js')

const NFE = '17261029524989000114550010000021951638374548' // DANFE da AA Rocha
const NFSE = '17093022230643835000120000000000040326100691621460' // NFS-e Nacional de Palmas
const NFSE_PALMAS = '17210001213019295000270202600000123826110371271676'

test('chave: o dígito verificador confere (módulo 11) e rejeita número trocado', () => {
  for (const k of [NFE, NFSE, NFSE_PALMAS, '43260919444651000107550010000098521356314140', '17260945778439000188550010000035101243789800']) assert.equal(chave.chaveValida(k), true, k)
  assert.equal(chave.chaveValida(NFE.slice(0, 43) + '9'), false)
  assert.equal(chave.chaveValida(NFE.replace('2195', '2196')), false)
  assert.equal(chave.chaveValida('123'), false)
  assert.equal(chave.chaveValida(''), false)
})

test('chave: acha a chave no texto do código de barras, no endereço do QR e em grupos de 4', () => {
  assert.equal(chave.chaveNoTexto(NFE), NFE)
  assert.equal(chave.chaveNoTexto('https://www.nfse.gov.br/ConsultaPublica?tpc=1&chave=' + NFSE), NFSE)
  assert.equal(chave.chaveNoTexto(NFE.replace(/(\d{4})/g, '$1 ').trim()), NFE)
  assert.equal(chave.chaveNoTexto('6:55913225'), '', 'leitura sem chave')
  assert.equal(chave.chaveNoTexto(NFE.slice(0, 43) + '9'), '', 'dígito errado não vale')
  assert.equal(chave.chaveNoTexto(null), '')
})

test('chave: o que ela já diz (D2) – NF-e', () => {
  assert.deepEqual(chave.camposDaChave(NFE), { tipo: 'nfe', chave: NFE, uf: '17', ano: 2026, mes: 10, cnpj: '29524989000114', modelo: '55', serie: '1', numero: '2195' })
})

test('chave: o que ela já diz (D2) – NFS-e Nacional (Palmas põe o ano antes do número)', () => {
  assert.deepEqual(chave.camposDaChave(NFSE), { tipo: 'nfse', chave: NFSE, municipio: '1709302', cnpj: '30643835000120', cpf: '', ano: 2026, mes: 10, numero: '403' })
  assert.equal(chave.camposDaChave(NFSE_PALMAS).numero, '1238')
  assert.equal(chave.camposDaChave('123'), null)
})

test('chave: prestador pessoa física (CPF) vem sem o CNPJ', () => {
  // CPF 12345678909 com zeros na frente; o dígito verificador é refeito.
  const base = '1709302' + '2' + '1' + '00012345678909' + '0000000000007' + '2611' + '123456789'
  const completa = base + chave.digitoVerificador(base)
  const campos = chave.camposDaChave(completa)
  assert.equal(campos.cpf, '12345678909')
  assert.equal(campos.cnpj, '')
  assert.equal(campos.numero, '7')
})

// Imagem sintética: fundo branco, uma "moldura" (linha vertical) perto de um bloco de barras finas.
function imagem (largura, altura, desenhar) {
  const cinza = new Uint8ClampedArray(largura * altura).fill(255)
  desenhar((x0, x1, y0, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) cinza[y * largura + x] = 0 })
  return cinza
}

test('código de barras: acha a faixa das barras e deixa de fora a linha da moldura ao lado', () => {
  const cinza = imagem(600, 300, pintar => {
    pintar(100, 102, 20, 280) // linha da moldura
    for (let i = 0; i < 60; i++) pintar(160 + i * 4, 160 + i * 4 + (i % 3 === 0 ? 3 : 1), 100, 180) // barras
  })
  const faixas = barras.acharBarras(cinza, 600, 300)
  assert.equal(faixas.length, 1)
  assert.ok(faixas[0].x0 >= 158 && faixas[0].x0 <= 162, 'começa na primeira barra, não na moldura: ' + faixas[0].x0)
  assert.ok(faixas[0].x1 <= 405)
  assert.ok(faixas[0].y0 >= 80 && faixas[0].y1 <= 200)
})

test('código de barras: página em branco ou só com linhas não tem faixa; recorte põe margem branca', () => {
  assert.deepEqual(barras.acharBarras(new Uint8ClampedArray(500 * 200).fill(255), 500, 200), [])
  const linhas = imagem(500, 200, pintar => { pintar(50, 52, 10, 190); pintar(300, 303, 10, 190) })
  assert.deepEqual(barras.acharBarras(linhas, 500, 200), [])
  const recorte = barras.recortar(new Uint8ClampedArray(500 * 200).fill(0), 500, { x0: 100, x1: 200, y0: 50, y1: 100 }, 10)
  assert.equal(recorte.largura, 120)
  assert.equal(recorte.cinza[0], 255)
  assert.equal(recorte.cinza[recorte.largura * 10 + 10], 0)
})
