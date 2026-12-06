// v0.45.0 (spec titulo-vertical-compras): regras puras do botão "Título vertical".
const { test } = require('node:test')
const assert = require('node:assert/strict')
const zlib = require('node:zlib')
const r = require('../comum/titulo-vertical.js')

// PNG mínimo de verdade (1x1) para esconder texto dentro.
function pngMinimo () {
  const bloco = (tipo, dados) => {
    const b = Buffer.alloc(12 + dados.length)
    b.writeUInt32BE(dados.length, 0)
    b.write(tipo, 4, 'latin1')
    dados.copy(b, 8)
    b.writeUInt32BE(r.crc32(b.subarray(4, 8 + dados.length)), 8 + dados.length)
    return b
  }
  const cabeca = Buffer.alloc(13)
  cabeca.writeUInt32BE(1, 0); cabeca.writeUInt32BE(1, 4); cabeca[8] = 8; cabeca[9] = 6
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', cabeca), bloco('IDAT', zlib.deflateSync(Buffer.from([0, 255, 0, 0, 255]))), bloco('IEND', Buffer.alloc(0))])
  return 'data:image/png;base64,' + png.toString('base64')
}

test('crc32 confere com o valor conhecido', () => {
  assert.equal(r.crc32(Buffer.from('123456789')), 0xCBF43926)
})

test('texto escondido no PNG volta igual, com acentos e estilos, e o PNG continua com o fim no lugar', () => {
  const objeto = { v: 1, html: '<b style="color:#c00">Região Ação</b><br>segunda', estilo: 'width:50px', larguras: { tabela: { estilo: '971px', atributo: '' }, celulas: [{ i: 0, estilo: '50px', atributo: '' }] } }
  const novo = r.esconderNoPng(pngMinimo(), objeto)
  assert.deepEqual(r.lerDoPng(novo), objeto)
  const bytes = Buffer.from(novo.split(',')[1], 'base64')
  assert.equal(bytes.subarray(-8, -4).toString('latin1'), 'IEND')
  assert.ok(bytes.includes('iTXt'))
})

test('imagem que não é nossa: nada escondido (R10)', () => {
  assert.equal(r.lerDoPng(pngMinimo()), null)
  assert.equal(r.lerDoPng('data:image/gif;base64,R0lGODlh'), null)
  assert.equal(r.lerDoPng('https://x/y.png'), null)
  assert.equal(r.lerDoPng(null), null)
  assert.equal(r.lerDoPng('data:image/png;base64,@@@'), null)
})

test('linhas: sem quebra é uma linha só; Enter e Shift+Enter separam; espaços e linhas vazias somem', () => {
  const e = { negrito: true }
  assert.deepEqual(r.montarLinhas([{ texto: '  Campus   Palmas ', estilo: e }]), [[{ negrito: true, texto: 'Campus Palmas' }]])
  const duas = r.montarLinhas([{ texto: 'Campus ', estilo: e }, { texto: ' Palmas', estilo: { italico: true } }, { quebra: true }, { quebra: true }, { texto: 'Total', estilo: e }])
  assert.equal(duas.length, 2)
  assert.deepEqual(duas[0].map(p => p.texto), ['Campus ', 'Palmas'])
  assert.equal(r.textoDasLinhas(duas), 'Campus Palmas Total')
  assert.deepEqual(r.montarLinhas([{ quebra: true }, { texto: '   ', estilo: e }]), [])
})

test('decidir por célula: converter, desfazer, vazia, ignorar (R8 a R10)', () => {
  const nossa = { nossa: true }
  const outra = { nossa: false }
  assert.equal(r.classificarCelula({ texto: 'Campus', imagens: [] }), 'converter')
  assert.equal(r.classificarCelula({ texto: '  ', imagens: [] }), 'vazia')
  assert.equal(r.classificarCelula({ texto: '', imagens: [nossa] }), 'desfazer')
  assert.equal(r.classificarCelula({ texto: '', imagens: [outra] }), 'ignorar')
  assert.equal(r.classificarCelula({ texto: 'a', imagens: [outra] }), 'ignorar')
  assert.equal(r.classificarCelula({ texto: 'a', imagens: [nossa] }), 'ignorar')
  assert.equal(r.classificarCelula({ texto: '', imagens: [nossa, nossa] }), 'ignorar')
})

test('seleção mista converte só o texto; só imagens nossas desfaz; o resto não faz nada', () => {
  assert.equal(r.decidirAcao(['converter', 'desfazer', 'vazia']), 'converter')
  assert.equal(r.decidirAcao(['desfazer', 'desfazer']), 'desfazer')
  assert.equal(r.decidirAcao(['vazia', 'ignorar']), 'nada')
  assert.equal(r.decidirAcao([]), 'nada')
})

test('só as páginas do editor de documentos do Compras', () => {
  assert.ok(r.ehEditorDoCompras('https://cnetmobile.estaleiro.serpro.gov.br/comprasnet-artefatos-web/#/artefatos/edit/123'))
  assert.ok(!r.ehEditorDoCompras('https://cnetmobile.estaleiro.serpro.gov.br/outra/coisa'))
  assert.ok(!r.ehEditorDoCompras('https://sei.ifto.edu.br/comprasnet-artefatos-web/'))
  assert.ok(!r.ehEditorDoCompras('lixo'))
})
