// Spec testes-no-navegador (etapa 6, grupo D): Instrumento de Cobrança, cadastro no Contratos.gov.br (abrir sem salvar).
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, configurar, CONTRATO_SALVO, lerSalvo, respostaHtml, comConsola, esperar, FALTAM, faltam, abrirProcessoIc, esperarBotao, clicarNaBarra, janelasAbertas, esperarJanela, clicarNaJanela, limpar, buscarSoIc } = require('./ic-d-comum.js')
const e4 = require('./ic-e4-comum.js') // o cadastro com os scripts do site (o preenchimento chega ao fim)

const CADASTRO = 'paginas-contratos-instrumento-cobranca/Adicionar Instrumentos de cobrança __ Contratos.gov.br.html'
const CRIAR = '/meus-contratos/144270/instrumento-cobranca/create'
const FALTAM_CADASTRO = FALTAM || faltam(CADASTRO)

// O site do cadastro: o endereço de entrada automática leva à tela (como o site faz); a tela é a página salva.
function servirCadastro (r) {
  r.paginasContratos['/autenticarautomatica-v2'] = () => ({ status: 302, headers: { location: 'https://contratos.sistema.gov.br' + CRIAR } })
  r.paginasContratos[CRIAR] = () => respostaHtml(limpar(lerSalvo(CADASTRO)))
}

const digitados = r => r.pedidosContratos.map(p => (/__pesquisou\?q=(.*)$/.exec(p.url) || [])[1]).filter(q => q !== undefined)

test('T355 – Nota sem Instrumento de Cobrança: a extensão digita o número na caixa "Pesquisar...", e a mesma aba (sem fechar) vira a tela de cadastro; nota que já tem Instrumento de Cobrança: acha pela pesquisa, põe o PDF no Anexo e não abre cadastro', { skip: FALTAM_CADASTRO }, async () => {
  // Sem Instrumento no site: a aba da busca vira o cadastro.
  let r = await abrirNavegador()
  try {
    const pag = await abrirProcessoIc(r, {}, { semNota: ' 1238 ' })
    servirCadastro(r)
    await buscarSoIc(r, pag)
    await esperar(pag, async () => Boolean(r.contexto.pages().find(p => /\/create/.test(p.url()))), 200)
    const aba = r.contexto.pages().find(p => /\/create/.test(p.url()))
    assert.ok(aba, comConsola(r, r.contexto.pages().map(p => p.url())))
    assert.ok(digitados(r).includes('1238'), 'a extensão não digitou o número na caixa: ' + JSON.stringify(digitados(r)))
    assert.equal(r.contexto.pages().filter(p => /contratos\./.test(p.url())).length, 1, 'abriu mais de uma aba do Contratos.gov.br')
    let quadro
    for (let i = 0; i < 80 && !quadro; i++) { quadro = (await janelasAbertas(aba)).find(j => j.tipo === 'preencher-ic'); if (!quadro) await aba.waitForTimeout(250) }
    assert.ok(quadro, 'a tela de cadastro não ganhou o quadro da extensão')
    assert.match(quadro.texto, /Preenchendo o cadastro|Cadastro preenchido|Não preenchi/)
    assert.ok(!r.pedidosContratos.some(p => p.metodo === 'POST'), 'a extensão enviou um formulário ao site (não pode salvar)')
  } finally { await r.fechar() }
  // Com Instrumento no site (fora da primeira página da lista): acha pela pesquisa e não abre o cadastro.
  r = await abrirNavegador()
  try {
    const pag = await abrirProcessoIc(r)
    servirCadastro(r)
    await buscarSoIc(r, pag)
    const { janela, janelas } = await esperarJanela(pag, /Instrumento de Cobrança da nota 1238: nº 1238, Pendente/, 60000)
    assert.ok(janela, comConsola(r, janelas))
    assert.match(janela.texto, /Será incluído: Anexo Instrumento de Cobrança NF nº 2026 1238 \(com o PDF\) – no documento que já está no processo/)
    assert.ok(digitados(r).includes('1238'), 'não digitou o número: ' + JSON.stringify(digitados(r)))
    assert.ok(!r.contexto.pages().some(p => /\/create/.test(p.url())), 'abriu o cadastro')
  } finally { await r.fechar() }
})

test('T354 – Com a UASG do site diferente da do contrato salvo, o quadro diz "Não preenchi o cadastro" e pede para trocar a unidade (nada é preenchido)', { skip: FALTAM_CADASTRO }, async () => {
  const r = await abrirNavegador()
  try {
    const pag = await abrirProcessoIc(r, { contratosIc: [{ ...CONTRATO_SALVO, uasg: '999999' }] }, { semNota: ' 1238 ' })
    servirCadastro(r)
    await esperarBotao(pag, /^Instrumento de Cobrança$/)
    await clicarNaBarra(pag, /^Instrumento de Cobrança$/)
    const { janela, janelas } = await esperarJanela(pag, /Abrir o cadastro/, 60000)
    assert.ok(janela, comConsola(r, janelas))
    await clicarNaJanela(pag, 'Abrir o cadastro')
    await esperar(pag, async () => Boolean(r.contexto.pages().find(p => /\/create/.test(p.url()))), 200)
    const aba = r.contexto.pages().find(p => /\/create/.test(p.url()))
    assert.ok(aba, comConsola(r, r.contexto.pages().map(p => p.url())))
    let quadro
    for (let i = 0; i < 160 && !(quadro && /Não preenchi/.test(quadro.texto)); i++) { quadro = (await janelasAbertas(aba)).find(j => j.tipo === 'preencher-ic'); await aba.waitForTimeout(250) }
    assert.match(quadro && quadro.texto, /Não preenchi o cadastro/, comConsola(r, quadro))
    assert.match(quadro.texto, /UASG 999999.*Troque a unidade no site/)
    const campos = await e4.valores(aba)
    for (const nome of ['numero', 'emissao']) assert.equal(campos[nome], '', `preencheu "${nome}" com a unidade errada`)
  } finally { await r.fechar() }
})

test('T354 – Contrato com mais de um item: a primeira nota deixa o item em vermelho; o item que a pessoa escolhe fica guardado e a próxima nota do contrato já vem com ele', { skip: e4.FALTA }, async () => {
  const r = await abrirNavegador()
  try {
    await e4.servirCadastro(r) // dois itens no histórico
    const primeira = await e4.abrirCadastro(r)
    const q = await e4.esperarFim(primeira)
    assert.match(q && q.texto, /Falta \(campos com borda vermelha\):.*Itens do histórico: há mais de um item: escolha o certo/, comConsola(r, q))
    assert.equal(await primeira.evaluate(() => { const el = document.querySelector('[name="contratoitem_id"]'); return el.closest('[bp-field-wrapper]').style.outlineStyle }), 'solid', 'o item sem a borda vermelha')
    // A pessoa abre a lista do site e clica no segundo item: o site põe a linha dele na tabela e limpa a escolha na hora.
    const [, item] = e4.ITENS
    const nome = item.descricao_itens_para_inst_cobranca
    const postos = [] // itens que entraram na tabela do cadastro
    r.contexto.on('request', p => { const id = /carregarItensGrid/.test(p.url()) && new URL(p.url()).searchParams.get('saldohistoricoitem_id'); if (id) postos.push(id) })
    await primeira.evaluate(() => window.jQuery('[name="contratoitem_id"]').select2('open'))
    await primeira.locator('.select2-results__option', { hasText: nome }).dispatchEvent('mouseup')
    await esperar(primeira, async () => postos.length > 0)
    assert.deepEqual(postos, [String(item.id)], 'o site não pôs o item escolhido na tabela')
    const salvo = () => r.fundo.evaluate(async () => (await chrome.storage.local.get('configuracoes')).configuracoes.contratosIc[0]) // eslint-disable-line no-undef
    await esperar(primeira, async () => Boolean((await salvo()).itemIc))
    assert.equal((await salvo()).itemIc, nome, comConsola(r, 'a escolha não ficou guardada'))
    const contrato = await salvo()
    for (const p of r.contexto.pages().slice(1)) await p.close()
    // Outra nota do mesmo contrato.
    postos.length = 0
    const segunda = await e4.abrirCadastro(r, { contrato })
    const fim = await e4.esperarFim(segunda)
    assert.doesNotMatch(fim && fim.texto, /há mais de um item/, comConsola(r, fim))
    assert.deepEqual(postos, [String(item.id)], comConsola(r, 'não usou o item escolhido antes'))
  } finally { await r.fechar() }
})

test('T354 – A extensão não encontra o histórico do contrato: o item que a pessoa escolhe na tela também fica guardado', { skip: e4.FALTA }, async () => {
  const r = await abrirNavegador()
  try {
    await e4.servirCadastro(r)
    // O site ainda não trouxe os históricos.
    await r.contexto.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
      for (const opcao of document.querySelectorAll('[name="contratohistorico_id"] option')) if (opcao.value) opcao.remove()
    }))
    const aba = await e4.abrirCadastro(r)
    const q = await e4.esperarFim(aba)
    assert.match(q && q.texto, /Histórico do contrato: escolha na tela/, comConsola(r, q))
    const nome = e4.ITENS[1].descricao_itens_para_inst_cobranca
    await aba.evaluate(() => window.jQuery('[name="contratoitem_id"]').select2('open'))
    await aba.locator('.select2-results__option', { hasText: nome }).dispatchEvent('mouseup')
    const salvo = () => r.fundo.evaluate(async () => (await chrome.storage.local.get('configuracoes')).configuracoes.contratosIc[0]) // eslint-disable-line no-undef
    await esperar(aba, async () => Boolean((await salvo()).itemIc))
    assert.equal((await salvo()).itemIc, nome, comConsola(r, 'a escolha não ficou guardada'))
  } finally { await r.fechar() }
})

// Abre o cadastro da nota pela cópia de um processo salvo sem o Anexo do Instrumento de Cobrança; devolve os campos da tela.
async function camposDoCadastro ({ processo, numero, arquivos, nota, vermelhos }) {
  const copia = e4.copiarProcesso(processo, 'd2-' + process.pid, [...e4.SEM_ANEXO_E_FOLHA, [/Ordem Banc.{1,2}ria/g, 'Documento']])
  const r = await abrirNavegador()
  try {
    await e4.servirCadastro(r)
    r.estado.respostas.itens = [e4.ITENS[0]]
    const aba = await e4.abrirCadastro(r, { rel: copia.rel, contrato: { ...e4.CONTRATO, processo: numero }, arquivos, nota, vermelhos })
    const q = await e4.esperarFim(aba)
    assert.match(q && q.texto, /Cadastro preenchido \(não salvo\)/, comConsola(r, q))
    assert.deepEqual(r.enviados.filter(e => e.metodo === 'POST'), [], 'gravou no site')
    return await e4.valores(aba)
  } finally { await r.fechar(); copia.apagar() }
}
const NOTA_7679 = 'notas-fiscais/NOTA_7679.pdf'
test('T354 – NF-e (DANFE): no cadastro do site entram Número, Série e Chave de 44 números sem espaços', { skip: faltam(e4.P021489, e4.ATESTE_7679, NOTA_7679, CADASTRO) }, async () => {
  const v = await camposDoCadastro({ processo: e4.P021489, numero: '23236.021489/2026-32', arquivos: { 'Nota fiscal 000.007.679': NOTA_7679, 'Ateste Fatura Materiais 3417412': e4.ATESTE_7679 }, nota: '7679' })
  assert.deepEqual([v.tipo_de_instrumento_de_cobranca_id, v.numero, v.serie, v.chave_nfe].map(x => String(x).trim()), ['Nota Fiscal Eletrônica', '7679', '1', '17261206144922000159550010000076791000076805'])
})

const P012601 = 'paginas-sei/SEI - 23236.012601_2024-82.html'
const FATURA_AGUA = 'notas-fiscais/fatura-agua-28942859.pdf'
test('T354 – Fatura: no cadastro do site o Tipo de Instrumento de Cobrança é "Fatura"', { skip: faltam(P012601, FATURA_AGUA, CADASTRO) }, async () => {
  const v = await camposDoCadastro({ processo: P012601, numero: '23236.012601/2024-82', arquivos: { 'Fatura nº 28942859': FATURA_AGUA }, nota: '28942859', vermelhos: true }) // a conta de água não traz o CNPJ do campus
  assert.deepEqual([v.tipo_de_instrumento_de_cobranca_id, v.numero].map(x => String(x).trim()), ['Fatura', '28942859'])
})

// Processo sem contrato salvo: "Buscar" → aviso "Abrir Contratos.gov.br" → (a pessoa salva o contrato no site: imitado
// gravando o contrato nas configurações, o que o quadro "Salvar este contrato?" faz) → janela do SEI ainda aberta.
async function contratoSalvoComJanelaAberta (r) {
  const pag = await abrirProcessoIc(r, { contratosIc: [] }, { semNota: ' 1238 ' })
  servirCadastro(r)
  await buscarSoIc(r, pag)
  const { janela } = await esperarJanela(pag, /Abrir Contratos\.gov\.br/, 60000)
  assert.ok(janela, comConsola(r, 'sem o botão "Abrir Contratos.gov.br"'))
  await clicarNaJanela(pag, 'Abrir Contratos.gov.br')
  await esperar(pag, async () => r.contexto.pages().some(p => /gescon\/contrato/.test(p.url())), 100)
  await configurar(r, { contratosIc: [CONTRATO_SALVO] })
  await pag.waitForTimeout(1500)
  return pag
}

test('T363 – Contrato salvo com a janela do SEI ainda aberta: o botão vira "Procurar a nota no contrato"; ao clicar, a extensão procura a nota na lista do contrato salvo (sem pesquisar o CNPJ) e, sem Instrumento, abre o cadastro já preenchido (sem salvar)', { skip: FALTAM_CADASTRO }, async () => {
  const r = await abrirNavegador()
  try {
    const pag = await contratoSalvoComJanelaAberta(r)
    await clicarNaJanela(pag, 'Procurar a nota no contrato')
    await esperar(pag, async () => r.contexto.pages().some(p => /\/create/.test(p.url())), 200)
    const aba = r.contexto.pages().find(p => /\/create/.test(p.url()))
    assert.ok(aba, comConsola(r, r.contexto.pages().map(p => p.url())))
    assert.ok(digitados(r).includes('1238'), 'não procurou a nota na lista do contrato: ' + JSON.stringify(digitados(r)))
    let quadro
    for (let i = 0; i < 80 && !quadro; i++) { quadro = (await janelasAbertas(aba)).find(j => j.tipo === 'preencher-ic'); if (!quadro) await aba.waitForTimeout(250) }
    assert.ok(quadro, 'o cadastro não ganhou o quadro da extensão')
    assert.ok(!r.pedidosContratos.some(p => p.metodo === 'POST'), 'enviou um formulário ao site')
  } finally { await r.fechar() }
})

test('T365 – Contrato salvo: o aviso diz "contrato salvo" e o botão vira "Procurar a nota no contrato"; ao clicar, a janela antiga fecha (nada de SICAF ou Simples a incluir) e só fica "Procurando no Contratos.gov.br"', { skip: FALTAM_CADASTRO }, async () => {
  const r = await abrirNavegador()
  try {
    const pag = await contratoSalvoComJanelaAberta(r)
    const antes = (await janelasAbertas(pag)).find(j => j.tipo === 'janela')
    assert.match(antes.texto, /contrato salvo/, 'o aviso não mudou: ' + antes.texto)
    assert.ok(antes.botoes.includes('Procurar a nota no contrato'), antes.botoes.join(', '))
    await clicarNaJanela(pag, 'Procurar a nota no contrato')
    const { janela, janelas } = await esperarJanela(pag, /Procurando no Contratos\.gov\.br/, 30000)
    assert.ok(janela, comConsola(r, janelas))
    assert.equal(janelas.filter(j => j.tipo === 'janela').length, 1, 'a janela antiga continuou aberta: ' + janelas.map(j => j.texto.slice(0, 80)).join(' | '))
  } finally { await r.fechar() }
})
