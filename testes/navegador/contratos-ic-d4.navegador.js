// Spec testes-no-navegador (etapa 6, grupo D): Instrumento de Cobrança pelo botão "Incluir SICAF" (número SEI da nota).
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, configurar, faltam, servirContratos, seiFalso, comConsola, esperarBotao, clicarNaBarra, janelasAbertas, esperarJanela, clicarNaJanela } = require('./ic-d-comum.js')

const { menuDoCnpj } = require('./ajudantes.js')
const PROCESSO_ABERTO = 'paginas-sei/SEI - 23236.019425_2022-48-aberto-cgoc.html' // CGOC, nota 1.301 e Relatório depois da Folha
const SKIP = faltam(PROCESSO_ABERTO)

async function janelaDoCnpj (r, pag) {
  await esperarBotao(pag, /Folha de Encaminhamento|Lista de assinaturas/)
  await menuDoCnpj(r, '') // v0.55.0: sem o botão "Incluir SICAF"; a janela abre pelo menu do CNPJ
  const { janela, janelas } = await esperarJanela(pag, /CNPJ da empresa/)
  assert.ok(janela, comConsola(r, janelas))
  return janela
}
// Digita o CNPJ e o número SEI nos campos da janela e clica em "Incluir".
const preencher = (pag, cnpj, sei) => pag.evaluate(({ cnpj, sei }) => {
  const raiz = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot
  const campos = [...raiz.querySelectorAll('input[type="text"]')]
  const digitar = (campo, valor) => { campo.value = valor; campo.dispatchEvent(new Event('input', { bubbles: true })) }
  digitar(campos[0], cnpj)
  if (campos[1]) digitar(campos[1], sei)
  return campos.length
}, { cnpj, sei })

const CNPJ = '05.929.934/0001-26'
const vermelhosDaJanela = async pag => (await janelasAbertas(pag)).flatMap(j => j.vermelhos)
const escrever = (pag, sei) => pag.evaluate(sei => {
  const raiz = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot
  const campo = [...raiz.querySelectorAll('input[type="text"]')][1]
  campo.value = sei
  campo.dispatchEvent(new Event('input', { bubbles: true }))
}, sei)

test('T347 – "Incluir SICAF" com "Instrumento de Cobrança": número SEI de uma nota segue a busca; de outro documento: "não é uma nota fiscal nem uma fatura."; de número que não existe: "Não encontrei neste processo um documento com o número SEI …"', { skip: SKIP }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true, documentosCnpj: 'sicaf,ic' })
    await servirContratos(r)
    await seiFalso(r)
    const pag = await abrirSei(r, PROCESSO_ABERTO)
    await janelaDoCnpj(r, pag)
    await preencher(pag, CNPJ, '3394287') // o Relatório do processo
    await clicarNaJanela(pag, 'Incluir')
    await pag.waitForTimeout(800)
    assert.ok((await vermelhosDaJanela(pag)).includes('O documento 3394287 não é uma nota fiscal nem uma fatura.'), JSON.stringify(await vermelhosDaJanela(pag)))
    await escrever(pag, '9999999')
    await clicarNaJanela(pag, 'Incluir')
    await pag.waitForTimeout(800)
    assert.ok((await vermelhosDaJanela(pag)).includes('Não encontrei neste processo um documento com o número SEI 9999999.'), JSON.stringify(await vermelhosDaJanela(pag)))
    // Número da nota fiscal do processo: sem aviso vermelho, a busca segue (a janela do CNPJ é trocada).
    await escrever(pag, '3394839')
    await clicarNaJanela(pag, 'Incluir')
    await pag.waitForTimeout(1500)
    const depois = await janelasAbertas(pag)
    assert.deepEqual(depois.flatMap(j => j.vermelhos), [], 'aviso vermelho com o número da nota')
    assert.ok(!depois.some(j => /Número SEI da nota ou fatura/.test(j.texto)), 'a janela do CNPJ continuou aberta: ' + JSON.stringify(depois.map(j => j.texto.slice(0, 200))))
    assert.deepEqual(r.salvos, [], 'gravou no SEI')
  } finally { await r.fechar() }
})
