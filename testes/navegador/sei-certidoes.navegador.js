// v0.60.0 (spec certidoes-sicaf): aviso de certidão vencida na janela de confirmação.
/* global document, getComputedStyle, chrome */
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, configurar, faltam, comConsola, esperarJanela, naJanela, responderAcao, lerSalvo, reescrever } = require('./ajudantes.js')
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
    assert.doesNotMatch(janela.texto, /ifto\.edu\.br|Outros e-mails|Assunto/)
    assert.deepEqual(caixas.marcadas, [true], comConsola(r, caixas))
  })
})

// v0.60.11 (processo 23236.023830/2025-11): a inclusão abriu uma pasta nova na árvore; o Sicaf ficou na anterior, fechada.
const EMAIL_DO_SICAF = 'paginas-sei/email-processo-com-sicaf-anexado.html' // o Sicaf dela é o 3678805
const JANELAS_NA_TELA = () => [...document.querySelectorAll('[data-extensao-ifto="janela"]')]
  .filter(j => getComputedStyle(j.shadowRoot.querySelector('.janela')).visibility !== 'hidden').map(j => j.dataset.titulo)

test('T717 – Sicaf em pasta fechada: o botão do e-mail liga, com a resposta e a cópia do setor, e só uma janela na tela', { skip: faltam(PROCESSO, EMAIL_DO_SICAF) }, async () => {
  let nosDaPasta = ''
  const doSicaf = '"900001"'
  await avisar({
    nome: 'de nota de empenho 3388648',
    html: HTML_DA_SOLICITACAO,
    trocas: [[/Ateste Fatura Servi.os 3388648/g, 'Solicita\u00e7\u00e3o de nota de empenho 3388648']],
    // A pasta 15 volta fechada; o SEI só mostra os documentos dela (e o Sicaf novo) quando ela é pedida.
    arvoreDepois: html => {
      const linhas = html.split('\n')
      const doDocumento = linha => /^\s*Nos\[\d+\]\s*=\s*new infraArvoreNo\("DOCUMENTO"/.test(linha)
      const nos = linhas.filter(doDocumento)
      nosDaPasta = [...nos, nos[0].replace(/^\s*Nos\[\d+\]/, 'Nos[900]').replace(/(infraArvoreNo\("DOCUMENTO",)"\d+"/, `$1${doSicaf}`).replace(/id_documento=\d+/g, 'id_documento=900001')].join('\n') + '\n'
      return linhas.filter(linha => !doDocumento(linha)).join('\n')
    },
    preparar: async r => {
      await configurar(r, { unidades: [{ sigla: 'CGOC/GAC/DAP/PAL/REI/IFTO', telefone: '', email: 'setor@exemplo.com', linhas: '' }] })
      await responderAcao(r, 'procedimento_paginar', () => nosDaPasta)
      await responderAcao(r, 'arvore_visualizar', pedido => /id_documento=900001/.test(pedido.url()) ? "<script>var linkDocumentoEnviarEmail = 'controlador.php?acao=documento_enviar_email&id_documento=900001';</script>" : '<html></html>')
      await responderAcao(r, 'documento_enviar_email', () => reescrever(lerSalvo(EMAIL_DO_SICAF), EMAIL_DO_SICAF, new Set()).replace(/3678805/g, '900001'))
    }
  }, ({ r, janela, caixas }) => {
    assert.match(janela.texto, /setor@exemplo\.comCópia para o setor/, comConsola(r, janela))
    assert.deepEqual(caixas.marcadas, [true, true])
  }, async (r, pagina) => {
    const pronta = await esperarJanela(pagina, j => j.botoes.some(b => b.texto === 'Abrir tela de e-mail do SEI' && !b.apagado))
    assert.ok(pronta.botoes.some(b => b.texto === 'Abrir tela de e-mail do SEI' && !b.apagado), comConsola(r, pronta))
    assert.deepEqual(await pagina.evaluate(JANELAS_NA_TELA), ['Avisar a empresa'], comConsola(r, null))
    // v0.60.12: a tela do SEI tem de chegar preenchida, não só abrir.
    const abrirTela = async () => {
      const [tela] = await Promise.all([r.contexto.waitForEvent('page'), naJanela(pagina, { clicar: 'Abrir tela de e-mail do SEI' })])
      assert.match(tela.url(), /acao=documento_enviar_email&id_documento=900001/)
      await tela.waitForTimeout(5000)
      return tela.evaluate(() => ({
        assunto: document.getElementById('txtAssunto').value,
        texto: document.getElementById('txaMensagem').value,
        para: [...document.querySelectorAll('#s2id_hdnDestinatario li.select2-search-choice > div')].map(d => d.textContent.trim()),
        avisos: [...document.querySelectorAll('[data-extensao-ifto^="enviar-email-sem"]')].map(a => a.textContent)
      }))
    }
    const tela = await abrirTela()
    assert.match(tela.assunto, /^SICAF com certidão vencida/, comConsola(r, tela))
    assert.match(tela.texto, /- FGTS: vencida em 14\/12\/2020/)
    assert.match(tela.texto, /Favor responder para setor@exemplo\.com com o SICAF atualizado/)
    for (const email of ['vendas@exemplo.com.br', 'setor@exemplo.com']) assert.ok(tela.para.includes(email), 'sem ' + email + ' ' + comConsola(r, tela))
    assert.deepEqual(tela.avisos, [], comConsola(r, tela))
    // Aberta a tela do SEI, a janela da lista se fecha e volta a do resultado.
    const naTela = await pagina.evaluate(JANELAS_NA_TELA)
    assert.equal(naTela.length, 1)
    assert.notEqual(naTela[0], 'Avisar a empresa')
    // Só com a cópia do setor: abre também, com o aviso de digitar o e-mail da empresa.
    await naJanela(pagina, { clicar: 'Avisar a empresa' })
    await esperarJanela(pagina, j => j.botoes.some(b => b.texto === 'Abrir tela de e-mail do SEI' && !b.apagado), 150)
    await pagina.evaluate(() => { [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelector('input[type="checkbox"]').checked = false })
    assert.deepEqual((await abrirTela()).avisos, ['Digite o e-mail da empresa em "Destinatários".'], comConsola(r, null))
  })
})

// v0.60.13 (processo 23236.023830/2025-11): o Sicaf entra num documento em branco; a árvore volta com a pasta dele fechada
// e com uma pasta antiga aberta.
test('T720 – Sicaf em documento em branco de outra pasta: nenhum documento antigo é aberto e a tela de e-mail abre', { skip: faltam(PROCESSO) }, async () => {
  const noDoBranco = /^(\s*Nos\[(\d+)\]\s*=\s*new infraArvoreNo\("DOCUMENTO","3666735".*)$/m
  await avisar({
    nome: 'de nota de empenho 3388648',
    html: HTML_DA_SOLICITACAO,
    trocas: [[/Ateste Fatura Servi.os 3388648/g, 'Solicita\u00e7\u00e3o de nota de empenho 3388648'], [/[\s\S]+/, html => {
      const [, linha, numero] = noDoBranco.exec(html)
      return html.replace(linha, linha.replace(/Relat.rio SCDP[^"(]*\(/g, 'Sicaf (').replace(/documento_pdf/g, 'documento_sem_conteudo').replace('"PASTA15"', '"PASTA14"'))
        .replace(new RegExp(`Nos\\[${numero}\\]\\.src\\s*=\\s*'[^']*';`), '')
    }]],
    arvoreDepois: html => html.replace(/anchor(Img)?3666735/g, 'fora$1').replace(noDoBranco, (tudo, linha, numero) => linha.replace(/3666735/g, '3000001').replace(/Sicaf \(3388606\)/g, 'Consulta Simples Nacional ANTIGA (3000002)').replace(/PASTA14/g, 'PASTA13') + '\n' +
      linha.replace(`Nos[${numero}]`, 'Nos[900]').replace(/3666735/g, '3000003').replace(/Sicaf \(3388606\)/g, 'Ordem ANTIGA (3000004)').replace(/PASTA14/g, 'PASTA13')),
    preparar: r => responderAcao(r, 'arvore_visualizar', pedido => /id_documento=3666735/.test(pedido.url()) ? "<script>var linkDocumentoEnviarEmail = 'controlador.php?acao=documento_enviar_email&id_documento=3666735';</script>" : '<html></html>')
  }, () => {}, async (r, pagina) => {
    const pronta = await esperarJanela(pagina, j => j.botoes.some(b => b.texto === 'Abrir tela de e-mail do SEI' && !b.apagado))
    assert.ok(pronta?.botoes.some(b => b.texto === 'Abrir tela de e-mail do SEI' && !b.apagado), comConsola(r, pronta))
    assert.ok(r.consola.some(l => /documento 3388606 alterado/.test(l)), 'o Sicaf não entrou no documento em branco. ' + comConsola(r, null))
    await pagina.waitForTimeout(3000)
    // O vazio que recebeu o Sicaf é o que abre, pela pasta em que estava antes (o SEI de mentira não devolve o link dele).
    assert.ok(r.consola.some(l => l.includes('o documento 3666735 não está na árvore aberta; está na pasta 14')), comConsola(r, null))
    assert.deepEqual(r.consola.filter(l => /abrir o documento incluído: 300000|conferir incluídos: \d+ documentos/.test(l)), [])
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

test('Configurações: e-mail inválido não é guardado; sem acesso ao Contratos.gov.br, as opções que dependem dele avisam', async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { emailCertidaoResposta: 'setor@exemplo.com', instrumentoCobranca: true, consultarSaldoEmpenho: true })
    const pagina = await r.contexto.newPage()
    await pagina.goto(`chrome-extension://${r.extensaoId}/configuracoes/index.html`, { waitUntil: 'load' })
    await pagina.waitForTimeout(800)
    const guardado = () => pagina.evaluate(async () => (await chrome.storage.local.get('configuracoes')).configuracoes.emailCertidaoResposta)
    const escrever = valor => pagina.evaluate(valor => {
      const campo = document.querySelector('[data-config="emailCertidaoResposta"]')
      campo.value = valor
      campo.dispatchEvent(new Event('change'))
      return !document.getElementById('emailInvalido').hidden
    }, valor)
    assert.equal(await escrever('setor@'), true)
    assert.equal(await guardado(), 'setor@exemplo.com')
    assert.equal(await escrever('outro@exemplo.com'), false)
    await pagina.waitForTimeout(300)
    assert.equal(await guardado(), 'outro@exemplo.com')
    const faltas = () => pagina.evaluate(() => [...document.querySelectorAll('[data-falta-contratos]')].map(aviso => !aviso.hidden))
    await pagina.evaluate(() => chrome.storage.local.set({ permissoesProprias: { contratos: false } }))
    await pagina.reload({ waitUntil: 'load' })
    await pagina.waitForTimeout(800)
    assert.deepEqual(await faltas(), [true, true])
    // v0.66.1: permissão negada ao marcar: a caixa volta desmarcada e o "Falta permitir" dela sai.
    const negada = await pagina.evaluate(async () => {
      chrome.permissions.request = async () => false
      const caixa = document.getElementById('consultarSaldoEmpenho')
      const falta = [...document.querySelectorAll('[data-falta-contratos]')].find(aviso => aviso.parentElement.contains(caixa))
      for (const vez of [1, 2]) { caixa.click(); await new Promise(resolve => setTimeout(resolve, 400 * vez)) }
      return { marcada: caixa.checked, falta: !falta.hidden }
    })
    assert.deepEqual(negada, { marcada: false, falta: false })
  } finally { await r.fechar() }
})
