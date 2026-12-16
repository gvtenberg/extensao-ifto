// Spec testes-no-navegador (etapa 5, grupo B, parte 1): Sicaf e Consulta sem PDF, completar o Sicaf em branco, CNPJ selecionado.
// Os sites de fora ficam bloqueados: o resultado da busca é entregue pelo próprio teste (recado sicafPronto do fundo).
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, botoesDaBarra, faltam, configurar, fingirPermissao, seiFalso, comConsola } = require('./ajudantes.js')
const { esperarBotao, clicarNaBarra, janelasAbertas, esperarJanela, clicarNaJanela, comecarBusca, entregar, menuDoCnpj, selecionar, clicarNoBotaoDoCnpj, tarefaDoSicaf, OUTRA_UNIDADE } = require('./sei-listas-b-ajuda.js')

// Processo com Sicaf e Consulta sem PDF (nome da empresa na árvore), Anexo em branco e a Folha 299 depois.
const SEM_PDF = 'paginas-sei/SEI - 23236.003379_2026-99.html'
const CNPJ_QUALIVIDROS = '06003551000195'

test('T95 – Sicaf e Consulta sem PDF antes da Folha: botão vermelho na barra e, ao clicar, como anexar o PDF à mão', { skip: faltam(SEM_PDF) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirSei(r, SEM_PDF)
    const { achado, lista } = await esperarBotao(pagina, /Sem PDF/)
    assert.equal(achado, 'Sem PDF: 2 documentos', comConsola(r, lista))
    // Cor e dica (o que aparece ao clicar é a mesma frase, num alert).
    const botao = await pagina.evaluate(() => {
      const b = [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(b => /Sem PDF/.test(b.textContent))
      return { cor: getComputedStyle(b).color, dica: b.title }
    })
    assert.equal(botao.cor, 'rgb(155, 28, 28)', 'vermelho')
    assert.match(botao.dica, /Sicaf sem PDF: QUALIVIDROS DISTRIBUIDORA LTDA/)
    assert.match(botao.dica, /Consulta sem PDF: QUALIVIDROS DISTRIBUIDORA/)
    // R4: o aviso é o último da barra (depois de Ordens Bancárias e dos outros botões).
    assert.match((await botoesDaBarra(pagina)).at(-1), /Sem PDF/, comConsola(r, await botoesDaBarra(pagina)))
    const dialogo = new Promise(resolve => pagina.once('dialog', d => { const m = d.message(); d.dismiss().then(() => resolve(m)) }))
    await clicarNaBarra(pagina, /Sem PDF/)
    const texto = await dialogo
    assert.match(texto, /Anexe o PDF no SEI: clique no documento e em "Alterar Documento Externo"\./)
  } finally { await r.fechar() }
})

// Notas do SICAF/Consulta já em branco no processo (documento vazio 3412490 e 3412491): o ateste e a nota da empresa são postos no lugar.
const ATESTE_TEXTO = 'Empresa: QUALIVIDROS DISTRIBUIDORA LTDA\nCNPJ: 06.003.551/0001-95\nNúmero da nota fiscal: 000.037.203\nValor da nota fiscal: R$ 1.894,53\n'

// Anota cada pedido de criar ou alterar documento do SEI falso (o ajudante seiFalso responde depois).
async function contarAcoes (r) {
  const acoes = []
  await r.contexto.route(u => /acao=(documento_escolher_tipo|documento_receber|documento_alterar_recebido)/.test(u.search) && !u.searchParams.get('salvo'), rota => {
    const p = rota.request()
    acoes.push(p.method() + ' ' + new URL(p.url()).searchParams.get('acao'))
    return rota.fallback()
  })
  return acoes
}

test('T94 – Completar o Sicaf sem PDF depois: a janela diz "no Sicaf em branco", nenhum documento novo e o mesmo Sicaf ganha o PDF e o nome', { skip: faltam(SEM_PDF) }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    await seiFalso(r)
    const acoes = await contarAcoes(r)
    await configurar(r, { documentosCnpj: 'sicaf,simples' })
    const pagina = await abrirSei(r, SEM_PDF)
    await esperarBotao(pagina, /Sem PDF/)
    await menuDoCnpj(r, '06.003.551/0001-95', ATESTE_TEXTO)
    const caixas = await esperarJanela(pagina, /SICAF \(documento vazio 3412490\)/)
    assert.ok(caixas.janela, 'janela do CNPJ sem o Sicaf em branco: ' + JSON.stringify(caixas.janelas.map(j => j.texto)) + ' Console: ' + r.consola.join(' | '))
    const tarefa = await comecarBusca(r, pagina, 'Incluir')
    await entregar(r, [{ cnpj: CNPJ_QUALIVIDROS, sicaf: 'ok', simples: 'ok', nome: 'QUALIVIDROS DISTRIBUIDORA LTDA' }], tarefa.idAbaSei)
    const { janela, janelas } = await esperarJanela(pagina, /Será incluído/)
    assert.ok(janela, 'janela do que incluir não abriu: ' + JSON.stringify(janelas) + ' Console: ' + r.consola.join(' | '))
    assert.match(janela.texto, /Sicaf QUALIVIDROS DISTRIBUIDORA LTDA \(com o PDF\) – no Sicaf em branco 3412490/, janela.texto)
    assert.deepEqual(r.salvos, [], 'gravou no SEI antes do clique em Incluir')
    // O PDF de teste não é o SICAF desta empresa: a janela pede o segundo clique.
    await clicarNaJanela(pagina, 'Incluir no processo (2)')
    await clicarNaJanela(pagina, 'Incluir mesmo assim')
    for (let i = 0; i < 40 && r.salvos.length < 2; i++) await pagina.waitForTimeout(150)
    assert.equal(r.salvos.length, 2, 'Sicaf e Consulta salvos. Console: ' + r.consola.join(' | '))
    assert.deepEqual(r.salvos.map(s => [s.txtNomeArvore, Boolean(s.hdnAnexos)]), [['QUALIVIDROS DISTRIBUIDORA LTDA', true], ['Simples Nacional QUALIVIDROS DISTRIBUIDORA LTDA', true]], 'o mesmo Sicaf e a mesma Consulta ganham nome e PDF')
    assert.ok(acoes.length && acoes.every(a => /documento_alterar_recebido/.test(a)), 'só alterou os documentos que já existiam, não criou outro: ' + acoes.join(', '))
  } finally { await r.fechar() }
})

// ---------- CNPJ selecionado num documento do SEI ----------
const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const CNPJ_FATURAS = '05.929.934/0001-26'

test('T49 – CNPJ selecionado: um documento nas configurações busca direto; vários abrem a janela com "CNPJ válido."; texto que não é CNPJ não mostra o botão', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    await configurar(r, { documentosCnpj: 'sicaf,simples' })
    let pagina = await abrirSei(r, DUAS_FATURAS)
    await pagina.waitForTimeout(2000)
    assert.equal(await selecionar(pagina, 'texto qualquer 123'), '', 'botão num texto que não é CNPJ')
    assert.equal(await selecionar(pagina, '05.929.934/0001-2'), '', 'botão num CNPJ incompleto')
    assert.match(await selecionar(pagina, CNPJ_FATURAS), /Incluir documentos$/, comConsola(r, 'botão com dois documentos'))
    await clicarNoBotaoDoCnpj(pagina)
    const varios = await esperarJanela(pagina, /Incluir documentos do CNPJ/)
    assert.ok(varios.janela, 'janela com as caixas não abriu: ' + JSON.stringify(varios.janelas) + ' Console: ' + r.consola.join(' | '))
    assert.deepEqual(varios.janela.campos, [CNPJ_FATURAS], 'campo com o CNPJ')
    assert.ok(varios.janela.avisos.some(a => /^verde: CNPJ (válido|conferido com a nota fiscal)\./.test(a)), 'mensagem do CNPJ: ' + varios.janela.avisos.join(' | '))
    assert.equal(varios.janela.caixas.length, 3, 'uma caixa por documento e a da Folha')
    assert.equal(await tarefaDoSicaf(r), null, 'com vários documentos a busca não começa sozinha')
    await pagina.close()
    // Um documento só: a busca começa direto, sem a janela das caixas.
    await configurar(r, { documentosCnpj: 'sicaf' })
    pagina = await abrirSei(r, DUAS_FATURAS)
    await pagina.waitForTimeout(2000)
    assert.match(await selecionar(pagina, CNPJ_FATURAS), /Incluir SICAF$/, comConsola(r, 'botão com um documento'))
    await clicarNoBotaoDoCnpj(pagina)
    const tarefa = await comecarBusca(r, pagina, null)
    assert.deepEqual([tarefa.doSicaf, tarefa.doSimples.length], [['05929934000126'], 0], 'busca só do SICAF deste CNPJ')
  } finally { await r.fechar() }
})

test('T57 – CNPJ selecionado vai ao SICAF: o SICAF desse CNPJ é buscado e o PDF que volta é incluído no processo', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    await seiFalso(r)
    await configurar(r, { documentosCnpj: 'sicaf' })
    const pagina = await abrirSei(r, DUAS_FATURAS)
    await pagina.waitForTimeout(2000)
    await selecionar(pagina, CNPJ_FATURAS)
    await clicarNoBotaoDoCnpj(pagina)
    const tarefa = await comecarBusca(r, pagina, null)
    assert.deepEqual(tarefa.doSicaf, ['05929934000126'], 'SICAF buscado para o CNPJ selecionado')
    assert.ok(tarefa.idAbaSicaf, 'a aba do SICAF foi aberta pela extensão')
    await entregar(r, [{ cnpj: '05929934000126', sicaf: 'ok', simples: 'sem' }], tarefa.idAbaSei)
    const { janela, janelas } = await esperarJanela(pagina, /Será incluído/)
    assert.ok(janela, 'o PDF não voltou para o SEI: ' + JSON.stringify(janelas) + ' Console: ' + r.consola.join(' | '))
    assert.match(janela.texto, /Sicaf EMPRESA TESTE LTDA \(com o PDF\)/)
    await clicarNaJanela(pagina, 'Incluir no processo (1)')
    for (let i = 0; i < 40 && !r.salvos.length; i++) await pagina.waitForTimeout(150)
    assert.deepEqual(r.salvos.map(s => [s.txtNomeArvore, Boolean(s.hdnAnexos)]), [['EMPRESA TESTE LTDA', true]], 'Sicaf com o PDF gravado')
  } finally { await r.fechar() }
})

test('T81 – CNPJ selecionado: na CGOC o botão abre a janela com as caixas; em outra unidade, com só o SICAF marcado, o botão é "Incluir SICAF" e a busca começa direto', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    // CGOC, "Automática", sem escolha gravada: os documentos de antes (SICAF e Simples).
    await configurar(r, { incluirSicaf: 'automatica', documentosCnpj: '' })
    let pagina = await abrirSei(r, DUAS_FATURAS)
    await pagina.waitForTimeout(2000)
    assert.match(await selecionar(pagina, CNPJ_FATURAS), /Incluir documentos$/, comConsola(r, 'botão na CGOC'))
    await clicarNoBotaoDoCnpj(pagina)
    const cgoc = await esperarJanela(pagina, /Incluir documentos do CNPJ/)
    assert.ok(cgoc.janela && cgoc.janela.caixas.length >= 2, 'janela das caixas na CGOC: ' + JSON.stringify(cgoc.janelas))
    await pagina.close()
    // Outra unidade com só o SICAF marcado (v0.55.0: sem "Sempre ligada"): "Incluir SICAF", e a busca começa direto.
    await r.contexto.addInitScript(OUTRA_UNIDADE)
    await configurar(r, { incluirSicaf: 'automatica', documentosCnpj: 'sicaf' })
    pagina = await abrirSei(r, DUAS_FATURAS)
    await pagina.waitForTimeout(2000)
    assert.match(await selecionar(pagina, CNPJ_FATURAS), /Incluir SICAF$/, comConsola(r, 'botão em outra unidade'))
    await clicarNoBotaoDoCnpj(pagina)
    const tarefa = await comecarBusca(r, pagina, null)
    assert.deepEqual(tarefa.doSicaf, ['05929934000126'], 'busca direta em outra unidade')
  } finally { await r.fechar() }
})

test('T64 – Fora da CGOC, "Automática" e nenhum documento marcado: sem botão ao selecionar; o menu abre a janela "nenhum documento marcado" com "Abrir configurações"', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await r.contexto.addInitScript(OUTRA_UNIDADE)
    await configurar(r, { incluirSicaf: 'automatica', documentosCnpj: 'nenhum' })
    const pagina = await abrirSei(r, DUAS_FATURAS)
    await pagina.waitForTimeout(2000)
    assert.equal(await selecionar(pagina, CNPJ_FATURAS), '', 'o botão não deve aparecer')
    await menuDoCnpj(r, CNPJ_FATURAS)
    const { janela, janelas } = await esperarJanela(pagina, /Nenhum documento está marcado/)
    assert.ok(janela, 'sem a janela do menu: ' + JSON.stringify(janelas) + ' Console: ' + r.consola.join(' | '))
    assert.equal((await janelasAbertas(pagina)).find(j => /Nenhum documento/.test(j.texto)).titulo, 'Incluir documentos do CNPJ')
    assert.ok(janela.botoes.includes('Abrir configurações'), janela.botoes.join(', '))
  } finally { await r.fechar() }
})

// ---------- Sicaf e Consulta que já estão no processo ----------
const PROCESSO_RG = 'paginas-sei/SEI - 23236.010039_2022-91.html'
const PDFS_RG = {
  'Sicaf RG SEGURANCA E VIGILANCIA LTDA (3400098)': 'notas-fiscais/sicaf-3400098.pdf',
  'Consulta Simples Nacional RG SEGURANCA E VIGILANCIA LTDA (3400099)': 'notas-fiscais/consulta-3400099.pdf',
  'Nota fiscal nº 2026-1238': 'notas-fiscais/NOTA_1238___IFTO_PALMAS.pdf',
  'Ateste Fatura Serviços 3388682': 'paginas-sei/ateste-processo-23236.010039.2022-91.html'
}
const ATESTE_RG = 'Empresa: RG SEGURANÇA E VIGILÂNCIA LTDA\nCNPJ: 13.019.295/0002-70\nNúmero da nota fiscal: 2026-1238\n'

test('T85 – Sicaf e Consulta que já estão no processo: sem o aviso "sem SICAF ou Simples" e, com o CNPJ selecionado, a janela diz "já tem" e nenhum site abre', { skip: faltam(PROCESSO_RG, ...Object.values(PDFS_RG)) }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    await configurar(r, { documentosCnpj: 'sicaf,simples' })
    const pagina = await abrirSei(r, PROCESSO_RG, { arquivos: PDFS_RG })
    const { lista } = await esperarBotao(pagina, /^Folha de Encaminhamento$/)
    await pagina.waitForTimeout(3000)
    const barra = await botoesDaBarra(pagina)
    assert.ok(!barra.some(b => /sem SICAF|sem PDF/.test(b)), 'aviso depois de recarregar: ' + barra.join(', ') + lista.join())
    await menuDoCnpj(r, '13.019.295/0002-70', ATESTE_RG)
    const { janela, janelas } = await esperarJanela(pagina, /já tem/)
    assert.ok(janela, 'janela do CNPJ sem o "já tem": ' + JSON.stringify(janelas.map(j => j.texto)) + ' Console: ' + r.consola.join(' | '))
    assert.match(janela.texto, /SICAF – já tem: Sicaf RG SEGURANCA E VIGILANCIA LTDA \(3400098\)/)
    assert.match(janela.texto, /Simples Nacional – já tem: Consulta Simples Nacional RG SEGURANCA E VIGILANCIA LTDA \(3400099\)/)
    assert.deepEqual(janela.caixas.map(c => c.marcada), [false, false, false], 'o que já está no processo vem desmarcado')
    await clicarNaJanela(pagina, 'Incluir')
    const de_novo = await esperarJanela(pagina, /Marque pelo menos um documento/)
    assert.ok(de_novo.janela, 'sem o pedido de marcar um documento')
    assert.equal(await tarefaDoSicaf(r), null, 'a busca não começou')
    assert.deepEqual(r.bloqueados.filter(u => /comprasnet|receita/.test(u)), [], 'nenhum site abriu')
  } finally { await r.fechar() }
})
