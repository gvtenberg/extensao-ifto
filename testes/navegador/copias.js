// Cópias editadas de páginas salvas, escritas em ferramentas-de-teste/ só durante o teste.
// Toda gravação passa por aqui: o nome leva o número do processo (o mesmo teste pode rodar várias vezes ao mesmo tempo) e
// o caminho é anotado ANTES de gravar, para a próxima rodada apagar o que um teste interrompido deixou.
const fs = require('fs')
const path = require('path')
const { listaDeCopias, apagarCopiasDaLista, apagar, SALVOS } = require('../../scripts/limpeza-dos-testes.js')

let limpaAoSair = false
function anotarCopia (rel) {
  const lista = listaDeCopias(process.pid)
  fs.mkdirSync(path.dirname(lista), { recursive: true })
  fs.appendFileSync(lista, path.join(SALVOS, rel) + '\n')
  if (!limpaAoSair) process.on('exit', () => apagarCopiasDaLista(lista))
  limpaAoSair = true
  return rel
}
// 'pasta/ateste.html' → 'pasta/ateste-<processo>.html' (sem mudar o nome que já tem o número).
function nomeDaCopia (rel) {
  const { dir, name, ext } = path.posix.parse(rel)
  const temNumero = new RegExp(`(^|\\D)${process.pid}(\\D|$)`).test(name)
  return path.posix.join(dir, (temNumero ? name : `${name}-${process.pid}`) + ext)
}
// Grava a cópia e devolve o caminho dela (relativo a ferramentas-de-teste/), já com o número do processo.
function gravarCopia (rel, conteudo, formato) {
  const copia = anotarCopia(nomeDaCopia(rel))
  fs.writeFileSync(path.join(SALVOS, copia), conteudo, formato)
  return copia
}
const apagarCopia = (...rels) => { for (const rel of rels) if (rel) apagar(path.join(SALVOS, rel)) }

module.exports = { anotarCopia, nomeDaCopia, gravarCopia, apagarCopia }
