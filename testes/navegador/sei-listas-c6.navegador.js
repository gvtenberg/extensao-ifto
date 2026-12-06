// Grupo C (etapa 5, parte 2): nunca duas janelas iguais ao repetir a busca do SICAF (T308).
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, faltam, comConsola, fingirPermissao } = require('./ajudantes.js')
const { janelasAbertas, esperarJanela, clicarNaJanela, esperarBotao, clicarNaBarra } = require('./pecas-grupo-c.js')

const FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const ATESTE = 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html'
const ARQUIVOS = { 'Ateste Fatura Serviços 3388648': ATESTE, 'Fatura nº 2094': 'notas-fiscais/Fatura_2094.pdf', 'Fatura nº 2126': 'notas-fiscais/Fatura_2126.pdf' }
const SEM = faltam(FATURAS, ATESTE, ARQUIVOS['Fatura nº 2094'], ARQUIVOS['Fatura nº 2126'])
const tarefa = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('sicafTarefa')).sicafTarefa || null)

async function iniciar (r, pagina) {
  await esperarBotao(pagina, /– Buscar$/, 15000)
  await clicarNaBarra(pagina, /– Buscar$/)
  const { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF e Simples/)
  assert.ok(janela, comConsola(r, janelas))
  await clicarNaJanela(pagina, janela.botoes.at(-1).texto)
  const pergunta = await esperarJanela(pagina, /não (está|estão) respondendo/)
  assert.ok(pergunta.janela, comConsola(r, pergunta.janelas))
  await clicarNaJanela(pagina, 'Tentar assim mesmo')
}

test('T308 – Busca do SICAF repetida depois de voltar ao processo: só uma janela de cada, nunca duas iguais', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    let pagina = await abrirSei(r, FATURAS, { arquivos: ARQUIVOS })
    await iniciar(r, pagina)
    for (let i = 0; i < 40 && !(await tarefa(r)); i++) await pagina.waitForTimeout(250)
    assert.ok(await tarefa(r), 'a busca não começou')
    // As páginas do SICAF e do Simples se fecham antes do fim e a pessoa volta ao processo.
    for (const p of r.contexto.pages()) if (p !== pagina) await p.close().catch(() => null)
    await pagina.reload({ waitUntil: 'load' })
    await pagina.waitForTimeout(4000)
    // Começa a busca de novo: a janela de busca antiga não fica; só uma janela de cada.
    await iniciar(r, pagina)
    await pagina.waitForTimeout(2500)
    const janelas = await janelasAbertas(pagina)
    const titulos = janelas.map(j => j.titulo)
    assert.equal(new Set(titulos).size, titulos.length, 'janelas iguais: ' + JSON.stringify(titulos))
    assert.equal(janelas.filter(j => /numa nova aba|Cancelar e voltar/.test(j.texto)).length, 1, 'mais de uma janela de busca: ' + JSON.stringify(titulos))
    assert.equal(await pagina.locator('[data-extensao-ifto="janela"]').count(), janelas.length)
    // Uma terceira vez, sem recarregar: continua uma só.
    await clicarNaJanela(pagina, 'Cancelar e voltar')
    await iniciar(r, pagina)
    await pagina.waitForTimeout(1500)
    assert.equal((await janelasAbertas(pagina)).filter(j => /numa nova aba|Cancelar e voltar/.test(j.texto)).length, 1, 'janela de busca repetida na 3ª vez')
  } finally { await r.fechar() }
})
