// Spec testes-fracos-corrigir (arquivos novos de 07/12/2026): T313 (notas em pastas fechadas, processo 017252) e T372 (fatura 5971, CNPJ sem pontos).
const test = require('node:test')
const assert = require('node:assert')
require('./ajudantes.js').liberarPermissoesOpcionais()
const { abrirNavegador, faltam, fingirPermissao, comConsola } = require('./ajudantes.js')
const { esperarBotao, clicarNaBarra, esperarJanela, abrirProcesso } = require('./pecas-grupo-c.js')

// As notas só entram na busca se estão depois da última Folha de Encaminhamento: a Folha e os documentos do SICAF
// de depois das notas viram "Outro", para criar o cenário do cartão (2 empresas sem SICAF ou Simples).
const sem = ids => ids.map(([nome, id]) => [`${nome} (${id})`, `Outro ${id}`])

// ---------- T313: notas dentro das pastas fechadas da árvore ----------
const P17252 = 'paginas-sei/SEI - 23236.017252_2025-76.html'
const ARQ_17252 = {
  'Nota fiscal nº 9.852': 'notas-fiscais/009852.pdf', 'Nota fiscal nº 9.853': 'notas-fiscais/nota-9853.pdf', 'Nota fiscal nº 4.492': 'notas-fiscais/nota-4492.pdf',
  'Ateste Fatura Materiais 3398441': 'paginas-sei/3398441.html', 'Ateste Fatura Materiais 3398447': 'paginas-sei/3398447.html', 'Ateste Fatura Materiais 3399129': 'paginas-sei/3399129.html'
}
const SEM_17252 = sem([['Sicaf K.S. ARTIGOS ESPORTIVOS LTDA', '3400139'], ['Consulta Simples Nacional K.S. ARTIGOS ESPORTIVOS LTDA', '3400140'], ['Anexo Instrumento de Cobrança NF nº 9852 K.S. Artigos', '3400141'], ['Anexo Instrumento de Cobrança NF nº 9853 K.S. Artigos', '3400142'], ['Sicaf G A DA COSTA - ESPORTES LTDA', '3400143'], ['Consulta Simples Nacional G A DA COSTA - ESPORTES LTDA', '3400144'], ['Anexo Instrumento de Cobrança NF nº 4492 G A DA COSTA', '3400145'], ['Folha de Encaminhamento 289', '3400146']])
test('T313 – Notas em pasta fechada: "2 empresas sem SICAF ou Simples (3 notas) – Buscar" lista as notas 9852 e 9853 (K.S. Artigos Esportivos) e 4492 (G A da Costa), com os CNPJ de cada uma (processo 017252; a parte do processo 001586 do cartão é de 2022 e não existe mais na árvore)', { skip: faltam(P17252, ...Object.values(ARQ_17252)) }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    const pagina = await abrirProcesso(r, P17252, { arquivos: ARQ_17252, trocas: SEM_17252 })
    const barra = await esperarBotao(pagina, /– Buscar$/, 30000)
    assert.ok(barra.includes('2 empresas sem SICAF ou Simples (3 notas) – Buscar'), comConsola(r, barra))
    await clicarNaBarra(pagina, /– Buscar$/)
    const { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF e Simples/)
    assert.ok(janela, comConsola(r, janelas.map(j => j.texto)))
    assert.match(janela.texto, /Nota 9852 – K\.S\. Artigos Esportivos \(2026NE103\).*CNPJ: 19\.444\.651\/0001-07/, janela.texto)
    assert.match(janela.texto, /Nota 9853 – K\.S\. Artigos Esportivos \(2026NE104\).*CNPJ: 19\.444\.651\/0001-07/, janela.texto)
    assert.match(janela.texto, /Nota 4492 – G A DA COSTA \(2026NE101\).*CNPJ: 26\.290\.146\/0001-02/, janela.texto)
    assert.match(janela.texto, /Buscar SICAF e Simples de 2 empresas \(3 notas\)/, janela.texto)
  } finally { await r.fechar() }
})

// ---------- T372: fatura 5971 da Telecomunicações Brasília, CNPJ escrito sem pontos ----------
const P3685 = 'paginas-sei/SEI - 23236.003685_2025-44.html'
const FATURA_5971 = 'notas-fiscais/5971_IF_PALMAS_TO.pdf'
const ATESTE_5971 = 'paginas-sei/3406272.html'
const SEM_3685 = sem([['Sicaf TELECOMUNICACOES BRASILIA LTDA', '3409574'], ['Consulta Simples Nacional TELECOMUNICACOES BRASILIA LTDA', '3409575'], ['Anexo Instrumento de Cobrança NF nº 5971', '3409577'], ['Folha de Encaminhamento 296', '3409638']])
test('T372 – Fatura 5971: a linha mostra "Nota 5971 – " (não "Nota ? –"), sem aviso vermelho de tomador nem de CNPJ (18843645000151 sem pontos), e nenhuma mensagem usa "Não achei" (processo 003685, ateste 3406272)', { skip: faltam(P3685, FATURA_5971, ATESTE_5971) }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    const pagina = await abrirProcesso(r, P3685, { arquivos: { 'Nota fiscal nº 5971': FATURA_5971, 'Ateste Fatura Serviços 3406272': ATESTE_5971 }, trocas: SEM_3685 })
    await esperarBotao(pagina, /– Buscar$/, 30000)
    await clicarNaBarra(pagina, /– Buscar$/)
    const { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF e Simples/)
    assert.ok(janela, comConsola(r, janelas.map(j => j.texto)))
    // O texto depois do traço vem do nome do documento na árvore ("Nota fiscal nº 5971 Novembro/2026"), não da empresa: o cartão diz "nome da empresa" e está desatualizado.
    assert.match(janela.texto, /Nota 5971 – Novembro\/2026/, janela.texto)
    assert.match(janela.texto, /18\.843\.645\/0001-51/, 'CNPJ da empresa: ' + janela.texto)
    assert.doesNotMatch(janela.texto, /Nota \? –/, janela.texto)
    assert.doesNotMatch(janela.texto, /tomador|CNPJ do fornecedor|diferente/i, 'aviso de tomador ou de CNPJ: ' + janela.texto)
    assert.doesNotMatch(janela.texto, /Não achei/, janela.texto)
    assert.ok(!r.consola.some(l => /Não achei/.test(l)), comConsola(r, 'console com "Não achei"'))
  } finally { await r.fechar() }
})
