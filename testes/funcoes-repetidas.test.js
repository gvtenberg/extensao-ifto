// v0.55.3: função repetida é barrada aqui, não pela memória de quem programa.
// 1) Corpo igual: duas funções com o mesmo código, mesmo com outro nome e outras variáveis.
// 2) Nome de ajuda comum: função com o nome de uma que comum/ já oferece (api) ou que é do fundo.
// As repetições antigas estão em funcoes-repetidas-conhecidas.json: a lista só pode diminuir. Função nova nunca entra
// nela: use a que existe. Ao tirar uma antiga, apague a linha dela.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const RAIZ = path.join(__dirname, '..')
const MINIMO = 12 // pedaços de código; menor que isso (ex.: "x => x.id") não conta como repetição
const PALAVRAS = new Set('async await break case catch class const continue default delete do else false finally for function if in instanceof let new null of return switch this throw true try typeof undefined var void while yield'.split(' '))

// Quebra o código em pedaços (sem comentários): { t: texto, linha, nome? }.
function pedacos (codigo) {
  const lista = []
  let i = 0
  let linha = 1
  const por = (t, extra = {}) => { lista.push({ t, linha, ...extra }); linha += t.split('\n').length - 1; i += t.length }
  const cabeRegex = () => { const a = lista[lista.length - 1]; return !a || (a.nome ? /^(return|typeof|case|in|of|await|else)$/.test(a.t) : !/^([)\]}]|\d.*|["'`][\s\S]*|\/.+)$/.test(a.t)) }
  while (i < codigo.length) {
    const resto = codigo.slice(i, i + 2)
    if (/\s/.test(codigo[i])) { if (codigo[i] === '\n') linha++; i++; continue }
    if (resto === '//') { while (i < codigo.length && codigo[i] !== '\n') i++; continue }
    if (resto === '/*') { const fim = codigo.indexOf('*/', i) + 2; linha += codigo.slice(i, fim).split('\n').length - 1; i = fim; continue }
    if (codigo[i] === '`') { por(codigo.slice(i, fimDoModelo(codigo, i))); continue }
    const padrao = /["']/.test(codigo[i]) ? /(["'])(?:\\[\s\S]|(?!\1)[^\\\n])*\1/y : codigo[i] === '/' && cabeRegex() ? /\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\/\w*/y : /[A-Za-z_$À-ÿ][\w$À-ÿ]*|\d[\w.]*|=>|\.\.\.|\?\.|[=!]==?|&&|\|\||\?\?|[<>]=|[+\-*/%]=|\+\+|--|[\s\S]/y
    padrao.lastIndex = i
    const achado = padrao.exec(codigo)
    const t = achado ? achado[0] : codigo[i]
    por(t, { nome: /^[A-Za-z_$À-ÿ]/.test(t) })
  }
  return lista
}
// Fim de um texto entre crases, com ${…} e crases dentro.
function fimDoModelo (codigo, inicio) {
  let i = inicio + 1
  while (i < codigo.length && codigo[i] !== '`') {
    if (codigo[i] === '\\') { i += 2; continue }
    if (codigo[i] !== '$' || codigo[i + 1] !== '{') { i++; continue }
    let abertas = 1
    i += 2
    while (i < codigo.length && abertas) {
      if (codigo[i] === '`') { i = fimDoModelo(codigo, i); continue }
      if (codigo[i] === '{') abertas++
      if (codigo[i] === '}') abertas--
      i++
    }
  }
  return i + 1
}

const ABRE = { '(': ')', '[': ']', '{': '}' }
function fechaEm (p, i) {
  let abertas = 0
  for (; i < p.length; i++) {
    if (ABRE[p[i].t]) abertas++
    else if (/^[)\]}]$/.test(p[i].t) && --abertas === 0) return i
  }
  return p.length - 1
}
// Fim do corpo de "=> expressão": vírgula, ponto e vírgula, fechamento ou linha nova que não continua a conta.
function fimDaExpressao (p, i) {
  for (let j = i; j < p.length; j++) {
    if (j > i && p[j].linha > p[j - 1].linha && !/^(\.|\?\.?|:|&&|\|\||\?\?|[+\-*/])$/.test(p[j].t) && !/^(=>|[=,:?+\-*/]|&&|\|\||\?\?)$/.test(p[j - 1].t)) return j - 1
    if (/^[,;)\]}]$/.test(p[j].t)) return j - 1
    if (ABRE[p[j].t]) j = fechaEm(p, j)
  }
  return p.length - 1
}
// Funções com nome: "function nome (…) {…}" e "const nome = (…) => …".
function funcoes (codigo) {
  const p = pedacos(codigo)
  const achadas = []
  p.forEach((pedaco, i) => {
    let nome, parametros
    if (pedaco.t === 'function' && p[i + 1] && p[i + 1].nome && p[i + 2].t === '(') { nome = p[i + 1].t; parametros = i + 2 }
    else if (pedaco.t === 'const' && p[i + 2] && p[i + 1].nome && p[i + 2].t === '=') { nome = p[i + 1].t; parametros = p[i + 3].t === 'async' ? i + 4 : i + 3 }
    else return
    const fimParametros = p[parametros].t === '(' ? fechaEm(p, parametros) : parametros
    const seta = p[fimParametros + 1] && p[fimParametros + 1].t === '=>'
    if (pedaco.t === 'const' && !seta) return
    const corpo = fimParametros + (seta ? 2 : 1)
    const fim = p[corpo].t === '{' ? fechaEm(p, corpo) : fimDaExpressao(p, corpo)
    achadas.push({ nome, linha: pedaco.linha, dentro: p.slice(parametros, fim + 1) })
  })
  return achadas
}
// Código com as variáveis próprias trocadas por números: cópia com outros nomes fica igual.
function molde ({ dentro }) {
  const proprias = new Map()
  const anotar = t => { if (!PALAVRAS.has(t) && !proprias.has(t)) proprias.set(t, '#' + proprias.size) }
  dentro.forEach((pedaco, i) => {
    if (pedaco.t === '=>') {
      if (dentro[i - 1].nome) anotar(dentro[i - 1].t)
      else { let j = i - 1; for (let n = 0; j >= 0; j--) { if (dentro[j].t === ')') n++; if (dentro[j].t === '(' && --n === 0) break } for (const d of dentro.slice(j, i)) if (d.nome) anotar(d.t) }
    }
    if (/^(const|let|var)$/.test(pedaco.t)) {
      const fim = ABRE[dentro[i + 1].t] ? fechaEm(dentro, i + 1) : i + 1
      for (const d of dentro.slice(i + 1, fim + 1)) if (d.nome) anotar(d.t)
    }
  })
  if (dentro[0].t === '(') for (const d of dentro.slice(0, fechaEm(dentro, 0))) if (d.nome) anotar(d.t)
  if (dentro[0].nome) anotar(dentro[0].t)
  const pronto = dentro.map((pedaco, i) => pedaco.nome && !/^\??\.$/.test((dentro[i - 1] || {}).t) && proprias.has(pedaco.t) ? proprias.get(pedaco.t) : pedaco.t)
  // "(x) => …" e "x => …" são iguais.
  if (pronto[0] === '(' && pronto[2] === ')') pronto.splice(0, 3, pronto[1])
  return pronto
}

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

function arquivosDoCodigo () {
  const andar = pasta => fs.readdirSync(path.join(RAIZ, pasta), { withFileTypes: true }).flatMap(item => item.isDirectory() ? andar(pasta + '/' + item.name) : item.name.endsWith('.js') ? [pasta + '/' + item.name] : [])
  return ['comum', 'sites', 'fundo', 'configuracoes', 'janela'].flatMap(andar).map(rel => ({ rel, codigo: fs.readFileSync(path.join(RAIZ, rel), 'utf8') }))
}
module.exports = { repetidas, arquivosDoCodigo }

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
