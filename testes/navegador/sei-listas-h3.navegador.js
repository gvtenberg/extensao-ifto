// Spec testes-no-navegador (H3): T71 (nota da HM lida pelo texto), T404 e T63.
// Processo 23236.023830/2025-11 (nota 3626 da HM, ateste 3384848): a árvore servida ganha nomes trocados para criar o cenário.
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, faltam, configurar, fingirPermissao, seiFalso, comConsola } = require('./ajudantes.js')
const { esperarBotao, clicarNaBarra, esperarJanela, abrirProcesso } = require('./pecas-grupo-c.js')

const PROCESSO = 'paginas-sei/SEI - 23236.023830_2025-11.html'
const NOTA_HM = 'paginas-sei/Nota-HM-3626.pdf'
const ATESTE_HM = 'paginas-sei/ateste-nota-HM-3384848.html'
const ARQUIVOS = { 'Nota fiscal nº 3.626': NOTA_HM, 'Ateste Fatura Materiais 3384848': ATESTE_HM }
const SEM = faltam(PROCESSO, NOTA_HM, ATESTE_HM)
// A HM fica sem Sicaf, Consulta e Anexo, e as Folhas de depois (278 e 281) somem: a nota 3626 e o ateste ficam depois da última Folha.
const SEM_SICAF_HM = [
  ['Sicaf HM COMERCIO IMPORTACAO E EXPORTACAO (3385629)', 'Outro 3385629'],
  ['Consulta Simples Nacional HM COMERCIO IMPORTACAO E (3385630)', 'Outro 3385630'],
  ['Anexo Instrumento de Cobrança NF nº 3626 HM COMERCIO (3385631)', 'Outro 3385631'],
  ['Folha de Encaminhamento 278 (3400027)', 'Outro 3400027'],
  ['Folha de Encaminhamento 281 (3400095)', 'Outro 3400095'],
  ['Nota fiscal nº 002.195 ARNOU ARAUJO ROCHA (3387366)', 'Outro 3387366'],
  ['Nota fiscal nº 002.190 ARNOU ARAUJO ROCHA (3387376)', 'Outro 3387376']
]

test('T71 – Nota da HM lida pelo texto: "1 empresa sem SICAF ou Simples – Buscar" mostra o CNPJ 14.159.957/0006-02 da nota 3626, sem aviso de imagem nem "Não consegui ler a nota"', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    const pagina = await abrirProcesso(r, PROCESSO, { arquivos: ARQUIVOS, trocas: SEM_SICAF_HM })
    const barra = await esperarBotao(pagina, /– Buscar$/, 20000)
    assert.ok(barra.includes('1 empresa sem SICAF ou Simples – Buscar'), comConsola(r, barra))
    await clicarNaBarra(pagina, /– Buscar$/)
    const { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF e Simples/)
    assert.ok(janela, comConsola(r, janelas.map(j => j.texto)))
    assert.match(janela.texto, /Nota 3626 – HM COMERCIO IMPORTACAO E EXPORTACAO LTDA Ver a nota CNPJ: 14\.159\.957\/0006-02/, janela.texto)
    assert.doesNotMatch(janela.texto, /imagem|Não consegui ler a nota/i, 'aviso de nota ilegível: ' + janela.texto)
  } finally { await r.fechar() }
})
