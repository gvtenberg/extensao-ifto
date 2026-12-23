// v0.58.0 (spec limpeza-codigo-repetido, etapa 9): lê o código da extensão em pedaços e funções. Usado pelos testes de
// repetição (funcoes-repetidas, blocos-repetidos) e pela revisão de reaproveitamento (revisar-reuso.js).
const fs = require('node:fs')
const path = require('node:path')

const RAIZ = path.join(__dirname, '..')
const PASTAS = ['comum', 'sites', 'fundo', 'configuracoes', 'janela']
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

function arquivosDoCodigo () {
  const andar = pasta => fs.readdirSync(path.join(RAIZ, pasta), { withFileTypes: true }).flatMap(item => item.isDirectory() ? andar(pasta + '/' + item.name) : item.name.endsWith('.js') ? [pasta + '/' + item.name] : [])
  return PASTAS.flatMap(andar).map(rel => ({ rel, codigo: fs.readFileSync(path.join(RAIZ, rel), 'utf8') }))
}

module.exports = { pedacos, funcoes, molde, arquivosDoCodigo, PALAVRAS, PASTAS }
