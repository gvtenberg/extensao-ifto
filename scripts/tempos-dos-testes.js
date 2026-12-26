// Tempos dos testes no navegador, guardados em web-ext-artifacts/tempos-navegador.json: a ordem da fila (o mais demorado
// primeiro) e as tabelas do que mais pesa. Uso: node scripts/tempos-dos-testes.js [quantas linhas por tabela]
const fs = require('fs')
const path = require('path')

const ARQUIVO = path.join(__dirname, '..', 'web-ext-artifacts', 'tempos-navegador.json')
const chaveDaTarefa = ({ arquivo, nome }) => path.basename(arquivo) + '::' + nome
const lerJson = (arquivo, vazio) => { try { return JSON.parse(fs.readFileSync(arquivo, 'utf8')) } catch (e) { return vazio } }
const lerTempos = () => lerJson(ARQUIVO, {})

// O mais demorado primeiro. O que nunca foi medido vai na frente (pode ser longo), na ordem que já tinha.
function ordenar (fila, tempos) {
  const ms = t => (tempos[chaveDaTarefa(t)] || { ms: Infinity }).ms
  return fila.map((t, i) => [t, ms(t), i]).sort((a, b) => a[1] === b[1] ? a[2] - b[2] : b[1] - a[1]).map(x => x[0])
}
// O que a pasta da tarefa anotou, com o tempo do processo inteiro. sobra: quanto o processo ficou aberto depois do último teste.
function lerDaTarefa (pasta, inicio, fim) {
  const { fimDosTestes, testes = [] } = lerJson(path.join(pasta, 'testes.json'), {})
  return { ms: fim - inicio, sobra: fimDosTestes ? Math.max(0, fim - fimDosTestes) : null, testes, ...lerJson(path.join(pasta, 'tempos.json'), { medidas: [], pausas: [] }) }
}
// Junta com o que já havia: as tarefas que não rodaram continuam; as que não existem mais saem.
function guardar (novos, existentes, arquivo = ARQUIVO) {
  const todos = { ...lerJson(arquivo, {}), ...novos }
  for (const chave of Object.keys(todos)) if (!existentes.has(chave)) delete todos[chave]
  fs.mkdirSync(path.dirname(arquivo), { recursive: true })
  fs.writeFileSync(arquivo, JSON.stringify(todos))
}
// Soma por uma chave: [[chave, { ms, vezes, tarefas }]], do maior para o menor.
function somarPor (tempos, itens, chave) {
  const soma = new Map()
  for (const [tarefa, t] of Object.entries(tempos)) {
    for (const item of itens(t)) {
      const s = soma.get(chave(item, tarefa)) || { ms: 0, vezes: 0, tarefas: new Set() }
      s.ms += item.ms
      s.vezes += item.vezes || 1
      s.tarefas.add(tarefa)
      soma.set(chave(item, tarefa), s)
    }
  }
  return [...soma].sort((a, b) => b[1].ms - a[1].ms)
}

function mostrar (quantas) {
  const tempos = lerTempos()
  const seg = ms => (ms / 1000).toFixed(1) + ' s'
  const tabela = (titulo, linhas) => console.log(`\n## ${titulo}\n` + linhas.slice(0, quantas).map(([n, s]) => `${seg(s.ms)}  ${s.vezes}x  ${s.tarefas.size} tarefas  ${n}`).join('\n'))
  const total = Object.values(tempos).reduce((n, t) => n + t.ms, 0)
  console.log(`${Object.keys(tempos).length} tarefas, ${seg(total)} somados`)
  const fixa = m => m.tipo === 'espera' && !m.laco
  tabela('Por tipo', somarPor(tempos, t => t.medidas, m => m.tipo + (m.laco ? ' em laço' : '')))
  tabela('Tarefas mais demoradas', somarPor(tempos, t => [{ ms: t.ms }], (m, tarefa) => tarefa))
  tabela('Tarefas com mais esperas fixas', somarPor(tempos, t => t.medidas.filter(fixa), (m, tarefa) => tarefa))
  tabela('Linhas com mais esperas fixas', somarPor(tempos, t => t.medidas.filter(fixa), m => m.onde))
  tabela('Linhas com mais laços', somarPor(tempos, t => t.medidas.filter(m => m.laco), m => m.tipo + ' ' + m.onde))
  tabela('Pausas da extensão', somarPor(tempos, t => t.pausas, p => p.ms + ' ms ' + p.onde))
  tabela('Processo aberto mais de 3 s depois do último teste', somarPor(tempos, t => t.sobra > 3000 ? [{ ms: t.sobra }] : [], (m, tarefa) => tarefa))
}

module.exports = { chaveDaTarefa, lerTempos, ordenar, lerDaTarefa, guardar, somarPor }
if (require.main === module) mostrar(Number(process.argv[2]) || 20)
