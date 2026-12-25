// Spec testes-no-navegador (H3): T71 (nota da HM lida pelo texto), T404 e T63.
// Processo 23236.023830/2025-11 (nota 3626 da HM, ateste 3384848): a árvore servida ganha nomes trocados para criar o cenário.
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, faltam, configurar, fingirPermissao, seiFalso, comConsola } = require('./ajudantes.js')
const { esperarBotao, clicarNaBarra, esperarJanela, clicarNaJanela, abrirProcesso } = require('./pecas-grupo-c.js')
const { comecarBusca, entregar } = require('./sei-listas-b-ajuda.js')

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
    assert.doesNotMatch(janela.texto, /Não encontrei o ateste/, 'o ateste da nota não foi achado: ' + janela.texto)
  } finally { await r.fechar() }
})

// ---------- T63: Sicaf, Consulta e Anexo em branco (criados antes) e a janela de inclusão ----------
// A HM tem os três documentos em branco (sem nome nem PDF) depois da nota e do ateste, e não há Folha depois deles.
// Troca da árvore servida feita por função (abrirProcesso aceita só texto: Symbol.split deixa a troca editar o texto inteiro).
const emBranco = (k, nomeNovo) => ({
  [Symbol.split]: texto => [texto.split('\n').map(linha => {
    if (linha.startsWith(`Nos[${k}] = `)) return linha.replace(/svg\/documento_pdf\.svg\?25/g, 'svg/documento_sem_conteudo.svg?25').replace(/"(Sicaf|Consulta Simples Nacional|Anexo Instrumento de Cobran.{1,2}a)[^"]*"/g, `"${nomeNovo}"`)
    if (linha.startsWith(`Nos[${k}].acoes = `)) return linha.replace('acao=documento_consultar_recebido', 'acao=documento_alterar_recebido').replace(/Consultar Documento Externo/g, 'Alterar Documento Externo')
    if (linha.startsWith(`Nos[${k}].src = `)) return linha.replace(/controlador\.php\?acao=documento_download_anexo[^']*/, 'controlador.php?acao=documento_consultar_recebido')
    return linha
  }).join('\n')]
})
const TRES_EM_BRANCO = [[emBranco(184, 'Sicaf (3385629)'), ''], [emBranco(185, 'Consulta (3385630)'), ''], [emBranco(186, 'Anexo (3385631)'), ''],
  ['Folha de Encaminhamento 278 (3400027)', 'Outro 3400027'], ['Folha de Encaminhamento 281 (3400095)', 'Outro 3400095'],
  ['Nota fiscal nº 002.195 ARNOU ARAUJO ROCHA (3387366)', 'Outro 3387366'], ['Nota fiscal nº 002.190 ARNOU ARAUJO ROCHA (3387376)', 'Outro 3387376']]
test('parte do T63 – Sicaf, Consulta e Anexo em branco: a janela diz "no Sicaf em branco", "no Consulta em branco" e "no Anexo em branco"; ao incluir, os mesmos três documentos ganham nome e PDF (nenhum documento novo)', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    await seiFalso(r, { processo: '3237278' })
    const acoes = []
    await r.contexto.route(u => /acao=(documento_escolher_tipo|documento_receber|documento_alterar_recebido)/.test(u.search) && !u.searchParams.get('salvo'), rota => {
      acoes.push(new URL(rota.request().url()).searchParams.get('acao'))
      return rota.fallback()
    })
    const pagina = await abrirProcesso(r, PROCESSO, { arquivos: ARQUIVOS, trocas: TRES_EM_BRANCO })
    await esperarBotao(pagina, /– Buscar$/, 20000)
    await clicarNaBarra(pagina, /– Buscar$/)
    const aberta = await esperarJanela(pagina, /Buscar SICAF e Simples/)
    assert.ok(aberta.janela, comConsola(r, aberta.janelas.map(j => j.texto)))
    // v0.64.0: a nota 3626 já tem Ordem Bancária neste processo (vermelho): a busca pede o segundo clique.
    await clicarNaJanela(pagina, aberta.janela.botoes.find(b => /^Buscar SICAF e Simples/.test(b.texto)).texto)
    await clicarNaJanela(pagina, 'Continuar mesmo assim')
    const tarefa = await comecarBusca(r, pagina)
    await entregar(r, [{ cnpj: '14159957000602', sicaf: 'ok', simples: 'ok', nome: 'HM COMERCIO IMPORTACAO E EXPORTACAO LTDA' }], tarefa.idAbaSei)
    const { janela, janelas } = await esperarJanela(pagina, /Será incluído/)
    assert.ok(janela, comConsola(r, janelas.map(j => j.texto)))
    assert.match(janela.texto, /Sicaf HM COMERCIO IMPORTACAO E EXPORTACAO LTDA \(com o PDF\) – no Sicaf em branco 3385629/, janela.texto)
    assert.match(janela.texto, /Consulta Simples Nacional HM COMERCIO IMPORTACAO E \(com o PDF\) – no Consulta em branco 3385630/, janela.texto)
    assert.match(janela.texto, /Anexo Instrumento de Cobrança NF nº 3\.626 HM COMERCIO – no Anexo em branco 3385631/, janela.texto)
    assert.deepEqual(r.salvos, [], 'gravou no SEI antes do clique em Incluir')
    // O PDF de teste não é o SICAF desta empresa: a janela pede o segundo clique.
    await clicarNaJanela(pagina, 'Incluir no processo (3)')
    await clicarNaJanela(pagina, 'Incluir mesmo assim')
    for (let i = 0; i < 60 && r.salvos.length < 3; i++) await pagina.waitForTimeout(150)
    assert.equal(r.salvos.length, 3, comConsola(r, 'documentos salvos: ' + r.salvos.length))
    assert.deepEqual(r.salvos.map(s => [s.txtNomeArvore.replace(/[^\x20-\x7e]/g, '?'), Boolean(s.hdnAnexos)]), [
      ['HM COMERCIO IMPORTACAO E EXPORTACAO LTDA', true],
      ['Simples Nacional HM COMERCIO IMPORTACAO E', true],
      ['Instrumento de Cobran?a NF n? 3.626 HM COMERCIO', false]
    ], 'nome e PDF dos três em branco')
    assert.ok(acoes.length && acoes.every(a => a === 'documento_alterar_recebido'), 'só alterou os documentos que já existiam, não criou outro: ' + acoes.join(', '))
  } finally { await r.fechar() }
})
