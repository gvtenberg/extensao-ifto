const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { apagarTestes, lerTestes, corpoDoCartao, resultadoDoCartao, numeroDoCartao } = require('../.github/scripts/testes-pendentes.js')

const exemplo = `# Testes pendentes

## Senha (v0.1.1)
> Instale antes.
### T08 – Senha na tela de entrada (v0.1.1)
F: abrir.
E: preencher.

## Perguntas
### P1 – Arquivo grande
?: Que dica mostrar?
`

test('lerTestes acha testes e perguntas, com a seção', () => {
  const itens = lerTestes(exemplo)
  assert.deepEqual(itens.map(i => [i.numero, i.titulo, i.secao]), [
    ['T08', 'Senha na tela de entrada (v0.1.1)', 'Senha (v0.1.1)'],
    ['P1', 'Arquivo grande', 'Perguntas']
  ])
})

test('corpoDoCartao põe os rótulos por extenso, o "antes" e as caixinhas (pergunta: só comentário)', () => {
  const [teste, pergunta] = lerTestes(exemplo)
  const corpo = corpoDoCartao(teste)
  assert.ok(corpo.includes('**O que fazer:** abrir.') && corpo.includes('**O que deve acontecer:** preencher.'))
  assert.ok(corpo.includes('> Instale antes.'))
  assert.ok(corpoDoCartao(pergunta).includes('**Pergunta:** Que dica mostrar?'))
  assert.ok(corpo.includes('- [ ] ✅ Passou') && corpo.includes('- [ ] ❌ Falhou'))
  assert.ok(corpo.endsWith('<!-- teste:T08 -->'))
  assert.ok(!corpoDoCartao(pergunta).includes('Passou'))
})

test('resultadoDoCartao lê a caixinha clicada', () => {
  const corpo = corpoDoCartao(lerTestes(exemplo)[0])
  assert.equal(resultadoDoCartao(corpo), 'não marcado')
  assert.equal(resultadoDoCartao(corpo.replace('- [ ] ✅', '- [x] ✅')), 'passou')
  assert.equal(resultadoDoCartao(corpo.replace('- [ ] ❌', '- [x] ❌')), 'falhou')
  assert.equal(numeroDoCartao({ body: corpo }), 'T08')
  assert.equal(numeroDoCartao({ title: 'T09 – Algo', body: '' }), 'T09')
})

test('o TESTES-PENDENTES.md real tem números únicos', () => {
  const texto = fs.readFileSync(path.join(__dirname, '..', 'TESTES-PENDENTES.md'), 'utf8')
  const numeros = lerTestes(texto).map(i => i.numero)
  assert.equal(new Set(numeros).size, numeros.length)
  assert.ok(numeros.length > 0)
})

test('apagarTestes tira o bloco e a seção que ficou vazia', () => {
  const depois = apagarTestes(exemplo, ['T08'])
  assert.deepEqual(lerTestes(depois).map(i => i.numero), ['P1'])
  assert.ok(!depois.includes('## Senha'))
  assert.ok(depois.includes('## Perguntas'))
})

test('apagarTestes mantém as seções que ainda têm testes (com e sem "antes")', () => {
  const texto = '## A\n> antes\n\n### T01 – um\nF: a.\n\n## B\n\n### T02 – dois\nF: b.\n\n### T03 – três\nF: c.\n'
  const depois = apagarTestes(texto, ['T03'])
  assert.ok(depois.includes('## A\n> antes'))
  assert.ok(depois.includes('## B'))
  assert.deepEqual(lerTestes(depois).map(i => i.numero), ['T01', 'T02'])
})

test('teste na seção "Testes que passaram" ganha o cartão com Passou marcado', () => {
  const [item] = lerTestes('## Testes que passaram\n\n### T09 – Feito\nF: a.\nE: b.\n')
  assert.equal(item.passou, true)
  assert.equal(resultadoDoCartao(corpoDoCartao(item)), 'passou')
  assert.equal(lerTestes(exemplo)[0].passou, false)
})

test('planoDosCartoes: número igual com outro título também ganha cartão; fecha só o teste que saiu', () => {
  const { planoDosCartoes } = require('../.github/scripts/testes-pendentes.js')
  const itens = [{ numero: 'T10', titulo: 'Teste do dono (v1)' }, { numero: 'T11', titulo: 'Teste do colega (v1)' }, { numero: 'T12', titulo: 'Novo (v1)' }]
  const cartoes = [
    { title: 'T10 – Teste do dono (v1)', state: 'open', body: '' },
    { title: 'T11 – Outro teste do dono (v1)', state: 'open', body: '' },
    { title: 'T09 – Saiu (v1)', state: 'open', body: '' }
  ]
  const { criar, fechar } = planoDosCartoes(itens, cartoes)
  assert.deepEqual(criar.map(c => [c.item.numero, c.numeroRepetido]), [['T11', true], ['T12', false]])
  assert.deepEqual(fechar.map(c => c.title), ['T11 – Outro teste do dono (v1)', 'T09 – Saiu (v1)'])
})
