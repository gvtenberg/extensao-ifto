// Confere os arquivos .md do projeto (regra do AGENTS.md, "Documentation"): tamanho (~1.500 palavras) e o índice
// "**Sections**" na linha 3 quando há mais de uma seção "##". Uso: npm run conferir-md  (só lista; não muda nada).
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const LIMITE = 1500
// TESTES-PENDENTES.md é a fonte dos cartões do GitHub (formato próprio); os de specs/feitas e historico são arquivo morto.
const ISENTOS = /^(TESTES-PENDENTES\.md|docs\/historico\/|docs\/specs\/feitas\/|\.github\/)/
const arquivos = execFileSync('git', ['ls-files', '*.md'], { encoding: 'utf8' }).split('\n').filter(a => a && !a.startsWith('ferramentas-de-teste/') && fs.existsSync(a))
let problemas = 0
for (const arquivo of arquivos) {
  if (ISENTOS.test(arquivo)) continue
  const texto = fs.readFileSync(arquivo, 'utf8')
  const palavras = texto.split(/\s+/).filter(Boolean).length
  const secoes = (texto.match(/^## /gm) || []).length
  const linha3 = texto.split('\n')[2] || ''
  const avisos = []
  if (palavras > LIMITE * 1.2) avisos.push(`${palavras} palavras (limite ~${LIMITE}): dividir`)
  if (secoes > 1 && !/\*\*Sections\*\*|\*\*Seções\*\*|^## Sumário/.test(linha3) && !/^## Sumário/m.test(texto)) avisos.push(`${secoes} seções sem índice "**Sections**" na linha 3`)
  if (avisos.length) { problemas++; console.log(`${arquivo}: ${avisos.join('; ')}`) }
}
console.log(problemas ? `\n${problemas} arquivo(s) para organizar.` : 'Todos os .md estão organizados.')
