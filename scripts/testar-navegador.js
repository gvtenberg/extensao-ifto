// Roda os testes no navegador, cada teste num processo próprio (o arquivo que abre um navegador só para todos os testes
// dele, com "before", roda inteiro e entra primeiro na fila), com quantos ao mesmo tempo o computador aguenta: até 12;
// menos com pouca RAM livre (~0,4 GB por teste, deixando 1,5 GB de folga) ou poucos processadores (um por processador);
// no mínimo 2. 23/12/2026: com 14 em 12 processadores a carga passou de 30 e testes falhavam por demora. v0.58.0: antes rodava um processo por arquivo, e o arquivo com muitos testes segurava o fim.
// Uso: npm run testar-navegador                        (todos)
//      npm run testar-navegador -- contratos-ic T664   (só os arquivos ou testes com um desses textos no nome)
// Para escolher quantos ao mesmo tempo: TESTES_PARALELOS=4 npm run testar-navegador
const os = require('os')
const fs = require('fs')
const path = require('path')
const { spawn } = require('child_process')

const PASTA = 'testes/navegador/'

function ramLivreGB () {
  try {
    const m = fs.readFileSync('/proc/meminfo', 'utf8').match(/MemAvailable:\s+(\d+)/)
    if (m) return Number(m[1]) / 1024 / 1024
  } catch (e) { /* fora do Linux */ }
  return os.freemem() / 1024 ** 3
}

// Nomes dos testes do arquivo; null se ele roda inteiro: navegador aberto uma vez só para todos (abrir é o que mais
// custa) ou algum nome montado na hora.
function nomesDosTestes (codigo) {
  if (/^(?:test\.)?before\(/m.test(codigo)) return null
  const chamadas = codigo.match(/^[ \t]*test(?:\.(?:only|skip|todo))?\(/gm) || []
  const nomes = [...codigo.matchAll(/^test\((['"`])((?:\\.|(?!\1)[^\\\n])*)\1/gm)].filter(m => !(m[1] === '`' && m[2].includes('${'))).map(m => m[2].replace(/\\(.)/g, '$1'))
  return nomes.length && nomes.length === chamadas.length ? [...new Set(nomes)] : null
}
// arquivos: [{ arquivo, codigo }] → [{ arquivo, nome }] (nome vazio = o arquivo inteiro; esses vêm primeiro).
function tarefas (arquivos, filtros = []) {
  const serve = (arquivo, nome) => !filtros.length || filtros.some(f => (path.basename(arquivo) + ' ' + nome).includes(f))
  return arquivos.flatMap(({ arquivo, codigo }) => (nomesDosTestes(codigo) || ['']).map(nome => ({ arquivo, nome }))).filter(t => serve(t.arquivo, t.nome)).sort((a, b) => Boolean(a.nome) - Boolean(b.nome))
}

function rodar ({ arquivo, nome }) {
  const args = ['--test', '--test-reporter=./testes/navegador/relatorio.js']
  if (nome) args.push('--test-name-pattern=^' + nome.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + '$')
  return new Promise(resolve => {
    let saida = ''
    const processo = spawn(process.execPath, [...args, arquivo])
    for (const canal of [processo.stdout, processo.stderr]) canal.setEncoding('utf8').on('data', texto => { saida += texto })
    processo.on('close', codigo => resolve({ codigo, saida }))
  })
}
// Soma a linha "Total" de cada processo; processo sem teste nenhum ou que caiu conta como falha.
function somar (total, { arquivo, nome }, { codigo, saida }) {
  const m = /^Total: (\d+) passaram, (\d+) falharam, (\d+) todo, (\d+) pulados$/m.exec(saida)
  const numeros = m ? m.slice(1).map(Number) : [0, 0, 0, 0]
  const semResultado = !numeros.some(Boolean) || (codigo !== 0 && !numeros[1])
  if (semResultado) numeros[1]++
  numeros.forEach((n, i) => { total[i] += n })
  const linhas = saida.replace(/^Total: .*\n?/m, '').trim()
  return semResultado ? `FALHOU: ${nome || 'arquivo inteiro'} [${path.basename(arquivo)}]\n  o processo terminou sem resultado (código ${codigo}). ${linhas.slice(-600)}` : linhas
}

async function principal () {
  const porCpu = Math.floor(os.cpus().length)
  const porRam = Math.floor((ramLivreGB() - 1.5) / 0.4)
  const paralelos = Number(process.env.TESTES_PARALELOS) || Math.max(2, Math.min(12, porCpu, porRam))
  const arquivos = fs.readdirSync(PASTA).filter(f => f.endsWith('.navegador.js')).map(f => ({ arquivo: PASTA + f, codigo: fs.readFileSync(PASTA + f, 'utf8') }))
  const fila = tarefas(arquivos, process.argv.slice(2))
  if (!fila.length) { console.error('Nenhum teste com esse nome.'); process.exit(1) }
  console.log(`Extensão IFTO: testes no navegador, ${paralelos} ao mesmo tempo (CPU ${porCpu}, RAM ${porRam})`)
  const inicio = Date.now()
  const total = [0, 0, 0, 0]
  await Promise.all(Array.from({ length: paralelos }, async () => {
    for (let tarefa = fila.shift(); tarefa; tarefa = fila.shift()) {
      const texto = somar(total, tarefa, await rodar(tarefa))
      if (texto) console.log(texto)
    }
  }))
  console.log(`Total: ${total[0]} passaram, ${total[1]} falharam, ${total[2]} todo, ${total[3]} pulados em ${Math.round((Date.now() - inicio) / 1000)} s`)
  process.exit(total[1] ? 1 : 0)
}

module.exports = { nomesDosTestes, tarefas, somar }
if (require.main === module) principal()
