// Sobras dos testes no navegador: onde cada processo grava e o que pode ser apagado (o que é de processo encerrado).
// Usado pelo comando (scripts/testar-navegador.js) e pelos ajudantes dos testes (testes/navegador/).
// Só apaga nomes que os próprios testes criam. Na dúvida, fica.
const fs = require('fs')
const os = require('os')
const path = require('path')

const RAIZ = path.join(__dirname, '..')
// Curto de propósito: o endereço do soquete do Chromium tem limite de uns 107 caracteres.
const TEMPORARIA = fs.existsSync('/tmp') ? '/tmp' : os.tmpdir()
const EXTENSOES = path.join(RAIZ, 'web-ext-artifacts', 'teste-navegador')
const COPIAS = path.join(RAIZ, 'web-ext-artifacts', 'copias-dos-testes')
const SALVOS = path.join(RAIZ, 'ferramentas-de-teste')

const pastaDaRodada = pid => path.join(TEMPORARIA, 'extensao-ifto-testes-' + pid)
const pastaDaExtensao = pid => path.join(EXTENSOES, 'extensao-' + pid)
const prefixoDoPerfil = pid => `extensao-ifto-perfil-${pid}-`
const listaDeCopias = pid => path.join(COPIAS, pid + '.txt')

const listar = pasta => { try { return fs.readdirSync(pasta) } catch (e) { return [] } }
const apagar = alvo => fs.rmSync(alvo, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })

function processoVivo (pid) {
  try { process.kill(Number(pid), 0); return true } catch (e) { return e.code !== 'ESRCH' }
}
// Linhas de comando de todos os processos (o Chromium leva a pasta do perfil na dele). Fora do Linux: vazio.
const comandosAbertos = () => listar('/proc').filter(n => /^\d+$/.test(n)).map(n => { try { return fs.readFileSync(`/proc/${n}/cmdline`, 'latin1') } catch (e) { return '' } }).join('\n')
// O nome termina no número do processo: "extensao-12" não pode valer para "extensao-123".
const citada = (alvo, comandos) => new RegExp(path.basename(alvo).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?!\\d)').test(comandos)

// O que sobrou de processos encerrados: [{ pid, alvo }]. As pastas podem ser trocadas no teste.
function sobras ({ temporaria = TEMPORARIA, extensoes = EXTENSOES, copias = COPIAS, vivo = processoVivo, comandos = comandosAbertos() } = {}) {
  const achar = (pasta, padrao) => listar(pasta).map(nome => ({ nome, m: padrao.exec(nome) })).filter(x => x.m).map(x => ({ pid: x.m[1], alvo: path.join(pasta, x.nome) }))
  return [
    ...achar(temporaria, /^extensao-ifto-testes-(\d+)$/),
    ...achar(temporaria, /^extensao-ifto-perfil-(\d+)-\w+$/),
    ...achar(extensoes, /^extensao-(\d+)$/),
    ...achar(copias, /^(\d+)\.txt$/)
  ].filter(({ pid, alvo }) => !vivo(pid) && !citada(alvo, comandos))
}

// Apaga as cópias editadas que uma lista anota, e a lista. Só dentro de ferramentas-de-teste/ e com o número do processo no nome.
function apagarCopiasDaLista (lista, salvos = SALVOS) {
  const pid = path.basename(lista, '.txt')
  let linhas = []
  try { linhas = fs.readFileSync(lista, 'utf8').split('\n').filter(Boolean) } catch (e) { return }
  const temNumero = new RegExp(`(^|\\D)${pid}(\\D|$)`)
  for (const alvo of linhas) if (path.resolve(alvo).startsWith(salvos + path.sep) && temNumero.test(path.basename(alvo))) apagar(alvo)
  apagar(lista)
}

function apagarSobras (opcoes = {}) {
  const lista = sobras(opcoes)
  for (const { alvo } of lista) if (alvo.endsWith('.txt')) apagarCopiasDaLista(alvo, opcoes.salvos); else apagar(alvo)
  return lista.length
}

module.exports = { pastaDaRodada, pastaDaExtensao, prefixoDoPerfil, listaDeCopias, comandosAbertos, citada, sobras, apagarSobras, apagarCopiasDaLista, apagar, SALVOS }
