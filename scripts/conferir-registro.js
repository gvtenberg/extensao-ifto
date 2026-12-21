// v0.49.0 (spec mensagens-console, etapa 5, R8): todo arquivo de sites/ e fundo/ escreve ao menos uma linha
// "Extensão IFTO: …" no console (comum/registro.js, logFundo ou console.* dos arquivos que rodam dentro da página).
// Imprime os arquivos sem linha e sai com erro. Uso: node scripts/conferir-registro.js
const fs = require('fs')
const path = require('path')

const RAIZ = path.join(__dirname, '..')
const PASTAS = ['sites', 'fundo']
// Arquivos pequenos sem o que registrar (nenhum por enquanto).
const EXCECOES = new Set([])
// Marca de que há ao menos uma linha: o ajudante, o ajudante do fundo, a linha escrita direto no console ou, v0.57.2,
// noEditor (comum/ajudas.js), que escreve a linha de cada falha do editor, e rodarNaPagina (sites/portal-nfe/pagina.js), que escreve as das páginas da conferência da nota.
const TEM_LINHA = /registro\.criar\(|\blogFundo\b|Extensão IFTO:|\bnoEditor\(|\brodarNaPagina\(/

function arquivos (pasta) {
  return fs.readdirSync(pasta, { withFileTypes: true }).flatMap(item => {
    const caminho = path.join(pasta, item.name)
    if (item.isDirectory()) return arquivos(caminho)
    return item.name.endsWith('.js') ? [caminho] : []
  })
}

function semLinha (raiz = RAIZ) {
  return PASTAS.flatMap(pasta => arquivos(path.join(raiz, pasta)))
    .map(caminho => path.relative(raiz, caminho))
    .filter(relativo => !EXCECOES.has(relativo) && !TEM_LINHA.test(fs.readFileSync(path.join(raiz, relativo), 'utf8')))
}

module.exports = { semLinha, TEM_LINHA }

if (require.main === module) {
  const faltam = semLinha()
  if (faltam.length) {
    console.log('Arquivos sem nenhuma linha "Extensão IFTO: …" no console (use ExtensaoIFTO.registro.criar):\n' + faltam.join('\n'))
    process.exit(1)
  }
  console.log('Todo arquivo de sites/ e fundo/ escreve ao menos uma linha no console.')
}
