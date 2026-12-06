// Spec testes-no-navegador (etapa 6, grupo D): Instrumento de Cobrança, lado do SEI (botão, aviso na barra, janela da nota,
// PDF no Anexo). Contratos.gov.br falso: ver ic-d-comum.js.
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, botoesDaBarra, configurar, comConsola, esperar, FALTAM, abrirProcessoIc, esperarBotao, clicarNaBarra, janelasAbertas, esperarJanela, clicarNaJanela, paginaDoContratos, textoDoLink } = require('./ic-d-comum.js')

test('T334 – Instrumento de Cobrança no Anexo: a aba do Contratos.gov.br abre, mostra o aviso e fecha sozinha; a janela mostra número, situação e valor; o PDF tem os dados da página "Visualizar"; ao incluir, o Anexo que já estava no processo ganha o PDF (nenhum Anexo novo)', { skip: FALTAM }, async () => {
  const r = await abrirNavegador()
  try {
    const pag = await abrirProcessoIc(r)
    await esperarBotao(pag, /^Instrumento de Cobrança$/)
    await clicarNaBarra(pag, /^Instrumento de Cobrança$/)
    // A aba do site abre e mostra o aviso da extensão.
    await esperar(pag, async () => Boolean(paginaDoContratos(r)), 100)
    const aba = paginaDoContratos(r)
    assert.ok(aba, comConsola(r, 'aba do Contratos.gov.br não abriu'))
    let aviso
    for (let i = 0; i < 60 && !aviso; i++) { aviso = (await janelasAbertas(aba)).find(j => j.tipo === 'aviso-ic'); if (!aviso) await pag.waitForTimeout(250).catch(() => null) }
    assert.match(aviso && aviso.texto, /procurando o Instrumento de Cobrança de nota 1238/, comConsola(r, aviso))
    const { janela, janelas } = await esperarJanela(pag, /Esta nota já tem Instrumento de Cobrança/, 60000)
    assert.ok(janela, comConsola(r, janelas))
    assert.match(janela.texto, /nº 1238, Pendente, R\$ 42\.705,02/)
    // Fecha sozinha.
    await esperar(pag, async () => !paginaDoContratos(r), 40)
    assert.ok(!paginaDoContratos(r), 'a aba do Contratos.gov.br continuou aberta')
    // O PDF copia a página "Visualizar".
    assert.equal(janela.pdfs.length, 1, 'link "Ver o PDF": ' + janela.pdfs.join(', '))
    const texto = await textoDoLink(pag, janela.pdfs[0])
    for (const trecho of [/1238/, /42\.705,02/, /23236\.010039\/2022-91/, /2026NE000013/, /00011\/2022/]) assert.match(texto, trecho)
    // Incluir no processo: o Anexo vazio da nota recebe o PDF.
    assert.deepEqual(r.salvos, [], 'gravou antes do clique')
    await clicarNaJanela(pag, 'Pôr o PDF no Anexo')
    await esperar(pag, async () => r.salvos.length >= 1, 100)
    assert.equal(r.salvos.length, 1, comConsola(r, 'PDF não entrou no processo'))
    assert.equal(r.enviados.length, 1)
    assert.match(r.enviados[0], /^InstrumentoCobranca_1238_.*\.pdf$/, 'nome do PDF: ' + r.enviados.join(', '))
    assert.ok(r.salvos[0].hdnAnexos.includes(r.enviados[0]), 'o Anexo ficou sem o PDF')
    // Era o Anexo que já estava no processo (alteração com o número do documento), não um documento novo.
    assert.ok(r.salvos[0].hdnIdDocumento, 'sem número de documento: criou um Anexo novo?')
  } finally { await r.fechar() }
})

test('T332 – Aviso de nota sem Instrumento de Cobrança: ligada, a barra mostra "1 nota sem Instrumento de Cobrança – Buscar"; desligada nas configurações, o aviso some', { skip: FALTAM }, async () => {
  const r = await abrirNavegador()
  try {
    const pag = await abrirProcessoIc(r)
    const { achado, lista } = await esperarBotao(pag, /– Buscar$/, 40000)
    assert.equal(achado, '1 nota sem Instrumento de Cobrança – Buscar', comConsola(r, lista))
    await configurar(r, { instrumentoCobranca: false })
    await esperar(pag, async () => !(await botoesDaBarra(pag)).some(b => /– Buscar$/.test(b)), 60)
    assert.ok(!(await botoesDaBarra(pag)).some(b => /Instrumento de Cobrança/.test(b)), 'aviso ficou: ' + (await botoesDaBarra(pag)).join(', '))
  } finally { await r.fechar() }
})

test('T352 – Instrumento de Cobrança: "O que li da nota para o cadastro" (NFS-e) com Tipo, Emissão, Número, Mês de referência, Valor e Optante (da Consulta do processo), iguais à nota; nada é escrito', { skip: FALTAM }, async () => {
  const r = await abrirNavegador()
  try {
    const pag = await abrirProcessoIc(r, {}, { semNota: ' 1238 ' })
    await esperarBotao(pag, /^Instrumento de Cobrança$/)
    await clicarNaBarra(pag, /^Instrumento de Cobrança$/)
    const { janela, janelas } = await esperarJanela(pag, /O que li da nota para o cadastro:/, 60000)
    assert.ok(janela, comConsola(r, janelas))
    assert.deepEqual(janela.itens, ['Tipo: Nota Fiscal', 'Emissão: 11/11/2026', 'Número: 1238', 'Mês de referência: 10/2026', 'Valor: R$ 42.705,02', 'Optante pelo Simples: Não (Consulta do processo)'])
    assert.ok(!janela.amarelos.some(a => /optante pelo Simples Nacional/.test(a)), 'com a Consulta no processo, não deve avisar do Simples: ' + janela.amarelos.join(' | '))
    assert.ok(janela.botoes.includes('Abrir o cadastro'))
    assert.deepEqual(r.salvos, [])
    assert.ok(!r.pedidosContratos.some(p => p.metodo !== 'GET'), 'escreveu no Contratos.gov.br')
  } finally { await r.fechar() }
})
