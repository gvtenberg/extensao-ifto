// Spec testes-no-navegador (etapa 7, grupo A, parte 6): botão "Título vertical" do editor do Compras com um CKEDITOR de mentira
// (o editor de verdade não abre fora do Compras). Roda o código da extensão na página, como o fundo faz (world MAIN).
/* global document, CKEDITOR */
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
const { chromium } = require('playwright')

const raiz = path.join(__dirname, '..', '..')
const TABELA = `
<div id="barra" class="cke_toolbox"></div>
<table id="t" style="border-collapse:collapse; width:971px">
  <tr>
    <td id="a" style="width:120px"><strong style="color:#c00">Campus</strong> <em>Palmas</em></td>
    <td id="b" style="width:120px"><p>Linha um</p><p>Linha dois</p></td>
    <td id="c" style="width:120px">Um<br>Dois</td>
    <td id="d" style="width:120px"></td>
  </tr>
</table>`

// CKEDITOR 4 mínimo: uma instância pronta, a barra e a seleção de células que o teste escolhe (window.celulasEscolhidas).
async function pagina (navegador) {
  const p = await navegador.newPage()
  await p.setContent(TABELA)
  await p.evaluate(() => {
    const eventos = []
    window.celulasEscolhidas = []
    window.snapshots = 0
    window.CKEDITOR = {
      on () {},
      instances: {
        editor1: {
          name: 'editor1',
          status: 'ready',
          container: { $: document.body },
          getSelection: () => ({ getRanges: () => [] }),
          fire: nome => { if (nome === 'saveSnapshot') window.snapshots++; eventos.push(nome) }
        }
      },
      plugins: { tabletools: { getSelectedCells: () => window.celulasEscolhidas.map(id => ({ $: document.getElementById(id), equals: x => x.$ === document.getElementById(id) })) } }
    }
  })
  for (const arq of ['comum/janela-movel.js', 'comum/quadro.js', 'comum/titulo-vertical.js', 'sites/compras/titulo-vertical.js']) await p.addScriptTag({ path: path.join(raiz, arq) })
  await p.waitForSelector('[data-extensao-ifto="titulo-vertical"]', { timeout: 8000 })
  return p
}
const clicarBotao = async (p, ids) => {
  await p.evaluate(ids => { window.celulasEscolhidas = ids; document.querySelector('[data-extensao-ifto="titulo-vertical"]').click() }, ids)
  await p.waitForTimeout(400)
}
const estados = p => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('td')].map(c => [c.id, c.querySelector('img') ? 'imagem' : c.textContent.trim() ? 'texto' : 'vazia'])))
const avisoDaExtensao = p => p.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="quadro"]')].map(q => q.shadowRoot.textContent.replace(/\s+/g, ' ').trim()).join(' | '))

test('T492 – Título vertical: seleção mista converte só as células com texto; sem seleção aparece "Selecione as células do título."', async () => {
  const navegador = await chromium.launch()
  try {
    const p = await pagina(navegador)
    // Sem seleção: aviso, nada muda.
    await clicarBotao(p, [])
    assert.match(await avisoDaExtensao(p), /Selecione as células do título\./)
    assert.deepEqual(await estados(p), { a: 'texto', b: 'texto', c: 'texto', d: 'vazia' })
    // Uma célula vira imagem; depois seleciona a imagem, uma com texto e a vazia: só a de texto vira imagem.
    await clicarBotao(p, ['a'])
    assert.equal((await estados(p)).a, 'imagem')
    const antesA = await p.evaluate(() => document.getElementById('a').innerHTML)
    await clicarBotao(p, ['a', 'c', 'd'])
    assert.deepEqual(await estados(p), { a: 'imagem', b: 'texto', c: 'imagem', d: 'vazia' })
    assert.equal(await p.evaluate(() => document.getElementById('a').innerHTML), antesA, 'a célula que já era imagem mudou')
    await p.close()
  } finally { await navegador.close() }
})
