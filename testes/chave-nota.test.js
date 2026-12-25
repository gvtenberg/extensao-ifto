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

// ---------- Etapa 2: o que a chave faz no IC e na conferência com o ateste ----------
const ic = require('../comum/instrumento-cobranca.js')
const sicafAteste = require('../comum/sicaf-ateste.js')
const notaEmpenho = require('../comum/nota-empenho.js')

test('IC: nota só em imagem com a chave vem com modelo, número, série, mês e ano, sem aviso de mês; falta só emissão e valor', () => {
  const nota = ic.lerNotaParaIc('', [], chave.camposDaChave(NFE))
  assert.equal(nota.modelo, 'nfe')
  assert.equal(nota.numero, '2195')
  assert.equal(nota.serie, '1')
  assert.equal(nota.chave, NFE)
  assert.deepEqual(nota.referencia, { mes: 10, ano: 2026, origem: 'chave' })
  assert.deepEqual(nota.faltando, ['data de emissão', 'valor'])
  const resumo = ic.resumoDaNota(nota, { valor: 'Não', origem: 'consulta' }, { valoresDoAteste: ['440,96'] })
  assert.equal(resumo.nota.valor, '440,96', 'o valor vem do ateste, como antes')
  assert.ok(!resumo.avisos.some(a => /período|mês da emissão/.test(a.texto)), 'sem aviso de mês de referência')
  assert.deepEqual(resumo.avisos.map(a => a.texto), ['Não consegui ler a data de emissão: vai ficar em branco no cadastro.'])
})

test('IC: NFS-e Nacional em imagem usa a chave da NFS-e; com o texto do OCR, número e série continuam os da chave', () => {
  const nfse = ic.lerNotaParaIc('', [], chave.camposDaChave(NFSE))
  assert.equal(nfse.modelo, 'nfse')
  assert.equal(nfse.numero, '403')
  assert.equal(nfse.chaveNfse, NFSE)
  assert.equal(nfse.chave, '')
  const comTexto = ic.lerNotaParaIc('DANFE Nº 12 Série 1 EMISSÃO 12/10/2026', [], chave.camposDaChave(NFE))
  assert.equal(comTexto.daChave, undefined)
  assert.deepEqual([comTexto.numero, comTexto.serie, comTexto.emissao], ['2195', '1', '12/10/2026'])
  assert.equal(ic.lerNotaParaIc('', [], null).modelo, null, 'sem chave nem texto: como antes')
})

const ATESTE = { cnpj: '29524989000114', notas: ['2195'], comAno: [], valores: ['440,96'], seis: [] }
test('ateste: nota em imagem com chave confere CNPJ e número, sem o aviso de imagem', () => {
  const r = sicafAteste.conferirNota('', ATESTE, { chave: chave.camposDaChave(NFE) })
  assert.deepEqual(r.avisos, [])
  assert.equal(r.cnpj, '29524989000114')
  assert.equal(r.escolher, false)
  const semChave = sicafAteste.conferirNota('', ATESTE, {})
  assert.match(semChave.avisos[0].texto, /imagem/, 'sem chave: o aviso de antes')
})

test('ateste: CNPJ ou número diferentes da chave viram aviso vermelho (CNPJ pede as duas confirmações)', () => {
  const outroCnpj = sicafAteste.conferirNota('', { ...ATESTE, cnpj: '11222333000181' }, { chave: chave.camposDaChave(NFE) })
  assert.equal(outroCnpj.avisos[0].nivel, 'vermelho')
  assert.equal(outroCnpj.avisos[0].duplo, true)
  assert.match(outroCnpj.avisos[0].texto, /CNPJ diferente: nota 29\.524\.989\/0001-14, ateste 11\.222\.333\/0001-81/)
  assert.equal(outroCnpj.escolher, true)
  const outroNumero = sicafAteste.conferirNota('', { ...ATESTE, notas: ['2190'] }, { chave: chave.camposDaChave(NFE) })
  assert.match(outroNumero.avisos[0].texto, /Número da nota do ateste \(2190\) não é o da nota \(2195\)/)
})

test('empenho: nota em imagem com chave não troca o aviso de imagem pelo do empenho (não há aviso de imagem)', () => {
  const empenho = { numero: '2026NE000103', cnpj: '29524989000114', empresa: 'AA ROCHA', valor: '440,96' }
  const r = notaEmpenho.conferirNotaComEmpenho('', ATESTE, empenho, { chave: chave.camposDaChave(NFE), numeroNota: '2195' })
  assert.ok(!r.avisos.some(a => /Nota em imagem/.test(a.texto)))
  assert.equal(r.cnpj, '29524989000114')
})

// v0.60.10: a chave não traz o valor; com a nota lida no site oficial, ele é conferido com o ateste e com o empenho.
test('nota em imagem lida no site oficial: valor conferido com o ateste e o empenho; CNPJ da chave com o empenho', () => {
  const lida = chave.camposDaChave(NFE)
  const conferir = (valor, empenho) => notaEmpenho.conferirNotaComEmpenho('', ATESTE, empenho, { chave: lida, numeroNota: '2195', portal: { valor } })
  const empenho = { numero: '2026NE000103', cnpj: '29524989000114', empresa: 'AA ROCHA', valor: '440,96', valorCentavos: 44096, tipo: 'material' }
  const igual = conferir('440,96', empenho)
  assert.deepEqual([igual.avisos, igual.cnpjConferido], [[], true])
  const [doAteste, doEmpenho] = conferir('500,96', empenho).avisos
  assert.deepEqual(doAteste, { nivel: 'vermelho', texto: 'Valor diferente – no ateste: R$ 440,96; na nota: R$ 500,96 (diferença de R$ 60,00).', duplo: true, desmarca: true })
  assert.match(doEmpenho.texto, /Nota 2195 \(R\$ 500,96\) acima do empenho 2026NE000103/)
  const outraEmpresa = conferir('440,96', { ...empenho, cnpj: '11222333000181' })
  assert.ok(outraEmpresa.avisos.some(a => /CNPJ diferente da nota de empenho: nota 29\.524\.989/.test(a.texto)))
  assert.equal(outraEmpresa.cnpjConferido, false)
})

// v0.60.9: o OCR da nota 9750 não leu "DANFE" e a nota virava Fatura, sem série; a chave (outubro de 2026) manda.
test('IC: chave da imagem + texto do OCR: modelo e série da chave; emissão só do mês da chave, nunca adivinhada', () => {
  const emissao = texto => ic.lerNotaParaIc(texto, [], chave.camposDaChave(NFE)).emissao
  const nota = ic.lerNotaParaIc('FATURA / DUPLICATA 001 16/11/2026 EMISSÃO | 16/10/2026 10:12:35', [], chave.camposDaChave(NFE))
  assert.deepEqual([nota.modelo, nota.serie, nota.chave, nota.emissao], ['nfe', '1', NFE, '16/10/2026'])
  assert.deepEqual(nota.referencia, { mes: 10, ano: 2026, origem: 'chave' })
  assert.equal(emissao('EMISSÃO 16/11/2026 PROTOCOLO 253 EM 15/10/2026 ÀS 11:13 SAÍDA 17/10/2026'), '15/10/2026', 'rótulo com data de outro mês: vale o protocolo')
  assert.equal(emissao('FATURA 16/11/2026 SAÍDA 17/10/2026'), '17/10/2026', 'uma só data do mês')
  assert.equal(emissao('16/10/2026 17/10/2026 16/11/2026'), '', 'duas datas do mês sem rótulo: fica em branco')
  assert.equal(emissao('EMISSÃO 16/11/2026'), '', 'só data de outro mês: fica em branco')
})
