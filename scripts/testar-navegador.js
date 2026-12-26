// Roda os testes no navegador, cada teste num processo próprio (o arquivo que abre um navegador só para todos os testes
// dele, com "before", roda inteiro); o mais demorado da última vez entra primeiro na fila, com quantos ao mesmo tempo o computador aguenta: até 12;
// menos com pouca RAM livre (~0,4 GB por teste, deixando 1,5 GB de folga) ou poucos processadores (um por processador);
// no mínimo 2. 23/12/2026: com 14 em 12 processadores a carga passou de 30 e testes falhavam por demora. v0.58.0: antes rodava um processo por arquivo, e o arquivo com muitos testes segurava o fim.
// Uso: npm run testar-navegador                        (todos)
//      npm run testar-navegador -- contratos-ic T664   (só os arquivos ou testes com um desses textos no nome)
// Para escolher quantos ao mesmo tempo: TESTES_PARALELOS=4 npm run testar-navegador
// Repetir os testes escolhidos, todos juntos, com a conta de cada um: npm run testar-navegador -- --repetir=12 T664
// Só os testes ligados ao que mudou desde que cada um passou (scripts/uso-dos-testes.js): npm run testar-navegador -- --mudados
// Estragar a extensão de propósito, só na cópia do teste, para ver se o teste percebe:
//   QUEBRAR='fundo/busca-nota.js::trecho exato::trecho novo' npm run testar-navegador -- T934
// Teste que falhou: textos das janelas e console em web-ext-artifacts/falhas-navegador/ (o comando não apaga).
// Tudo o que uma rodada grava fica em /tmp/extensao-ifto-testes-<processo> e é apagado no fim, também com Ctrl+C ou com o
// terminal fechado; o que sobrou de uma rodada morta é apagado no começo da seguinte (scripts/limpeza-dos-testes.js).
const os = require('os')
const fs = require('fs')
const path = require('path')
const { spawn } = require('child_process')
const limpeza = require('./limpeza-dos-testes.js')
const tempos = require('./tempos-dos-testes.js')
const uso = require('./uso-dos-testes.js')
const { FALHAS, guardarFalha, falhasGuardadas } = require('./falhas-dos-testes.js')

const PASTA = 'testes/navegador/'

function ramLivreGB () {
  try {
    const m = fs.readFileSync('/proc/meminfo', 'utf8').match(/MemAvailable:\s+(\d+)/)
    if (m) return Number(m[1]) / 1024 / 1024
  } catch (e) { /* fora do Linux */ }
  return os.freemem() / 1024 ** 3
}

// Nome montado na hora (`T804 – O site ${caso}`): a parte que muda vira "qualquer texto", e os testes do laço rodam juntos.
const padraoDoNome = nome => '^' + nome.split(/\$\{[^}]*\}/).map(parte => parte.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('.*') + '$'
// Nomes dos testes do arquivo; null se ele roda inteiro: navegador aberto uma vez só para todos (abrir é o que mais
// custa), algum teste que não dá para ler, ou um nome montado que também serviria a outro teste (rodaria duas vezes).
function nomesDosTestes (codigo) {
  if (/^(?:test\.)?before\(/m.test(codigo)) return null
  const chamadas = codigo.match(/^[ \t]*test(?:\.(?:only|skip|todo))?\(/gm) || []
  const nomes = [...codigo.matchAll(/^[ \t]*test\((['"`])((?:\\.|(?!\1)[^\\\n])*)\1/gm)].map(m => m[2].replace(/\\(.)/g, '$1'))
  if (!nomes.length || nomes.length !== chamadas.length) return null
  const unicos = [...new Set(nomes)]
  return unicos.some(nome => unicos.some(outro => outro !== nome && new RegExp(padraoDoNome(nome)).test(outro))) ? null : unicos
}
// arquivos: [{ arquivo, codigo }] → [{ arquivo, nome }] (nome vazio = o arquivo inteiro; esses vêm primeiro).
function tarefas (arquivos, filtros = []) {
  const serve = (arquivo, nome) => !filtros.length || filtros.some(f => (path.basename(arquivo) + ' ' + nome).includes(f))
  return arquivos.flatMap(({ arquivo, codigo }) => (nomesDosTestes(codigo) || ['']).map(nome => ({ arquivo, nome }))).filter(t => serve(t.arquivo, t.nome)).sort((a, b) => Boolean(a.nome) - Boolean(b.nome))
}

// ['--repetir=12', 'T664'] → { repetir: 12, mudados: false, filtros: ['T664'] }; opção que não existe é erro (não vira nome de teste).
function lerArgumentos (args) {
  const filtros = args.filter(a => !a.startsWith('--'))
  const mudados = args.includes('--mudados')
  const opcoes = args.filter(a => a.startsWith('--') && a !== '--mudados')
  const m = opcoes.map(o => /^--repetir=([1-9]\d*)$/.exec(o))
  if (m.length > 1 || m.includes(null)) throw new Error('Opção que não existe: ' + opcoes.join(' '))
  if (m.length && !filtros.length) throw new Error('--repetir pede o nome dos testes.')
  return { repetir: m.length ? Number(m[0][1]) : 1, mudados, filtros }
}
// Conta de cada teste repetido. resultados: [{ tarefa, conta: [passou, falhou, todo, pulado] }].
function contaPorTarefa (resultados) {
  const contas = new Map()
  for (const { tarefa, conta } of resultados) {
    const nome = `${tarefa.nome || 'arquivo inteiro'} [${path.basename(tarefa.arquivo)}]`
    contas.set(nome, (contas.get(nome) || [0, 0, 0, 0]).map((n, i) => n + conta[i]))
  }
  return [...contas].map(([nome, [passou, falhou, , pulado]]) => `${nome}: ${passou} passaram, ${falhou} falharam, ${pulado} pulados`)
}

const abertos = new Map() // processo do teste → promessa do fim dele
// pasta: a da tarefa, onde o teste grava o que é para o comando. detached: cada teste no seu grupo, para encerrar todos de uma vez.
function rodar ({ arquivo, nome }, pasta, rodada, ambiente) {
  const args = ['--test', '--test-reporter=./testes/navegador/relatorio.js']
  if (nome) args.push('--test-name-pattern=' + padraoDoNome(nome))
  fs.mkdirSync(pasta, { recursive: true })
  let processo
  const fim = new Promise(resolve => {
    let saida = ''
    processo = spawn(process.execPath, [...args, arquivo], { detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: rodada, PASTA_DA_TAREFA: pasta, ...ambiente } })
    for (const canal of [processo.stdout, processo.stderr]) canal.setEncoding('utf8').on('data', texto => { saida += texto })
    processo.on('close', codigo => { abertos.delete(processo.pid); resolve({ codigo, saida }) })
  })
  abertos.set(processo.pid, fim)
  return fim
}

const dormir = ms => new Promise(resolve => setTimeout(resolve, ms))
// Encerra os testes abertos. SIGKILL no grupo: com SIGTERM o navegador fecha, mas o processo do teste continua.
async function encerrarTestes () {
  const fins = [...abertos.values()]
  for (const pid of abertos.keys()) try { process.kill(-pid, 'SIGKILL') } catch (e) { /* já terminou */ }
  await Promise.race([Promise.all(fins), dormir(5000)])
}
// O Chromium fica em outro grupo e fecha sozinho quando o teste morre: espera ele soltar a pasta antes de apagar.
async function apagarRodada (rodada) {
  for (let i = 0; i < 25 && limpeza.citada(rodada, limpeza.comandosAbertos()); i++) await dormir(200)
  limpeza.apagar(rodada)
  limpeza.apagarSobras()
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

// Os arquivos da extensão já marcados, uma vez só para todos os testes da rodada (testes/navegador/uso.js usa).
function prepararMarcas (pasta, { codigo, funcoes }) {
  const daExtensao = Object.keys(codigo).filter(arquivo => uso.PASTAS.includes(arquivo.split('/')[0]))
  for (const arquivo of daExtensao) {
    fs.mkdirSync(path.join(pasta, path.dirname(arquivo)), { recursive: true })
    fs.writeFileSync(path.join(pasta, arquivo), uso.marcar(codigo[arquivo], funcoes[arquivo]))
  }
  fs.writeFileSync(path.join(pasta, 'ids.json'), JSON.stringify(Object.fromEntries(daExtensao.map(arquivo => [arquivo, funcoes[arquivo].map(({ id }) => id)]))))
}
// O que o teste usou, se passou inteiro; null = não vale como registro, e o teste roda sempre (também o que não usa os ajudantes).
function usoDaTarefa (pasta, projeto, { codigo }, [passou, falhou, todo]) {
  const anotado = path.join(pasta, 'uso.json')
  if (codigo !== 0 || !passou || falhou || todo || !fs.existsSync(anotado)) return null
  const daExtensao = JSON.parse(fs.readFileSync(anotado, 'utf8'))
  return [projeto.geral, ...uso.comEntregas([...daExtensao, ...uso.usadasNoNode(path.join(pasta, 'cobertura'), projeto)], projeto)]
}
// Tira da lista os testes que não usam nada do que mudou e diz o porquê dos que ficam.
function soOsMudados (escolhidas, projeto) {
  const porques = uso.motivos(escolhidas.map(tempos.chaveDaTarefa), uso.lerUso(), projeto.ids)
  const ficam = escolhidas.filter(t => porques.get(tempos.chaveDaTarefa(t)))
  const conta = new Map()
  for (const t of ficam) { const porque = porques.get(tempos.chaveDaTarefa(t)); conta.set(porque, (conta.get(porque) || 0) + 1) }
  console.log(`Ligados ao que mudou: ${ficam.length} de ${escolhidas.length} testes.`)
  for (const [porque, quantos] of [...conta].sort((a, b) => b[1] - a[1]).slice(0, 10)) console.log(`  ${quantos}  ${porque}`)
  return ficam
}

async function principal () {
  const porCpu = Math.floor(os.cpus().length)
  const porRam = Math.floor((ramLivreGB() - 1.5) / 0.4)
  const paralelos = Number(process.env.TESTES_PARALELOS) || Math.max(2, Math.min(12, porCpu, porRam))
  const arquivos = fs.readdirSync(PASTA).filter(f => f.endsWith('.navegador.js')).map(f => ({ arquivo: PASTA + f, codigo: fs.readFileSync(PASTA + f, 'utf8') }))
  const { repetir, mudados, filtros } = lerArgumentos(process.argv.slice(2))
  // Repetido, com a extensão estragada ou com as pausas de verdade não serve de registro do uso.
  const projeto = repetir === 1 && !process.env.QUEBRAR && !process.env.SEM_USO ? uso.lerProjeto() : null
  if (mudados && !projeto) throw new Error('--mudados não vai junto com --repetir nem com QUEBRAR.')
  const escolhidas = mudados ? soOsMudados(tarefas(arquivos, filtros), projeto) : tarefas(arquivos, filtros)
  // Uma função que mudou e que nenhum teste usa não foi testada: a pessoa precisa saber.
  const avisarSemTeste = () => {
    const nomes = projeto ? uso.semTeste(projeto, uso.lerUso()) : []
    if (nomes.length) console.log(`Mudou e nenhum teste do navegador usa (${nomes.length}): ${nomes.slice(0, 10).join(' | ')}${nomes.length > 10 ? ' ...' : ''}`)
  }
  if (mudados && !escolhidas.length) return avisarSemTeste()
  const fila = Array.from({ length: repetir }, () => tempos.ordenar(escolhidas, tempos.lerTempos())).flat()
  if (!fila.length) { console.error('Nenhum teste com esse nome.'); process.exit(1) }
  limpeza.apagarSobras()
  const rodada = limpeza.pastaDaRodada(process.pid)
  fs.mkdirSync(rodada, { recursive: true })
  const marcas = path.join(rodada, 'marcas')
  if (projeto) prepararMarcas(marcas, projeto)
  const usos = {}
  let interrompido = false
  // Com o terminal fechado não há onde escrever: sem isto, a primeira mensagem derrubaria o comando antes da limpeza.
  for (const canal of [process.stdout, process.stderr]) canal.on('error', () => {})
  for (const sinal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.on(sinal, async () => {
      if (interrompido) return
      interrompido = true
      fila.length = 0
      console.log('Interrompido: encerrando os testes e apagando o que eles gravaram.')
      await encerrarTestes()
      await apagarRodada(rodada)
      process.exit(130)
    })
  }
  console.log(`Extensão IFTO: testes no navegador, ${paralelos} ao mesmo tempo (CPU ${porCpu}, RAM ${porRam})`)
  const inicio = Date.now()
  const total = [0, 0, 0, 0]
  const resultados = []
  const medidos = {}
  let numero = 0
  await Promise.all(Array.from({ length: paralelos }, async () => {
    for (let tarefa = fila.shift(); tarefa; tarefa = fila.shift()) {
      const pasta = path.join(rodada, 't' + ++numero)
      const comecou = Date.now()
      const resultado = await rodar(tarefa, pasta, rodada, projeto ? { MARCAS_DO_USO: marcas, NODE_V8_COVERAGE: path.join(pasta, 'cobertura') } : {})
      if (interrompido) return
      medidos[tempos.chaveDaTarefa(tarefa)] = tempos.lerDaTarefa(pasta, comecou, Date.now())
      const conta = [0, 0, 0, 0]
      const texto = somar(conta, tarefa, resultado)
      let falha = ''
      // Um teste que passou sem usar a troca não prova nada (o pulado continua pulado).
      if (process.env.QUEBRAR && !fs.existsSync(path.join(pasta, 'quebrou')) && !conta[3] && !conta[1]) {
        conta[1]++
        falha = `FALHOU: QUEBRAR não foi usado em ${tarefa.nome || 'arquivo inteiro'} [${path.basename(tarefa.arquivo)}]`
      }
      if (conta[1]) falha += `${falha && '\n'}  guardado em ${path.relative('.', guardarFalha(tarefa, pasta, resultado.saida))}`
      if (projeto) usos[tempos.chaveDaTarefa(tarefa)] = usoDaTarefa(pasta, projeto, resultado, conta)
      conta.forEach((n, i) => { total[i] += n })
      resultados.push({ tarefa, conta })
      limpeza.apagar(pasta)
      if (texto || falha) console.log((texto + '\n' + falha).trim())
    }
  }))
  if (interrompido) return // quem termina é a interrupção
  // Com repetição os tempos são os de um computador cheio do mesmo teste: não servem para a ordem.
  if (repetir === 1 && !process.env.QUEBRAR) tempos.guardar(medidos, new Set(tarefas(arquivos).map(tempos.chaveDaTarefa)))
  if (projeto) uso.guardarUso(usos, new Set(tarefas(arquivos).map(tempos.chaveDaTarefa)), projeto.ids, { completa: !mudados && !filtros.length })
  if (mudados) avisarSemTeste()
  if (repetir > 1) {
    console.log(contaPorTarefa(resultados).join('\n'))
    if (Math.min(paralelos, repetir * escolhidas.length) < 12) console.log(`Só ${Math.min(paralelos, repetir * escolhidas.length)} ao mesmo tempo: não vale como teste sob carga.`)
  }
  console.log(`Total: ${total[0]} passaram, ${total[1]} falharam, ${total[2]} todo, ${total[3]} pulados em ${Math.round((Date.now() - inicio) / 1000)} s`)
  await apagarRodada(rodada)
  const guardadas = falhasGuardadas()
  if (guardadas.length) console.log(`Falhas guardadas em ${path.relative('.', FALHAS)}:\n  ${guardadas.join('\n  ')}`)
  process.exit(total[1] ? 1 : 0)
}

module.exports = { nomesDosTestes, padraoDoNome, tarefas, somar, lerArgumentos, contaPorTarefa }
if (require.main === module) principal().catch(erro => { console.error(erro.message); process.exit(1) })
