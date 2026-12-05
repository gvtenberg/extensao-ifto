// Confere se os nomes de botões e menus nos cartões pendentes (TESTES-PENDENTES.md) ainda existem no código.
// Lê todos os .js, .html e .json (menos as pastas de IGNORAR). Só olha o que vem depois de "clique em", "botão" ou ">" (exemplos, nomes de documentos e textos do SEI ficam de fora).
// Só avisa (não falha): confira a lista. Uso: npm run conferir-cartoes
const fs = require('fs')
const path = require('path')

// Procura em tudo, menos nestas pastas (documentos, testes, programas de terceiros, arquivos gerados).
const IGNORAR = new Set(['.git', '.github', 'node_modules', 'docs', 'testes', 'scripts', 'ferramentas-de-teste', 'web-ext-artifacts', 'bibliotecas', 'fontes', 'icones'])
function arquivos (caminho) {
  if (fs.statSync(caminho).isFile()) return [caminho]
  return fs.readdirSync(caminho).filter(nome => !IGNORAR.has(nome)).flatMap(nome => arquivos(path.join(caminho, nome)))
}
// Linhas de comentário não contam: o texto precisa estar no que a pessoa vê.
const codigo = arquivos('.').filter(f => /\.(js|html|json)$/.test(f))
  .map(f => fs.readFileSync(f, 'utf8').split('\n').filter(l => !/^\s*(\/\/|\*|<!--)/.test(l)).join('\n'))
  .join('\n').replace(/\\"/g, '"').toLowerCase()

const texto = fs.readFileSync('TESTES-PENDENTES.md', 'utf8')
const fim = texto.indexOf('## Testes que passaram')
const pendentes = fim < 0 ? texto : texto.slice(0, fim)
let total = 0
for (const bloco of pendentes.split(/^### /m).slice(1)) {
  const id = bloco.split(' ')[0]
  const faltam = [...new Set([...bloco.matchAll(/(?:clique em|clicar em|botão|botões|>|ou) ["“]([^"”\n…:]{4,60})["”]/gi)].map(m => m[1]))]
    .filter(nome => !codigo.includes(nome.replace(/[….]+$/, '').trim().toLowerCase()))
  if (faltam.length) { total++; console.log(id + ': ' + faltam.map(n => `"${n}"`).join(' · ')) }
}
console.log(total ? `\n${total} cartões citam nomes que não achei no código (confira se mudaram).` : 'Todos os nomes entre aspas dos cartões pendentes existem no código.')
