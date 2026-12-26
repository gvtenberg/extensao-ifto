// Quais funções cada teste do navegador usou na última vez que passou, para rodar só os testes ligados ao que mudou
// (npm run testar-navegador -- --mudados). Guardado em web-ext-artifacts/uso-navegador.json.
//
// Cada função tem uma identidade: arquivo, nome e o texto dela, sem comentários e sem o das funções de dentro. O teste roda
// novamente quando alguma função que ele usou não existe mais igual. O que só declara (função com nome, variável do arquivo)
// não conta como mudança de quem está em volta: quem usa a variável muda junto com ela, e a função nova só vale com quem a chama.
// Cada "case" que termina em return conta como uma função (um recado novo no fundo não mexe nos outros), e cada função que o
// arquivo entrega ({ somar, lista }) vale sozinha: entregar mais uma não muda nada; deixar de entregar, sim.
// Quem usou o quê: na cópia da extensão cada função avisa no console na primeira vez (marcar); nos arquivos dos testes, a
// cobertura do próprio Node. O que não é código (telas, estilos, manifest sem a versão, bibliotecas) vale para todos.
const fs = require('fs')
const path = require('path')
const { createHash } = require('crypto')
const { pathToFileURL } = require('url')

const raiz = path.join(__dirname, '..')
const ARQUIVO = path.join(raiz, 'web-ext-artifacts', 'uso-navegador.json')
const AVISO = 'USO-DA-EXTENSAO '
const PASTAS = ['comum', 'configuracoes', 'fundo', 'janela', 'sites'] // o código da extensão (scripts/empacotar-chrome.js)
const PASTAS_DOS_TESTES = ['scripts', 'testes/navegador']
const resumo = texto => createHash('sha1').update(texto).digest('base64url').slice(0, 10)

const ehFuncao = no => /^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(no.type)
const filhos = no => Object.values(no).flat().filter(filho => filho && typeof filho.type === 'string')
// Valor sem função dentro: número, texto, lista, chamada (emFila(), registro.criar('x'))...
const SIMPLES = /^(Literal|TemplateLiteral|TemplateElement|ArrayExpression|ObjectExpression|Property|UnaryExpression|BinaryExpression|LogicalExpression|ConditionalExpression|MemberExpression|ChainExpression|CallExpression|NewExpression|SpreadElement|Identifier)$/
const ehSimples = no => SIMPLES.test(no.type) && filhos(no).every(ehSimples)

// O "case" acaba ali, sem continuar no seguinte.
function termina ({ consequent, body = consequent }) {
  const ultima = body[body.length - 1]
  return Boolean(ultima) && (/^(Return|Throw|Break)Statement$/.test(ultima.type) || (ultima.type === 'BlockStatement' && termina(ultima)))
}
// { somar, lista }: o objeto que o arquivo entrega não é um valor qualquer; quem muda com ele é o arquivo.
const entregaFuncoes = no => no.type === 'ObjectExpression' && no.properties.some(item => item.shorthand)

const ehDeclaracao = d => d.id.type === 'Identifier' && (!d.init || ehFuncao(d.init) || (ehSimples(d.init) && !entregaFuncoes(d.init)))
// O lugar de cada variável do arquivo: quantas ordens que fazem algo vêm antes dela e que variáveis do valor dela só aparecem
// depois. Usar antes de declarar dá erro: mudar só o lugar também é mudança (v0.66.3, relatórios do SICAF).
function lugares (ordens, lugar) {
  const nomes = ordens.flatMap(ordem => ordem.type === 'VariableDeclaration' ? ordem.declarations.filter(ehDeclaracao).map(d => d.id.name) : [])
  let feitas = 0
  for (const ordem of ordens) {
    if (ordem.type === 'FunctionDeclaration') continue
    if (ordem.type !== 'VariableDeclaration' || !ordem.declarations.every(ehDeclaracao)) { feitas++; continue }
    for (const d of ordem.declarations) {
      nomes.shift()
      const citados = no => no.type === 'Identifier' ? [no.name] : filhos(no).flatMap(citados)
      const depois = d.init && !ehFuncao(d.init) ? citados(d.init).filter(nome => nomes.includes(nome)) : []
      lugar.set(d, `@${feitas} ${depois.join(' ')}`)
    }
  }
}

// As funções de um arquivo, na ordem em que começam; a primeira é o próprio arquivo.
// { nome, no, inicio, fim, buracos: [{ inicio, fim, marca }], entregas: [nome do que o arquivo entrega] }
function lerFuncoes (codigo) {
  const pedacos = []
  const arvore = require('acorn').parse(codigo, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true, allowHashBang: true, onToken: t => pedacos.push(t) })
  const programa = { nome: '', no: arvore, inicio: 0, fim: codigo.length, buracos: [], entregas: [] }
  const funcoes = [programa]
  const lugar = new Map()
  lugares(arvore.body, lugar)
  const constantes = []
  const semComentarios = no => pedacos.filter(t => t.start >= no.start && t.end <= no.end).map(t => codigo.slice(t.start, t.end)).join(' ')
  // nome: o da variável ou da propriedade que recebe a função. trecho: a declaração inteira, quando ela só declara.
  const andar = (no, dona, { nome = '', trecho = null, chamada = false } = {}) => {
    if (ehFuncao(no)) {
      const proprio = (no.id && no.id.name) || nome
      const declara = no.type === 'FunctionDeclaration' ? no : trecho
      dona.buracos.push(declara ? { inicio: declara.start, fim: declara.end, marca: '' } : { inicio: no.start, fim: no.end, marca: 'ƒ' })
      const nova = { nome: dona.nome + '/' + proprio, no, inicio: no.start, fim: no.end, buracos: [], entregas: [], envolve: chamada && dona === programa }
      if (nova.envolve && no.body.type === 'BlockStatement') lugares(no.body.body, lugar)
      if (lugar.has(trecho)) nova.lugar = lugar.get(trecho)
      funcoes.push(nova)
      for (const filho of filhos(no)) andar(filho, nova)
      return
    }
    if (no.type === 'VariableDeclaration') {
      const soltas = dona === programa || dona.envolve
      let so = no.declarations.length
      for (const d of no.declarations) {
        if (soltas && ehDeclaracao(d) && !(d.init && ehFuncao(d.init))) {
          constantes.push({ nome: d.id.name, texto: [no.kind, lugar.get(d) || '', d.init ? semComentarios(d.init) : ''].join(' '), global: dona === programa })
          dona.buracos.push({ inicio: d.start, fim: d.end, marca: '' })
        } else if (d.init && d.id.type === 'Identifier' && ehFuncao(d.init)) andar(d.init, dona, { nome: d.id.name, trecho: d })
        else { andar(d, dona); continue }
        so--
      }
      if (!so) dona.buracos.push({ inicio: no.start, fim: no.end, marca: '' }) // só declarou: nem o "const" fica
      return
    }
    if ((no.type === 'Property' || no.type === 'MethodDefinition') && ehFuncao(no.value)) {
      if (no.computed) andar(no.key, dona)
      return andar(no.value, dona, { nome: no.key.name || String(no.key.value || '') })
    }
    if (no.type === 'ObjectExpression' && (dona === programa || dona.envolve)) {
      no.properties.forEach((item, i) => {
        dona.buracos.push({ inicio: item.end, fim: (no.properties[i + 1] || { start: no.end - 1 }).start, marca: '' }) // a vírgula
        if (item.type === 'Property' && !item.computed && (item.shorthand || ehFuncao(item.value))) {
          dona.entregas.push(item.key.name || String(item.key.value))
          if (item.shorthand) { dona.buracos.push({ inicio: item.start, fim: item.end, marca: '' }); return }
        }
        andar(item, dona)
      })
      return
    }
    if (no.type === 'SwitchStatement') {
      andar(no.discriminant, dona)
      no.cases.forEach((caso, i) => {
        const antes = no.cases[i - 1]
        const sozinho = caso.test && termina(caso) && (!antes || !antes.consequent.length || termina(antes)) && !caso.consequent.some(ordem => ordem.type === 'VariableDeclaration')
        if (!sozinho) return andar(caso, dona)
        // "case 'a': case 'b': return x": os rótulos sem nada entram no texto deste.
        let primeiro = i
        while (primeiro && !no.cases[primeiro - 1].consequent.length) primeiro--
        const inicio = no.cases[primeiro].start
        dona.buracos.push({ inicio, fim: caso.end, marca: '' })
        const rotulos = no.cases.slice(primeiro, i + 1).map(c => codigo.slice(c.test ? c.test.start : c.start, c.test ? c.test.end : c.start)).join(',')
        const nova = { nome: dona.nome + '/case ' + rotulos, no: caso, inicio, fim: caso.end, buracos: [], entregas: [] }
        funcoes.push(nova)
        for (const ordem of caso.consequent) andar(ordem, nova)
      })
      return
    }
    if (no.type === 'CallExpression') {
      andar(no.callee, dona, { chamada: true })
      for (const argumento of no.arguments) andar(argumento, dona)
      return
    }
    for (const filho of filhos(no)) andar(filho, dona)
  }
  for (const filho of arvore.body) andar(filho, programa)
  funcoes.sort((a, b) => a.inicio - b.inicio || b.fim - a.fim)
  return { funcoes, constantes, pedacos }
}

// O texto próprio da função e as palavras dele.
function textoProprio (codigo, { inicio, fim, buracos }, pedacos) {
  const partes = []
  const palavras = new Set()
  const pulos = [...buracos].sort((a, b) => a.inicio - b.inicio)
  let baixo = 0
  for (let alto = pedacos.length; baixo < alto;) { const meio = (baixo + alto) >> 1; if (pedacos[meio].start < inicio) baixo = meio + 1; else alto = meio }
  for (let i = baixo; i < pedacos.length && pedacos[i].start < fim; i++) {
    const t = pedacos[i]
    while (pulos.length && pulos[0].fim <= t.start) pulos.shift()
    const pulo = pulos[0]
    if (pulo && t.start >= pulo.inicio) {
      if (t.start === pulo.inicio && pulo.marca) partes.push(pulo.marca)
      continue
    }
    if (t.type.label === 'name') palavras.add(t.value)
    partes.push(codigo.slice(t.start, t.end))
  }
  return { texto: partes.join(' '), palavras }
}

// arquivos: { 'comum/x.js': código } → { 'comum/x.js': [{ id, nome, inicio, fim, no }] }.
// As constantes soltas dos arquivos de fundo valem de um arquivo para outro; as de dentro da função que envolve o arquivo, só nele.
function identificar (arquivos) {
  const deFundo = ({ arquivo }) => arquivo.startsWith('fundo/')
  const lidos = Object.entries(arquivos).map(([arquivo, codigo]) => ({ arquivo, codigo, ...lerFuncoes(codigo) }))
  const porNome = lista => { const mapa = new Map(); for (const { nome, texto } of lista) mapa.set(nome, (mapa.get(nome) || '') + texto + ';'); return mapa }
  const globais = porNome(lidos.filter(deFundo).flatMap(({ constantes }) => constantes.filter(c => c.global)))
  return Object.fromEntries(lidos.map(({ arquivo, codigo, funcoes, constantes, pedacos }) => {
    const doArquivo = porNome(constantes.filter(c => !c.global || !deFundo({ arquivo })))
    const valorDe = nome => doArquivo.get(nome) || (deFundo({ arquivo }) ? globais.get(nome) : undefined)
    return [arquivo, funcoes.map(funcao => {
      const { texto, palavras } = textoProprio(codigo, funcao, pedacos)
      const usadas = new Set()
      const juntar = nome => {
        const valor = valorDe(nome)
        if (valor === undefined || usadas.has(nome)) return
        usadas.add(nome)
        for (const outra of valor.match(/[\w$]+/g) || []) juntar(outra)
      }
      palavras.forEach(juntar)
      const valores = [...usadas].sort().map(nome => nome + '=' + valorDe(nome)).join('\n')
      const entregas = funcao.entregas.map(nome => resumo([arquivo, funcao.nome, 'entrega', nome].join('\n')))
      return { entregas, id: resumo([arquivo, funcao.nome, funcao.lugar || '', texto, valores].join('\n')), nome: arquivo + ' ' + (funcao.nome.replace(/^\/+/, '') || (funcao.no.type === 'Program' || funcao.envolve ? '(arquivo)' : '(função sem nome)')), inicio: funcao.inicio, fim: funcao.fim, no: funcao.no }
    })]
  }))
}

// Põe em cada função o aviso da primeira vez que ela roda. O aviso não usa nada de fora: há funções que a extensão manda
// para dentro da página (executeScript), onde nada do arquivo existe.
function marcar (codigo, funcoes) {
  const trocas = []
  for (const { id, no } of funcoes) {
    // Todas as da mesma vez saem numa linha só: uma por função deixava os testes 15% mais lentos (26/12/2026).
    const aviso = `(globalThis.__usoIfto||=new Set).has("${id}")||(__usoIfto.add("${id}"),(globalThis.__usoNovo||=[]).push("${id}")===1&&queueMicrotask(()=>{console.log("${AVISO}"+__usoNovo.join(" "));__usoNovo.length=0}))`
    if (no.type === 'ArrowFunctionExpression' && no.body.type !== 'BlockStatement') {
      trocas.push([no.body.start, `(${aviso},`], [no.body.end, ')'])
      continue
    }
    if (no.type === 'SwitchCase') { trocas.push([no.consequent[0].start, `${aviso};`]); continue }
    const corpo = no.type === 'Program' ? no : no.body
    const ordens = corpo.body.filter(ordem => ordem.directive)
    const onde = ordens.length ? ordens[ordens.length - 1].end : no.type === 'Program' ? 0 : corpo.start + 1
    trocas.push([onde, `;${aviso};`])
  }
  // No mesmo lugar, o que fecha vem antes do que abre; o de dentro fecha primeiro.
  let saida = codigo
  trocas.map((t, i) => [...t, i]).sort((a, b) => b[0] - a[0] || (a[1] === ')') - (b[1] === ')') || b[2] - a[2]).forEach(([onde, texto]) => { saida = saida.slice(0, onde) + texto + saida.slice(onde) })
  return saida
}

const listar = pasta => fs.readdirSync(path.join(raiz, pasta), { withFileTypes: true }).flatMap(item => item.isDirectory() ? listar(pasta + '/' + item.name) : [pasta + '/' + item.name])
const ler = arquivo => fs.readFileSync(path.join(raiz, arquivo), 'utf8')
// O projeto como está agora: { funcoes: { arquivo: [...] }, codigo: { arquivo: texto }, ids: Map(id → nome), geral }.
function lerProjeto () {
  const daExtensao = PASTAS.flatMap(listar)
  const js = [...daExtensao, ...PASTAS_DOS_TESTES.flatMap(listar)].filter(arquivo => arquivo.endsWith('.js'))
  const codigo = Object.fromEntries(js.map(arquivo => [arquivo, ler(arquivo)]))
  const funcoes = identificar(codigo)
  const manifest = JSON.parse(ler('manifest.json'))
  delete manifest.version
  const outros = [...daExtensao.filter(arquivo => !arquivo.endsWith('.js')), ...['bibliotecas', 'icones', 'fontes'].flatMap(listar), 'package-lock.json']
  const geral = resumo(JSON.stringify(manifest) + outros.map(arquivo => arquivo + resumo(fs.readFileSync(path.join(raiz, arquivo)))).join('\n'))
  const ids = new Map([[geral, 'telas, estilos, manifest ou bibliotecas'], ...Object.values(funcoes).flat().flatMap(({ id, nome, entregas }) => [[id, nome], ...entregas.map(entrega => [entrega, nome + ', o que entrega'])])])
  return { codigo, funcoes, ids, geral }
}

// As funções que o processo do teste rodou, pelos arquivos de NODE_V8_COVERAGE. O V8 e o acorn começam a contar métodos em lugares
// diferentes; o fim é o mesmo.
function usadasNoNode (pasta, projeto) {
  const usadas = new Set()
  for (const nome of fs.existsSync(pasta) ? fs.readdirSync(pasta) : []) {
    const { result } = JSON.parse(fs.readFileSync(path.join(pasta, nome), 'utf8'))
    for (const { url, functions } of result) {
      const arquivo = url.startsWith(URL_DA_RAIZ) ? decodeURIComponent(url.slice(URL_DA_RAIZ.length)) : ''
      const funcoes = projeto.funcoes[arquivo]
      if (!funcoes) continue
      for (const { ranges: [{ startOffset, endOffset, count }] } of functions) {
        if (!count) continue
        const achada = funcoes.filter(f => f.fim === endOffset).sort((a, b) => Math.abs(a.inicio - startOffset) - Math.abs(b.inicio - startOffset))[0]
        if (achada) usadas.add(achada.id)
      }
      usadas.add(funcoes[0].id)
    }
  }
  return usadas
}
const URL_DA_RAIZ = pathToFileURL(raiz).href + '/'

// As funções usadas e o que cada uma entrega.
function comEntregas (ids, { funcoes }) {
  const usadas = new Set(ids)
  return [...usadas, ...Object.values(funcoes).flat().filter(({ id, entregas }) => entregas.length && usadas.has(id)).flatMap(({ entregas }) => entregas)]
}

// ---------- O que fica guardado: { ids, nomes (na mesma ordem), testes: { chave: [posições em ids] }, completa: [ids do projeto na última rodada completa] } ----------
const lerUso = (arquivo = ARQUIVO) => { try { return JSON.parse(fs.readFileSync(arquivo, 'utf8')) } catch (e) { return { ids: [], nomes: [], testes: {} } } }
// novos: { chave: [ids] | null } (null = não passou: sai, e roda na próxima vez). existentes: as chaves que ainda existem.
function guardarUso (novos, existentes, nomeDe, { completa = false, arquivo = ARQUIVO } = {}) {
  const antes = lerUso(arquivo)
  const nomes = new Map(antes.ids.map((id, i) => [id, antes.nomes[i]]))
  const testes = { ...Object.fromEntries(Object.entries(antes.testes).map(([chave, lista]) => [chave, lista.map(i => antes.ids[i])])), ...novos }
  const numeros = new Map()
  const numero = id => { if (!numeros.has(id)) numeros.set(id, numeros.size); return numeros.get(id) }
  const saida = Object.fromEntries(Object.entries(testes).filter(([chave, lista]) => lista && existentes.has(chave)).map(([chave, lista]) => [chave, lista.map(numero)]))
  const ids = [...numeros.keys()]
  fs.mkdirSync(path.dirname(arquivo), { recursive: true })
  fs.writeFileSync(arquivo, JSON.stringify({ ids, nomes: ids.map(id => nomeDe.get(id) || nomes.get(id) || '?'), testes: saida, completa: completa ? [...nomeDe.keys()] : antes.completa }))
}
// Para cada teste: '' = nada do que ele usou mudou; senão, o porquê.
function motivos (chaves, uso, idsDeAgora) {
  const mudou = uso.ids.map(id => !idsDeAgora.has(id))
  return new Map(chaves.map(chave => {
    const lista = uso.testes[chave]
    if (!lista) return [chave, 'ainda sem registro de quando passou']
    const primeira = lista.find(i => mudou[i])
    return [chave, primeira === undefined ? '' : uso.nomes[primeira]]
  }))
}
// Funções da extensão que mudaram desde a última rodada completa e que nenhum teste usou: "0 testes" não quer dizer testado.
function semTeste ({ funcoes }, uso) {
  if (!uso.completa) return []
  const conhecidas = new Set([...uso.completa, ...uso.ids])
  return PASTAS.flatMap(pasta => Object.keys(funcoes).filter(arquivo => arquivo.startsWith(pasta + '/'))).flatMap(arquivo => funcoes[arquivo]).filter(({ id }) => !conhecidas.has(id)).map(({ nome }) => nome)
}

module.exports = { AVISO, ARQUIVO, PASTAS, identificar, marcar, lerProjeto, usadasNoNode, comEntregas, lerUso, guardarUso, motivos, semTeste }
