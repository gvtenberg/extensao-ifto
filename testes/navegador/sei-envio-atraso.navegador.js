// v0.66.0 (spec enviar-empenhos-fornecedores, etapa 9): entregas atrasadas, no processo da dispensa sem a nota fiscal
// nem o ateste (nenhum processo salvo tem empenho atrasado). "Hoje" é 15/12/2026; as respostas e cobranças são inventadas.
/* global chrome */
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
const { faltam, comConsola, abrirNavegador, configurar, SALVOS } = require('./ajudantes.js')
const comum = require('./envio-comum.js')
const { DISPENSA, no, noDeEmail, paginaDoEmail, abrirProcesso, abrirJanela, esperarEnvio, clicarNoEnvio, mudarNoEnvio, fixarHoje, arquivoDoNumero, EMAIL, servirTelaDoEmail, servirReleitura, abrirTela, campos, prontoParaAbrir } = comum

const pular = { skip: faltam(...DISPENSA.arquivos) }
const FORNECEDOR = '68022608000150'
const EMAIL_DO_FORNECEDOR = comum.emailDoFornecedor()
const daPasta = numero => `${DISPENSA.documentos}/${arquivoDoNumero(numero, DISPENSA.documentos)}`
const ID_EMAIL = '3636113' // o E-mail 3359596
const COBRAR = `atraso:${FORNECEDOR}:2026NE181`
const NOVO_PRAZO = `novoPrazo:${FORNECEDOR}:2026NE181`
const SEM_NOTA = [[/Nota fiscal n. 004/g, 'Extrato 9'], [/Ateste Fatura Materiais/g, 'Extrato 8']]
// Os documentos inventados entram depois do e-mail, antes da pasta 4.
const depoisDoEmail = (...nos) => [/(Nos\[65\] = new)/, `${nos.join('')}$1`]
// A tela de e-mail do SEI consulta o texto padrão e os endereços por POST: é só leitura.
const SEM_GRAVAR = r => assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar' && !/acao_ajax=(texto_padrao_buscar_conteudo|email_auto_completar)/.test(p.url)), [])

// O e-mail enviado ao fornecedor em 19/10/2026 (o salvo não tem os endereços dos anexos).
const ENVIADO = paginaDoEmail(EMAIL_DO_FORNECEDOR, ['Empenho_3356474_2026NE000181.pdf'], '19/10/2026')

// Abre o processo atrasado. emails: { id do documento: página } de e-mails inventados, criados em ferramentas-de-teste
// com o número do processo do teste (rodam ao mesmo tempo) e apagados no fim.
async function comProcesso ({ trocas = SEM_NOTA, arquivos = {}, emails = {}, ...opcoes }, fazer) {
  const criados = Object.entries({ [ID_EMAIL]: ENVIADO, ...emails }).map(([id, conteudo]) => [id, `teste-atraso-${process.pid}-${id}.html`, conteudo])
  for (const [, nome, conteudo] of criados) fs.writeFileSync(path.join(SALVOS, nome), conteudo, 'latin1')
  try {
    const dosEmails = Object.fromEntries(criados.map(([id, nome]) => [id, nome]))
    const { r, pagina } = await abrirProcesso({ processo: DISPENSA, trocas, arquivos: { ...dosEmails, ...arquivos }, ...opcoes })
    try {
      // A conferência da sessão lê a árvore novamente.
      await servirReleitura(r, DISPENSA)
      await fixarHoje(pagina, '15/12/2026')
      // A tela de e-mail aberta depois não tem o "hoje" fixo: a hora do que foi guardado para ela volta a ser a de verdade.
      await r.fundo.evaluate(() => chrome.storage.onChanged.addListener(mudou => {
        const dados = mudou.emailCertidao?.newValue
        if (dados && Math.abs(Date.now() - dados.hora) > 60000) chrome.storage.local.set({ emailCertidao: { ...dados, hora: Date.now() } })
      }))
      await fazer(r, pagina)
      SEM_GRAVAR(r)
    } finally { await r.fechar() }
  } finally { for (const [, nome] of criados) fs.rmSync(path.join(SALVOS, nome), { force: true }) }
}
const abrir = async (r, pagina) => { await abrirJanela(r, pagina); return esperarEnvio(r, pagina) }

test('T920 – empenho atrasado: prazo, dias, "Cobrar atraso" marcado e novo prazo que fica guardado', pular, async () => {
  await comProcesso({}, async (r, pagina) => {
    let j = await abrir(r, pagina)
    assert.match(j.texto, /Enviado em 19\/10\/2026\. Prazo até 18\/11\/2026\. Atrasado há 27 dias\./, comConsola(r, j))
    assert.equal(j.campos[COBRAR], true)
    assert.equal(j.campos[NOVO_PRAZO], '')
    assert.doesNotMatch(j.texto, /Não consegui|Há resposta|sem empresa/)
    await mudarNoEnvio(pagina, NOVO_PRAZO, '31/02/2027')
    await esperarEnvio(r, pagina, x => /Digite a data como/.test(x.texto))
    await mudarNoEnvio(pagina, NOVO_PRAZO, '20/12/2026')
    j = await esperarEnvio(r, pagina, x => /Novo prazo: 20\/12\/2026\./.test(x.texto))
    assert.equal(j.campos[COBRAR], false, comConsola(r, j))
    assert.doesNotMatch(j.texto, /Atrasado há/)
    const guardado = await r.fundo.evaluate(async () => (await chrome.storage.local.get('empenhoNovosPrazos')).empenhoNovosPrazos)
    assert.deepEqual(Object.keys(guardado), ['23236.025670/2025-37|2026NE181'])
    assert.deepEqual(Object.keys(guardado['23236.025670/2025-37|2026NE181']).sort(), ['data', 'em', 'respostas'])
    await clicarNoEnvio(pagina, 'Fechar')
    j = await abrir(r, pagina)
    assert.equal(j.campos[NOVO_PRAZO], '20/12/2026', comConsola(r, j))
  })
})

test('T921 – nota fiscal no processo: entregue, sem atraso nem cobrança', pular, async () => {
  await comProcesso({ trocas: [] }, async (r, pagina) => {
    const j = await abrir(r, pagina)
    assert.match(j.texto, /Enviado em 19\/10\/2026\. Prazo até 18\/11\/2026\./, comConsola(r, j))
    assert.doesNotMatch(j.texto, /Atrasado há|Não consegui conferir a entrega|Entrega parcial/)
    assert.equal(j.campos[COBRAR], undefined)
  })
})

test('nota fiscal com "Empenho" no nome é lida também como nota: entregue, e a janela abre', pular, async () => {
  await comProcesso({ trocas: [[/Nota fiscal n. 004/g, 'Nota Fiscal 004 - Empenho 2026NE000181']] }, async (r, pagina) => {
    const j = await abrir(r, pagina)
    assert.match(j.texto, /Enviado em 19\/10\/2026\. Prazo até 18\/11\/2026\./, comConsola(r, j))
    assert.doesNotMatch(j.texto, /Atrasado há|Não consegui/)
  })
})

test('resposta que não abre: "Cobrar atraso" desmarcado, com o documento', pular, async () => {
  const trocas = [...SEM_NOTA, depoisDoEmail(no(3, '990021', 'E-mail resposta empresa (3440001)'))]
  await comProcesso({ trocas }, async (r, pagina) => {
    const j = await abrir(r, pagina)
    assert.equal(j.campos[COBRAR], false, comConsola(r, j))
    assert.match(j.texto, /Não consegui ler:\s*E-mail resposta empresa/)
  })
})

test('T922 – resposta da empresa e e-mail de cobrança desmarcam, com o motivo', pular, async () => {
  const cobranca = paginaDoEmail(EMAIL_DO_FORNECEDOR, ['Empenho_3356474_2026NE000181.pdf'], '10/12/2026', 'Atraso na entrega - 2026NE181')
  const trocas = [...SEM_NOTA, depoisDoEmail(no(3, '990021', 'E-mail resposta empresa (3440001)'), no(3, '990022', 'Justificativa solta (3440002)'), noDeEmail(3, '990023', 'E-mail 3440003 (3440003)'))]
  // As respostas são PDFs de verdade: um com o CNPJ da empresa (a proposta) e um sem.
  const arquivos = { 990021: daPasta('3321673'), 990022: daPasta('3278918') }
  await comProcesso({ trocas, arquivos, emails: { 990023: cobranca } }, async (r, pagina) => {
    const j = await abrir(r, pagina)
    assert.equal(j.campos[COBRAR], false, comConsola(r, j))
    assert.match(j.texto, /Há resposta da empresa\. Confira\.\s*E-mail resposta empresa/)
    assert.match(j.texto, /Cobrada em 10\/12\/2026\./)
    assert.match(j.texto, /E-mails sem empresa identificada:\s*Justificativa solta/)
    assert.match(j.texto, /Atrasado há 27 dias\./)
  })
})

test('T923 – pasta que não abre: não dá para conferir a entrega, sem atraso', pular, async () => {
  const PASTA_FECHADA = [/(Pastas\[4\]\['protocolos'\] = '[^']*';)/, "$1\n  Pastas[5] = [];\n  Pastas[5]['link'] = 'controlador.php?acao=procedimento_paginar';\n  Pastas[5]['protocolos'] = '1';"]
  await comProcesso({ trocas: [...SEM_NOTA, PASTA_FECHADA], pastas: { 5: '<html></html>' } }, async (r, pagina) => {
    const j = await abrir(r, pagina)
    assert.match(j.texto, /Não consegui conferir a entrega\./, comConsola(r, j))
    assert.doesNotMatch(j.texto, /Atrasado há/)
    assert.equal(j.campos[COBRAR], undefined)
  })
})

const comTela = { skip: faltam(...DISPENSA.arquivos, EMAIL) }
const COM_SETOR = { unidades: [{ sigla: comum.UNIDADE, email: 'setor@ifto.edu.br' }] }
const COBRANCA = /^Abrir cobrança: /
// O e-mail que aparece na árvore depois de enviado pela tela do SEI.
async function enviado (r, assunto) {
  r.novos = noDeEmail(3, '990030', 'E-mail 9 (3400020)')
  await r.contexto.route(url => url.toString().includes('acao=documento_visualizar&id_documento=990030'), rota =>
    rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: paginaDoEmail(EMAIL_DO_FORNECEDOR, ['Empenho_3356474_2026NE000181.pdf'], '15/12/2026', assunto) }))
}

test('T924 – "Abrir cobrança": assunto, texto, destinatários, só o empenho anexado e a situação depois', comTela, async () => {
  await comProcesso({ configuracoes: COM_SETOR }, async (r, pagina) => {
    await servirTelaDoEmail(r)
    await abrirJanela(r, pagina)
    await prontoParaAbrir(r, pagina, COBRANCA)
    let tela = await abrirTela(r, pagina, 'Abrir cobrança')
    await tela.waitForTimeout(2500)
    const f = await campos(tela)
    assert.match(f.assunto, /^Atraso na entrega - Nota de Empenho nº 2026NE181 - /, comConsola(r, f))
    assert.match(f.corpo, /O prazo de entrega da Nota de Empenho nº 2026NE181, enviada em 19\/10\/2026, terminou em 18\/11\/2026/)
    assert.match(f.corpo, /responda em até 5 \(cinco\) dias úteis, para almoxarifado\.palmas@ifto\.edu\.br e setor@ifto\.edu\.br, com:/)
    assert.match(f.corpo, /Processo SEI nº 23236\.025670\/2025-37\./)
    assert.ok(f.para.includes(EMAIL_DO_FORNECEDOR) && f.para.includes('setor@ifto.edu.br'), comConsola(r, f.para))
    assert.equal(f.anexos.length, 1, comConsola(r, f.anexos))
    await tela.close()
    let j = await esperarEnvio(r, pagina, x => /Cobrança: Não enviado/.test(x.texto))
    await prontoParaAbrir(r, pagina, COBRANCA)
    tela = await abrirTela(r, pagina, 'Abrir cobrança')
    await enviado(r, 'Atraso na entrega - Nota de Empenho nº 2026NE181')
    await tela.close()
    j = await esperarEnvio(r, pagina, x => /Cobrança: Enviado/.test(x.texto))
    assert.equal(j.campos[COBRAR], false, comConsola(r, j))
    assert.ok(!j.botoes.some(b => /^Abrir/.test(b)), comConsola(r, j.botoes))
  })
})

test('T925 – empresa com empenho marcado e atrasado: primeiro o empenho, depois a cobrança', comTela, async () => {
  await comProcesso({ configuracoes: COM_SETOR }, async (r, pagina) => {
    await servirTelaDoEmail(r)
    await abrir(r, pagina)
    await mudarNoEnvio(pagina, `empenho:${FORNECEDOR}:2026NE181`, true)
    await mudarNoEnvio(pagina, `empresa:${FORNECEDOR}`, true)
    await prontoParaAbrir(r, pagina, /^Abrir e-mail: /)
    const tela = await abrirTela(r, pagina, 'Abrir e-mail')
    await enviado(r, 'IFTO - Campus Palmas - Nota de Empenho nº 2026NE181')
    await tela.close()
    const j = await esperarEnvio(r, pagina, x => x.botoes.some(b => COBRANCA.test(b)))
    assert.equal(j.campos[`empresa:${FORNECEDOR}`], false, comConsola(r, j))
    assert.equal(j.campos[COBRAR], true)
  })
})

test('T926 – configurações: modelo do atraso mudado vale na cobrança; campo desconhecido e voltar ao original', comTela, async () => {
  await comProcesso({ configuracoes: { ...COM_SETOR, empenhoAtrasoModelo: 'Cobrança {empresa}\n\n{atraso}\nFim' } }, async (r, pagina) => {
    await servirTelaDoEmail(r)
    await abrirJanela(r, pagina)
    await prontoParaAbrir(r, pagina, COBRANCA)
    const tela = await abrirTela(r, pagina, 'Abrir cobrança')
    await tela.waitForTimeout(2500)
    const f = await campos(tela)
    assert.match(f.assunto, /^Cobrança /, comConsola(r, f))
    assert.match(f.corpo, /não localizamos a entrega do material\.\s+Fim$/)
    await tela.close()
  })
  const r = await abrirNavegador()
  try {
    await configurar(r, {})
    const pagina = await r.contexto.newPage()
    await pagina.goto(`chrome-extension://${r.extensaoId}/configuracoes/index.html#almoxarifado`, { waitUntil: 'load' })
    await pagina.waitForTimeout(800)
    const modelo = pagina.locator('[data-config="empenhoAtrasoModelo"]')
    assert.match(await modelo.inputValue(), /^Atraso na entrega - \{empenhos\}/)
    await modelo.fill('Aviso {empresa}\n\n{resposta}')
    await modelo.blur()
    assert.equal(await pagina.locator('#camposDoAtraso').textContent(), 'Campo desconhecido no modelo: {resposta}.')
    await pagina.locator('#modeloDoAtrasoOriginal').click()
    assert.match(await modelo.inputValue(), /Prezado fornecedor/)
    await pagina.waitForTimeout(300)
    const guardado = await pagina.evaluate(async () => (await chrome.storage.local.get('configuracoes')).configuracoes)
    assert.equal(guardado.empenhoAtrasoModelo, '')
  } finally { await r.fechar() }
})

