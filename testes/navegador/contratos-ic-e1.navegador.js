// Spec testes-no-navegador (etapa 6, grupo E): valor da nota no resumo do Instrumento de Cobrança (v0.47.0, T510–T515).
// Cada processo salvo já tem o Anexo do Instrumento de Cobrança: a cópia (copiarProcesso) tira o nome "Instrumento de
// Cobrança" dos Anexos para a nota voltar a ser oferecida. Nada é salvo: só se lê o resumo da janela.
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, copiarProcesso, configurar, faltam, esperar, esperarJanela, naJanela, comConsola, SALVOS } = require('./ajudantes.js')
const { gravarCopia, apagarCopia } = require('./copias.js')

const SEM_ANEXO_ORDEM = [[/Anexo Instrumento de Cobran.{1,2}a[^"(<]*/g, 'Anexo Outro '], [/Ordem Banc.{1,2}ria/g, 'Documento']]
const SEM_ANEXO = [...SEM_ANEXO_ORDEM, [/Folha de Encaminhamento/g, 'Folha Outra']]
const pasta = 'paginas-sei/'
const unico = () => `e1-${process.pid}-${Math.random().toString(36).slice(2, 6)}`

// Texto do corpo da última janela da extensão (sem o CSS do shadow DOM).
const corpoDaJanela = pagina => pagina.evaluate(() => {
  const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
  return h ? h.shadowRoot.querySelector('.corpo').innerText.replace(/\s+/g, ' ') : ''
})

// Abre o processo (cópia sem o nome do Instrumento de Cobrança nos Anexos), clica em "Instrumento de Cobrança", escolhe a nota
// e devolve o texto do resumo ("O que li da nota…") e os avisos da janela.
async function resumoDaNota ({ arquivo, processo, arquivos, nota, trocas = SEM_ANEXO }) {
  const copia = copiarProcesso(pasta + arquivo + '.html', unico(), trocas)
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true, contratosIc: [{ id: '1', processo, tipoLista: 'PRESTAÇÃO DE SERVIÇOS', contrato: '15/2024', cnpj: '', fornecedor: 'EMPRESA TESTE LTDA' }] })
    const pagina = await abrirSei(r, copia.rel, { arquivos })
    await esperar(pagina, async () => (await pagina.evaluate(() => { const b = document.querySelector('[data-extensao-ifto="barra"]'); return b && b.shadowRoot ? [...b.shadowRoot.querySelectorAll('.botoes button')].map(x => x.textContent.trim()) : [] })).includes('Instrumento de Cobrança'), 80)
    await pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(b => b.textContent.trim() === 'Instrumento de Cobrança').click())
    // A janela abre em "Lendo as notas…": com o computador carregado, a leitura passa dos 6 s do padrão.
    const comEscolha = x => Boolean(x) && x.botoes.some(b => /^Nota /.test(b.texto) || /^Abrir o cadastro/.test(b.texto))
    let j = await esperarJanela(pagina, comEscolha, 200)
    assert.ok(comEscolha(j), comConsola(r, 'a janela do Instrumento de Cobrança não mostrou as notas: ' + await corpoDaJanela(pagina)))
    if (j.botoes.some(b => /^Nota /.test(b.texto))) {
      assert.ok(j.botoes.some(b => b.texto.startsWith('Nota ' + nota)), comConsola(r, 'sem botão da nota ' + nota + ': ' + j.botoes.map(b => b.texto).join(' | ')))
      await naJanela(pagina, { clicar: 'Nota ' + nota })
    }
    j = await esperarJanela(pagina, x => /Valor: R\$/.test(x.texto), 200)
    assert.ok(j, comConsola(r, 'o resumo da nota não apareceu: ' + await corpoDaJanela(pagina)))
    const texto = await corpoDaJanela(pagina)
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [], 'gravou no SEI')
    return { texto, r }
  } finally { await r.fechar(); copia.apagar() }
}
const valorDoResumo = texto => (texto.match(/Valor: (R\$ [\d.]+,\d\d)/) || [])[1]

const P510 = 'SEI - 23236.010366_2024-12'
test('T510 – Fatura de telefone (nota 965): o resumo mostra "Valor R$ 344,12" e não 0,16', { skip: faltam(pasta + P510 + '.html', 'notas-fiscais/nota-965.pdf') }, async () => {
  const { texto } = await resumoDaNota({ arquivo: P510, processo: '23236.010366/2024-12', arquivos: { 'Nota fiscal 965': 'notas-fiscais/nota-965.pdf' }, nota: '965' })
  assert.equal(valorDoResumo(texto), 'R$ 344,12', texto)
  assert.doesNotMatch(texto, /Confira o valor/, texto)
  assert.doesNotMatch(texto, /0,16/, texto)
})

test('T510 – Fatura de telefone (CAMPUS_PALMAS): o resumo mostra "Valor R$ 330,78"', { skip: faltam(pasta + P510 + '.html', 'notas-fiscais/CAMPUS_PALMAS__8_.pdf') }, async () => {
  const { texto } = await resumoDaNota({ arquivo: P510, processo: '23236.010366/2024-12', arquivos: { 'Nota fiscal 965': 'notas-fiscais/CAMPUS_PALMAS__8_.pdf' }, nota: '965' })
  assert.equal(valorDoResumo(texto), 'R$ 330,78', texto)
})

const P511 = 'SEI - 23236.024751_2023-58'
const FALTA_511 = faltam(pasta + P511 + '.html', pasta + 'ateste-3403068.html', 'notas-fiscais/NF_n__547022_Abastecimento_Outubro_2026.pdf')
// O processo salvo não tem o ateste em HTML: usa-se o de outro processo (ateste-3403068) com o número e o valor trocados, só durante o teste.
async function abastecimentoComAteste (valor) {
  const ateste = `ateste-e1-${process.pid}-${Math.random().toString(36).slice(2, 6)}.html`
  const origem = fs.readFileSync(path.join(SALVOS, pasta + 'ateste-3403068.html'), 'utf8')
  const editado = origem.replace(/R\$ 334,12/g, 'R$ ' + valor).replace('<strong>965 </strong>', '<strong>547022 </strong>')
  assert.ok(editado.includes('R$ ' + valor) && editado.includes('<strong>547022 </strong>'), 'não consegui montar o ateste de teste')
  gravarCopia(pasta + ateste, editado, 'utf8')
  try {
    return (await resumoDaNota({
      arquivo: P511,
      processo: '23236.024751/2023-58',
      arquivos: { 'Nota fiscal nº 547022': 'notas-fiscais/NF_n__547022_Abastecimento_Outubro_2026.pdf', 'Ateste Fatura Serviços 3378442': pasta + ateste },
      // A nota 602341 (mais nova, sem arquivo) sai da lista; o ateste 3378442 passa a ser o último antes da nota.
      trocas: [...SEM_ANEXO, [/Nota fiscal n. 602341/g, 'Relatório 602341']],
      nota: '547022'
    })).texto
  } finally { apagarCopia(pasta + ateste) }
}
test('T511 – Abastecimento (NF 547022): valor bruto R$ 10.369,32; ateste de R$ 9.996,02 não gera o aviso "diferente do ateste"', { skip: FALTA_511 }, async () => {
  const texto = await abastecimentoComAteste('9.996,02')
  assert.equal(valorDoResumo(texto), 'R$ 10.369,32', texto)
  assert.doesNotMatch(texto, /diferente do ateste/, texto)
  // v0.64.0: o ateste foi lido e R$ 9.996,02 é o valor líquido da nota: o aviso é outro, só para o setor corrigir o ateste.
  assert.match(texto, /Atestada pelo valor líquido \(R\$ 9\.996,02\)/, texto)
})

test('T511 – Abastecimento com o ateste de outro valor (R$ 5.000,00, nem o bruto nem o líquido da nota): o aviso "diferente do ateste" aparece', { skip: FALTA_511 }, async () => {
  const texto = await abastecimentoComAteste('5.000,00')
  assert.equal(valorDoResumo(texto), 'R$ 10.369,32', texto)
  assert.match(texto, /diferente do ateste/, 'o ateste não foi lido: ' + texto)
})

const P512 = 'SEI - 23236.012593_2024-74'
test('T512 – Fatura de energia (008.979.801): o resumo mostra o valor bruto R$ 158.468,19', { skip: faltam(pasta + P512 + '.html', 'notas-fiscais/fatura-energia-008.979.801.pdf') }, async () => {
  const { texto } = await resumoDaNota({ arquivo: P512, processo: '23236.012593/2024-74', arquivos: { 'Fatura nº 008.979.801': 'notas-fiscais/fatura-energia-008.979.801.pdf' }, nota: '8979801' })
  assert.equal(valorDoResumo(texto), 'R$ 158.468,19', texto)
  assert.doesNotMatch(texto, /Confira o valor/, texto)
})

const P513 = 'SEI - 23236.010555_2024-87'
test('T513 – Boleto do CIEE: tipo "Boleto Bancário" e valor "R$ 782,10"', { skip: faltam(pasta + P513 + '.html', 'notas-fiscais/boleto-ciee.pdf') }, async () => {
  const { texto } = await resumoDaNota({ arquivo: P513, processo: '23236.010555/2024-87', arquivos: { 'Fatura nº 777 Boleto Nov/2026': 'notas-fiscais/boleto-ciee.pdf' }, trocas: [...SEM_ANEXO, [/Anexo Boleto - Nov\/2026/g, 'Fatura nº 777 Boleto Nov/2026']], nota: '777' })
  assert.equal(valorDoResumo(texto), 'R$ 782,10', texto)
  assert.match(texto, /Tipo: Boleto Bancário/, texto)
  assert.match(texto, /Número: 109\/69033573-4/, texto)
})

test('T513 – Boleto do CIEE com o nome do processo ("Boleto - Nov/2026", sem número): tipo, número "109/69033573-4" e valor vêm do PDF', { skip: faltam(pasta + P513 + '.html', 'notas-fiscais/boleto-ciee.pdf') }, async () => {
  // No processo o nome começa com "Anexo" (documento que não é nota): só essa palavra sai.
  const { texto } = await resumoDaNota({ arquivo: P513, processo: '23236.010555/2024-87', arquivos: { 'Boleto - Nov/2026': 'notas-fiscais/boleto-ciee.pdf' }, trocas: [...SEM_ANEXO, [/Anexo Boleto - Nov\/2026/g, 'Boleto - Nov/2026']], nota: '?' })
  assert.match(texto, /Tipo: Boleto Bancário .*Número: 109\/69033573-4 .*Valor: R\$ 782,10/, texto)
})

const P514 = 'SEI - 23236.003685_2025-44'
test('T514 – Nota 5971 (telecomunicação): o resumo mostra "Valor R$ 1.708,00"', { skip: faltam(pasta + P514 + '.html', 'notas-fiscais/5971_IF_PALMAS_TO.pdf') }, async () => {
  const { texto } = await resumoDaNota({ arquivo: P514, processo: '23236.003685/2025-44', arquivos: { 'Nota fiscal nº 5971': 'notas-fiscais/5971_IF_PALMAS_TO.pdf' }, nota: '5971' })
  assert.equal(valorDoResumo(texto), 'R$ 1.708,00', texto)
  assert.doesNotMatch(texto, /Confira o valor/, texto)
})

const P515 = 'SEI - 23236.024744_2023-56'
test('T515 – Notas Volus (Serviços e Produtos): valor lido R$ 4.598,49 (Produtos R$ 6.663,50) e aviso amarelo "Confira o valor: a nota tem R$ 11.261,99." nas duas; nas notas dos outros processos o aviso não aparece', { skip: faltam(pasta + P515 + '.html', 'notas-fiscais/NF_Volus_Servicos.pdf', 'notas-fiscais/NF_Volus_Produtos.pdf') }, async () => {
  const arquivos = { 'Nota fiscal nº 858563': 'notas-fiscais/NF_Volus_Produtos.pdf', 'Nota fiscal nº 858565': 'notas-fiscais/NF_Volus_Servicos.pdf' }
  const servicos = await resumoDaNota({ arquivo: P515, processo: '23236.024744/2023-56', arquivos, nota: '858565' })
  assert.equal(valorDoResumo(servicos.texto), 'R$ 4.598,49', servicos.texto)
  assert.match(servicos.texto, /Confira o valor: a nota tem R\$ 11\.261,99\./, servicos.texto)
  // A nota de Produtos (858563, R$ 6.663,50) é a outra metade da mesma fatura (6.663,50 + 4.598,49 = 11.261,99): o aviso vale para as duas.
  // Nas notas dos processos T510–T514 o aviso não aparece (conferido nos testes acima).
  const produtos = await resumoDaNota({ arquivo: P515, processo: '23236.024744/2023-56', arquivos, nota: '858563' })
  assert.equal(valorDoResumo(produtos.texto), 'R$ 6.663,50', produtos.texto)
  assert.match(produtos.texto, /Confira o valor: a nota tem R\$ 11\.261,99\./, produtos.texto)
})

// T355 (valores da fatura): a janela diz o que leu da fatura de água 28942859 (SANEATINS, processo 012601).
const P355 = 'SEI - 23236.012601_2024-82'
test('T355 – Fatura de água 28942859: "O que li da nota" traz Tipo Fatura, número 28942859, emissão 26/11/2026, referência 11/2026 e valor R$ 29.430,00', { skip: faltam(pasta + P355 + '.html', 'notas-fiscais/fatura-agua-28942859.pdf') }, async () => {
  const { texto } = await resumoDaNota({ arquivo: P355, processo: '23236.012601/2024-82', arquivos: { 'Fatura nº 28942859': 'notas-fiscais/fatura-agua-28942859.pdf' }, nota: '28942859' })
  assert.match(texto, /Tipo: Fatura Emissão: 26\/11\/2026 Número: 28942859 Mês de referência: 11\/2026 Valor: R\$ 29\.430,00/, texto)
})

// T352 (NF-e): o resumo da NF-e (DANFE) traz Série e Chave sem espaços (processo 021489, nota 7679; a 7600 saiu da árvore salva em 21/12/2026).
test('T352 – NF-e (DANFE 7600): "O que li da nota" traz Tipo Nota Fiscal Eletrônica, Número, Série e Chave de 44 números sem espaços', { skip: faltam(pasta + 'SEI - 23236.021489_2026-32.html', 'notas-fiscais/NOTA_7679.pdf') }, async () => {
  const { texto } = await resumoDaNota({ arquivo: 'SEI - 23236.021489_2026-32', processo: '23236.021489/2026-32', arquivos: { 'Nota fiscal 000.007.679': 'notas-fiscais/NOTA_7679.pdf' }, nota: '7679' })
  assert.match(texto, /Tipo: Nota Fiscal Eletrônica Emissão: 09\/12\/2026 Número: 7679 Série: 1 Chave: 17261206144922000159550010000076791000076805 Mês de referência: 12\/2026 Valor: R\$ 2\.691,80/, texto)
})
