// v0.58.0 (spec limpeza-codigo-repetido, etapa 9, D10): trecho repetido dentro de funções diferentes, que o teste de
// funções repetidas não vê: 5 linhas de código seguidas iguais em 2 arquivos, mesmo com outros nomes e espaços.
// As repetições antigas estão em blocos-repetidos-conhecidos.json ("a.js = b.js": linhas repetidas). A lista só pode
// diminuir: trecho novo vira uma ajuda comum; ao juntar um antigo, baixe o número dele (ou apague a linha).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { pedacos, arquivosDoCodigo, PALAVRAS } = require('../scripts/ler-codigo.js')
const conhecidos = require('./blocos-repetidos-conhecidos.json')

const LINHAS = 5 // com 6, a repetição de antes da limpeza quase não aparecia; com 4, entra o fecho padrão dos arquivos
const MINIMO = 40 // pedaços de código no trecho; menos que isso são linhas curtas, comuns a qualquer arquivo

// Linhas com código (sem comentário, vazias ou só com fechamento): [{ linha, pedacos }].
function linhasDeCodigo (codigo) {
  const linhas = new Map()
  let antes = ''
  for (const pedaco of pedacos(codigo)) {
    const variavel = pedaco.nome && !PALAVRAS.has(pedaco.t) && !/^\??\.$/.test(antes)
    linhas.set(pedaco.linha, [...(linhas.get(pedaco.linha) || []), { t: pedaco.t, variavel }])
    antes = pedaco.t
  }
  return [...linhas].map(([linha, itens]) => ({ linha, pedacos: itens })).filter(l => l.pedacos.some(p => !/^[()[\]{};,]$/.test(p.t)))
}
// O trecho com cada nome trocado por um número, na ordem em que aparece; '' se for pequeno demais.
function moldeDoTrecho (linhas) {
  const todos = linhas.flatMap(l => l.pedacos)
  if (todos.length < MINIMO) return ''
  const nomes = new Map()
  return todos.map(({ t, variavel }) => {
    if (!variavel) return t
    if (!nomes.has(t)) nomes.set(t, '#' + nomes.size)
    return nomes.get(t)
  }).join(' ')
}
// arquivos: [{ rel, codigo }] → { "a.js = b.js": { linhas: quantas, onde: ['a.js:10 = b.js:32', …] } }.
function blocosRepetidos (arquivos) {
  const porMolde = new Map()
  for (const { rel, codigo } of arquivos) {
    const linhas = linhasDeCodigo(codigo)
    for (let i = 0; i + LINHAS <= linhas.length; i++) {
      const trecho = linhas.slice(i, i + LINHAS)
      const chave = moldeDoTrecho(trecho)
      if (chave) porMolde.set(chave, [...(porMolde.get(chave) || []), { rel, linhas: trecho.map(l => l.linha) }])
    }
  }
  const pares = {}
  for (const lugares of porMolde.values()) {
    lugares.forEach((a, i) => lugares.slice(i + 1).forEach(b => {
      if (a.rel === b.rel) return
      const [x, y] = a.rel < b.rel ? [a, b] : [b, a]
      const par = pares[`${x.rel} = ${y.rel}`] ||= { repetidas: new Set(), onde: [] }
      if (!par.repetidas.has(x.linhas[0])) par.onde.push(`${x.rel}:${x.linhas[0]} = ${y.rel}:${y.linhas[0]}`)
      x.linhas.forEach(linha => par.repetidas.add(linha))
    }))
  }
  return Object.fromEntries(Object.entries(pares).sort(([a], [b]) => a.localeCompare(b)).map(([par, { repetidas, onde }]) => [par, { linhas: repetidas.size, onde }]))
}
// Compara com a lista antiga: { novos, sobrando } (textos).
function comparar (achados, lista) {
  const novos = Object.entries(achados).filter(([par, a]) => a.linhas > (lista[par] || 0)).map(([par, a]) => `${par}: ${a.linhas} linhas (antes ${lista[par] || 0}): ${a.onde.join('; ')}`)
  const sobrando = Object.entries(lista).filter(([par, linhas]) => linhas > ((achados[par] || {}).linhas || 0)).map(([par, linhas]) => `${par}: de ${linhas} para ${(achados[par] || {}).linhas || 0}`)
  return { novos, sobrando }
}

const TRECHO = `  const lidos = []
  for (const item of itens) {
    const resposta = await pedir(item.id, { tentar: 3 })
    if (!resposta || !resposta.ok) { falhas.push(item.nome); continue }
    lidos.push({ nome: item.nome, texto: resposta.texto.trim() })
  }
  if (falhas.length) avisar('Não consegui ler: ' + falhas.join(', '))
  return lidos`

test('blocos repetidos: acha o trecho com outros nomes, espaços e comentários dentro de outra função', () => {
  const outro = TRECHO.replace(/\bitem\b/g, 'nota').replace(/lidos/g, 'textos').replace('\n', '\n\n    // cópia\n')
  const a = { rel: 'sites/a.js', codigo: `async function ler (itens) {\n${TRECHO}\n}` }
  const b = { rel: 'sites/b.js', codigo: `async function outra (itens) {\n  comecar()\n${outro}\n}` }
  const achados = blocosRepetidos([a, b])
  assert.deepEqual(Object.keys(achados), ['sites/a.js = sites/b.js'])
  assert.equal(comparar(achados, {}).novos.length, 1)
  assert.deepEqual(comparar(achados, { 'sites/a.js = sites/b.js': achados['sites/a.js = sites/b.js'].linhas }), { novos: [], sobrando: [] })
  assert.equal(comparar({}, { 'sites/a.js = sites/b.js': 6 }).sobrando.length, 1)
  // Mesma forma, mas outra propriedade ou outro texto: não é o mesmo passo.
  assert.deepEqual(blocosRepetidos([a, { ...b, codigo: b.codigo.replace('.trim()', '.toUpperCase()').replace('tentar: 3', 'tentar: 9') }]), {})
})

test('blocos repetidos: nenhum novo no código (crie ou use uma ajuda comum; antigos em blocos-repetidos-conhecidos.json)', () => {
  const { novos, sobrando } = comparar(blocosRepetidos(arquivosDoCodigo()), conhecidos)
  assert.deepEqual(novos, [], 'trecho repetido: ponha num lugar só')
  assert.deepEqual(sobrando, [], 'repetição que diminuiu: baixe o número em testes/blocos-repetidos-conhecidos.json')
})

module.exports = { blocosRepetidos }
