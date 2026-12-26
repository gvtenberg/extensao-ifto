// v0.62.0 (spec enviar-empenhos-fornecedores, etapa 4): a tela de e-mail do SEI, um envio por vez, e a conferência
/* global chrome */
// pelos e-mails novos do processo. A tela é a salva; "Enviar" nunca é clicado.
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
const { faltam, comConsola, reescrever, SALVOS } = require('./ajudantes.js')
const comum = require('./envio-comum.js')
const { nomeDaCopia, gravarCopia, apagarCopia } = require('./copias.js')
const { ARQUIVOS, EMAIL, servirTelaDoEmail, abrirProcesso, abrirJanela, esperarEnvio, clicarNoEnvio, texto, servirReleitura, abrirTela, campos, prontoParaAbrir } = comum

const pular = { skip: faltam(...ARQUIVOS, EMAIL) }
const NE231 = '3717910'

// O processo com as respostas do SEI para as telas de e-mail. novos: nós que aparecem na árvore depois de enviado.
async function preparar ({ semAnexar = false, processo = comum.ATAS } = {}) {
  const { r, pagina } = await abrirProcesso({ processo, configuracoes: { unidades: [{ sigla: comum.UNIDADE, email: 'setor@ifto.edu.br' }] } })
  r.novos = ''
  await servirTelaDoEmail(r, { semAnexar })
  await servirReleitura(r, processo)
  return { r, pagina }
}
test('T777 – tela de e-mail preenchida com anexos; a segunda empresa só depois de fechar', pular, async () => {
  const { r, pagina } = await preparar()
  try {
    await abrirJanela(r, pagina)
    await prontoParaAbrir(r, pagina, /^Abrir e-mail: NEW LINE/)
    const tela = await abrirTela(r, pagina, 'Abrir e-mail: NEW LINE')
    assert.match(tela.url(), new RegExp(`acao=documento_enviar_email&id_documento=${NE231}`))
    await tela.waitForTimeout(2500)
    const f = await campos(tela)
    assert.equal(f.assunto, 'IFTO - Campus Palmas - Nota de Empenho nº 2026NE231 - NEW LINE SOLUCOES CORPORATIVAS LTDA', comConsola(r, f))
    assert.match(f.corpo, /Entrega em 30 \(trinta\) dias/)
    assert.match(f.corpo, /respondendo para almoxarifado\.palmas@ifto\.edu\.br e setor@ifto\.edu\.br/)
    assert.ok(f.para.includes('contato@newlinesolucoes.com.br') && f.para.includes('setor@ifto.edu.br'), comConsola(r, f.para))
    // Empenho, ata, Edital e Termo de Referência, mais o que a tela já trazia (o próprio empenho, uma vez só).
    assert.equal(f.anexos.length, 4, comConsola(r, f.anexos))
    assert.ok(f.anexos.every(item => /^\d+±/.test(item)))
    assert.deepEqual(f.faltam, [])
    assert.equal(f.semSicaf, false)
    let j = await esperarEnvio(r, pagina, x => x.botoes.includes('Continuar'))
    assert.match(j.texto, /Aberto no SEI/)
    assert.match(j.texto, /Feche a tela de e-mail do SEI para continuar\./)
    assert.ok(!j.botoes.some(b => /^Abrir/.test(b)), comConsola(r, j.botoes))
    // Fechada sem enviar: "Não enviado", e a empresa continua sendo a próxima.
    await tela.close()
    j = await esperarEnvio(r, pagina, x => /Não enviado/.test(x.texto))
    assert.ok(j.botoes.some(b => /^Abrir e-mail: NEW LINE/.test(b)), comConsola(r, j.botoes))
    // Agora "enviado": aparece um e-mail novo com o empenho anexado.
    await prontoParaAbrir(r, pagina, /^Abrir e-mail: NEW LINE/)
    const segunda = await abrirTela(r, pagina, 'Abrir e-mail: NEW LINE')
    r.novos = 'Nos[900] = new infraArvoreNo("DOCUMENTO","990020","PASTA2","controlador.php?acao=arvore_visualizar&id_documento=990020",null,"E-mail 9 (3400020)","E-mail 9 (3400020)","svg/documento_email.svg",null,null,false,true,null,null,null);\nNos[900].src = \'controlador.php?acao=documento_visualizar&id_documento=990020\';'
    await r.contexto.route(url => url.toString().includes('acao=documento_visualizar&id_documento=990020'), rota => rota.fulfill({ status: 200, contentType: 'text/html', body: '<p>Para:</p><p>contato@newlinesolucoes.com.br</p><p>Assunto:</p><p>x</p><p>Data de Envio :</p><p>24/12/2026 10:00:00</p><p>Anexos:</p><p><a href="controlador.php?acao=documento_download_anexo&id_anexo=1">Empenho_1_2026NE000231.pdf</a></p>' }))
    await segunda.close()
    j = await esperarEnvio(r, pagina, x => x.botoes.some(b => /^Abrir próximo: E\. TRIPODE/.test(b)))
    assert.match(j.texto, /31\.731\.853\/0001-27 · Enviado/, comConsola(r, j))
    assert.equal(j.campos['empresa:31731853000127'], false)
  } finally { await r.fechar() }
})

test('T778 – anexo que não entra avisa na tela do SEI; sem prazo não abre', pular, async () => {
  const { r, pagina } = await preparar({ semAnexar: true })
  try {
    await abrirJanela(r, pagina)
    await prontoParaAbrir(r, pagina, /^Abrir e-mail: NEW LINE/)
    await comum.mudarNoEnvio(pagina, 'prazo', '')
    let j = await esperarEnvio(r, pagina)
    assert.match(j.texto, /Digite o prazo de entrega\./, comConsola(r, j))
    await comum.mudarNoEnvio(pagina, 'prazo', '10 dias')
    const tela = await abrirTela(r, pagina, 'Abrir e-mail: NEW LINE')
    await tela.waitForTimeout(2500)
    const f = await campos(tela)
    assert.match(f.corpo, /Entrega em 10 dias\./)
    assert.equal(f.faltam.length, 1, comConsola(r, f))
    assert.match(f.faltam[0], /^Anexe pela lupa antes de enviar: 2026NE231 \(3437132\), Ata 13\/2026 \(3433279\)/)
    // × na janela: para de vigiar e apaga o que foi guardado.
    j = await esperarEnvio(r, pagina, x => x.botoes.includes('Continuar'))
    await clicarNoEnvio(pagina, '×')
    const guardado = await r.fundo.evaluate(async () => (await chrome.storage.local.get('emailCertidao')).emailCertidao)
    assert.equal(guardado, undefined)
  } finally { await r.fechar() }
})

// ---------- v0.65.2 (etapa 10c): empenho de dispensa ----------
const pularDispensa = { skip: faltam(...comum.DISPENSA.arquivos, EMAIL) }
const E_MAIL_ENVIADO = '3636113'
const semOEmail = [new RegExp(`(infraArvoreNo\\("DOCUMENTO","${E_MAIL_ENVIADO}",[^\\n]*?)documento_email`), '$1documento_pdf']

test('T912 – e-mail da dispensa: frases, sem "pregão", com o empenho, o Termo e a proposta anexados', pularDispensa, async () => {
  const { r, pagina } = await preparar({ processo: comum.DISPENSA })
  try {
    await abrirJanela(r, pagina)
    await prontoParaAbrir(r, pagina, /^Abrir e-mail: 68\.022\.608/)
    const tela = await abrirTela(r, pagina, 'Abrir e-mail:')
    await tela.waitForTimeout(2500)
    const f = await campos(tela)
    assert.match(f.assunto, /^IFTO - Campus Palmas - Nota de Empenho nº 2026NE181 - 68\.022\.608 \S+/, comConsola(r, f))
    assert.match(f.corpo, /para o fornecimento do material da Dispensa Eletrônica nº 108\/2026\. Processo SEI nº 23236\.025670\/2025-37\./)
    assert.match(f.corpo, /do Termo de Referência e da proposta aceita\./)
    assert.match(f.corpo, /Entrega em 15 dias/)
    assert.match(f.corpo, /estão no Termo de Referência, em anexo\./)
    assert.match(f.corpo, /Núcleo Docente|Anexos:/)
    assert.match(f.corpo, /Anexos: Nota de Empenho nº 2026NE181 \(SEI 3356474\), Proposta \(SEI 3321673\) e Termo de Referência \(SEI 3279400\)\./)
    assert.doesNotMatch(f.corpo, /preg[ãa]o|Edital|Ata de Registro/i)
    assert.ok(f.para.includes(comum.emailDoFornecedor()), comConsola(r, f.para))
    assert.equal(f.anexos.length, 3, comConsola(r, f.anexos))
    assert.deepEqual(f.faltam, [])
  } finally { await r.fechar() }
})

test('T913 – dispensa: sem o e-mail enviado, "A enviar" e tudo marcado; com ele, "Enviado em 19/10/2026"', pularDispensa, async () => {
  let { r, pagina } = await abrirProcesso({ processo: comum.DISPENSA, trocas: [semOEmail] })
  try {
    await abrirJanela(r, pagina)
    const j = await esperarEnvio(r, pagina)
    assert.match(j.texto, /68\.022\.608\/0001-50 · A enviar/, comConsola(r, j))
    assert.equal(j.campos['empresa:68022608000150'], true)
    assert.equal(j.campos['empenho:68022608000150:2026NE181'], true)
  } finally { await r.fechar() }

  // O e-mail salvo vem sem os endereços dos anexos; no SEI eles existem.
  const salvo = `${comum.DISPENSA.documentos}/${comum.arquivoDoNumero('3359596', comum.DISPENSA.documentos)}`
  const bytes = fs.readFileSync(path.join(SALVOS, salvo))
  let n = 0
  const comLinks = bytes.toString('latin1').replace(/(&nbsp;){4}([^<\r\n]+\.pdf)<br \/>/g, (_, __, nome) => `<a href="controlador.php?acao=documento_download_anexo&id_anexo=88000${n++}">${nome}</a><br />`)
  assert.equal(n, 3)
  const copia = nomeDaCopia('teste-envio-email-dispensa.html')
  gravarCopia(copia, comLinks, 'latin1')
  try {
    ;({ r, pagina } = await abrirProcesso({ processo: comum.DISPENSA, arquivos: { [E_MAIL_ENVIADO]: copia } }))
    try {
      await abrirJanela(r, pagina)
      const j = await esperarEnvio(r, pagina)
      assert.match(j.texto, /68\.022\.608\/0001-50 · Enviado/, comConsola(r, j))
      assert.match(j.texto, /Enviado em 19\/10\/2026/)
      assert.equal(j.campos['empresa:68022608000150'], false)
    } finally { await r.fechar() }
  } finally { apagarCopia(copia) }
})
