// v0.60.0 (spec certidoes-sicaf): aviso de certidão vencida na janela de confirmação.
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, configurar, faltam, comConsola, esperarJanela } = require('./ajudantes.js')
const { CNPJ, EMPRESA, pdfDoSicaf, voltarDoSicaf } = require('./certidoes-comum.js')

const PROCESSO = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const resultado = async (dados) => [{ cnpj: CNPJ, nome: EMPRESA, arquivo: await pdfDoSicaf(dados), nomeDoArquivo: 'sicaf.pdf', semSicaf: false, simples: null }]

async function abrirResultado (r, dados) {
  const pagina = await abrirSei(r, PROCESSO)
  await pagina.waitForTimeout(2000)
  await voltarDoSicaf(r, await resultado(dados))
  const janela = await esperarJanela(pagina, j => /Incluir/.test(j.titulo))
  assert.ok(janela, 'sem a janela do resultado. ' + comConsola(r, null))
  return { pagina, janela }
}

test('Certidão vencida: aviso vermelho com o nome e a data, sem pedir o segundo clique', { skip: faltam(PROCESSO) }, async () => {
  const r = await abrirNavegador()
  try {
    const { janela } = await abrirResultado(r)
    assert.match(janela.texto, /Certidão vencida: FGTS \(14\/12\/2020\)\./, comConsola(r, janela))
    assert.match(janela.texto, /O pagamento pode seguir; notifique a empresa \(IN 3\/2018, art\. 31\)\./)
    assert.ok(janela.botoes.some(b => /^Incluir no processo/.test(b.texto)), comConsola(r, janela.botoes))
  } finally { await r.fechar() }
})

test('Certidões em dia: sem aviso; aviso desligado nas configurações: sem aviso', { skip: faltam(PROCESSO) }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina, janela } = await abrirResultado(r, { fgts: '14/12/2099' })
    assert.doesNotMatch(janela.texto, /Certidão vencida|Não consegui ler a validade/, comConsola(r, janela))
    await pagina.close() // o recado vai para a primeira aba do SEI
    await configurar(r, { avisarCertidaoVencida: false })
    const outra = await abrirResultado(r)
    assert.doesNotMatch(outra.janela.texto, /Certidão vencida/, comConsola(r, outra.janela))
  } finally { await r.fechar() }
})

test('PDF de outro CNPJ: nenhum aviso de certidão', { skip: faltam(PROCESSO) }, async () => {
  const r = await abrirNavegador()
  try {
    const { janela } = await abrirResultado(r, { cnpj: '05.929.934/0001-26' })
    assert.match(janela.texto, /O PDF do SICAF é de outro CNPJ/, comConsola(r, janela))
    assert.doesNotMatch(janela.texto, /Certidão vencida/)
  } finally { await r.fechar() }
})
