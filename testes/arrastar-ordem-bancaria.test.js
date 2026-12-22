// v0.57.2: um PDF solto que o navegador não consegue ler não pode derrubar a leitura dos outros do mesmo grupo.
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const vm = require('vm')

function carregar () {
  const log = Object.assign(() => {}, { erro () {} })
  const ExtensaoIFTO = {
    registro: { criar: () => log },
    pdfTexto: { textoDoPdf: async () => 'texto da OB' },
    ordemBancaria: { lerOrdemBancaria: texto => texto ? { ob: '627' } : null }
  }
  class Response {
    constructor (arquivo) { this.arquivo = arquivo }
    async arrayBuffer () { if (this.arquivo.ilegivel) throw new Error('ilegível'); return new ArrayBuffer(4) }
  }
  const contexto = vm.createContext({ ExtensaoIFTO, Response, Uint8Array })
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../sites/sei/arrastar-ordem-bancaria.js'), 'utf8'), contexto)
  return ExtensaoIFTO.arrastarOrdemBancaria
}

test('OB arrastada: arquivo que não dá para ler fica sem dados e não dá erro; o bom continua lido', async () => {
  const { lerPdf } = carregar()
  const ruim = await lerPdf({ name: 'ruim.pdf', type: 'application/pdf', ilegivel: true })
  assert.equal(ruim.bytes, null)
  assert.equal(ruim.texto, '')
  assert.equal(ruim.dados, null)
  assert.equal((await lerPdf({ name: 'boa.pdf', type: 'application/pdf' })).dados.ob, '627')
})
