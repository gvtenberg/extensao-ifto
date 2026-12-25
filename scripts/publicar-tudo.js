#!/usr/bin/env node
// Publica tudo de uma vez, com um comando: junta as branches docs/* locais na branch atual, atualiza com o master,
// roda os testes, envia e abre UM pull request (ou atualiza o que já está aberto). Só roda quando o usuário pede.
// Uso:
//   npm run publicar-tudo                          (título = o último commit que não é de merge)
//   npm run publicar-tudo -- --titulo "v0.56.0: ..."
//   npm run publicar-tudo -- --sem-enviar          (prepara e confere, mas não envia nada ao GitHub)
// Na master (sem rodada aberta), cria a branch docs/publicar e leva só os documentos.
// Não faz merge do pull request: isso só quando o usuário disser.
const { execFileSync } = require('child_process')
const fs = require('fs')
const { revisada } = require('./revisar-reuso.js')

const argumentos = process.argv.slice(2)
const semEnviar = argumentos.includes('--sem-enviar')
const posicaoDoTitulo = argumentos.indexOf('--titulo')
const tituloPedido = posicaoDoTitulo >= 0 ? argumentos[posicaoDoTitulo + 1] : ''

const rodar = (comando, ...args) => execFileSync(comando, args, { encoding: 'utf8' }).trim()
const git = (...args) => rodar('git', ...args)
const lista = texto => texto.split('\n').map(linha => linha.trim()).filter(Boolean)
const parar = mensagem => { console.error('\nParei: ' + mensagem); process.exit(1) }
const comSaida = (...comando) => { try { execFileSync(comando[0], comando.slice(1), { stdio: 'inherit' }) } catch { return false } return true }

if (git('status', '--porcelain', '--untracked-files=no')) parar('há alterações sem commit. Faça o commit (ou me peça) e rode de novo.')
git('fetch', '-q', '--prune', 'origin')

let atual = git('rev-parse', '--abbrev-ref', 'HEAD')
if (atual === 'master') {
  // Sem rodada aberta: só documentos, numa branch própria (nunca se commita na master).
  atual = 'docs/publicar'
  git('switch', '-c', atual, 'origin/master')
  console.log('Estava na master: criei a branch ' + atual + ' a partir de origin/master.')
}

const jaDentro = ramo => { try { git('merge-base', '--is-ancestor', ramo, 'HEAD'); return true } catch { return false } }
// Commit que o master já tem com outro número (squash) não conta: `git cherry` compara o conteúdo ("+" = ainda não está no master).
const aFrente = ramo => lista(git('cherry', 'origin/master', ramo)).filter(linha => linha.startsWith('+')).length
const docs = lista(git('branch', '--list', 'docs/*', '--format=%(refname:short)')).filter(ramo => ramo !== atual && aFrente(ramo) > 0 && !jaDentro(ramo))
console.log(docs.length ? 'Branches de documentos a juntar: ' + docs.join(', ') : 'Nenhuma branch docs/* com novidade para juntar.')

const juntar = (ramo, texto) => {
  try { git('merge', '--no-edit', ramo) } catch (erro) {
    try { git('merge', '--abort') } catch { /* nada a desfazer */ }
    parar(`conflito ao juntar ${texto}. Nada foi enviado e a branch ficou como estava. Resolva à mão ou me peça.`)
  }
}
for (const ramo of docs) juntar(ramo, ramo)
juntar('origin/master', 'o master')

// v0.58.0: alguém leu a lista de funções novas parecidas com as que já existem (scripts/revisar-reuso.js).
if (!revisada()) parar('falta a revisão de reaproveitamento do código desta rodada. Rode npm run revisar-reuso, junte o que for repetido e anote com npm run revisar-reuso -- --feita. Nada foi enviado.')

// Testes antes de enviar: se falhar, nada vai para o GitHub.
if (!comSaida('npm', 'test')) parar('os testes falharam. Nada foi enviado.')
if (!comSaida('npm', 'run', 'conferir-md', '--', '--mudados=origin/master')) parar('há .md mudado com problema novo de tamanho ou índice. Nada foi enviado.')

if (semEnviar) {
  console.log('\nPronto para enviar (--sem-enviar: nada foi enviado). Branch: ' + atual)
  process.exit(0)
}

git('push', '-u', 'origin', atual)
const aberto = JSON.parse(rodar('gh', 'pr', 'list', '--head', atual, '--state', 'open', '--json', 'number,url'))
if (aberto.length) {
  console.log('\nO pull request já estava aberto e foi atualizado: ' + aberto[0].url)
} else {
  const commits = lista(git('log', '--no-merges', '--reverse', '--format=%s', 'origin/master..HEAD'))
  const titulo = tituloPedido || commits[commits.length - 1] || 'Atualização'
  const versao = texto => (/"version":\s*"([^"]+)"/.exec(texto) || [])[1]
  const nova = versao(fs.readFileSync('manifest.json', 'utf8'))
  const publica = nova !== versao(git('show', 'origin/master:manifest.json'))
  const corpo = [
    '## O que muda', ...commits.map(item => '- ' + item), '',
    '## Como testar', '`npm run rodar-sei` e os cartões novos em `TESTES-PENDENTES.md`.', '',
    '## Publicação', publica ? `O merge muda a versão para ${nova}: a Mozilla assina e a extensão atualiza para todos.` : 'Só documentos: o merge não publica nova versão.', '',
    '🤖 Generated with [Claude Code](https://claude.com/claude-code)'
  ].join('\n')
  console.log('\n' + rodar('gh', 'pr', 'create', '--base', 'master', '--head', atual, '--title', titulo, '--body', corpo))
}
if (docs.length) console.log(`\nDepois do merge, apague as branches já juntadas: git branch -D ${docs.join(' ')}`)
