// Mudanças na cópia da extensão feita para o teste (web-ext-artifacts/teste-navegador/), nunca nos arquivos do projeto.
const fs = require('fs')
const path = require('path')

// Troca um trecho exato de um texto, que tem de aparecer o número certo de vezes: se o código mudou, o teste avisa.
function trocarExato (texto, antigo, novo, vezes = 1) {
  const partes = texto.split(antigo)
  if (partes.length - 1 !== vezes) throw new Error(`o trecho aparece ${partes.length - 1} vez(es), e não ${vezes}: ${antigo}`)
  return partes.join(novo)
}
function trocarNaCopia (pasta, arquivo, antigo, novo, vezes) {
  const alvo = path.join(pasta, arquivo)
  fs.writeFileSync(alvo, trocarExato(fs.readFileSync(alvo, 'utf8'), antigo, novo, vezes))
}

// QUEBRAR='arquivo::trecho exato::trecho novo': estraga a extensão de propósito, para ver o teste falhar.
function lerQuebra (texto) {
  const partes = texto.split('::')
  if (partes.length !== 3 || !partes[0] || !partes[1]) throw new Error("QUEBRAR pede 'arquivo::trecho exato::trecho novo'")
  return partes
}
function quebrar (pasta) {
  if (!process.env.QUEBRAR) return
  trocarNaCopia(pasta, ...lerQuebra(process.env.QUEBRAR))
  // O comando confere este aviso: um teste que não usou a troca não prova nada.
  if (process.env.PASTA_DA_TAREFA) fs.writeFileSync(path.join(process.env.PASTA_DA_TAREFA, 'quebrou'), '')
}

module.exports = { trocarExato, trocarNaCopia, lerQuebra, quebrar }
