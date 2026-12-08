#!/usr/bin/env node
// Spec testes-no-navegador, etapa 2: junta os testes manuais (cartões do GitHub abertos e fechados +
// TESTES-PENDENTES.md) e diz, para cada um, se já tem teste automático (testes/navegador/ cita o número),
// se fica manual ou ainda não foi programado (testes/navegador/mapa-testes.json) ou se falta automatizar.
// Só lê o GitHub (gh issue list). Uso:
//   node scripts/inventario-testes.js            totais por situação e por etapa
//   node scripts/inventario-testes.js lista [situação|etapa]   uma linha por teste: número, situação, etapa, título
//   node scripts/inventario-testes.js lista fraco   os testes marcados "fraco" no mapa (confere menos que o cartão)
//   node scripts/inventario-testes.js md         reescreve as tabelas de docs/testes-automaticos.md
//   node scripts/inventario-testes.js texto T12 T30 …   o que fazer (F) e o que deve acontecer (E) de cada teste
'use strict'
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const raiz = path.join(__dirname, '..')
const [modo = 'totais', filtro] = process.argv.slice(2)

function cartoes (campos = 'title,state') {
  try {
    const json = execFileSync('gh', ['issue', 'list', '--state', 'all', '--label', 'teste', '--limit', '2000', '--json', campos], { cwd: raiz, encoding: 'utf8', timeout: 30000 })
    return JSON.parse(json)
  } catch (e) { console.error('Não consegui ler os cartões do GitHub (gh): ' + e.message.split('\n')[0]); return [] }
}

function testes () {
  const lista = new Map()
  for (const c of cartoes()) {
    const m = c.title.match(/^([TP]\d+)\s*[–-]\s*(.*)$/)
    if (m) lista.set(m[1], { n: m[1], titulo: m[2], cartao: c.state === 'OPEN' ? 'aberto' : 'fechado' })
  }
  let secao = ''
  for (const linha of fs.readFileSync(path.join(raiz, 'TESTES-PENDENTES.md'), 'utf8').split('\n')) {
    if (linha.startsWith('## ')) secao = linha.slice(3).trim()
    const m = linha.match(/^### ([TP]\d+)\s*[–-]\s*(.*)$/)
    if (!m) continue
    const t = lista.get(m[1]) || { n: m[1], titulo: m[2], cartao: 'sem cartão' }
    t.secao = secao
    lista.set(m[1], t)
  }
  return [...lista.values()].sort((a, b) => a.n[0].localeCompare(b.n[0]) || Number(a.n.slice(1)) - Number(b.n.slice(1)))
}

// Números citados nos testes automáticos: "T123" no nome de um test() de testes/navegador/.
function automatizados () {
  const pasta = path.join(raiz, 'testes', 'navegador')
  const nums = new Map()
  for (const f of fs.readdirSync(pasta).filter(f => f.endsWith('.navegador.js'))) {
    for (const m of fs.readFileSync(path.join(pasta, f), 'utf8').matchAll(/\btest\(\s*'([^']*)'/g)) {
      for (const n of m[1].match(/\bT\d+\b/g) || []) nums.set(n, f)
    }
  }
  return nums
}

// Texto de cada teste pedido: do TESTES-PENDENTES.md ou, se já saiu de lá, do cartão (uma leitura só do GitHub).
if (modo === 'texto') {
  const pedidos = process.argv.slice(3)
  const linhas = fs.readFileSync(path.join(raiz, 'TESTES-PENDENTES.md'), 'utf8').split('\n')
  const faltam = []
  for (const n of pedidos) {
    const i = linhas.findIndex(l => new RegExp(`^### ${n}\\s*[–-]`).test(l))
    if (i < 0) { faltam.push(n); continue }
    let fim = i + 1
    while (fim < linhas.length && !/^#/.test(linhas[fim])) fim++
    console.log(linhas.slice(i, fim).filter(l => l.trim()).join('\n'))
  }
  if (faltam.length) {
    for (const c of cartoes('title,body')) {
      const n = (c.title.match(/^([TP]\d+)/) || [])[1]
      if (!faltam.includes(n)) continue
      const campo = r => ((c.body || '').match(r) || [])[1] || ''
      console.log('### ' + c.title + ' [cartão]\nF: ' + campo(/\*\*O que fazer:\*\*\s*([^\n]*)/) + '\nE: ' + campo(/\*\*O que deve acontecer:\*\*\s*([^\n]*)/))
    }
  }
  process.exit(0)
}

const mapa = JSON.parse(fs.readFileSync(path.join(raiz, 'testes', 'navegador', 'mapa-testes.json'), 'utf8'))
const feitos = automatizados()
const todos = testes().map(t => {
  const m = mapa.testes[t.n] || {}
  const situacao = feitos.has(t.n) ? 'automático' : (m.situacao || 'a automatizar')
  return { ...t, situacao, fraco: m.fraco || '', etapa: m.etapa || '', motivo: m.motivo || (feitos.get(t.n) || '') }
})

const contar = (lista, chave) => lista.reduce((o, t) => { o[t[chave] || '-'] = (o[t[chave] || '-'] || 0) + 1; return o }, {})
if (modo === 'lista') {
  for (const t of todos.filter(t => !filtro || (filtro === 'fraco' ? t.fraco : t.situacao === filtro) || String(t.etapa) === filtro)) console.log([t.n, t.situacao, t.etapa, t.cartao, t.titulo + (t.motivo ? ' — ' + t.motivo : '') + (t.fraco ? ' [FRACO: ' + t.fraco + ']' : '')].join('\t'))
} else if (modo === 'md') {
  const arq = path.join(raiz, 'docs', 'testes-automaticos.md')
  const texto = fs.readFileSync(arq, 'utf8')
  const linhas = Object.entries(contar(todos, 'situacao')).map(([s, n]) => `| ${s} | ${n} |`).join('\n')
  const manuais = todos.filter(t => t.situacao === 'manual').map(t => `${t.n} (${t.motivo})`).join(' · ')
  const novo = `<!-- inventario -->\n| Situation | Tests |\n|---|---|\n${linhas}\n\nManual only: ${manuais || 'none'}.\n<!-- /inventario -->`
  fs.writeFileSync(arq, texto.replace(/<!-- inventario -->[\s\S]*<!-- \/inventario -->/, novo))
  console.log('docs/testes-automaticos.md atualizado.')
} else {
  console.log('Testes: ' + todos.length)
  console.log('Por situação: ' + JSON.stringify(contar(todos, 'situacao')))
  console.log('Fracos (automático que confere menos que o cartão): ' + todos.filter(t => t.fraco).length + '  (lista fraco)')
  console.log('A automatizar por etapa: ' + JSON.stringify(contar(todos.filter(t => t.situacao === 'a automatizar'), 'etapa')))
}
