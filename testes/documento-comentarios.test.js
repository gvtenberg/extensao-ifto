const { test } = require('node:test')
const assert = require('node:assert/strict')
const c = require('../comum/documento-comentarios.js')

const item = (inicioPosicao, inicioDeslocamento, fimDeslocamento, mais = {}) => ({ nomeAutor: 'Pessoa <A>', texto: 'Texto "1"\nlinha 2', dthCadastro: Date.UTC(2026, 11, 24, 13), inicioPosicao, fimPosicao: inicioPosicao, inicioDeslocamento, fimDeslocamento, privacidade: '0', visivel: true, ...mais })
const semMarcas = html => html.replace(/<div class="ifto-lado"[\s\S]*?<\/div>|<sup>[\s\S]*?<\/sup>|<style>[\s\S]*?<\/style>|<\/?span[^>]*>/g, '')

test('lê os comentários do script da página; os não visíveis são contados e ficam de fora', () => {
  const itens = [item(1, 0, 2, { texto: 'a ] "b" [' }), item(2, 0, 2, { privacidade: '1' }), item(3, 0, 2, { visivel: false })]
  const r = c.lerComentarios(`<script>window.INFRA_EDITOR_CONFIG = {"comentario":{"itens":${JSON.stringify(itens)},"x":[1]}};</script>`)
  assert.deepEqual([r.itens.length, r.foraDaConta, r.itens[0].texto], [1, 2, 'a ] "b" ['])
  assert.deepEqual(c.lerComentarios('<p>sem</p>'), { itens: [], foraDaConta: 0 })
  assert.throws(() => c.lerComentarios('"itens":[{a}]'), /comentários/)
})

test('marca parte do parágrafo, atravessando <span>, contando <br>, imagem e entidade como uma letra', () => {
  const dentro = 'ab<br><span style="x">c&nbsp;d</span><img src="i">ef'
  const r = c.marcarTrechos(dentro, [{ n: 1, de: 1, ate: 5 }])
  assert.equal(r.html, 'a<span class="ifto-trecho" id="trecho-comentado-1">b</span><br><span style="x"><span class="ifto-trecho">c&nbsp;</span><sup><a href="#comentario-1">[1]</a></sup>d</span><img src="i">ef')
  assert.deepEqual(r.marcados, [1])
  // além do fim do parágrafo: não marca nada.
  assert.deepEqual(c.marcarTrechos('abc', [{ n: 2, de: 0, ate: 9 }]), { html: 'abc', marcados: [] })
  // dois comentários no mesmo trecho: os dois ids e os dois sinais.
  const dois = c.marcarTrechos('abc', [{ n: 1, de: 0, ate: 3 }, { n: 2, de: 0, ate: 3 }]).html
  for (const parte of ['id="trecho-comentado-1"', 'id="trecho-comentado-2"', '[1]', '[2]']) assert.ok(dois.includes(parte), parte)
})

test('põe um quadro antes de cada parágrafo comentado (antes da tabela, se estiver numa), com link de ida e volta e texto escapado', () => {
  const html = '<head></head><body><p data-c="1">um</p><table><tr><td><p data-c="2">dois</p></td></tr></table></body>'
  const r = c.porComentarios(html, [item(2, 0, 4), item(1, 0, 2)])
  assert.ok(r.html.indexOf('id="comentario-1"') < r.html.indexOf('data-c="1"'), r.html)
  assert.ok(r.html.indexOf('id="comentario-2"') < r.html.indexOf('<table>'), r.html)
  assert.ok(r.html.includes('Pessoa &lt;A&gt;') && r.html.includes('Texto &quot;1&quot;<br>linha 2') && r.html.includes('href="#trecho-comentado-2"'), r.html)
  assert.ok(r.html.includes('.ifto-lado{float:right') && r.semTrecho === 0)
  assert.equal(semMarcas(r.html), html)
})

test('trecho de vários parágrafos ou parágrafo não achado: o quadro fica, sem link; sem comentários nada muda', () => {
  const html = '<body><p data-c="1">um</p></body>'
  const r = c.porComentarios(html, [item(1, 0, 2, { fimPosicao: 2 }), item(9, 0, 1)])
  assert.equal(r.semTrecho, 2)
  assert.ok(!r.html.includes('href="#trecho') && !r.html.includes('ifto-trecho"') && r.html.includes('id="comentario-2"'), r.html)
  assert.equal(c.porComentarios(html, []).html, html)
})

test('os balões e a marca que o editor do SEI põe na tela saem do arquivo', () => {
  const html = '<p><span class="comentario__marker" data-comment-id="x" style="background: red">a</span></p><div class="comentario__ui comentario__sidebar-view"><div><div>Nome e texto</div></div></div><button class="comentario__sidebar-toggle-button">x</button><p>fim</p>'
  assert.equal(c.semBaloesDoSei(html), '<p><span>a</span></p><p>fim</p>')
})
