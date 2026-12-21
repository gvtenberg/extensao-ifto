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

test('planoDosCartoes: teste com outro F:/E: atualiza o cartão aberto não respondido e mantém o aviso; respondido fica', () => {
  const { planoDosCartoes, corpoDoCartao } = require('../.github/scripts/testes-pendentes.js')
  const velho = { numero: 'T20', titulo: 'Desfazer (v1)', secao: 'Editor', texto: 'F: clique.\nE: some.' }
  const novo = { ...velho, texto: 'F: (Mudou na v2.) clique duas vezes.\nE: some e volta.' }
  const aviso = '> ⚠️ Este número já foi usado.\n\n'
  const marcado = aviso + corpoDoCartao(velho)
  const respondido = corpoDoCartao({ ...velho, numero: 'T23', titulo: 'Respondido (v1)' }).replace('- [ ] ✅ Passou', '- [x] ✅ Passou')
  const cartoes = [
    { number: 1, title: 'T20 – Desfazer (v1)', state: 'open', body: marcado },
    { number: 2, title: 'T21 – Igual (v1)', state: 'open', body: corpoDoCartao({ ...velho, numero: 'T21', titulo: 'Igual (v1)' }) },
    { number: 3, title: 'T22 – Fechado (v1)', state: 'closed', body: corpoDoCartao({ ...velho, numero: 'T22', titulo: 'Fechado (v1)' }) },
    { number: 4, title: 'T23 – Respondido (v1)', state: 'open', body: respondido }
  ]
  const itens = [novo, { ...velho, numero: 'T21', titulo: 'Igual (v1)' }, { ...novo, numero: 'T22', titulo: 'Fechado (v1)' }, { ...novo, numero: 'T23', titulo: 'Respondido (v1)' }]
  const { criar, atualizar } = planoDosCartoes(itens, cartoes)
  assert.deepEqual(criar, [])
  assert.deepEqual(atualizar.map(a => a.cartao.number), [1])
  const corpo = atualizar[0].corpo
  assert.ok(corpo.startsWith(aviso), corpo)
  assert.match(corpo, /clique duas vezes/)
  assert.match(corpo, /- \[ \] ✅ Passou/)
  assert.doesNotMatch(corpo, /F: clique\./)
})

// v0.57.1 (code review): o corpo vindo do GitHub com CRLF ou espaços cortados não conta como texto novo; aviso sem a
// linha "Seção" não embaralha o cartão; mudar só a seção atualiza o cartão sem o comentário de passos novos.
test('corpoAtualizado: CRLF, espaços, aviso sem Seção e mudança só de seção', () => {
  const { corpoAtualizado, corpoDoCartao } = require('../.github/scripts/testes-pendentes.js')
  const item = { numero: 'T30', titulo: 'Passos (v1)', secao: 'Editor', texto: 'F: clique.\nE: some.' }
  const corpo = corpoDoCartao(item)
  assert.equal(corpoAtualizado(corpo.replace(/\n/g, '\r\n'), item), null)
  assert.equal(corpoAtualizado(corpo.replace(/\n\n/g, ' \n\n').trim(), item), null)
  assert.equal(corpoAtualizado('> ⚠️ Número repetido.\n\nTexto mexido à mão\n---\nresto', item), null)
  const outraSecao = corpoAtualizado(corpo, { ...item, secao: 'Listas' })
  assert.equal(outraSecao.comentar, false)
  assert.match(outraSecao.corpo, /\*\*Seção:\*\* Listas/)
  assert.equal(corpoAtualizado(corpo, { ...item, texto: 'F: clique duas vezes.\nE: some.' }).comentar, true)
})

// v0.55.0: o cartão do GitHub é ligado ao teste por número e título. Mudar o título de um número que já está no master
// cria um cartão novo com o mesmo número e deixa a Action "Cartões de teste" vermelha (T158 e T368 na v0.55.0).
// Para mudar o texto de um teste antigo, mexa só no F:/E: (ou ponha a mudança no começo do F:), nunca no título.
test('TESTES-PENDENTES.md: título de um número que já está no master não muda', t => {
  const { execFileSync } = require('node:child_process')
  let historico
  try {
    // Todos os títulos que cada número já teve no master (voltar a um título antigo é permitido: é o conserto).
    historico = execFileSync('git', ['log', 'origin/master', '-n', '400', '-p', '-G', '^### ', '--format=', '--', 'TESTES-PENDENTES.md'], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch { return t.skip('sem origin/master') }
  const jaTeve = new Map()
  // Os títulos de agora e os de antes (o log só mostra os que mudaram em algum commit).
  historico += '\n' + execFileSync('git', ['show', 'origin/master:TESTES-PENDENTES.md'], { encoding: 'utf8', maxBuffer: 1 << 28 }).replace(/^### /gm, '+### ')
  for (const linha of historico.split('\n')) {
    const achado = /^[-+ ]### ((?:T|P)\d+) – (.*)$/.exec(linha)
    if (achado) jaTeve.set(achado[1], (jaTeve.get(achado[1]) || new Set()).add(achado[2]))
  }
  const meu = lerTestes(fs.readFileSync(path.join(__dirname, '..', 'TESTES-PENDENTES.md'), 'utf8'))
  const mudados = meu.filter(i => jaTeve.has(i.numero) && !jaTeve.get(i.numero).has(i.titulo)).map(i => i.numero)
  assert.deepEqual(mudados, [], `${mudados.join(', ')}: título novo para um número que já está no master (cria cartão repetido). Volte o título e conte a mudança no F:`)
})
