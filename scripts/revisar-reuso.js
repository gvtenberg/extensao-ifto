#!/usr/bin/env node
// Revisão de reaproveitamento da rodada (spec limpeza-codigo-repetido, etapa 9, D10): lista cada função nova ou mudada
// desde o master e as que já existem com o código parecido ou com o nome parecido. Só mostra; não muda nada.
// Uso:
//   npm run revisar-reuso              (a lista, para ler e juntar o que for repetido)
//   npm run revisar-reuso -- --desde HEAD~1   (só o que mudou depois desse commit: no fim de cada etapa)
//   npm run revisar-reuso -- --feita   (depois de ler: anota que o código desta rodada foi revisado)
// O publicar-tudo para se o código da rodada não foi revisado, ou se mudou depois da revisão.
const { execFileSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const fs = require('node:fs')
const { funcoes, molde, arquivosDoCodigo, PASTAS } = require('./ler-codigo.js')

const PARECIDO = 0.6 // parte em comum do código
const MINIMO = 25 // pedaços de código; menor que isso é parecido com tudo
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] })

// Marca do código mudado na rodada: só as linhas que entraram e saíram, para documentos e a junção do master não contarem.
function marcaDoDiff (diff) {
  const linhas = diff.split('\n').filter(linha => /^[+-]/.test(linha))
  return linhas.length ? createHash('sha256').update(linhas.join('\n')).digest('hex') : ''
}
const marcaDaRodada = () => marcaDoDiff(git('diff', '-U0', '--no-color', '--no-ext-diff', 'origin/master...HEAD', '--', ...PASTAS))
// Fica na pasta .git deste computador, fora do repositório.
const arquivoDaRevisao = () => git('rev-parse', '--git-path', 'reuso-revisado').trim()
function revisada () {
  const marca = marcaDaRodada()
  if (!marca) return true // rodada sem mudança de código
  try { return fs.readFileSync(arquivoDaRevisao(), 'utf8').trim() === marca } catch { return false }
}

const trechos = pronto => new Set(pronto.slice(2).map((_, i) => pronto.slice(i, i + 3).join(' ')))
function semelhanca (a, b) {
  let comuns = 0
  for (const trecho of a) if (b.has(trecho)) comuns++
  return comuns / (a.size + b.size - comuns)
}
// "lerSaldoDoEmpenho" → ler, saldo, empenho.
const palavrasDoNome = nome => new Set(nome.split(/(?=[A-Z])|_/).map(p => p.toLowerCase()).filter(p => p.length > 2))
const lerFuncoes = arquivos => arquivos.flatMap(({ rel, codigo }) => funcoes(codigo).map(f => {
  const pronto = molde(f)
  return { rel, nome: f.nome, linha: f.linha, pronto, texto: pronto.join(' '), trechos: trechos(pronto), palavras: palavrasDoNome(f.nome) }
}))

// antes e agora: [{ rel, codigo }]. Devolve [{ rel, nome, linha, parecidas, mesmoNome }] das funções novas ou mudadas.
function revisar (antes, agora) {
  const velhas = new Set(lerFuncoes(antes).map(f => f.texto))
  const todas = lerFuncoes(agora)
  return todas.filter(f => !velhas.has(f.texto)).map(f => {
    const outras = todas.filter(o => o !== f && !(o.rel === f.rel && o.nome === f.nome))
    const parecidas = f.pronto.length < MINIMO ? [] : outras.filter(o => o.pronto.length >= MINIMO).map(o => ({ ...o, parte: semelhanca(f.trechos, o.trechos) })).filter(o => o.parte >= PARECIDO).sort((a, b) => b.parte - a.parte)
    const mesmoNome = outras.filter(o => !parecidas.some(p => p.rel === o.rel && p.nome === o.nome) && [...f.palavras].filter(p => o.palavras.has(p)).length >= 2)
    return { rel: f.rel, nome: f.nome, linha: f.linha, parecidas, mesmoNome }
  })
}

// O código como era no commit "desde" (sem ele, no ponto em que a rodada saiu do master).
function codigoDeAntes (desde) {
  const base = git('merge-base', desde || 'origin/master', 'HEAD').trim()
  const mudados = git('diff', '--name-only', '--diff-filter=MDR', '--no-renames', base, 'HEAD', '--', ...PASTAS).split('\n').filter(a => a.endsWith('.js'))
  const novos = git('diff', '--name-only', '--diff-filter=A', '--no-renames', base, 'HEAD', '--', ...PASTAS).split('\n')
  const outros = arquivosDoCodigo().filter(a => !mudados.includes(a.rel) && !novos.includes(a.rel))
  return [...outros, ...mudados.map(rel => ({ rel, codigo: git('show', `${base}:${rel}`) }))]
}

function principal () {
  if (git('status', '--porcelain', '--', ...PASTAS).trim()) { console.error('Há código sem commit: faça o commit antes da revisão.'); process.exit(1) }
  if (process.argv.includes('--feita')) {
    fs.writeFileSync(arquivoDaRevisao(), marcaDaRodada() + '\n')
    console.log('Anotado: o código desta rodada foi revisado.')
    return
  }
  const posicao = process.argv.indexOf('--desde')
  const desde = posicao > 0 ? process.argv[posicao + 1] : ''
  if (posicao > 0 && !desde) { console.error('Diga o commit: npm run revisar-reuso -- --desde HEAD~1'); process.exit(1) }
  const lista = revisar(codigoDeAntes(desde), arquivosDoCodigo())
  const onde = f => `${f.rel}:${f.linha} ${f.nome}`
  for (const f of lista) {
    if (!f.parecidas.length && !f.mesmoNome.length) continue
    console.log(onde(f))
    for (const p of f.parecidas.slice(0, 5)) console.log(`  código ${Math.round(p.parte * 100)}% igual: ${onde(p)}`)
    if (f.mesmoNome.length) console.log(`  nome parecido: ${f.mesmoNome.slice(0, 5).map(onde).join(' | ')}${f.mesmoNome.length > 5 ? ` e mais ${f.mesmoNome.length - 5}` : ''}`)
  }
  const sem = lista.filter(f => !f.parecidas.length && !f.mesmoNome.length)
  if (sem.length) console.log(`\nSem nada parecido: ${sem.map(f => f.nome).join(', ')}`)
  console.log(`\n${lista.length} funções novas ou mudadas. Junte o que for repetido${desde ? '.' : '; depois: npm run revisar-reuso -- --feita'}`)
}

module.exports = { revisar, revisada, marcaDoDiff }
if (require.main === module) principal()
