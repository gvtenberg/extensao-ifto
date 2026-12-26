// v0.56.3: janela "Enviar Documento por Correio Eletrônico" (páginas do SEI salvas, extensão no Chromium).
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { abrirNavegador, abrirSei, faltam, configurar, responderAcao, SALVOS } = require('./ajudantes.js')
const { gravarCopia, apagarCopia } = require('./copias.js')

const COM = 'paginas-sei/SEI - Enviar Documento por Correio Eletrônico-emails-selecionados.html'
const SEM = 'paginas-sei/SEI - Enviar Documento por Correio Eletrônico-unidade-sem-email-cadastrado.html'
const VAZIA = 'paginas-sei/SEI - Enviar Documento por Correio Eletrônico.html'
const PROCESSO = 'paginas-sei/SEI - Enviar Processo Correspondência Eletrônica.html'
const msg = r => 'Console: ' + r.consola.join(' | ')

test('E-mail do SEI: Público marcado, com o aviso acima do Nível de Acesso', { skip: faltam(VAZIA) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirSei(r, VAZIA, { acao: 'documento_enviar_email' })
    await pagina.waitForTimeout(2000)
    const f = await pagina.evaluate(() => ({
      publico: document.getElementById('optPublico').checked,
      avisos: [...document.querySelectorAll('[data-extensao-ifto="documento-externo"]')].map(a => ({ texto: a.textContent, depois: a.nextElementSibling && a.nextElementSibling.id }))
    }))
    assert.ok(f.publico, 'Público não marcado. ' + msg(r) + ' ' + JSON.stringify(f))
    assert.deepEqual(f.avisos, [{ texto: 'Nível de acesso Público marcado pela extensão: confira antes de salvar.', depois: 'divNivelAcesso' }], msg(r))
  } finally { await r.fechar() }
})

test('E-mail do SEI: unidade sem e-mail avisa acima do Remetente e da Mensagem', { skip: faltam(SEM) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirSei(r, SEM, { acao: 'documento_enviar_email' })
    await pagina.waitForTimeout(2000)
    const depois = await pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="enviar-email-sem-remetente"]')].map(a => ({ texto: a.textContent, depois: a.nextElementSibling && a.nextElementSibling.id })))
    assert.deepEqual(depois.map(a => a.depois), ['divDe', 'divAssuntoMensagem'], msg(r))
    assert.ok(depois.every(a => a.texto === 'Esta unidade não tem e-mail cadastrado: não é possível enviar e-mail por ela.'), msg(r))
  } finally { await r.fechar() }
})

test('E-mail do SEI: unidade com e-mail não avisa; botão Copiar e-mails aparece', { skip: faltam(COM) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirSei(r, COM, { acao: 'documento_enviar_email' })
    await pagina.waitForTimeout(2000)
    const f = await pagina.evaluate(() => ({
      avisos: [...document.querySelectorAll('[data-extensao-ifto="enviar-email-sem-remetente"]')].length,
      botao: !!document.querySelector('[data-extensao-ifto="enviar-email-copiar"]')
    }))
    assert.equal(f.avisos, 0, 'avisou com e-mail cadastrado. ' + msg(r))
    assert.ok(f.botao, 'sem o botão Copiar e-mails. ' + msg(r))
  } finally { await r.fechar() }
})

test('E-mail do SEI: processo inteiro (procedimento_enviar_email) recebe os mesmos avisos', { skip: faltam(PROCESSO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirSei(r, PROCESSO, { acao: 'procedimento_enviar_email' })
    await pagina.waitForTimeout(2000)
    const f = await pagina.evaluate(() => ({
      botao: !!document.querySelector('[data-extensao-ifto="enviar-email-copiar"]'),
      avisos: [...document.querySelectorAll('[data-extensao-ifto]')].filter(a => a.nextElementSibling && /^div/.test(a.nextElementSibling.id || '')).map(a => a.nextElementSibling.id)
    }))
    assert.ok(f.botao, 'sem o botão Copiar e-mails. ' + msg(r))
    assert.ok(f.avisos.includes('divDe') && f.avisos.includes('divAssuntoMensagem'), 'sem o aviso de unidade sem e-mail. ' + JSON.stringify(f) + msg(r))
  } finally { await r.fechar() }
})

// v0.60.0 (spec certidoes-sicaf): o que a janela "Avisar a empresa" deixou preenche a janela de e-mail do Sicaf.
const COM_SICAF = 'paginas-sei/email-processo-com-sicaf-anexado.html'
const ENTREGA = { destinatarios: ['vendas@exemplo.com.br', 'fiscal@exemplo.com.br'], assunto: 'SICAF com certidão vencida', texto: 'Prezado fornecedor.' }
const deixar = (r, dados) => r.fundo.evaluate(async dados => { await chrome.storage.local.set({ emailCertidao: { hora: Date.now(), ...dados } }) }, dados)
const doAviso = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('emailCertidao')).emailCertidao)
const campos = pagina => pagina.evaluate(() => ({
  assunto: document.getElementById('txtAssunto').value,
  texto: document.getElementById('txaMensagem').value,
  para: [...document.querySelectorAll('#s2id_hdnDestinatario li.select2-search-choice > div')].map(d => d.textContent.trim()),
  semSicaf: !!document.querySelector('[data-extensao-ifto="enviar-email-sem-sicaf"]')
}))
const idDoSicaf = () => /id_documento=(\d+)/.exec(/id="frmEmail"[^>]*action="([^"]*)"/.exec(fs.readFileSync(path.join(SALVOS, COM_SICAF), 'latin1'))[1])[1]

async function abrirComSicaf (antes) {
  const r = await abrirNavegador()
  await antes(r)
  const pagina = await abrirSei(r, COM_SICAF, { acao: 'documento_enviar_email' })
  await pagina.waitForTimeout(5000)
  return { r, pagina }
}

test('E-mail do SEI: preenchido com o aviso à empresa, usado uma vez, sem clicar em Enviar', { skip: faltam(COM_SICAF) }, async () => {
  const { r, pagina } = await abrirComSicaf(r => deixar(r, { ...ENTREGA, documento: idDoSicaf() }))
  try {
    const f = await campos(pagina)
    assert.equal(f.assunto, ENTREGA.assunto, msg(r))
    assert.equal(f.texto, ENTREGA.texto)
    for (const email of ENTREGA.destinatarios) assert.ok(f.para.includes(email), 'sem ' + email + ' ' + JSON.stringify(f) + msg(r))
    assert.equal(f.semSicaf, false, msg(r))
    assert.equal(await doAviso(r), undefined)
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao === 'documento_enviar_email'), [])
  } finally { await r.fechar() }
})

test('E-mail do SEI: janela aberta à mão (dados de outro documento) fica vazia', { skip: faltam(COM_SICAF) }, async () => {
  const { r, pagina } = await abrirComSicaf(r => deixar(r, { ...ENTREGA, documento: '1' }))
  try {
    const f = await campos(pagina)
    assert.deepEqual([f.assunto, f.texto], ['', ''], msg(r))
  } finally { await r.fechar() }
})

test('E-mail do SEI: sem o Sicaf anexado, avisa para anexar pela lupa', { skip: faltam(COM_SICAF) }, async () => {
  const semAnexo = `paginas-sei/_email-sem-sicaf-${process.pid}.html`
  const pasta = fs.readFileSync(path.join(SALVOS, COM_SICAF), 'latin1')
  gravarCopia(semAnexo, pasta.replace(/(<select id="selDocumentos"[^>]*>)[\s\S]*?<\/select>/, '$1</select>').replace(/(id="hdnDocumentos"[^>]*value=")[^"]*"/, '$1"'), 'latin1')
  const r = await abrirNavegador()
  try {
    await deixar(r, { ...ENTREGA, documento: idDoSicaf() })
    const pagina = await abrirSei(r, semAnexo, { acao: 'documento_enviar_email' })
    await pagina.waitForTimeout(5000)
    assert.equal((await campos(pagina)).semSicaf, true, msg(r))
  } finally { await r.fechar(); apagarCopia(semAnexo) }
})

// Ícone de e-mail da barra da árvore: some nas unidades sem e-mail e volta na hora ao desligar a opção.
const ARVORE = 'paginas-sei/ateste-materiais.html'
const icone = pagina => pagina.evaluate(() => {
  const a = document.querySelector('a[onclick^="enviarEmailDocumento"]')
  return a ? getComputedStyle(a).display : 'sem o ícone'
})
for (const [nome, janela, esperado] of [['sem e-mail', SEM, 'none'], ['com e-mail', COM, 'inline']]) {
  test(`E-mail do SEI: unidade ${nome}: ícone da barra ${esperado === 'none' ? 'escondido' : 'visível'}`, { skip: faltam(ARVORE, janela) }, async () => {
    const r = await abrirNavegador()
    try {
      await responderAcao(r, 'procedimento_enviar_email', () => fs.readFileSync(path.join(SALVOS, janela), 'latin1'))
      const pagina = await abrirSei(r, ARVORE, { acao: 'arvore_visualizar' })
      await pagina.waitForTimeout(2500)
      assert.notEqual(await icone(pagina), 'sem o ícone', 'a página salva não tem o ícone. ' + msg(r))
      assert.equal((await icone(pagina)) === 'none', esperado === 'none', msg(r))
      if (esperado === 'none') {
        await configurar(r, { esconderEmailSemRemetente: false })
        await pagina.waitForTimeout(1000)
        assert.notEqual(await icone(pagina), 'none', 'o ícone não voltou ao desligar a opção. ' + msg(r))
      }
    } finally { await r.fechar() }
  })
}
