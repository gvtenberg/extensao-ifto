// T535 com os arquivos reais (processo 23236.023830/2025-11, ateste 3388446, notas 2195 e 2190 da Arnou Araujo Rocha, empenhos 2026NE167 e 2026NE171).
const test = require('node:test')
const assert = require('node:assert')
require('./ajudantes.js').liberarPermissoesOpcionais()
const { abrirNavegador, faltam, fingirPermissao, comConsola } = require('./ajudantes.js')
const { esperarBotao, clicarNaBarra, esperarJanela, abrirProcesso } = require('./pecas-grupo-c.js')

const P23830 = 'paginas-sei/SEI - 23236.023830_2025-11.html'
const ARQ = {
  'Nota fiscal nº 002.195': 'notas-fiscais/Nota-2195.pdf',
  'Nota fiscal nº 002.190': 'notas-fiscais/Nota-2190.pdf',
  'Ateste Fatura Materiais 3388446': 'paginas-sei/ateste-sei-3388446.html',
  // nomes salvos na árvore; as TROCAS os mostram como "Empenho …"
  'Ordem Bancária ARNOU ARAUJO - NF 2195': 'notas-fiscais/2026NE167.pdf',
  'Ordem Bancária ARNOU ARAUJO - NF 2190': 'notas-fiscais/2026NE171.pdf'
}
// As notas só entram na busca se estão depois da última Folha: a Folha e os documentos do SICAF viram "Outro"; as duas
// Ordens Bancárias viram os empenhos (o processo salvo não tem os dois).
const sem = ids => ids.map(([nome, id]) => [`${nome} (${id})`, `Outro ${id}`])
const TROCAS = [
  ...sem([['Sicaf A A ROCHA LTDA', '3400023'], ['Nota fiscal nº 3.626 HM COMERCIO IMPORTACAO E EXPORTACAO LTDA', '3384844'], ['Consulta Simples Nacional A A ROCHA LTDA', '3400024'], ['Anexo Instrumento de Cobrança NF nº 2195 ARNOU ARAUJO', '3400025'], ['Folha de Encaminhamento 278', '3400027'], ['Anexo Instrumento de Cobrança NF nº 2190 ARNOU ARAUJO', '3400094'], ['Folha de Encaminhamento 281', '3400095']]),
  ['Ordem Bancária ARNOU ARAUJO - NF 2190 (3400532)', 'Empenho 2026NE171 (3400532)'],
  ['Ordem Bancária ARNOU ARAUJO - NF 2195 (3400533)', 'Empenho 2026NE167 (3400533)']
]
const SKIP = faltam(P23830, ...Object.values(ARQ))

// O ateste trocou os números: citou a nota 2195 com R$ 273,70 (NE167) e a 2190 com R$ 440,96 (NE171), mas no PDF a 2195 vale R$ 440,96 e a 2190, R$ 273,70.
test('T535 (arquivos reais) – Ateste 3388446 com as notas 2195 e 2190: "Nota 2195 (R$ 440,96) acima do empenho 2026NE167 (R$ 273,70)"; a 2190 não tem aviso de valor; nada é gravado no SEI', { skip: SKIP }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    const pagina = await abrirProcesso(r, P23830, { arquivos: ARQ, trocas: TROCAS })
    const barra = await esperarBotao(pagina, /– Buscar$/, 30000)
    assert.ok(barra.includes('1 empresa sem SICAF ou Simples (2 notas) – Buscar'), comConsola(r, barra))
    await clicarNaBarra(pagina, /– Buscar$/)
    const { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF/)
    assert.ok(janela, comConsola(r, janelas.map(j => j.texto)))
    const [, nota2195, nota2190] = janela.texto.split(/(?=Nota 2195 –)|(?=Nota 2190 –)/)
    assert.ok(nota2195 && nota2190, janela.texto)
    assert.match(nota2195, /CNPJ: 29\.524\.989\/0001-14/, nota2195)
    assert.match(nota2195, /Nota 2195 \(R\$ 440,96\) acima do empenho 2026NE167 \(R\$ 273,70\)\./, nota2195)
    assert.match(nota2190, /CNPJ: 29\.524\.989\/0001-14/, nota2190)
    assert.doesNotMatch(nota2190, /acima do empenho|Empenho diferente/, nota2190)
    assert.ok(r.consola.some(l => /lida Empenho 2026NE167/.test(l)) && r.consola.some(l => /lida Empenho 2026NE171/.test(l)), comConsola(r, 'empenhos não lidos'))
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [], 'gravou no SEI')
  } finally { await r.fechar() }
})
