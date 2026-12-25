const { test } = require('node:test')
const assert = require('node:assert/strict')
const d = require('../comum/documento-html.js')
const { limparNome } = require('../comum/ajudas.js')
const { bytesWindows1252 } = require('../comum/documentos-pagamento.js')

const PAGINA = '<!DOCTYPE html><html><head><meta http-equiv="Content-Type" content="text/html; charset=windows-1252"><style>p{color:red}</style>' +
  '<script type="text/javascript">var a = "<p>";</script><link rel="stylesheet" href="x/comentario-standalone.css"><script src="c.js"></script></head>' +
  '<body class="infra-doc"><p onclick="alert(\'Fulano\')">Texto</p><a href="http://www.planalto.gov.br/lei">lei</a></body></html>'
const link = (id, texto, extra = '') => `<a class="ancora_sei" id="lnkSei${id}" href="https://sei.ifto.edu.br/sei/controlador.php?acao=protocolo_visualizar&amp;id_protocolo=${id}&amp;id_procedimento_atual=10&amp;infra_hash=abc"${extra}>${texto}</a>`

test('tira os scripts e o estilo dos comentários; mantém texto, estilos, onclick e links de fora', () => {
  const limpo = d.semScripts(PAGINA)
  assert.ok(!/<script/i.test(limpo) && !/comentario-standalone/.test(limpo))
  for (const fica of ['<style>p{color:red}</style>', "onclick=\"alert('Fulano')\"", 'http://www.planalto.gov.br/lei', 'charset=windows-1252']) assert.ok(limpo.includes(fica), fica)
  assert.match(d.semScripts('<meta charset="utf-8"><p>a</p><script/>'), /charset="windows-1252"><p>a<\/p>$/)
  assert.throws(() => d.semScripts('<p><script>sem fim'), /Não consegui limpar/)
})

test('links: documento conhecido vira "Acesso Direto" sem o código de segurança; o processo, só o número dele; desconhecido fica em texto', () => {
  const de = id => ({ 20: '10', 10: '10' })[id] || ''
  const r = d.ligarLinks(link(20, '3000001', ' target="_blank"') + link(10, '23236.000001/2026-11') + link(30, '<b>3000003</b>'), de)
  assert.ok(r.html.includes('href="https://sei.ifto.edu.br/sei/controlador.php?acao=procedimento_trabalhar&amp;id_procedimento=10&amp;id_documento=20" target="_blank">3000001</a>'), r.html)
  assert.ok(r.html.includes('href="https://sei.ifto.edu.br/sei/controlador.php?acao=procedimento_trabalhar&amp;id_procedimento=10">23236'), r.html)
  assert.ok(r.html.endsWith('<b>3000003</b>') && !r.html.includes('infra_hash'), r.html)
  assert.deepEqual([r.ligados, r.soTexto], [2, 1])
  assert.deepEqual(d.protocolosLigados(link(20, 'a') + link(20, 'b') + link(30, 'c')), ['20', '30'])
})

test('página de documento, página de entrada e editor', () => {
  assert.equal(d.ehPaginaDeDocumento(PAGINA), true)
  assert.equal(d.ehPaginaDeDocumento('<body class="infra-doc ck-content">'), true)
  for (const outra of ['<body onload="inicializar();">', '<body><div class="infra-doc"></div></body>', '']) assert.equal(d.ehPaginaDeDocumento(outra), false, outra)
  assert.equal(d.sessaoTerminou('<input type="password" id="pwdSenha">', ''), true)
  assert.equal(d.sessaoTerminou('', 'https://sei.ifto.edu.br/sip/login.php?x=1'), true)
  assert.equal(d.sessaoTerminou(PAGINA, 'https://sei.ifto.edu.br/sei/controlador.php'), false)
})

test('nome do arquivo: o da árvore; caracteres não aceitos viram um hífen, sem sobrar nas pontas', () => {
  assert.equal(d.nomeDoHtml('Despacho 2632142'), 'Despacho 2632142.html')
  assert.equal(d.nomeDoHtml('Contrato 29/2023 (3412517)'), 'Contrato 29-2023 (3412517).html')
  assert.equal(d.nomeDoHtml(' ?Ofício: "a|b" <x>?. '), 'Ofício- -a-b- -x.html')
  assert.equal(d.nomeDoHtml('//\u0001'), 'documento.html')
  // A pasta da consulta de habilitação continua como antes: o caractere some.
  assert.equal(limparNome('A/B: C. '), 'AB C')
})

test('bytes windows-1252: acentos num byte, o resto em "&#n;"', () => {
  assert.deepEqual([...bytesWindows1252('á€–✓')], [0xE1, 0x80, 0x96, ...'&#10003;'].map(x => typeof x === 'number' ? x : x.charCodeAt(0)))
})
