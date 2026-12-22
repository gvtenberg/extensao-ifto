// v0.43.3 (spec conferir-listas-carregamento): cada script que usa um arquivo de comum/ (ExtensaoIFTO.<nome>) precisa
// dele carregado antes, na mesma lista (manifest.json, importScripts do fundo, executeScript/injetar do fundo e as
// páginas da extensão). Sem isso, a página quebra só para quem usa a extensão.
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')

const RAIZ = path.join(__dirname, '..')
const ler = rel => fs.readFileSync(path.join(RAIZ, rel), 'utf8')
const limpar = rel => rel.replace(/^\.?\.?\//, '')

// Nome → arquivo de comum/ que o cria.
function nomesDeComum () {
  const nomes = {}
  for (const arquivo of fs.readdirSync(path.join(RAIZ, 'comum')).filter(n => n.endsWith('.js'))) {
    const texto = ler('comum/' + arquivo)
    for (const m of texto.matchAll(/ExtensaoIFTO\s*=\s*Object\.assign\([^,]*,\s*\{\s*(\w+)\s*:/g)) nomes[m[1]] = 'comum/' + arquivo
    for (const m of texto.matchAll(/ExtensaoIFTO\.(\w+)\s*=[^=]/g)) nomes[m[1]] = 'comum/' + arquivo
  }
  return nomes
}

// Nomes que um script usa: ExtensaoIFTO.<nome> e const { a, b } = ….ExtensaoIFTO.
function usados (rel) {
  const texto = ler(rel).replace(/^\s*\/\/.*$/gm, '')
  const nomes = new Set([...texto.matchAll(/ExtensaoIFTO\.(\w+)/g)].map(m => m[1]))
  for (const m of texto.matchAll(/\{([\w\s,:]+)\}\s*=\s*(?:\w+\.)?ExtensaoIFTO\b(?!\.)/g)) {
    for (const parte of m[1].split(',')) { const nome = parte.split(':')[0].trim(); if (nome) nomes.add(nome) }
  }
  return nomes
}

// Todas as listas de carregamento: { onde, arquivos }.
function listas () {
  const achadas = []
  const manifesto = JSON.parse(ler('manifest.json'))
  if (manifesto.background && manifesto.background.scripts) achadas.push({ onde: 'manifest.json background', arquivos: manifesto.background.scripts })
  manifesto.content_scripts.forEach((c, i) => achadas.push({ onde: `manifest.json content_scripts[${i}] (${c.matches[0]})`, arquivos: c.js || [] }))
  const fundo = ler('fundo/fundo.js')
  const importados = [...fundo.matchAll(/importScripts\(([^)]*)\)/g)].flatMap(m => [...m[1].matchAll(/'([^']+\.js)'/g)].map(x => limpar(x[1])))
  achadas.push({ onde: 'fundo/fundo.js importScripts', arquivos: [...importados, 'fundo/fundo.js'] })
  for (const nome of fs.readdirSync(path.join(RAIZ, 'fundo')).filter(n => n.endsWith('.js'))) {
    const texto = ler('fundo/' + nome)
    const linhas = texto.split('\n')
    linhas.forEach((linha, i) => {
      for (const m of linha.matchAll(/(?:const|let)\s+(\w+)\s*=\s*(\[\s*'[^']+\.js'(?:\s*,\s*'[^']+\.js')*\s*\])/g)) {
        // Arquivos que entram antes com unshift (nas linhas seguintes, na mesma função).
        const antes = []
        for (const seguinte of linhas.slice(i + 1, i + 8)) {
          const u = seguinte.match(new RegExp(m[1] + '\\.unshift\\(([^)]*)\\)'))
          if (u) antes.unshift(...[...u[1].matchAll(/'([^']+\.js)'/g)].map(x => x[1]))
        }
        achadas.push({ onde: `fundo/${nome}:${i + 1}`, arquivos: [...antes, ...[...m[2].matchAll(/'([^']+\.js)'/g)].map(x => x[1])] })
      }
      for (const m of linha.matchAll(/(?:files:\s*|injetar\(\s*\w+\s*,\s*)(\[\s*'[^']+\.js'(?:\s*,\s*'[^']+\.js')*\s*\])/g)) {
        achadas.push({ onde: `fundo/${nome}:${i + 1}`, arquivos: [...m[1].matchAll(/'([^']+\.js)'/g)].map(x => x[1]) })
      }
    })
  }
  for (const pagina of ['configuracoes/index.html', 'janela/index.html']) {
    const pasta = path.posix.dirname(pagina)
    const arquivos = [...ler(pagina).matchAll(/<script\s+src="([^"]+)"/g)].map(m => path.posix.normalize(path.posix.join(pasta, m[1])))
    achadas.push({ onde: pagina, arquivos })
  }
  return achadas
}

// Exceções de ordem: o arquivo usa o nome só dentro de uma função, com "if" (opcional); basta estar na mesma lista.
// Uma linha cada, com o motivo ("<arquivo>|<nome>").
const SO_NA_LISTA = new Set([
  'comum/janela-movel.js|quadro', // podeMover, só ao arrastar; quadro.js usa janelaMovel e por isso vem depois
  'comum/quadro.js|janelaMovel' // tornarMovel, só ao criar a janela
])
// Exceções de uma lista ("<lista>|<arquivo>|<nome>"): o nome só é usado por funções que esta página não chama.
const SEM_USO_AQUI = new Set([
  'fundo/editor.js|sites/sei/editor-numeracao.js|numeracaoEdital', // regras() só em procurar/corrigir, depois de numeracaoPreparar (que injeta comum/numeracao-edital.js)
  'fundo/editor.js|comum/espacamento-documento.js|dataDocumento', // o editor só usa temEspacamento
  'fundo/editor.js|comum/espacamento-documento.js|conferirDocumento', // idem
  'fundo/fundo.js|fundo/fundo.js|pdfTexto', // Chrome (importScripts): "lerPdf" é opcional; lá a página lê o PDF sozinha
  'manifest.json|sites/sei/pdf-texto.js|recadoFundo', // v0.44.0: só a página do Firefox pede ao fundo; no fundo o PDF é lido ali mesmo
  'fundo/busca-nota.js|comum/portal-nfe.js|icContratos', // v0.54.0: só diferencas() usa (comparação com a nota do SEI, feita na página do SEI)
  'fundo/busca-nota.js|comum/portal-nfe.js|icNota', // idem
  'manifest.json|sites/sei/chave-imagem.js|recadoFundo', // v0.54.0: idem (lerChave pede ao fundo só na página do Firefox)
  'manifest.json|sites/sei/sei-pedidos.js|pdfTexto' // v0.57.2: leituraDoDocumento só roda quando a pessoa clica, depois de carregar a lista toda
])
// Nomes que cada arquivo cria (comum/ ou não, ex.: sites/sei/pdf-texto.js também cria pdfTexto).
const criados = rel => new Set([
  ...[...ler(rel).matchAll(/ExtensaoIFTO\s*=\s*Object\.assign\([^,]*,\s*\{\s*(\w+)\s*:/g)].map(m => m[1]),
  ...[...ler(rel).matchAll(/ExtensaoIFTO\.(\w+)\s*=[^=]/g)].map(m => m[1])
])

function problemas () {
  const nomes = nomesDeComum()
  const achados = []
  for (const { onde, arquivos } of listas()) {
    arquivos.forEach((arquivo, i) => {
      if (!fs.existsSync(path.join(RAIZ, arquivo))) { achados.push(`${onde}: ${arquivo} não existe.`); return }
      for (const nome of usados(arquivo)) {
        const fonte = nomes[nome]
        if (!fonte || arquivos.slice(0, i + 1).some(antes => antes === fonte || criados(antes).has(nome))) continue
        if (SO_NA_LISTA.has(`${arquivo}|${nome}`) && arquivos.includes(fonte)) continue
        if (SEM_USO_AQUI.has(`${onde.split(/[: ]/)[0]}|${arquivo}|${nome}`)) continue
        achados.push(`${onde}: ${arquivo} usa ExtensaoIFTO.${nome}, mas ${fonte} não vem antes.`)
      }
    })
  }
  return achados
}

test('listas de carregamento: cada arquivo de comum/ usado vem antes na mesma lista (v0.43.3)', () => {
  assert.ok(listas().length > 20, 'poucas listas lidas: a leitura do manifest ou do fundo mudou')
  assert.ok(Object.keys(nomesDeComum()).length >= 30, 'poucos nomes de comum/ lidos: o jeito de exportar mudou')
  assert.deepEqual(problemas(), [])
})

module.exports = { listas, problemas }
