// Spec melhorias-pequenas-sei (etapas 3 e 4): "Baixar em HTML" no menu do documento, com o arquivo que o navegador salva.
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const { abrirNavegador, abrirSei, processoAberto, configurar, faltam, comConsola, esperarEmQuadro } = require('./ajudantes.js')

const PROCESSO = 'paginas-sei/SEI - 23236.005567_2026-51.html'
// Termo de Referência feito no SEI, com um link para o número do próprio processo e 25 comentários.
const DOCUMENTO = 'paginas-sei/SEI - 23236.005567_2026-51_files/controlador_data/controlador_Q75T.html'
const ID = '3678299'
const SEM = faltam(PROCESSO, DOCUMENTO)

// Abre o processo e o menu do ícone do documento; devolve a página e o quadro da árvore.
async function abrirMenu (r, id = ID, arquivos = { 'Minuta de contrato compras 3399534': DOCUMENTO }) {
  const pagina = await abrirSei(r, processoAberto(PROCESSO), { arquivos })
  const { quadro } = await esperarEmQuadro(pagina, '#anchorImg' + id, 15000)
  await pagina.waitForTimeout(2000)
  await quadro.dispatchEvent('#anchorImg' + id, 'mousedown')
  await quadro.click('#anchorImg' + id)
  await pagina.waitForTimeout(1500)
  return { pagina, quadro }
}
const opcao = quadro => quadro.locator(`#popover-contentanchorImg${ID} [data-extensao-ifto="baixar-html"]`)
const baixado = async download => ({ nome: download.suggestedFilename(), texto: fs.readFileSync(await download.path(), 'latin1') })

test('T739 – Baixar em HTML: arquivo sem script, com o texto, em windows-1252 e com o link do processo como "Acesso Direto"', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina, quadro } = await abrirMenu(r)
    assert.equal(await opcao(quadro).count(), 1, comConsola(r, 'sem "Baixar em HTML" no menu'))
    const espera = pagina.waitForEvent('download', { timeout: 20000 })
    await opcao(quadro).click()
    await pagina.locator('[data-extensao-ifto="janela"]').getByRole('button', { name: 'Não levar' }).click()
    const { nome, texto } = await baixado(await espera)
    assert.equal(nome, 'Minuta de contrato compras 3399534.html')
    assert.ok(!/<script/i.test(texto) && !/comentario-standalone_Q75T\.css/.test(texto), 'script ou estilo dos comentários no arquivo')
    assert.ok(!texto.includes('editor_cadastrar_comentario'), 'endereço de comentário no arquivo')
    assert.ok(texto.includes('charset=windows-1252') && texto.includes('Refer\xeancia'), 'acentos em windows-1252')
    assert.match(texto, /acao=procedimento_trabalhar&amp;id_procedimento=3365963"[^>]*>23236\.005567\/2026-51<\/a>/, 'link do processo')
    assert.ok(!texto.includes('protocolo_visualizar'), 'sobrou link antigo')
    assert.ok(r.consola.some(l => l.includes('arquivo pronto:') && l.includes('"ligados":1')), comConsola(r, 'console'))
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && !/procedimento_paginar/.test(p.acao)), [], 'gravou no SEI')
  } finally { await r.fechar() }
})

test('T740 – Baixar em HTML: sessão terminada ou página que não é de documento não vira arquivo', { skip: SEM }, async () => {
  for (const [resposta, motivo] of [['<html><body><input type="password" id="pwdSenha"></body></html>', 'A sessão do SEI terminou.'], ['<html><body>Erro</body></html>', 'O SEI não devolveu a página do documento.']]) {
    const r = await abrirNavegador()
    try {
      const falsa = `paginas-sei/falsa-baixar-${process.pid}.html`
      const caminho = require('path').join(require('./ajudantes.js').SALVOS, falsa)
      fs.writeFileSync(caminho, resposta)
      try {
        const { pagina, quadro } = await abrirMenu(r, ID, { 'Minuta de contrato compras 3399534': falsa })
        let baixou = false
        pagina.on('download', () => { baixou = true })
        await opcao(quadro).click()
        await pagina.waitForTimeout(2500)
        const janela = await pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].map(j => j.shadowRoot.textContent).join(' '))
        assert.ok(janela.includes(motivo), comConsola(r, janela))
        assert.equal(baixou, false)
      } finally { fs.rmSync(caminho, { force: true }) }
    } finally { await r.fechar() }
  }
})

test('T741 – "Baixar em HTML" desligado nas configurações: a opção não aparece no menu', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { baixarHtml: false })
    const { quadro } = await abrirMenu(r)
    assert.equal(await opcao(quadro).count(), 0)
  } finally { await r.fechar() }
})

const janelaDe = pagina => pagina.locator('[data-extensao-ifto="janela"]')

test('T742 – Baixar em HTML com comentários: "Levar" põe os quadros na lateral e o trecho com link; "Não levar" não marca nada', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina, quadro } = await abrirMenu(r)
    const baixarCom = async botao => {
      // O menu fecha sozinho um pouco depois da escolha; clicar no ícone com ele ainda aberto o fecharia.
      for (let i = 0; i < 5 && !(await opcao(quadro).isVisible()); i++) { await quadro.click('#anchorImg' + ID); await pagina.waitForTimeout(1000) }
      await opcao(quadro).click()
      await janelaDe(pagina).getByRole('button', { name: botao, exact: true }).waitFor({ timeout: 15000 })
      const espera = pagina.waitForEvent('download', { timeout: 20000 })
      await janelaDe(pagina).getByRole('button', { name: botao, exact: true }).click()
      return (await baixado(await espera)).texto
    }
    const com = await baixarCom('Levar')
    assert.equal((com.match(/class="ifto-lado"/g) || []).length, 25, comConsola(r, 'quadros'))
    assert.ok(com.includes('id="trecho-comentado-1"') && com.includes('href="#comentario-25"') && !/comentario__(view|marker|ui)/.test(com), 'marcas')
    // O arquivo aberto no navegador: cada quadro à direita do texto e nenhum por cima do outro.
    const solta = await pagina.context().newPage()
    await solta.setViewportSize({ width: 900, height: 900 })
    await solta.setContent(com)
    const caixas = await solta.$$eval('.ifto-lado', quadros => quadros.map(q => q.getBoundingClientRect()).map(c => ({ top: c.top, bottom: c.bottom, left: c.left })))
    assert.ok(caixas.every((c, i) => !i || c.top >= caixas[i - 1].bottom - 1), 'quadros um por cima do outro')
    assert.ok(caixas.every(c => c.left > 500), 'quadro fora da lateral')
    await solta.close()
    await opcao(quadro).waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {})
    const sem = await baixarCom('Não levar')
    assert.ok(!/class="ifto-|trecho-comentado/.test(sem) && !sem.includes('Justificativa: subitens 4.4.1') && !/comentario__(view|marker|ui)/.test(sem), 'ficou marca ou comentário')
  } finally { await r.fechar() }
})

test('T743 – Baixar em HTML com comentários: o × da janela não baixa nada', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina, quadro } = await abrirMenu(r)
    let baixou = false
    pagina.on('download', () => { baixou = true })
    await opcao(quadro).click()
    await janelaDe(pagina).getByRole('button', { name: 'Levar', exact: true }).waitFor({ timeout: 15000 })
    await pagina.keyboard.press('Escape')
    await pagina.waitForTimeout(1500)
    assert.equal(await janelaDe(pagina).count(), 0)
    assert.equal(baixou, false)
  } finally { await r.fechar() }
})
