// v0.55.3: função repetida é barrada aqui, não pela memória de quem programa.
// 1) Corpo igual: duas funções com o mesmo código, mesmo com outro nome e outras variáveis.
// 2) Nome de ajuda comum: função com o nome de uma que comum/ já oferece (api) ou que é do fundo.
// As repetições antigas estão em funcoes-repetidas-conhecidas.json: a lista só pode diminuir. Função nova nunca entra
// nela: use a que existe. Ao tirar uma antiga, apague a linha dela.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { funcoes, molde, arquivosDoCodigo } = require('../scripts/ler-codigo.js')

const MINIMO = 12 // pedaços de código; menor que isso (ex.: "x => x.id") não conta como repetição

// arquivos: [{ rel, codigo }]. Devolve as repetições como textos iguais de uma rodada para outra (sem número de linha).
function repetidas (arquivos) {
  const todas = arquivos.flatMap(({ rel, codigo }) => funcoes(codigo).map(f => ({ ...f, rel })))
  const porMolde = new Map()
  for (const f of todas) {
    const m = molde(f)
    if (m.length < MINIMO) continue
    const chave = m.join(' ')
    porMolde.set(chave, [...(porMolde.get(chave) || []), f])
  }
  const achadas = []
  for (const grupo of porMolde.values()) if (grupo.length > 1) achadas.push('corpo igual: ' + grupo.map(f => `${f.rel} ${f.nome}`).sort().join(' = '))
  // Nomes oferecidos: os da "const api = { … }" de comum/ e as funções do começo da linha em fundo/.
  const oferecidos = new Map()
  for (const { rel, codigo } of arquivos) {
    const nomes = rel.startsWith('comum/') ? [...codigo.matchAll(/const api = \{([^}]*)\}/g)].flatMap(a => a[1].split(',').map(n => n.trim())).filter(n => /^\w+$/.test(n)) : rel.startsWith('fundo/') ? [...codigo.matchAll(/^(?:async )?function (\w+)/gm)].map(a => a[1]) : []
    for (const nome of nomes) if (codigo.includes('function ' + nome) || codigo.includes(`const ${nome} =`)) oferecidos.set(nome, [...(oferecidos.get(nome) || []), rel])
  }
  for (const f of todas) {
    const donos = (oferecidos.get(f.nome) || []).filter(rel => rel !== f.rel)
    // Função que só repassa para a ajuda comum (chama "….nome(") não é repetição.
    const repassa = f.dentro.some((d, i) => d.t === f.nome && /^\??\.$/.test((f.dentro[i - 1] || {}).t))
    if (donos.length && !repassa) achadas.push(`nome de ajuda comum: ${f.rel} ${f.nome} (já existe em ${donos.sort().join(', ')})`)
  }
  return [...new Set(achadas)].sort()
}

module.exports = { repetidas }

test('funções repetidas: o verificador acha cópia com outro nome e outras variáveis, e o nome de uma ajuda comum', () => {
  const ajudas = { rel: 'comum/ajudas.js', codigo: 'const esperar = ms => new Promise(resolve => setTimeout(resolve, ms))\nconst api = { esperar }' }
  assert.deepEqual(repetidas([ajudas, { rel: 'fundo/a.js', codigo: '// cópia\nconst pausa = (tempo) =>\n  new Promise(pronto => setTimeout(pronto, tempo))\nconst outra = 1' }]), ['corpo igual: comum/ajudas.js esperar = fundo/a.js pausa'])
  assert.deepEqual(repetidas([ajudas, { rel: 'sites/b.js', codigo: 'async function esperar (n) { while (n--) await passo(n) }' }]), ['nome de ajuda comum: sites/b.js esperar (já existe em comum/ajudas.js)'])
  assert.deepEqual(repetidas([ajudas, { rel: 'sites/c.js', codigo: 'const esperar = ms => ajudas.esperar(ms)\nconst texto = `a ${b.map(c => `{${c}`)} d`; const r = /["`/]/.test(texto)' }]), [])
})

test('funções repetidas: nenhuma nova no código (use a que já existe; lista antiga em funcoes-repetidas-conhecidas.json)', () => {
  const conhecidas = JSON.parse(fs.readFileSync(path.join(__dirname, 'funcoes-repetidas-conhecidas.json'), 'utf8'))
  const agora = repetidas(arquivosDoCodigo())
  assert.deepEqual(agora.filter(item => !conhecidas.includes(item)), [], 'função repetida: use a que já existe')
  assert.deepEqual(conhecidas.filter(item => !agora.includes(item)), [], 'repetição que não existe mais: apague a linha de testes/funcoes-repetidas-conhecidas.json')
})
