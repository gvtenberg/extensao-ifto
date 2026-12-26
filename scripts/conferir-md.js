#!/usr/bin/env node
// Confere os arquivos .md pelo modo como são lidos (regra em regras/organizacao-projeto.md, "Size and index"):
//   lido sempre inteiro (AGENTS.md, CLAUDE.md e --inteiros): até ~1.500 palavras
//   com seções "##": índice "**Sections**" (ou "**Seções**") na linha 3 com todas elas; cada seção até ~600 palavras
//   longo (mais de ~800 palavras) e sem seções: criar seções e índice
//   só pesquisado (--pesquisados: histórico, testes): sem limite
//   citação de outro .md (`arquivo.md` ou `arquivo.md`, "Título"): o arquivo e o texto entre aspas precisam existir
// Uso: node conferir-md.js <pasta-do-projeto> [--inteiros=a,b] [--pesquisados=a,b] [--limite=1500] [--limite-secao=600] [--so-avisar]
//   --de-fora=a.md,b.md: citados que ficam fora do projeto; ~/, nomes com <> ou * e abreviações como `-tecnico.md` já ficam de fora
//   as listas são começos de caminho; .github/ já fica de fora; --ignorar vale como --pesquisados
//   --mudados[=branch]: só os .md mudados desde a branch principal; sai com 1 só com problema novo (fim de etapa e antes do pull request)
// Só lê. Avisa acima de 20% a mais. Sai com 1 se houver arquivo para organizar (com --so-avisar, sai com 0).
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const argumentos = process.argv.slice(2)
const opcao = nome => (argumentos.find(a => a.startsWith(`--${nome}=`)) || '').slice(nome.length + 3)
const projeto = argumentos.find(a => !a.startsWith('--'))
if (!projeto || !fs.existsSync(projeto)) { console.log('Uso: node conferir-md.js <pasta-do-projeto> [--inteiros=a,b] [--pesquisados=a,b] [--limite=1500] [--limite-secao=600] [--so-avisar] [--mudados] [--de-fora=a.md]'); process.exit(1) }
const lista = nome => opcao(nome).split(',').filter(Boolean)
const limite = Number(opcao('limite')) || 1500
const limiteSecao = Number(opcao('limite-secao')) || 600
const SEM_SECOES = 800
const inteiros = lista('inteiros')
const pesquisados = ['.github/', ...lista('pesquisados'), ...lista('ignorar')]
const comeca = (arquivo, caminhos) => caminhos.some(c => arquivo.startsWith(c))
const lidoInteiro = arquivo => /(^|\/)(AGENTS|CLAUDE)\.md$/.test(arquivo) || comeca(arquivo, inteiros)
const contar = texto => texto.split(/\s+/).filter(Boolean).length
// "Goal (what for)" no título e "Goal" no índice são a mesma seção.
const semParenteses = titulo => titulo.replace(/\s*\(.*/, '').trim().toLowerCase()

// Seções "##" fora de blocos de código: [{ titulo, palavras }].
function lerSecoes (texto) {
  const semCodigo = texto.replace(/^```.*\n[\s\S]*?^```/gm, bloco => bloco.replace(/^#/gm, '.'))
  return semCodigo.split(/^## /m).slice(1).map(parte => ({ titulo: parte.split('\n')[0].trim(), palavras: contar(parte) }))
}

// Com git, respeita o .gitignore; sem git, anda pela pasta.
function listar () {
  try {
    return execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: projeto, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\0')
  } catch {
    const andar = pasta => fs.readdirSync(path.join(projeto, pasta), { withFileTypes: true }).flatMap(item => {
      const rel = path.posix.join(pasta, item.name)
      if (!item.isDirectory()) return [rel]
      return ['.git', 'node_modules'].includes(item.name) ? [] : andar(rel)
    })
    return andar('.')
  }
}

const arquivos = listar().filter(a => a.endsWith('.md') && (lidoInteiro(a) || !comeca(a, pesquisados)) && fs.existsSync(path.join(projeto, a)))
// Citações que não levam a nada. "onde" lê uma versão do projeto: { nomes: [caminhos], ler: caminho → texto }.
const deFora = lista('de-fora')
const nomeSemSubir = citado => path.posix.normalize(citado).replace(/^(\.\.\/)+/, '')
const plano = texto => texto.replace(/[`*]/g, '').replace(/\s+/g, ' ').toLowerCase()
function citacoesQuebradas (arquivo, texto, onde) {
  const quebradas = []
  for (const [, citado, titulo] of texto.matchAll(/`([^`\s]+\.md)`(?:,? \(?"([^"\n]{3,80})")?/g)) {
    if (/^[~@-]|[<>*{}…]|NNN|^https?:|^\.md$/.test(citado) || deFora.includes(path.posix.basename(citado))) continue
    const perto = path.posix.join(path.posix.dirname(arquivo), citado)
    // `../outro-projeto/…`: a primeira pasta depois dos ../ não existe aqui, é outro repositório.
    const pastaCitada = nomeSemSubir(citado).split('/')[0]
    if (citado.startsWith('../') && nomeSemSubir(citado).includes('/') && !onde.nomes.some(n => n.split('/').slice(0, -1).includes(pastaCitada))) continue
    const nome = nomeSemSubir(citado)
    // Vizinho primeiro; depois, qualquer arquivo cujo caminho termine como o citado (o nome curto pode servir a mais de um).
    const alvos = onde.nomes.includes(perto) ? [perto] : onde.nomes.filter(n => n === nome || n.endsWith('/' + nome))
    if (!alvos.length) {
      const mudou = onde.nomes.find(n => path.posix.basename(n) === path.posix.basename(nome))
      quebradas.push({ tipo: 'cita ' + citado, texto: `cita ${citado}, que não existe` + (mudou ? ` (está em ${mudou})` : '') })
    } else if (titulo && !alvos.some(n => plano(onde.ler(n)).includes(plano(titulo)))) quebradas.push({ tipo: `cita ${citado} ${titulo}`, texto: `cita "${titulo}" de ${citado}, que não tem esse texto` })
  }
  return quebradas.filter((q, i) => quebradas.findIndex(o => o.tipo === q.tipo) === i)
}
const lidos = new Map()
const agoraNoProjeto = {
  nomes: listar().filter(a => a.endsWith('.md') && fs.existsSync(path.join(projeto, a))),
  ler: a => { if (!lidos.has(a)) lidos.set(a, fs.readFileSync(path.join(projeto, a), 'utf8')); return lidos.get(a) }
}

// Avisos de um arquivo: [{ tipo, texto }]; o tipo não leva números, para comparar com a versão anterior.
function avisosDe (arquivo, texto) {
  const palavras = contar(texto)
  const secoes = lerSecoes(texto)
  const linha3 = texto.split('\n')[2] || ''
  const temIndice = /\*\*(Sections|Seções)\*\*/.test(linha3)
  const temSumario = secoes.some(s => s.titulo.startsWith('Sumário'))
  const avisos = []
  const avisar = (tipo, texto) => avisos.push({ tipo, texto })
  if (secoes.length > 1 && !temIndice && !temSumario) avisar('sem índice', `${secoes.length} seções sem índice na linha 3`)
  const fora = temIndice ? secoes.filter(s => !linha3.toLowerCase().includes(semParenteses(s.titulo))) : []
  for (const s of fora) avisar('fora ' + semParenteses(s.titulo), `fora do índice: ${s.titulo}`)
  if (lidoInteiro(arquivo)) {
    if (palavras > limite * 1.2) avisar('inteiro', `${palavras} palavras, lido sempre inteiro (limite ~${limite}): passar detalhes para outro arquivo`)
  } else if (secoes.length > 1) {
    for (const s of secoes.filter(s => s.palavras > limiteSecao * 1.2)) avisar('seção ' + semParenteses(s.titulo), `seção "${s.titulo}" com ${s.palavras} palavras (limite ~${limiteSecao}): dividir a seção`)
  } else if (palavras > SEM_SECOES * 1.2) avisar('sem seções', `${palavras} palavras sem seções: criar seções e índice`)
  return avisos
}
const mostrar = (arquivo, avisos) => console.log(`${arquivo}: ${avisos.map(a => a.texto).join('; ')}`)

// --mudados: só os .md mudados desde a branch principal (com os ainda sem commit); falha só com problema que não havia lá.
if (argumentos.some(a => /^--mudados(=|$)/.test(a))) {
  const git = (...args) => { try { return execFileSync('git', args, { cwd: projeto, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }) } catch { return null } }
  const pedida = opcao('mudados')
  const principal = (pedida ? [pedida] : ['origin/HEAD', 'origin/main', 'origin/master', 'main', 'master']).find(r => git('rev-parse', '--verify', '-q', r))
  const base = principal && (git('merge-base', 'HEAD', principal) || '').trim()
  if (!base) { console.log('Não encontrei a branch principal para comparar. Use --mudados=<branch>.'); process.exit(1) }
  const nomes = texto => (texto || '').split('\0').filter(Boolean)
  const mudados = new Set([...nomes(git('diff', '--name-only', '--relative', '-z', base)), ...nomes(git('ls-files', '-z', '--others', '--exclude-standard'))])
  const conferidos = arquivos.filter(a => mudados.has(a))
  let novos = 0
  for (const arquivo of conferidos) {
    const antes = git('show', `${base}:./${arquivo}`)
    const havia = new Set(antes === null ? [] : avisosDe(arquivo, antes).map(a => a.tipo))
    const avisos = avisosDe(arquivo, fs.readFileSync(path.join(projeto, arquivo), 'utf8'))
    const doAntes = avisos.filter(a => havia.has(a.tipo))
    const agora = avisos.filter(a => !havia.has(a.tipo))
    // Título mudado num arquivo quebra a citação de outro que não mudou: por isso as citações são vistas em todos, abaixo.
    if (doAntes.length) mostrar('(já era assim) ' + arquivo, doAntes)
    if (agora.length) { novos++; mostrar(arquivo, agora) }
  }
  const naBase = {
    nomes: nomes(git('ls-tree', '-r', '-z', '--name-only', base)).filter(a => a.endsWith('.md')),
    ler: a => git('show', `${base}:./${a}`) || ''
  }
  for (const arquivo of arquivos) {
    const quebradas = citacoesQuebradas(arquivo, agoraNoProjeto.ler(arquivo), agoraNoProjeto)
    if (!quebradas.length) continue
    const havia = new Set(naBase.nomes.includes(arquivo) ? citacoesQuebradas(arquivo, naBase.ler(arquivo), naBase).map(q => q.tipo) : [])
    const agora = quebradas.filter(q => !havia.has(q.tipo))
    if (agora.length) { novos++; mostrar(arquivo, agora) }
  }
  console.log(novos ? `\n${novos} arquivo(s) com problema novo: corrigir agora.` : `${conferidos.length} arquivo(s) .md mudados, sem problema novo.`)
  process.exit(novos ? 1 : 0)
}

let problemas = 0
for (const arquivo of arquivos) {
  const texto = agoraNoProjeto.ler(arquivo)
  const avisos = [...avisosDe(arquivo, texto), ...citacoesQuebradas(arquivo, texto, agoraNoProjeto)]
  if (avisos.length) { problemas++; mostrar(arquivo, avisos) }
}
console.log(problemas ? `\n${problemas} arquivo(s) para organizar.` : `${arquivos.length} arquivo(s) .md organizados.`)
process.exit(problemas && !argumentos.includes('--so-avisar') ? 1 : 0)
