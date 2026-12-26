// Quanto tempo cada teste gasta esperando e abrindo páginas, e em que linha. Só mede quando o teste roda pelo comando
// (PASTA_DA_TAREFA): grava tempos.json na pasta da tarefa; o comando junta tudo (scripts/tempos-dos-testes.js).
const fs = require('fs')
const path = require('path')

const PASTA = process.env.PASTA_DA_TAREFA
const PAUSA = 'PAUSA-DA-EXTENSAO'
const medidas = [] // { tipo, onde, inicio, fim, ms, laco }
const pausas = [] // { ms, onde }
const ultima = new Map()

// "arquivo.js:linha" de quem chamou, só entre os arquivos dos testes. direto: o primeiro da pilha tem de ser deles.
function quemChamou (direto) {
  for (const linha of new Error().stack.split('\n').slice(2)) {
    if (linha.includes('/medir.js')) continue
    const m = /\/testes\/navegador\/([\w.-]+\.js:\d+)/.exec(linha)
    if (m) return m[1]
    if (direto) return null
  }
  return '?'
}
// A mesma linha de novo até 1 s depois da última espera dela: laço (a primeira volta também). Senão: espera fixa.
function anotar (tipo, onde, inicio, fim) {
  const medida = { tipo, onde, inicio, fim, ms: fim - inicio, laco: false }
  const antes = ultima.get(tipo + onde)
  if (/espera|setTimeout/.test(tipo) && antes && inicio - antes.fim < 1000) antes.laco = medida.laco = true
  ultima.set(tipo + onde, medida)
  medidas.push(medida)
}
const cronometrar = async (tipo, onde, fazer) => { const inicio = Date.now(); try { return await fazer() } finally { anotar(tipo, onde, inicio, Date.now()) } }

let pronto = false
function medirPaginas (pagina) {
  if (!PASTA || pronto || !pagina) return
  pronto = true
  const Pagina = Object.getPrototypeOf(pagina)
  for (const [metodo, tipo] of [['waitForTimeout', 'espera'], ['goto', 'abrir página']]) {
    const original = Pagina[metodo]
    Pagina[metodo] = function (...args) { return cronometrar(tipo, quemChamou(), () => original.apply(this, args)) }
  }
}

if (PASTA) {
  // Só as esperas escritas nos testes; as do Playwright e do Node passam direto.
  const original = global.setTimeout
  global.setTimeout = Object.assign(function (fazer, ms, ...args) {
    const onde = ms >= 50 ? quemChamou(true) : null
    if (!onde) return original(fazer, ms, ...args)
    const inicio = Date.now()
    return original((...a) => { anotar('setTimeout', onde, inicio, Date.now()); fazer(...a) }, ms, ...args)
  }, original)
  process.on('exit', () => {
    const soma = new Map()
    for (const { tipo, onde, ms, laco } of medidas) {
      const chave = [tipo, onde, laco].join('|')
      const s = soma.get(chave) || { tipo, onde, laco, vezes: 0, ms: 0 }
      s.vezes++
      s.ms += ms
      soma.set(chave, s)
    }
    try { fs.writeFileSync(path.join(PASTA, 'tempos.json'), JSON.stringify({ medidas: [...soma.values()], pausas })) } catch (e) { /* rodada interrompida: a pasta já foi apagada */ }
  })
}

// Pausas da própria extensão (MEDIR_PAUSAS=1): na cópia do teste, ajudas.esperar diz no console quanto espera e quem pediu.
const TROCA_DA_PAUSA = ['comum/ajudas.js', 'const esperar = ms => new Promise(resolve => setTimeout(resolve, ms))',
  `const esperar = ms => { const linhas = new Error().stack.split('\\n').slice(2); const quem = linhas.find(l => !l.includes('/comum/ajudas.js')) || ''; console.log('${PAUSA} ' + ms + ' ' + ((/\\/([\\w-]+\\/(?:[\\w-]+\\/)?[\\w.-]+\\.js:\\d+)/.exec(quem) || [])[1] || '?') + (linhas[0] && linhas[0].includes('/comum/ajudas.js') ? ' (ajudas)' : '')); return new Promise(resolve => setTimeout(resolve, ms)) }`]
function anotarPausa (texto) {
  if (!texto.startsWith(PAUSA)) return false
  const [, ms, ...onde] = texto.split(' ')
  pausas.push({ ms: Number(ms), onde: onde.join(' ') })
  return true
}

module.exports = { medirPaginas, cronometrar, anotarPausa, TROCA_DA_PAUSA }
