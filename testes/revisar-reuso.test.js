// v0.58.0 (spec limpeza-codigo-repetido, etapa 9): revisão de reaproveitamento da rodada (scripts/revisar-reuso.js).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { revisar, marcaDoDiff } = require('../scripts/revisar-reuso.js')

const LER = `async function lerSaldo (id) {
  const resposta = await fetch('/saldo/' + id, { credentials: 'include' })
  if (!resposta.ok) throw new Error('sem resposta: ' + resposta.status)
  const dados = await resposta.json()
  return dados.saldo
}`

test('revisar-reuso: mostra só as funções novas ou mudadas, com as parecidas no código e no nome', () => {
  const antes = [{ rel: 'comum/a.js', codigo: LER }, { rel: 'comum/b.js', codigo: 'const nomeDaEmpresa = nota => nota.empresa.trim()' }]
  assert.deepEqual(revisar(antes, antes), [])
  const copia = LER.replace('lerSaldo', 'pegarValor').replace(/resposta\b/g, 'r').replace("return dados.saldo", "log('lido')\n  return dados.saldo")
  const agora = [...antes, { rel: 'sites/c.js', codigo: copia + '\nconst acharNomeEmpresa = lista => lista.find(Boolean)' }]
  const lista = revisar(antes, agora)
  assert.deepEqual(lista.map(f => f.nome), ['pegarValor', 'acharNomeEmpresa'])
  assert.deepEqual(lista[0].parecidas.map(p => p.nome), ['lerSaldo'])
  assert.deepEqual(lista[1].mesmoNome.map(p => p.nome), ['nomeDaEmpresa'])
})

test('revisar-reuso: a marca muda com o código, não com a posição das linhas; sem código, não há o que revisar', () => {
  const diff = (linha, texto) => `diff --git a/x.js b/x.js\nindex 1..2\n@@ -${linha} +${linha} @@\n+${texto}`
  assert.equal(marcaDoDiff(diff(1, 'a()')), marcaDoDiff(diff(90, 'a()')))
  assert.notEqual(marcaDoDiff(diff(1, 'a()')), marcaDoDiff(diff(1, 'b()')))
  assert.equal(marcaDoDiff(''), '')
})

test('publicar-tudo: para antes dos testes e do envio sem a revisão de reaproveitamento', () => {
  const texto = fs.readFileSync(path.join(__dirname, '../scripts/publicar-tudo.js'), 'utf8')
  const revisao = texto.indexOf('if (!revisada()) parar(')
  assert.ok(revisao > texto.indexOf("juntar('origin/master'") && revisao < texto.indexOf("comSaida('npm', 'test')") && revisao < texto.indexOf("git('push'"))
})
