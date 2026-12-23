// v0.60.0 (spec certidoes-sicaf): aviso de certidão vencida na janela de confirmação.
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, configurar, faltam, comConsola, esperarJanela } = require('./ajudantes.js')
const { PROCESSO, pdfDoEmpenho, resultado, voltarDoSicaf, avisar } = require('./certidoes-comum.js')


async function abrirResultado (r, dados) {
  const pagina = await abrirSei(r, PROCESSO)
  await pagina.waitForTimeout(2000)
  await voltarDoSicaf(r, await resultado(dados))
  const janela = await esperarJanela(pagina, j => /Incluir/.test(j.titulo))
  assert.ok(janela, 'sem a janela do resultado. ' + comConsola(r, null))
  return { pagina, janela }
}

test('Certidão vencida: aviso vermelho com o nome e a data, sem pedir o segundo clique', { skip: faltam(PROCESSO) }, async () => {
  const r = await abrirNavegador()
  try {
    const { janela } = await abrirResultado(r)
    assert.match(janela.texto, /Certidão vencida: FGTS \(14\/12\/2020\)\./, comConsola(r, janela))
    assert.match(janela.texto, /O pagamento pode seguir; notifique a empresa \(IN 3\/2018, art\. 31\)\./)
    assert.ok(janela.botoes.some(b => /^Incluir no processo/.test(b.texto)), comConsola(r, janela.botoes))
  } finally { await r.fechar() }
})

test('Certidões em dia: sem aviso; aviso desligado nas configurações: sem aviso', { skip: faltam(PROCESSO) }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina, janela } = await abrirResultado(r, { fgts: '14/12/2099' })
    assert.doesNotMatch(janela.texto, /Certidão vencida|Não consegui ler a validade/, comConsola(r, janela))
    await pagina.close() // o recado vai para a primeira aba do SEI
    await configurar(r, { avisarCertidaoVencida: false })
    const outra = await abrirResultado(r)
    assert.doesNotMatch(outra.janela.texto, /Certidão vencida/, comConsola(r, outra.janela))
  } finally { await r.fechar() }
})

test('PDF de outro CNPJ: nenhum aviso de certidão', { skip: faltam(PROCESSO) }, async () => {
  const r = await abrirNavegador()
  try {
    const { janela } = await abrirResultado(r, { cnpj: '05.929.934/0001-26' })
    assert.match(janela.texto, /O PDF do SICAF é de outro CNPJ/, comConsola(r, janela))
    assert.doesNotMatch(janela.texto, /Certidão vencida/)
  } finally { await r.fechar() }
})

const HTML_DA_SOLICITACAO = '<!DOCTYPE html><html><body><p>CNPJ : 11.222.333/0001-81</p><p>Contatos : E-mail: vendas@exemplo.com.br - Telefone(s): (00) 0000-0000</p><p>palmas@ifto.edu.br</p></body></html>'

test('Depois de incluir: a janela fica aberta com "Avisar a empresa", que traz o e-mail da solicitação', { skip: faltam(PROCESSO) }, async () => {
  await avisar({
    nome: 'de nota de empenho 3388648',
    html: HTML_DA_SOLICITACAO,
    trocas: [[/Ateste Fatura Servi.os 3388648/g, 'Solicita\u00e7\u00e3o de nota de empenho 3388648']]
  }, ({ r, janela, caixas }) => {
    assert.match(janela.texto, /vendas@exemplo\.com\.br/, comConsola(r, janela))
    assert.doesNotMatch(janela.texto.split('Outros e-mails')[0], /ifto\.edu\.br/)
    assert.deepEqual(caixas.marcadas, [true], comConsola(r, caixas))
    assert.match(caixas.texto, /- FGTS: vencida em 14\/12\/2020/)
  })
})

// E-mail enviado sem CNPJ: cita o empenho, e o PDF anexado diz de quem ele é.
const HTML_DO_EMAIL = '<!DOCTYPE html><html><body><p>Para :</p><p>vendas@exemplo.com.br</p><p>Assunto :</p><p>Nota de Empenho 2026NE18</p><p>Anexos :</p><p><a href="controlador.php?acao=documento_download_anexo&amp;id_anexo=999001">Empenho.pdf</a></p></body></html>'

test('E-mail enviado sem CNPJ: o empenho do anexo diz que é desta empresa', { skip: faltam(PROCESSO) }, async () => {
  await avisar({
    nome: 'E-mail 3388648',
    html: HTML_DO_EMAIL,
    trocas: [[/"Ateste Fatura Servi.os 3388648".*/g, linha => linha.replace(/Ateste Fatura Servi.os/g, 'E-mail').replace(/documento_interno/g, 'documento_email')]],
    anexos: { 999001: await pdfDoEmpenho() }
  }, ({ r, janela, caixas }) => {
    assert.match(janela.texto, /E-mail 3388648 \(empenho 2026NE18\)/, comConsola(r, janela))
    assert.deepEqual(caixas.marcadas, [true], comConsola(r, caixas))
  })
})

test('Configurações: modelo do e-mail, campo desconhecido dito e volta ao original', async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await r.contexto.newPage()
    await pagina.goto(`chrome-extension://${r.extensaoId}/configuracoes/index.html#sicaf`, { waitUntil: 'load' })
    const modelo = pagina.locator('[data-config="emailCertidaoModelo"]')
    await pagina.waitForTimeout(500)
    assert.match(await modelo.inputValue(), /^SICAF com certidão vencida - \{empresa\}/)
    await modelo.fill('Aviso {empresa}\n\n{prazo}')
    await modelo.blur()
    assert.equal(await pagina.locator('#camposDoEmail').textContent(), 'Campo desconhecido no modelo: {prazo}.')
    await pagina.click('#modeloOriginal')
    assert.match(await modelo.inputValue(), /Prezado fornecedor/)
    assert.equal(await pagina.locator('#camposDoEmail').isHidden(), true)
  } finally { await r.fechar() }
})
