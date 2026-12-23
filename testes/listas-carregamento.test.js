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

// Fim da lista "[…]" que começa em i.
function fimDaLista (texto, i) {
  let abertas = 0
  for (let j = i; j < texto.length; j++) {
    if (texto[j] === '[') abertas++
    else if (texto[j] === ']' && --abertas === 0) return j + 1
  }
  return texto.length
}
// Listas de arquivos de uma parte do fundo, já com as constantes ARQUIVOS_* e os "..." resolvidos (v0.58.0: antes, a
// lista escrita com "..." ficava sem conferência). textos: { nome do arquivo: código }.
function listasDoFundo (textos) {
  const constantes = {}
  const achadas = []
  const semLer = []
  const scripts = Object.values(textos).flatMap(texto => [...texto.matchAll(/\bscript: '([^']+\.js)'/g)].map(m => m[1]))
  const resolver = (expressao, site) => Function('site', ...Object.keys(constantes), 'return ' + expressao)(site, ...Object.values(constantes))
  // base.js primeiro: as constantes dele são usadas pelos outros.
  for (const nome of Object.keys(textos).sort((a, b) => (b === 'base.js') - (a === 'base.js') || a.localeCompare(b))) {
    const texto = textos[nome].replace(/^[ \t]*\/\/.*$/gm, '')
    for (const m of texto.matchAll(/\[(?=\s*(?:'[^'\n]+\.js'|\.\.\.(?:[A-Z][A-Z_]+|antes)\b))/g)) {
      const expressao = texto.slice(m.index, fimDaLista(texto, m.index))
      const linha = texto.slice(0, m.index).split('\n').length
      if (expressao === '[...antes, ...arquivos]') continue // carregarNoEditor: conferida em cada chamada, logo abaixo
      try {
        // Último arquivo escolhido na hora ("condição ? 'a.js' : 'b.js'"): uma lista para cada escolha.
        const escolha = /,\s*([^,[\]]*\? '[^[\]]*)\]$/.exec(expressao)
        const opcoes = escolha ? [...escolha[1].matchAll(/'([^']+\.js)'/g)].map(m => expressao.replace(escolha[1], `'${m[1]}'`)) : [expressao]
        const variantes = opcoes.flatMap(opcao => opcao.includes('site.script') ? scripts.map(script => resolver(opcao, { script })) : [resolver(opcao)])
        const constante = /const (\w+) = $/.exec(texto.slice(0, m.index))
        if (constante) constantes[constante[1]] = variantes[0]
        const resto = texto.slice(m.index + expressao.length)
        const editor = /carregarNoEditor\([^[]*$/.test(texto.slice(0, m.index).split('\n').pop()) || /arquivos:\s*$/.test(texto.slice(0, m.index))
        const antes = !editor ? [] : ['comum/ajudas.js', 'sites/sei/editor-numeracao.js', ...(/^,\s*caixas: true/.test(resto) ? ['comum/numeracao-digitada.js', 'sites/sei/editor-caixas.js'] : [])]
        for (const arquivos of variantes) achadas.push({ onde: `fundo/${nome}:${linha}`, arquivos: [...antes, ...arquivos] })
      } catch (erro) { semLer.push(`fundo/${nome}:${linha}: ${expressao} (${erro.message})`) }
    }
  }
  return { achadas, semLer }
}
const textosDoFundo = () => Object.fromEntries(fs.readdirSync(path.join(RAIZ, 'fundo')).filter(n => n.endsWith('.js')).map(n => [n, ler('fundo/' + n)]))

// Todas as listas de carregamento: { onde, arquivos }.
function listas () {
  const achadas = []
  const manifesto = JSON.parse(ler('manifest.json'))
  if (manifesto.background && manifesto.background.scripts) achadas.push({ onde: 'manifest.json background', arquivos: manifesto.background.scripts })
  manifesto.content_scripts.forEach((c, i) => achadas.push({ onde: `manifest.json content_scripts[${i}] (${c.matches[0]})`, arquivos: c.js || [] }))
  const fundo = ler('fundo/fundo.js')
  const importados = [...fundo.matchAll(/importScripts\(([^)]*)\)/g)].flatMap(m => [...m[1].matchAll(/'([^']+\.js)'/g)].map(x => limpar(x[1])))
  achadas.push({ onde: 'fundo/fundo.js importScripts', arquivos: [...importados, 'fundo/fundo.js'] })
  achadas.push(...listasDoFundo(textosDoFundo()).achadas)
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
  'fundo/busca-habilitacao.js|comum/habilitacao-janela.js|sicaf', // v0.58.0: só ao incluir no processo, que a janela do Compras não tem
  'manifest.json|sites/sei/sei-pedidos.js|pdfTexto' // v0.57.2: leituraDoDocumento só roda quando a pessoa clica, depois de carregar a lista toda
])
// Nomes que cada arquivo cria (comum/ ou não, ex.: sites/sei/pdf-texto.js também cria pdfTexto).
const criados = rel => new Set([
  ...[...ler(rel).matchAll(/ExtensaoIFTO\s*=\s*Object\.assign\([^,]*,\s*\{\s*(\w+)\s*:/g)].map(m => m[1]),
  ...[...ler(rel).matchAll(/ExtensaoIFTO\.(\w+)\s*=[^=]/g)].map(m => m[1])
])

function problemas (todas = listas()) {
  const nomes = nomesDeComum()
  const achados = []
  for (const { onde, arquivos } of todas) {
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

test('listas de carregamento: as listas com "..." também são conferidas (v0.58.0)', () => {
  const textos = textosDoFundo()
  assert.deepEqual(listasDoFundo(textos).semLer, [], 'lista do fundo que o teste não sabe ler')
  // Tirar o quadro da consulta do SICAF (lista escrita com "...") tem de aparecer como problema.
  const semQuadro = textos['base.js'].replace("[...ARQUIVOS_REGRAS_SICAF, 'comum/janela-movel.js', 'comum/quadro.js',", "[...ARQUIVOS_REGRAS_SICAF, 'comum/janela-movel.js',")
  assert.notEqual(semQuadro, textos['base.js'], 'a lista da consulta do SICAF mudou: atualize este teste')
  assert.ok(problemas(listasDoFundo({ ...textos, 'base.js': semQuadro }).achadas).some(p => /quadro\.js não vem antes/.test(p)))
})

module.exports = { listas, problemas }
