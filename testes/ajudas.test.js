// v0.43.3 (spec juntar-texto-do-html): os casos das 5 cópias antigas (conferir-documento, sicaf, todos-os-estilos,
// compras-ifto, data-documento), agora em comum/ajudas.js, e um teste por diferença entre elas.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { decodificar, textoDoHtml, saldoEmTexto } = require('../comum/ajudas.js')

test('saldoEmTexto: centavos com ponto de milhar; não lido nunca vira 0,00', () => {
  assert.deepEqual([saldoEmTexto(123456), saldoEmTexto(0), saldoEmTexto(null)], ['R$ 1.234,56', 'R$ 0,00', 'saldo não lido'])
})

test('decodificar: acentos, códigos com número, nomes; "&amp;" por último', () => {
  assert.equal(decodificar('Licita&ccedil;&atilde;o &Ccedil;&Atilde;O &eacute; &ecirc;'), 'Licitação ÇÃO é ê')
  assert.equal(decodificar('a &#x2013; b &#8212; c &#160;d'), 'a – b — c  d')
  assert.equal(decodificar('n&ordm; &ordf; &deg; &sect; &hellip; &laquo;x&raquo; &ldquo;y&rdquo; &lsquo;z&rsquo; &apos;'), 'nº ª ° § … «x» “y” ‘z’ \'')
  assert.equal(decodificar('&lt;b&gt; &quot;x&quot; P&amp;D &amp;lt;'), '<b> "x" P&D &lt;')
  assert.equal(decodificar('&NBSP;x &desconhecido;'), ' x &desconhecido;')
  assert.equal(decodificar(''), '')
  assert.equal(decodificar(null), '')
})

test('textoDoHtml padrão (conferir documento, data): sem tags, códigos e invisíveis; <br> e <style> viram espaço', () => {
  assert.equal(textoDoHtml('<p>Processo n&ordm;:&nbsp;<b>1</b>​</p>'), 'Processo nº: 1')
  assert.equal(textoDoHtml('Refer&ecirc;ncia &Ccedil;&atilde;o'), 'Referência Ção')
  assert.equal(textoDoHtml('<p>Palmas,<br>18 de mar&ccedil;o<style>.x{}</style>de 2026.</p>'), 'Palmas, 18 de março de 2026.')
  assert.equal(textoDoHtml('<b>Pal</b>avra'), 'Palavra')
  assert.equal(textoDoHtml('a⁠b﻿c‍'), 'abc')
  assert.equal(textoDoHtml('<script>x()</script>Oi'), 'Oi')
})

test('textoDoHtml linhas (SICAF, ateste): uma linha por parágrafo/célula, etiqueta vira espaço, sem linhas vazias', () => {
  const html = '<p>Empresa: HM</p><p></p><p>N&uacute;mero:<b>3</b>.626</p><table><tr><td>A</td><td>B</td></tr></table>Fim<br/>x'
  assert.equal(textoDoHtml(html, { linhas: true }), 'Empresa: HM\nNúmero: 3 .626\nA\nB\nFim\nx')
  assert.equal(textoDoHtml('<style>p{}</style><p>Valor: R$&nbsp;914,60</p>', { linhas: true }), 'Valor: R$ 914,60')
})

test('textoDoHtml colar (★ estilos): bloco, <br> e etiqueta somem sem espaço', () => {
  assert.equal(textoDoHtml('<p><style>.x{}</style>Pal<b>a</b>vra<br>s &ndash; fim</p>', { colar: true }), 'Palavras – fim')
  // Diferença com o padrão: lá o <br> e o bloco viram espaço.
  assert.equal(textoDoHtml('Pal<style>.x{}</style>avra<br>s'), 'Pal avra s')
})

// v0.43.3 (spec juntar-ajudas): uma por ajuda.
const { esperar, escapar, soDigitos, doisDigitos, semAcento } = require('../comum/ajudas.js')

test('esperar devolve uma promessa que termina depois do tempo', async () => {
  const antes = Date.now()
  await esperar(20)
  assert.ok(Date.now() - antes >= 15)
})

test('escapar: &, < e >; vazio para null/undefined (antes, sei.escapar dava "null")', () => {
  assert.equal(escapar('a < b & c > d'), 'a &lt; b &amp; c &gt; d')
  assert.equal(escapar('a"b\'c'), 'a&quot;b&#39;c')
  assert.equal(escapar(null), '')
  assert.equal(escapar(undefined), '')
  assert.equal(escapar(0), '0')
})

test('soDigitos: só os algarismos', () => {
  assert.equal(soDigitos('14.159.957/0006-02'), '14159957000602')
  assert.equal(soDigitos(null), '')
  assert.equal(soDigitos(3626), '3626')
})

test('doisDigitos: zero à esquerda', () => {
  assert.equal(doisDigitos(5), '05')
  assert.equal(doisDigitos(12), '12')
})

test('semAcento: só tira os acentos (maiúsculas e espaços ficam)', () => {
  assert.equal(semAcento('Ciência  Março'), 'Ciencia  Marco')
  assert.equal(semAcento('ORDEM BANCÁRIA'), 'ORDEM BANCARIA')
  assert.equal(semAcento('Nota_fiscal Solução'), 'Nota_fiscal Solucao')
  assert.equal(semAcento(null), '')
})

// v0.55.4: funções que estavam iguais em vários arquivos.
test('semZeros, tirarZeros, empenhoCurto, listaEmTexto, paragrafosDoHtml e temMarca', () => {
  const a = require('../comum/ajudas.js')
  assert.deepEqual(['005.971', '0', '', null, 'NF 063'].map(a.semZeros), ['5971', '0', '', '', '63'])
  assert.deepEqual(['001', 'U', '0'].map(a.tirarZeros), ['1', 'U', '0'], 'série com letra fica como está')
  assert.deepEqual(['2026NE000018', '2026 ne 18', 'nada', null].map(a.empenhoCurto), ['2026NE18', '2026NE18', '', ''])
  assert.deepEqual([[], ['A'], ['A', 'B'], ['A', 'B', 'C']].map(a.listaEmTexto), ['', 'A', 'A e B', 'A, B e C'])
  assert.deepEqual(a.paragrafosDoHtml('<p class="x">um</p><p>dois</p>').map(p => [p[1], p[2], p.index]), [[' class="x"', 'um', 0], ['', 'dois', 19]])
  assert.equal(a.temMarca('<style>/* extensao-ifto: x */</style>', 'extensao-ifto: x'), true)
  assert.equal(a.temMarca(null, 'extensao-ifto: x'), false)
})

test('limitarPosicao fica dentro da lista', () => {
  const a = require('../comum/ajudas.js')
  assert.equal(a.limitarPosicao(-1, 5), 0)
  assert.equal(a.limitarPosicao(9, 5), 4)
  assert.equal(a.limitarPosicao(2, 0), 0)
})

// v0.66.2: limite de tempo dos pedidos aos outros sites.
test('noLimite: devolve o resultado; passou do limite, erro com "demorou", mesmo quando o pedido ignora o sinal', async () => {
  const { noLimite, esperar } = require('../comum/ajudas.js')
  assert.equal(await noLimite('O site', async () => null, 1000), null, 'resultado vazio não é demora')
  await assert.rejects(noLimite('O site', () => esperar(300), 20), erro => erro.demorou === true && erro.message === 'O site não respondeu.')
  let abortou = false
  await assert.rejects(noLimite('O site', sinal => new Promise((resolve, reject) => sinal.addEventListener('abort', () => { abortou = true; reject(sinal.reason) })), 20), erro => erro.demorou === true)
  assert.equal(abortou, true, 'o sinal aborta o pedido')
  await assert.rejects(noLimite('O site', async () => { throw new Error('erro 500') }, 1000), erro => !erro.demorou && erro.message === 'erro 500')
})
