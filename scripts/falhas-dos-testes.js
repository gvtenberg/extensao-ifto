// Falhas dos testes no navegador, guardadas em web-ext-artifacts/falhas-navegador/, uma pasta por teste que falhou.
// O comando nunca apaga: só lista. Apaga quem corrigiu a causa e viu o teste passar várias vezes seguidas.
const fs = require('fs')
const path = require('path')

const FALHAS = path.join(__dirname, '..', 'web-ext-artifacts', 'falhas-navegador')

const paraNome = texto => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
const dois = n => String(n).padStart(2, '0')
const dataEHora = d => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}-${dois(d.getHours())}${dois(d.getMinutes())}${dois(d.getSeconds())}`

// Guarda a pasta da tarefa com a saída inteira. Nunca no lugar de outra falha.
function guardarFalha ({ arquivo, nome }, pastaDaTarefa, saida, { destino = FALHAS, agora = new Date() } = {}) {
  const base = path.join(destino, [dataEHora(agora), path.basename(arquivo).replace(/\.navegador\.js$/, ''), paraNome(nome)].filter(Boolean).join('-'))
  let pasta = base
  for (let i = 2; fs.existsSync(pasta); i++) pasta = `${base}-${i}`
  fs.mkdirSync(destino, { recursive: true })
  fs.cpSync(pastaDaTarefa, pasta, { recursive: true })
  fs.writeFileSync(path.join(pasta, 'saida.txt'), saida)
  return pasta
}
// ['pasta (há 3 dias)', …], da mais antiga para a mais nova.
function falhasGuardadas (destino = FALHAS, agora = Date.now()) {
  let nomes = []
  try { nomes = fs.readdirSync(destino).sort() } catch (e) { return [] }
  return nomes.map(nome => `${nome} (há ${Math.floor((agora - fs.statSync(path.join(destino, nome)).mtimeMs) / 86400000)} dias)`)
}

module.exports = { FALHAS, guardarFalha, falhasGuardadas }
