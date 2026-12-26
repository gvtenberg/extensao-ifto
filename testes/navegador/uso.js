// Anota as funções da extensão que o teste usou (scripts/uso-dos-testes.js). Só quando o comando pede (MARCAS_DO_USO: a pasta
// com os arquivos já marcados e ids.json).
const fs = require('fs')
const path = require('path')
const { AVISO, identificar, marcar } = require('../../scripts/uso-dos-testes.js')

const MARCAS = process.env.MARCAS_DO_USO
const raiz = path.join(__dirname, '..', '..')
const usadas = new Set()

// Depois de todas as trocas do teste na cópia: um arquivo trocado (pausa menor) é marcado aqui, com as identidades do original.
function marcarCopia (pasta) {
  if (!MARCAS) return
  for (const [arquivo, ids] of Object.entries(JSON.parse(fs.readFileSync(path.join(MARCAS, 'ids.json'), 'utf8')))) {
    const alvo = path.join(pasta, arquivo)
    const codigo = fs.readFileSync(alvo, 'utf8')
    if (codigo === fs.readFileSync(path.join(raiz, arquivo), 'utf8')) { fs.copyFileSync(path.join(MARCAS, arquivo), alvo); continue }
    const funcoes = identificar({ [arquivo]: codigo })[arquivo]
    if (funcoes.length !== ids.length) throw new Error('a troca do teste mudou as funções de ' + arquivo)
    fs.writeFileSync(alvo, marcar(codigo, funcoes.map((funcao, i) => ({ ...funcao, id: ids[i] }))))
  }
}
function anotarUso (texto) {
  if (!texto.startsWith(AVISO)) return false
  for (const id of texto.slice(AVISO.length).split(' ')) usadas.add(id)
  return true
}
// O fundo começa antes de o teste ouvir o console dele.
async function anotarUsoDoFundo (fundo) {
  if (MARCAS) for (const id of await fundo.evaluate(() => [...globalThis.__usoIfto])) usadas.add(id)
}
if (MARCAS) process.on('exit', () => { try { fs.writeFileSync(path.join(process.env.PASTA_DA_TAREFA, 'uso.json'), JSON.stringify([...usadas])) } catch (e) { /* rodada interrompida */ } })

module.exports = { marcarCopia, anotarUso, anotarUsoDoFundo }
