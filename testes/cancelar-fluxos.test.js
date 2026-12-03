const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

// v0.42.1 (usuário, 03/12/2026): fechar a janela (×, Esc) de um fluxo o interrompe. Todo recado "…Cancelar" que as
// janelas mandam ao fundo precisa ter quem o trate em fundo/fundo.js, e cada fluxo com tarefa no fundo tem o seu.
const raiz = path.join(__dirname, '..')
const ler = arquivo => fs.readFileSync(path.join(raiz, arquivo), 'utf8')
const arquivos = pasta => fs.readdirSync(path.join(raiz, pasta)).filter(nome => nome.endsWith('.js')).map(nome => pasta + '/' + nome)

test('todo recado de cancelamento enviado pelas páginas tem tratamento no fundo', () => {
  const fundo = ler('fundo/fundo.js')
  const usados = new Set()
  for (const arquivo of [...arquivos('sites/sei'), ...arquivos('sites/contratos')]) {
    for (const achado of ler(arquivo).matchAll(/tipo: '(\w+Cancelar)'/g)) usados.add(achado[1])
  }
  for (const esperado of ['sicafCancelar', 'tcuCancelar', 'comprasCancelar', 'icCancelar']) assert.ok(usados.has(esperado), 'nenhuma janela envia ' + esperado)
  for (const tipo of usados) assert.ok(fundo.includes(`case '${tipo}'`), 'fundo sem tratamento para ' + tipo)
})

test('a janela comum oferece aoCancelar e cancelada, e × e Esc passam por cancelar()', () => {
  const janela = ler('sites/sei/sicaf-janela.js')
  assert.match(janela, /aoCancelar/)
  assert.match(janela, /cancelada: false/)
  assert.match(janela, /fechar\.addEventListener\('click', \(\) => api\.cancelar\(\)\)/)
  assert.match(janela, /Escape'[^}]*api\.cancelar\(\)/)
})
