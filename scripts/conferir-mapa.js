// Lista os arquivos de código (comum/, fundo/, sites/, janela/, configuracoes/, scripts/) que NÃO aparecem em
// docs/arquitetura/*.md (o mapa de arquivos), e os nomes do mapa que não existem mais. Só lê. Uso: npm run conferir-mapa
const fs = require('node:fs')
const path = require('node:path')
const PASTAS = ['comum', 'fundo', 'sites', 'janela', 'configuracoes', 'scripts']
const EXT = /\.(js|html|css)$/
function listar (pasta) {
  return fs.readdirSync(pasta, { withFileTypes: true }).flatMap(e => e.isDirectory() ? listar(path.join(pasta, e.name)) : EXT.test(e.name) ? [path.join(pasta, e.name)] : [])
}
const mapa = fs.readdirSync('docs/arquitetura').filter(a => a.endsWith('.md')).map(a => fs.readFileSync(path.join('docs/arquitetura', a), 'utf8')).join('\n')
const arquivos = PASTAS.filter(p => fs.existsSync(p)).flatMap(listar)
// janela/ e configuracoes/ são pastas pequenas: basta a pasta estar no mapa.
const pastaCitada = a => ['janela', 'configuracoes'].includes(path.dirname(a)) && mapa.includes(path.dirname(a) + '/')
const sem = arquivos.filter(a => !pastaCitada(a) && !mapa.includes(a) && !mapa.includes('`' + path.basename(a) + '`') && !mapa.includes(path.basename(a)))
console.log(sem.length ? 'Fora do mapa (docs/arquitetura/):\n' + sem.map(a => '  ' + a).join('\n') : 'Todos os arquivos de código estão no mapa.')
const citados = [...mapa.matchAll(/`((?:comum|fundo|sites|janela|configuracoes|scripts)\/[\w./-]+\.(?:js|html|css))`/g)].map(m => m[1])
const mortos = [...new Set(citados)].filter(a => !fs.existsSync(a))
if (mortos.length) console.log('\nCitados no mapa mas que não existem:\n' + mortos.map(a => '  ' + a).join('\n'))
