// v0.44.0 (spec quadro-unico-e-cores): lista as cores escritas no código que não estão na lista única
// (comum/quadro.js, CORES). Uso: npm run conferir-cores  (só mostra)  ·  node scripts/conferir-cores.js --rigoroso (falha).
// Linha com "conferir-cores: ignorar" fica de fora (cores que a extensão escreve dentro dos documentos do SEI, não nas janelas).
const fs = require('fs')
const path = require('path')
const { CORES } = require('../comum/quadro.js')

const RAIZ = path.join(__dirname, '..')
const PASTAS = ['comum', 'sites', 'fundo', 'janela', 'configuracoes']
const DEFINICOES = new Set(['comum/quadro.js', 'comum/estilo.css'])

const completa = cor => {
  const hex = cor.slice(1).toUpperCase()
  return '#' + (hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex)
}
const permitidas = new Set(Object.values(CORES).map(completa))

function arquivos (pasta) {
  const lista = []
  for (const item of fs.readdirSync(pasta, { withFileTypes: true })) {
    const caminho = path.join(pasta, item.name)
    if (item.isDirectory()) lista.push(...arquivos(caminho))
    else if (/\.(js|css|html)$/.test(item.name)) lista.push(caminho)
  }
  return lista
}

function conferir () {
  const achados = []
  for (const pasta of PASTAS) {
    for (const arquivo of arquivos(path.join(RAIZ, pasta))) {
      const relativo = path.relative(RAIZ, arquivo).split(path.sep).join('/')
      if (DEFINICOES.has(relativo)) continue
      fs.readFileSync(arquivo, 'utf8').split('\n').forEach((linha, i) => {
        if (linha.includes('conferir-cores: ignorar')) return
        for (const { 0: cor, index: ondeEsta } of linha.matchAll(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-zA-Z_-])/g)) {
          // "#abc" dentro de seletores (ids) também casa; só conta o que parece cor (antes: ":" "(" "," espaço ou aspas).
          // Dentro de comentário "//" (ex.: número de pedido "#355"): não é cor.
          const comentario = linha.search(/(^|[^:])\/\//)
          if (comentario >= 0 && comentario < ondeEsta) continue
          const antes = ondeEsta ? linha[ondeEsta - 1] : ''
          if (antes && !/[:(,'"`\s]/.test(antes)) continue
          if (!permitidas.has(completa(cor))) achados.push(`${relativo}:${i + 1}  ${cor}`)
        }
      })
    }
  }
  return achados
}

if (require.main === module) {
  const achados = conferir()
  const rigoroso = process.argv.includes('--rigoroso')
  if (!achados.length) console.log('Cores: todas na lista única (comum/quadro.js).')
  else {
    console.log(`Cores fora da lista única (comum/quadro.js): ${achados.length}`)
    for (const achado of achados) console.log('  ' + achado)
  }
  if (rigoroso && achados.length) process.exit(1)
}

module.exports = { conferir }
