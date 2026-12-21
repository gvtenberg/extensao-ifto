// v0.56.3: janela "Enviar Documento por Correio Eletrônico" (páginas do SEI salvas, extensão no Chromium).
const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { abrirNavegador, abrirSei, faltam, configurar, responderAcao, SALVOS } = require('./ajudantes.js')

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
