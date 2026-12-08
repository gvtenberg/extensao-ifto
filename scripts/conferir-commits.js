// v0.54.6: confere o número de versão no começo da mensagem dos commits (regra em docs/versao-e-git.md, "Commit prefix").
// O prefixo "vX.Y.Z:" é a versão do manifest.json NAQUELE commit, nunca o nome da branch nem o do commit anterior.
// Manifest ainda igual ao do master (nada mudou na extensão): sem prefixo ("docs: …", "test: …").
// Uso: node scripts/conferir-commits.js            (todos os commits de origin/master..HEAD)
//      node scripts/conferir-commits.js <arquivo>  (mensagem do commit que vai ser feito; usado pelo hook commit-msg)
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const versaoDe = texto => (/"version"\s*:\s*"(\d+\.\d+\.\d+)"/.exec(texto) || [])[1] || ''
const maior = (a, b) => { const x = a.split('.').map(Number); const y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false }

// Devolve '' se a mensagem está certa, ou o motivo.
function problema (assunto, versaoDoCommit, versaoDoMaster) {
  if (/^(Merge|Revert) /.test(assunto)) return ''
  const prefixo = (/^v(\d+\.\d+\.\d+): /.exec(assunto) || [])[1] || ''
  const mudou = versaoDoMaster && versaoDoCommit && maior(versaoDoCommit, versaoDoMaster)
  if (mudou && prefixo !== versaoDoCommit) return `o manifest.json está em ${versaoDoCommit}, então a mensagem começa com "v${versaoDoCommit}: " (está: "${assunto.slice(0, 40)}")`
  if (!mudou && prefixo) return `o manifest.json (${versaoDoCommit || '?'}) não passa do master (${versaoDoMaster || '?'}): sem "v${prefixo}: " na mensagem (use "docs: …", "test: …")`
  return ''
}

function main () {
  let master = ''
  try { master = versaoDe(git('show', 'origin/master:manifest.json')) } catch (erro) { console.log('conferir-commits: não li origin/master (rode git fetch origin); não conferi.'); return 0 }
  const arquivo = process.argv[2]
  if (arquivo) {
    const assunto = fs.readFileSync(arquivo, 'utf8').split('\n').find(linha => linha.trim() && !linha.startsWith('#')) || ''
    let atual = ''
    try { atual = versaoDe(git('show', ':manifest.json')) } catch (erro) { return 0 }
    const motivo = problema(assunto, atual, master)
    if (motivo) { console.error('Mensagem do commit recusada: ' + motivo + '. Regra: docs/versao-e-git.md, "Commit prefix".'); return 1 }
    return 0
  }
  const erros = []
  for (const linha of git('log', '--no-merges', '--format=%h %s', 'origin/master..HEAD').split('\n').filter(Boolean)) {
    const [curto, ...resto] = linha.split(' ')
    let versao = ''
    try { versao = versaoDe(git('show', `${curto}:manifest.json`)) } catch (erro) { /* sem manifest nesse commit */ }
    const motivo = problema(resto.join(' '), versao, master)
    if (motivo) erros.push(`${curto}: ${motivo}`)
  }
  if (erros.length) { console.error(erros.join('\n')); console.error(`\n${erros.length} commit(s) com prefixo de versão errado.`); return 1 }
  console.log('Prefixos de versão dos commits conferem com o manifest.json.')
  return 0
}
process.exitCode = main()
