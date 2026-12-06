// v0.43.3 (spec limpar-api-comum): nomes do "const api = { … }" de cada comum/*.js que nenhum outro arquivo usa.
// "Usado" = aparece como palavra inteira em outro .js ou .html da extensão ou de testes/ (lado seguro: uma variável
// local com o mesmo nome também conta). Imprime "arquivo: nome" e sai com erro. Uso: node scripts/conferir-api.js
const fs = require('fs')
const path = require('path')

const RAIZ = path.join(__dirname, '..')
const IGNORAR = new Set(['.git', '.github', 'node_modules', 'web-ext-artifacts', 'ferramentas-de-teste', 'bibliotecas', 'docs', 'scripts'])
function arquivos (pasta) {
  return fs.readdirSync(pasta, { withFileTypes: true }).flatMap(item => {
    if (IGNORAR.has(item.name)) return []
    const caminho = path.join(pasta, item.name)
    if (item.isDirectory()) return arquivos(caminho)
    return /\.(js|html)$/.test(item.name) ? [caminho] : []
  })
}

// Nomes da lista "const api = { … }" (com ou sem ": valor").
function nomesDaApi (texto) {
  const achado = texto.match(/const api = \{([\s\S]*?)\n?\s*\}\n/)
  if (!achado) return []
  return achado[1].split(',').map(parte => parte.split(':')[0].trim()).filter(nome => /^\w+$/.test(nome))
}

const todos = arquivos(RAIZ).map(caminho => ({ caminho, texto: fs.readFileSync(caminho, 'utf8') }))
const sobram = []
for (const { caminho, texto } of todos.filter(a => path.dirname(a.caminho) === path.join(RAIZ, 'comum'))) {
  for (const nome of nomesDaApi(texto)) {
    const palavra = new RegExp('\\b' + nome + '\\b')
    if (!todos.some(outro => outro.caminho !== caminho && palavra.test(outro.texto))) sobram.push(`${path.relative(RAIZ, caminho)}: ${nome}`)
  }
}
if (sobram.length) {
  console.log('Nomes da "api" que nenhum outro arquivo usa (tire da api; apague o código se nem o arquivo usa):\n' + sobram.join('\n'))
  process.exit(1)
}
console.log('Todos os nomes das "api" de comum/ são usados.')
