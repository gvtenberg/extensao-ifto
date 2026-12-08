// v0.45.0 (spec titulo-vertical-compras): converter e desfazer no Chromium, numa tabela como a do editor do Compras
// (sem o editor em si: só as funções da página). Confere o desenho, o texto escondido, as larguras e a volta exata.
/* global ExtensaoIFTO, document */
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
const { chromium } = require('playwright')

const raiz = path.join(__dirname, '..', '..')
const TABELA = `
<table id="t" style="border-collapse:collapse; width:971px">
  <tr>
    <td id="a" style="width:120px; border:1px solid #000"><strong style="color:#c00">Campus</strong> <em>Palmas</em></td>
    <td id="b" style="width:120px" width="120"><p>Linha um</p><p>Linha dois</p></td>
    <td id="c" style="width:120px">Um<br>Dois</td>
    <td id="d" style="width:120px"></td>
    <td id="e" style="width:120px"><img id="fora" alt="x" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"></td>
  </tr>
</table>`

async function pagina (navegador) {
  const p = await navegador.newPage()
  await p.setContent(TABELA)
  await p.addScriptTag({ path: path.join(raiz, 'comum/titulo-vertical.js') })
  await p.addScriptTag({ path: path.join(raiz, 'sites/compras/titulo-vertical.js') })
  return p
}
const foto = p => p.evaluate(() => [...document.querySelectorAll('td')].map(c => c.outerHTML).join('\n') + document.getElementById('t').outerHTML.split('>')[0]).then(t => t.replace(/: /g, ':').replace(/;"/g, '"'))
const celulas = (p, ids) => ids.map(i => `document.getElementById('${i}')`).join(',')

test('Título vertical: converte, desenha de baixo para cima, guarda o original e desfaz igual', async () => {
  const navegador = await chromium.launch()
  try {
    const p = await pagina(navegador)
    const antes = await foto(p)
    const r = await p.evaluate(() => ExtensaoIFTO.tituloVerticalPagina.executar([...document.querySelectorAll('td')]))
    assert.deepEqual([r.acao, r.feitas], ['converter', 3], 'converte as 3 células com texto (vazia e imagem de fora ficam)')
    const depois = await p.evaluate(() => ({
      imgs: [...document.querySelectorAll('td img')].map(i => ({ id: i.closest('td').id, alt: i.alt, w: i.width, h: i.height, nossa: Boolean(ExtensaoIFTO.tituloVertical.lerDoPng(i.getAttribute('src'))) })),
      larguras: [...document.querySelectorAll('td')].map(c => c.style.width || c.getAttribute('width') || ''),
      tabela: document.getElementById('t').style.width,
      fora: document.getElementById('e').innerHTML.includes('id="fora"'),
      alinhamento: document.getElementById('a').style.verticalAlign + '/' + document.getElementById('a').style.textAlign
    }))
    assert.deepEqual(depois.imgs.map(i => [i.id, i.alt, i.nossa]), [['a', 'Campus Palmas', true], ['b', 'Linha um Linha dois', true], ['c', 'Um Dois', true], ['e', 'x', false]])
    assert.ok(depois.imgs[1].w > depois.imgs[0].w, 'duas linhas = imagem mais larga que uma')
    assert.ok(depois.imgs[0].h > depois.imgs[0].w, 'imagem mais alta que larga (texto na vertical)')
    assert.deepEqual(depois.larguras, ['', '', '', '', ''], 'larguras fixas limpas')
    assert.equal(depois.tabela, '100%')
    assert.ok(depois.fora, 'imagem de outra origem intocada')
    assert.equal(depois.alinhamento, 'bottom/center')

    // Seleção só com as imagens nossas: desfaz; volta exatamente.
    const d = await p.evaluate(() => ExtensaoIFTO.tituloVerticalPagina.executar([...document.querySelectorAll('td')]))
    assert.deepEqual([d.acao, d.feitas], ['desfazer', 3])
    assert.equal(await foto(p), antes, 'conteúdo, estilos e larguras voltam como estavam')
    await p.close()
  } finally { await navegador.close() }
})

test('T542 – Título vertical: seleção mista converte só o texto; depois desfaz mesmo recarregando o HTML', async () => {
  const navegador = await chromium.launch()
  try {
    const p = await pagina(navegador)
    await p.evaluate(() => ExtensaoIFTO.tituloVerticalPagina.executar([document.getElementById('a')]))
    const mista = await p.evaluate(() => ExtensaoIFTO.tituloVerticalPagina.executar([document.getElementById('a'), document.getElementById('c')]))
    assert.deepEqual([mista.acao, mista.feitas], ['converter', 1], 'a já é imagem: fica; só c é convertida')
    // Como depois de recarregar a página: o HTML sai e entra de novo (só o texto do documento sobrevive).
    await p.evaluate(() => { const t = document.getElementById('t'); t.outerHTML = t.outerHTML })
    const volta = await p.evaluate(() => ExtensaoIFTO.tituloVerticalPagina.executar([document.getElementById('a'), document.getElementById('c')]))
    assert.deepEqual([volta.acao, volta.feitas], ['desfazer', 2])
    const html = await p.evaluate(() => [document.getElementById('a').innerHTML, document.getElementById('c').innerHTML])
    assert.deepEqual(html, ['<strong style="color:#c00">Campus</strong> <em>Palmas</em>', 'Um<br>Dois'])
    await p.close()
  } finally { await navegador.close() }
})

test('Título vertical: só células vazias ou imagens de fora não mudam nada', async () => {
  const navegador = await chromium.launch()
  try {
    const p = await pagina(navegador)
    const antes = await foto(p)
    const r = await p.evaluate(() => ExtensaoIFTO.tituloVerticalPagina.executar([document.getElementById('d'), document.getElementById('e')]))
    assert.deepEqual([r.acao, r.feitas], ['nada', 0])
    assert.equal(await foto(p), antes)
    await p.close()
  } finally { await navegador.close() }
})
