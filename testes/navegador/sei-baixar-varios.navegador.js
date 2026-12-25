// Spec melhorias-pequenas-sei (etapa 6): "Baixar vários documentos", com a permissão de downloads já dada.
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const ajudantes = require('./ajudantes.js')
ajudantes.liberarPermissoesOpcionais()
const { abrirNavegador, abrirSei, faltam, SALVOS, ate, comConsola, responderAcao, lerSalvo } = ajudantes

const PASTAS = 'paginas-sei/SEI - 23236.023830_2025-11.html'
const PROCESSO = '3237278'
const EXTERNO = 'Consulta Simples Nacional A A ROCHA LTDA (3400024)'
const DO_SEI = 'Folha de Encaminhamento 281 (3400095)'
const PAGINA_DO_SEI = 'paginas-sei/Oficio.html'
const SEM = faltam(PASTAS, PAGINA_DO_SEI)

// Escolhe "Baixar vários" no menu do processo. O pedido ao navegador é anotado (o navegador do teste troca o nome).
async function abrirEscolha (r, externo, doSei = PAGINA_DO_SEI) {
  const grande = `paginas-sei/falso-${process.pid}.${externo === 'pagina' ? 'html' : 'pdf'}`
  const caminho = path.join(SALVOS, grande)
  // Externo: um PDF de 3 MB (acima do que o Chrome aceita num endereço "data") ou uma página de erro.
  fs.writeFileSync(caminho, externo === 'pagina' ? '<html><body>Erro</body></html>' : Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(3 * 1024 * 1024, 32)]))
  await r.fundo.evaluate(() => {
    globalThis.pedidosDeDownload = []
    const baixar = chrome.downloads.download.bind(chrome.downloads)
    chrome.downloads.download = async opcoes => {
      const id = await baixar(opcoes)
      globalThis.pedidosDeDownload.push({ id, nome: opcoes.filename, endereco: opcoes.url.slice(0, 5) })
      return id
    }
  })
  const pagina = await abrirSei(r, PASTAS, { arquivos: { [EXTERNO]: grande, [DO_SEI]: doSei } })
  await pagina.waitForTimeout(2500)
  const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
  await arvore.click(`#anchorImg${PROCESSO}`)
  const escolha = arvore.locator('#serialtip a[data-extensao-ifto="baixar-varios"]:visible').first()
  await escolha.waitFor({ timeout: 8000 })
  await escolha.evaluate(e => e.click())
  const caixa = id => arvore.locator(`#anchorImg${id}`).first().locator('xpath=preceding-sibling::input[1]')
  assert.ok(await ate(async () => (await caixa('3678881').count()) > 0, 8000), comConsola(r, 'sem caixas'))
  const janela = pagina.locator('[data-extensao-ifto="janela"]', { hasText: 'Baixar vários documentos' })
  return { pagina, arvore, caixa, janela, apagar: () => fs.rmSync(caminho, { force: true }) }
}
const baixados = r => r.fundo.evaluate(async () => Promise.all((globalThis.pedidosDeDownload || []).map(async pedido => {
  const [item] = await chrome.downloads.search({ id: pedido.id })
  return { ...pedido, estado: item && item.state, tamanho: item && item.fileSize }
})))

test('T747 – Baixar vários: feito no SEI em HTML e externo no formato original, na pasta com o número do processo', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  let apagar = () => {}
  try {
    const escolha = await abrirEscolha(r)
    apagar = escolha.apagar
    const { caixa, janela } = escolha
    assert.equal(await caixa('3678807').isDisabled(), true, 'documento sem arquivo com a caixa ligada')
    const daPasta = caixa('PASTA10')
    await caixa('3678881').check()
    assert.equal(await daPasta.evaluate(e => e.indeterminate), true, 'caixa da pasta sem a marca de "em parte"')
    await daPasta.check()
    assert.equal(await caixa('3678806').isChecked(), true)
    await janela.locator('button', { hasText: 'Baixar 2 documentos' }).click()
    assert.ok(await ate(async () => (await janela.getByText('2 de 2 na pasta "23236.023830-2025-11" dos downloads.').count()) > 0, 20000), comConsola(r, 'sem o resumo'))
    const feitos = await baixados(r)
    assert.deepEqual(feitos.map(f => f.nome), [`23236.023830-2025-11/${EXTERNO}.pdf`, `23236.023830-2025-11/${DO_SEI}.html`], comConsola(r, JSON.stringify(feitos)))
    assert.deepEqual(feitos.map(f => f.estado), ['complete', 'complete'], JSON.stringify(feitos))
    assert.ok(feitos[0].tamanho > 3 * 1024 * 1024, JSON.stringify(feitos))
    assert.equal(feitos[0].endereco, 'blob:', 'arquivo grande sem passar pela página escondida')
    assert.deepEqual(r.bloqueados, [])
  } finally { apagar(); await r.fechar() }
})

test('T748 – Baixar vários: página de erro no lugar do arquivo vira falha com o motivo; os outros continuam', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  let apagar = () => {}
  try {
    const escolha = await abrirEscolha(r, 'pagina')
    apagar = escolha.apagar
    await escolha.caixa('PASTA10').check()
    await escolha.janela.locator('button', { hasText: 'Baixar 2 documentos' }).click()
    assert.ok(await ate(async () => (await escolha.janela.getByText('1 de 2 na pasta').count()) > 0, 20000), comConsola(r, 'sem o resumo'))
    assert.ok((await escolha.janela.getByText(`${EXTERNO}: O SEI não devolveu o arquivo deste documento.`).count()) > 0, comConsola(r, 'sem o motivo'))
    assert.deepEqual((await baixados(r)).map(f => f.nome), [`23236.023830-2025-11/${DO_SEI}.html`])
  } finally { apagar(); await r.fechar() }
})

const PESQUISA = 'paginas-sei/pesquisa-sei.html'
test('T768 – Baixar vários: link para documento de outro processo, com uma pesquisa só por documento citado', { skip: SEM || faltam(PESQUISA) }, async () => {
  const r = await abrirNavegador()
  const falsa = `paginas-sei/falsa-varios-${process.pid}.html`
  const link = '<a href="https://sei.ifto.edu.br/sei/controlador.php?acao=protocolo_visualizar&amp;id_protocolo=9000001&amp;infra_hash=abc" target="_blank">3412491</a>'
  let apagar = () => {}
  try {
    fs.writeFileSync(path.join(SALVOS, falsa), lerSalvo(PAGINA_DO_SEI).replace('</body>', () => `<p>${link} ${link}</p></body>`), 'latin1')
    await responderAcao(r, 'protocolo_pesquisar', () => lerSalvo(PESQUISA))
    await responderAcao(r, 'protocolo_pesquisa_rapida', () => lerSalvo(PESQUISA).replace(/id_documento=3692013\b/g, 'id_documento=9000001'))
    const escolha = await abrirEscolha(r, undefined, falsa)
    apagar = escolha.apagar
    await escolha.caixa('PASTA10').check()
    await escolha.janela.locator('button', { hasText: 'Baixar 2 documentos' }).click()
    assert.ok(await ate(async () => (await escolha.janela.getByText('2 de 2 na pasta').count()) > 0, 20000), comConsola(r, 'sem o resumo'))
    // O ofício salvo já cita o 2640843, que a pesquisa do teste não traz: fica como texto.
    assert.equal(await escolha.janela.getByText('1 link ficou só como texto').count(), 1, comConsola(r, 'links em texto'))
    const buscas = r.pedidos.filter(p => p.acao === 'protocolo_pesquisa_rapida').map(p => new URLSearchParams(p.dados).get('txtProtocoloPesquisa'))
    assert.deepEqual(buscas.sort(), ['2640843', '3412491'], 'cada documento citado uma vez só')
    assert.ok(r.consola.some(l => l.includes('"ligados":2')), comConsola(r, 'links do arquivo'))
  } finally { apagar(); fs.rmSync(path.join(SALVOS, falsa), { force: true }); await r.fechar() }
})
