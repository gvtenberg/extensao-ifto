// Grupo F (spec testes-no-navegador): "Copiar diagnóstico" e as linhas que cada tela guarda nele.
// O diagnóstico é lido como a pessoa lê: pelo botão da janela do ícone, que copia para a área de transferência.
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, configurar, faltam, comConsola, esperar } = require('./ajudantes.js')

const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'

// Abre a janela do ícone, clica no botão e devolve o texto copiado ('' se o botão não aparece).
async function copiarDiagnostico (r) {
  const pagina = await r.contexto.newPage()
  try {
    // O Chromium não dá permissão de área de transferência a páginas da extensão: o texto que o botão copiaria é anotado.
    await pagina.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.copiadoPeloBotao = t } } }) })
    await pagina.goto(`chrome-extension://${r.extensaoId}/janela/index.html`)
    await pagina.waitForTimeout(500)
    const botao = pagina.locator('#copiar-diagnostico')
    if (!(await botao.isVisible())) return null
    await botao.click()
    await pagina.waitForTimeout(400)
    return await pagina.evaluate(() => window.copiadoPeloBotao)
  } finally { await pagina.close() }
}
const apagarDiagnostico = async r => {
  const pagina = await r.contexto.newPage()
  try {
    await pagina.goto(`chrome-extension://${r.extensaoId}/janela/index.html`)
    await pagina.waitForTimeout(500)
    await pagina.locator('#apagar-diagnostico').click()
    await pagina.waitForTimeout(300)
  } finally { await pagina.close() }
}
// Espera uma linha do diagnóstico que combine com o padrão (as linhas chegam ao fundo um pouco depois do console).
async function diagnosticoComLinha (r, padrao, vezes = 30) {
  let texto = ''
  for (let i = 0; i < vezes; i++) { texto = await copiarDiagnostico(r); if (texto && padrao.test(texto)) break; await new Promise(resolve => setTimeout(resolve, 300)) }
  return texto
}
// Sem senha, CPF nem nomes de pessoas nas linhas (CPF: 000.000.000-00).
const semDadosPessoais = texto => !/\d{3}\.\d{3}\.\d{3}-\d{2}|senha\s*[:=]\s*\S/i.test(texto)

test('T485 – Copiar diagnóstico: versão e navegador na primeira linha, linhas com hora e site; apagar deixa só a primeira; opção desligada esconde os dois botões', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    assert.equal(await copiarDiagnostico(r), null, 'o botão aparece com a opção desligada')
    await configurar(r, { diagnostico: true })
    const pagina = await abrirSei(r, DUAS_FATURAS)
    await pagina.waitForTimeout(2500)
    const texto = await diagnosticoComLinha(r, /sei\.ifto\.edu\.br/)
    const linhas = texto.split('\n')
    assert.match(linhas[0], /^Extensão IFTO \d+\.\d+\.\d+ – (Chrome|Firefox)$/, 'primeira linha: ' + linhas[0])
    assert.ok(linhas.length > 1 && linhas.slice(1).every(l => /^\d\d:\d\d:\d\d \S+ \S/.test(l)), 'linhas sem hora e site: ' + texto.slice(0, 400))
    assert.ok(linhas.some(l => /sei\.ifto\.edu\.br/.test(l)), 'sem linha do site do SEI')
    await apagarDiagnostico(r)
    assert.equal((await copiarDiagnostico(r)).trim().split('\n').length, 1, 'depois de apagar deve ficar só a primeira linha')
    await configurar(r, { diagnostico: false })
    const p2 = await r.contexto.newPage()
    await p2.goto(`chrome-extension://${r.extensaoId}/janela/index.html`)
    await p2.waitForTimeout(600)
    assert.equal(await p2.locator('#copiar-diagnostico').isVisible() || await p2.locator('#apagar-diagnostico').isVisible(), false, 'os botões continuam com a opção desligada')
  } finally { await r.fechar() }
})
