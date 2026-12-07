// v0.53.1: cada teste do navegador usa o arquivo salvo que o seu cartão cita (spec testes-fracos-corrigir).
// 1) mapa-testes.json ("arquivos") é igual ao que os testes declaram em faltam(...);
// 2) todo processo do cartão (TESTES-PENDENTES.md) aparece no nome de um dos "arquivos" do teste, ou o teste
//    tem "outroArquivo" com o motivo; 3) (só com ferramentas-de-teste/) todo arquivo do mapa existe.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const raiz = path.join(__dirname, '..')
const mapa = require('./navegador/mapa-testes.json').testes
const cartoes = {}
let atual = null
for (const linha of fs.readFileSync(path.join(raiz, 'TESTES-PENDENTES.md'), 'utf8').split('\n')) {
  const t = /^### (T\d+)\b/.exec(linha)
  if (t) { atual = t[1]; cartoes[atual] = ''; continue }
  if (/^#{1,2} /.test(linha)) atual = null
  if (atual) cartoes[atual] += linha + '\n'
}

// v0.54.0: os testes das Ordens Bancárias listam os PDFs da pasta ferramentas-de-teste/; sem ela (GitHub Actions) a lista sai diferente.
test('mapa-testes.json: "arquivos" de cada teste é o que o teste declara (rode: node scripts/arquivos-dos-testes.js --gravar)', { skip: !fs.existsSync(path.join(raiz, 'ferramentas-de-teste')) && 'sem ferramentas-de-teste/' }, () => {
  const declarados = JSON.parse(execFileSync('node', [path.join(raiz, 'scripts', 'arquivos-dos-testes.js')], { encoding: 'utf8' }))
  const diferentes = Object.keys(declarados).filter(t => JSON.stringify((mapa[t] || {}).arquivos) !== JSON.stringify(declarados[t]))
  assert.deepEqual(diferentes, [], 'mapa desatualizado nestes testes')
})

test('o processo do cartão aparece nos arquivos do teste (ou o teste tem "outroArquivo" com o motivo)', () => {
  const erros = []
  for (const [numero, item] of Object.entries(mapa)) {
    if (!item.arquivos || !item.arquivos.length || cartoes[numero] === undefined) continue
    if (item.outroArquivo !== undefined) { if (!String(item.outroArquivo).trim()) erros.push(`${numero}: "outroArquivo" sem motivo`); continue }
    const processos = [...new Set(cartoes[numero].match(/23236\.\d{6}\/\d{4}-\d{2}/g) || [])]
    const faltando = processos.filter(p => !item.arquivos.some(a => a.includes(p.replace('/', '_')) || a.includes(p.replace('/', '.'))))
    if (faltando.length) erros.push(`${numero}: o cartão cita ${faltando.join(', ')}, que não está nos arquivos do teste`)
  }
  assert.deepEqual(erros, [])
})

test('todo arquivo do mapa existe em ferramentas-de-teste/', { skip: !fs.existsSync(path.join(raiz, 'ferramentas-de-teste')) && 'sem ferramentas-de-teste/' }, () => {
  const faltando = []
  for (const [numero, item] of Object.entries(mapa)) for (const a of item.arquivos || []) if (!fs.existsSync(path.join(raiz, 'ferramentas-de-teste', a))) faltando.push(`${numero}: ${a}`)
  assert.deepEqual(faltando, [])
})
