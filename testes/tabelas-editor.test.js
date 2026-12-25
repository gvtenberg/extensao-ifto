const { test } = require('node:test')
const assert = require('node:assert/strict')
const { lerMargens, lerPixels, mostrarPixels, ALINHADA_AO_TEXTO, lerQuantidadeDeLinhas } = require('../comum/tabelas-editor.js')

test('margens no formato antigo do SEI (a largura é ignorada)', () => {
  assert.deepEqual(lerMargens('margin:10px auto 10px 28px;widith:604px;max-widith:608px'), { acima: '10px', direita: 'auto', abaixo: '10px', esquerda: '28px' })
  assert.deepEqual(lerMargens('margin: 10px auto 10px 28px; width:604px; max-width:608px;'), { acima: '10px', direita: 'auto', abaixo: '10px', esquerda: '28px' })
  assert.deepEqual(lerMargens('style="margin:10px auto 10px 28px"'), { acima: '10px', direita: 'auto', abaixo: '10px', esquerda: '28px' })
})

test('margens com 1, 2 ou 3 valores, só os valores e lados separados', () => {
  assert.deepEqual(lerMargens('margin:10px'), { acima: '10px', direita: '10px', abaixo: '10px', esquerda: '10px' })
  assert.deepEqual(lerMargens('margin:10px auto'), { acima: '10px', direita: 'auto', abaixo: '10px', esquerda: 'auto' })
  assert.deepEqual(lerMargens('margin:0 auto 5px'), { acima: '0', direita: 'auto', abaixo: '5px', esquerda: 'auto' })
  assert.deepEqual(lerMargens('10px auto 10px 0.75cm'), { acima: '10px', direita: 'auto', abaixo: '10px', esquerda: '0.75cm' })
  assert.deepEqual(lerMargens('margin-left:28px; margin-top:0px'), { esquerda: '28px', acima: '0' })
  assert.deepEqual(lerMargens('margin-left: 0,75cm'), { esquerda: '0.75cm' })
})

test('texto que não é margem', () => {
  assert.equal(lerMargens(''), null)
  assert.equal(lerMargens('width:604px'), null)
  assert.equal(lerMargens('margin:dez'), null)
  assert.equal(lerMargens('margin:1px 2px 3px 4px 5px'), null)
  assert.equal(lerMargens('margin-left:28'), null)
})

test('campos de margem em pixels (v0.25.1)', () => {
  assert.equal(lerPixels('28'), '28px')
  assert.equal(lerPixels(' 28 px '), '28px')
  assert.equal(lerPixels('10,5'), '10.5px')
  assert.equal(lerPixels(''), '0')
  assert.equal(lerPixels('0'), '0')
  assert.equal(lerPixels('dez'), null)
  assert.equal(lerPixels('28cm'), null)
  assert.equal(mostrarPixels('28px'), '28')
  assert.equal(mostrarPixels('10.04px'), '10')
  assert.equal(mostrarPixels('0'), '0')
  assert.equal(mostrarPixels(undefined), '0')
  assert.deepEqual(ALINHADA_AO_TEXTO, { acima: '10px', direita: '0', abaixo: '10px', esquerda: '28px' })
})

test('quantidade de linhas a inserir: 1 a 50, vazio vale 1 (v0.64.2)', () => {
  for (const [texto, esperado] of [['', 1], [' ', 1], [undefined, 1], ['1', 1], ['05', 5], ['50', 50], ['0', null], ['51', null], ['999', null], ['2a', null], ['-1', null], ['1.5', null]]) {
    assert.equal(lerQuantidadeDeLinhas(texto), esperado, JSON.stringify(texto))
  }
  assert.equal(require('../comum/configuracoes.js').PADROES.quantidadeDeLinhas, true)
})
