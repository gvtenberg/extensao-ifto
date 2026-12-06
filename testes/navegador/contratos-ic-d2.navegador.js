// Spec testes-no-navegador (etapa 6, grupo D): Instrumento de Cobrança, cadastro no Contratos.gov.br (abrir sem salvar).
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, CONTRATO_SALVO, lerSalvo, respostaHtml, comConsola, esperar, FALTAM, faltam, abrirProcessoIc, esperarBotao, clicarNaBarra, janelasAbertas, esperarJanela, clicarNaJanela, limpar } = require('./ic-d-comum.js')

const CADASTRO = 'paginas-contratos-instrumento-cobranca/Adicionar Instrumentos de cobrança __ Contratos.gov.br.html'
const CRIAR = '/meus-contratos/144270/instrumento-cobranca/create'
const FALTAM_CADASTRO = FALTAM || faltam(CADASTRO)

// O site do cadastro: o endereço de entrada automática leva à tela (como o site faz); a tela é a página salva.
function servirCadastro (r) {
  r.paginasContratos['/autenticarautomatica-v2'] = () => ({ status: 302, headers: { location: 'https://contratos.sistema.gov.br' + CRIAR } })
  r.paginasContratos[CRIAR] = () => respostaHtml(limpar(lerSalvo(CADASTRO)))
}

// "Buscar" da barra → caixas da janela das notas (só o Instrumento de Cobrança) → botão de buscar.
async function buscarSoIc (r, pag) {
  const { achado, lista } = await esperarBotao(pag, /– Buscar$/, 40000)
  assert.ok(achado, comConsola(r, lista))
  await clicarNaBarra(pag, /– Buscar$/)
  const { janela, janelas } = await esperarJanela(pag, /Incluir no processo:/)
  assert.ok(janela, comConsola(r, janelas))
  await pag.evaluate(() => {
    const raiz = document.querySelector('[data-extensao-ifto="janela"]').shadowRoot
    for (const l of raiz.querySelectorAll('label.escolha')) {
      const c = l.querySelector('input')
      if (c.checked !== /Instrumento de Cobrança/.test(l.textContent)) c.click()
    }
  })
  await pag.waitForTimeout(200)
  const botao = (await janelasAbertas(pag)).flatMap(j => j.botoes).find(b => /^Buscar /.test(b))
  assert.ok(botao, 'sem o botão de buscar: ' + JSON.stringify(await janelasAbertas(pag)))
  await clicarNaJanela(pag, botao)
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
  } finally { await r.fechar() }
})
