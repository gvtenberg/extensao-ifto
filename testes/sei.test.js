const { test } = require('node:test')
const assert = require('node:assert/strict')
const { versaoDoSei, seiTestado } = require('../comum/sei.js')

// Versão do SEI: vem do endereço do script "js/sei.js?<versão>" das páginas do SEI.
test('versaoDoSei lê a versão do endereço do script e completa com zeros', () => {
  assert.equal(versaoDoSei('js/sei.js?3.0.15'), '3.0.15.0')
})

test('versaoDoSei ignora o que vem depois de "-" ou "="', () => {
  assert.equal(versaoDoSei('js/sei.js?4.0.12.15-abc'), '4.0.12.15')
  assert.equal(versaoDoSei('js/sei.js?3.1.7=x'), '3.1.7.0')
})

test('versaoDoSei devolve null sem versão no endereço', () => {
  assert.equal(versaoDoSei('js/sei.js'), null)
  assert.equal(versaoDoSei(''), null)
  assert.equal(versaoDoSei(null), null)
})

test('campo de senha: volta a ser de senha, sem a marca do SEI 5 (v0.1.1)', () => {
  const { atributosDoCampoDeSenha } = require('../comum/sei.js')
  // Atributos do campo visível da tela de assinatura do SEI 5 (depois do MaskedPassword).
  const atributos = [
    { name: 'id', value: 'pwdSenha' },
    { name: 'class', value: 'infraText masked' },
    { name: 'autocomplete', value: 'off' },
    { name: 'autocorrect', value: 'off' },
    { name: 'value', value: '●●●' },
    { name: 'maxlength', value: '100' },
    { name: 'onkeypress', value: 'return tratarSenha(event);' },
    { name: 'tabindex', value: '505' },
    { name: 'type', value: 'text' }
  ]
  const resultado = Object.fromEntries(atributosDoCampoDeSenha(atributos, 'pwdSenha'))
  assert.deepEqual(resultado, {
    id: 'pwdSenha',
    class: 'infraText',
    maxlength: '100',
    onkeypress: 'return tratarSenha(event);',
    tabindex: '505',
    type: 'password',
    name: 'pwdSenha',
    autocomplete: 'current-password'
  })
})

test('campo de senha: tela de entrada (sem classe além de masked fica sem class)', () => {
  const { atributosDoCampoDeSenha } = require('../comum/sei.js')
  const resultado = Object.fromEntries(atributosDoCampoDeSenha([{ name: 'class', value: 'masked' }]))
  assert.equal('class' in resultado, false)
  assert.equal(resultado.name, 'pwdSenha')
})

test('seiTestado: só a versão 5.0.4 do SEI conta como testada', () => {
  assert.equal(seiTestado('5.0.4.0'), true)
  assert.equal(seiTestado('5.0.4.2'), true)
  assert.equal(seiTestado('5.0.5.0'), false)
  assert.equal(seiTestado(null), false)
})

// v0.28.0 (spec aviso-versao-sei): perguntar, ligada ou desligada, só para a versão em que a pessoa escolheu.
test('estadoNoSei: versão testada nunca pergunta, mesmo com escolha antiga', () => {
  const { estadoNoSei, VERSAO_SEI_TESTADA } = require('../comum/sei.js')
  assert.equal(estadoNoSei(VERSAO_SEI_TESTADA + '.2'), 'testado')
  assert.equal(estadoNoSei(VERSAO_SEI_TESTADA + '.0', { versao: VERSAO_SEI_TESTADA, ligada: false }), 'testado')
  assert.equal(estadoNoSei(null), 'testado')
})

test('estadoNoSei: versão nova pergunta; a escolha vale só para a mesma versão', () => {
  const { estadoNoSei } = require('../comum/sei.js')
  assert.equal(estadoNoSei('9.1.0.0'), 'perguntar')
  assert.equal(estadoNoSei('9.1.0.3', { versao: '9.1.0', ligada: true }), 'ligada')
  assert.equal(estadoNoSei('9.1.0.3', { versao: '9.1.0', ligada: false }), 'desligada')
  assert.equal(estadoNoSei('9.2.0.0', { versao: '9.1.0', ligada: false }), 'perguntar')
})

// v0.36.1: abrir o primeiro documento incluído.
test('primeiro documento incluído', () => {
  const { linkDaArvoreComDocumento, primeiroIncluido } = require('../comum/sei.js')
  const link = "var l = 'controlador.php?acao=procedimento_visualizar&acao_origem=arvore_visualizar&id_procedimento=9&id_documento=77&infra_hash=ab';"
  assert.deepEqual(linkDaArvoreComDocumento(link), { id: '77', link: 'controlador.php?acao=procedimento_visualizar&acao_origem=arvore_visualizar&id_procedimento=9&id_documento=77&infra_hash=ab' })
  assert.equal(linkDaArvoreComDocumento(link.replace('=77', '=')), null)
  assert.equal(primeiroIncluido([{ id: '80' }, { id: '77', link: 'x' }], [], []).id, '77')
  assert.equal(primeiroIncluido([], ['5', '70'], ['5', '70', '71', '72']).id, '71')
  assert.equal(primeiroIncluido([], ['5', '70'], ['5', '70']), null)
})

// v0.41.0: processo longo abre só as pastas fechadas logo antes da aberta (até 2), não todas.
const { lerPastas, pastasParaAbrir, lerArvore } = require('../comum/sei.js')
test('lerPastas lê o endereço e os protocolos de cada pasta', () => {
  const texto = "Pastas[49] = [];\n  Pastas[49]['link'] = 'controlador.php?acao=procedimento_paginar&amp;no_pai=PASTA49';\n  Pastas[49]['protocolos'] = '1,2,3';"
  assert.deepEqual(lerPastas(texto), { 49: { link: 'controlador.php?acao=procedimento_paginar&no_pai=PASTA49', protocolos: '1,2,3' } })
})
test('pastasParaAbrir: só as 2 de antes da primeira já aberta, da mais nova para a mais antiga', () => {
  const numeros = Array.from({ length: 50 }, (_, i) => String(i + 1))
  assert.deepEqual(pastasParaAbrir(numeros, ['PASTA50', 'PASTA50']), [49, 48])
  assert.deepEqual(pastasParaAbrir(numeros, ['PASTA2']), [1])
  assert.deepEqual(pastasParaAbrir(numeros, ['', '']), [])
  assert.deepEqual(pastasParaAbrir(numeros, ['PASTA50'], 1), [49])
})
test('lerArvore guarda a pasta de cada documento', () => {
  const texto = 'Nos[100] = new infraArvoreNo("DOCUMENTO","3678632","PASTA50","l",null,"Nota","Nota","svg/documento_pdf.svg");\n'
  assert.equal(lerArvore(texto).documentos[0].pasta, 'PASTA50')
})

// v0.43.3 (spec juntar-funcao-ligada): os testes de cada cópia antiga, agora com a regra única.
test('funcaoLigada: "Automática" só na unidade da função; "sempre" e "desligada" em qualquer unidade', () => {
  const { funcaoLigada, UNIDADE_CGOC } = require('../comum/sei.js')
  const ligada = (opcao, nome, unidade) => funcaoLigada({ [nome]: opcao }, nome, unidade)
  // Direção-geral: lista de assinaturas e marca MINUTA.
  for (const nome of ['listaAssinaturas', 'minutaEdital']) {
    assert.equal(ligada('automatica', nome, 'PAL/REI/IFTO'), true)
    assert.equal(ligada('automatica', nome, ' pal/rei/ifto \n'), true)
    assert.equal(ligada('automatica', nome, 'CGOC/GAC/DAP/PAL/REI/IFTO'), false)
    assert.equal(ligada('automatica', nome, ''), false)
    assert.equal(ligada('sempre', nome, 'CGOC/GAC/DAP/PAL/REI/IFTO'), true)
    assert.equal(ligada('desligada', nome, 'PAL/REI/IFTO'), false)
  }
  // CCL: Compras IFTO (D7) e formatação da AGU.
  for (const nome of ['comprasIfto', 'formatacaoAgu']) {
    assert.equal(ligada('automatica', nome, ' ccl/gac/dap/pal/rei/ifto '), true)
    assert.equal(ligada('automatica', nome, 'CGOC/GAC/DAP/PAL/REI/IFTO'), false)
    assert.equal(ligada('sempre', nome, 'CGOC/GAC/DAP/PAL/REI/IFTO'), true)
    assert.equal(ligada('desligada', nome, 'CCL/GAC/DAP/PAL/REI/IFTO'), false)
  }
  // CEF: Ordens Bancárias.
  assert.equal(ligada('automatica', 'ordensBancarias', 'CEF/DAP/PAL/REI/IFTO'), true)
  assert.equal(ligada('automatica', 'ordensBancarias', 'CGOC/GAC/DAP/PAL/REI/IFTO'), false)
  // Sem opções: nada ligado fora da unidade.
  assert.equal(funcaoLigada(undefined, 'comprasIfto', ''), false)
  assert.equal(UNIDADE_CGOC, 'CGOC/GAC/DAP/PAL/REI/IFTO')
})

test('ehCgoc usa a unidade da CGOC de comum/sei.js', () => {
  const { ehCgoc } = require('../comum/sicaf.js')
  assert.equal(ehCgoc('CGOC/GAC/DAP/PAL/REI/IFTO'), true)
  assert.equal(ehCgoc(' cgoc/gac/dap/pal/rei/ifto '), true)
  assert.equal(ehCgoc('GLIC/GAC/DAP/PAL/REI/IFTO'), false)
  assert.equal(ehCgoc(''), false)
})

test('v0.46.0: documentosIncluidos dá os documentos da inclusão na ordem da árvore', () => {
  const { documentosIncluidos } = require('../comum/sei.js')
  // só novos (salvos nulos ou sem link): ordem da árvore
  assert.deepEqual(documentosIncluidos([null, { id: '' }], ['5'], ['5', '9', '7']), ['9', '7'])
  // ordem da árvore diferente da ordem do número interno
  assert.deepEqual(documentosIncluidos([{ id: '7', link: 'x' }, { id: '9', link: 'y' }], ['5'], ['5', '9', '7']), ['9', '7'])
  // novo mais existente que recebeu arquivo
  assert.deepEqual(documentosIncluidos([{ id: '5', alterado: true, link: 'x' }, { id: '8', link: 'y' }], ['5'], ['5', '8']), ['5', '8'])
  assert.deepEqual(documentosIncluidos([{ id: '5' }, null], ['5'], ['5', '8']), ['5', '8'])
  // link de documento antigo, sem ter sido alterado: fora
  assert.deepEqual(documentosIncluidos([{ id: '5', link: 'x' }, { id: '8', link: 'y' }], ['5'], ['5', '8', '9']), ['8', '9'])
  // salvo que a árvore ainda não mostra (pasta fechada) vai no fim
  assert.deepEqual(documentosIncluidos([{ id: '20', link: 'x' }, { id: '8', link: 'y' }], ['5'], ['5', '8']), ['8', '20'])
  // um só = a chamadora não abre janela; nada incluído = vazio
  assert.deepEqual(documentosIncluidos([{ id: '8', link: 'y' }], ['5'], ['5', '8']), ['8'])
  assert.deepEqual(documentosIncluidos([], ['5'], ['5']), [])
  assert.deepEqual(documentosIncluidos(undefined, undefined, undefined), [])
})

// v0.60.13 (processo 23236.023830/2025-11): o Sicaf entrou num documento em branco de uma pasta fechada; a árvore nova
// abriu essa pasta e os documentos antigos dela pareciam incluídos agora.
test('v0.60.13: documentosIncluidos deixa de fora os antigos da pasta que abriu', () => {
  const { documentosIncluidos } = require('../comum/sei.js')
  assert.deepEqual(documentosIncluidos([{ id: '15', alterado: true, link: 'x' }], ['21', '22'], ['10', '11', '15', '16']), ['15'])
  // um novo com link e um sem: só o mais novo completa a conta
  assert.deepEqual(documentosIncluidos([{ id: '23', link: 'x' }, null], ['21', '22'], ['10', '11', '21', '22', '23', '24']), ['23', '24'])
  // vazio de uma pasta fechada, mais antigo que o novo que aparece: é o primeiro
  assert.deepEqual(documentosIncluidos([{ id: '23', link: 'x' }, { id: '15' }], ['15', '22'], ['22', '23']), ['15', '23'])
  // link do documento que estava aberto (repetido): conta como sem link
  assert.deepEqual(documentosIncluidos([{ id: '23', link: 'x' }, { id: '23', link: 'x' }], ['22'], ['10', '22', '23', '24']), ['23', '24'])
})

// v0.55.7: documento cancelado não tem arquivo, mas não é "documento vazio": fica fora de documentos.
test('lerArvore separa o documento cancelado, para não receber arquivo', () => {
  const texto = 'Nos[1] = new infraArvoreNo("DOCUMENTO","11","P","l",null,"Anexo Instrumento de Cobrança NF nº 477","Documento Cancelado: erro","svg/documento_cancelado.svg?25");\n' +
    'Nos[2] = new infraArvoreNo("DOCUMENTO","12","P","l",null,"Nota","Nota","svg/documento_pdf.svg");\n'
  const lida = lerArvore(texto)
  assert.deepEqual(lida.documentos.map(doc => doc.id), ['12'])
  assert.deepEqual(lida.cancelados.map(doc => doc.id), ['11'])
})
