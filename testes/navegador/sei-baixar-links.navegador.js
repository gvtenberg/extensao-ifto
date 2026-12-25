// Spec melhorias-pequenas-sei (etapa 8): no "Baixar em HTML", os links para documentos de outros processos, achados
// pela "Pesquisa" do SEI (a tela de pesquisa salva faz o papel do SEI).
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, abrirSei, processoAberto, faltam, comConsola, esperar, esperarEmQuadro, responderAcao, lerSalvo, SALVOS } = require('./ajudantes.js')

const PROCESSO = 'paginas-sei/SEI - 23236.005567_2026-51.html'
const DOCUMENTO = 'paginas-sei/SEI - 23236.005567_2026-51_files/controlador_data/controlador_Q75T.html'
const PESQUISA = 'paginas-sei/pesquisa-sei.html'
const ID = '3678299'
const SEM = faltam(PROCESSO, DOCUMENTO, PESQUISA)

const link = (id, texto) => `<a class="ancora_sei" id="lnkSei${id}" href="https://sei.ifto.edu.br/sei/controlador.php?acao=protocolo_visualizar&amp;id_protocolo=${id}&amp;id_procedimento_atual=3365963&amp;infra_hash=abc" target="_blank">${texto}</a>`
// Outro processo (achado), não achado, número de outro processo e um documento da árvore aberta.
const LINKS = `<p>${link('9000001', '3412491')} ${link('9000002', '3000002')} ${link('3332197', '23236.003379/2026-99')} ${link(ID, '3399534')}</p>`
// O primeiro resultado da pesquisa salva passa a ser o documento do link: processo 3332197.
const resultados = () => lerSalvo(PESQUISA).replace(/id_documento=3692013\b/g, 'id_documento=9000001')

// Abre o processo com um documento que cita os outros, e o menu do ícone dele. fazer(pagina, quadro, r).
async function comLinks (preparar, fazer) {
  const r = await abrirNavegador()
  const falsa = `paginas-sei/falsa-links-${process.pid}.html`
  const caminho = path.join(SALVOS, falsa)
  try {
    fs.writeFileSync(caminho, lerSalvo(DOCUMENTO).replace('</body>', () => LINKS + '</body>'), 'latin1')
    await responderAcao(r, 'protocolo_pesquisar', () => lerSalvo(PESQUISA))
    await preparar(r)
    const pagina = await abrirSei(r, processoAberto(PROCESSO), { arquivos: { 'Minuta de contrato compras 3399534': falsa } })
    const { quadro } = await esperarEmQuadro(pagina, '#anchorImg' + ID, 15000)
    await pagina.waitForTimeout(2000)
    await quadro.dispatchEvent('#anchorImg' + ID, 'mousedown')
    await quadro.click('#anchorImg' + ID)
    await pagina.waitForTimeout(1500)
    await fazer(pagina, quadro.locator(`#popover-contentanchorImg${ID} [data-extensao-ifto="baixar-html"]`), r)
  } finally {
    fs.rmSync(caminho, { force: true })
    await r.fechar()
  }
}
// O documento salvo tem comentários: a janela da etapa 4 pergunta antes de procurar os links.
async function clicarSemComentarios (pagina, opcao) {
  await opcao.click()
  await pagina.locator('[data-extensao-ifto="janela"]').getByRole('button', { name: 'Não levar' }).click()
}
async function baixar (pagina, opcao) {
  const espera = pagina.waitForEvent('download', { timeout: 20000 })
  await clicarSemComentarios(pagina, opcao)
  return fs.readFileSync(await (await espera).path(), 'latin1')
}
const acoes = (r, acao) => r.pedidos.filter(p => p.acao === acao)
// Depois do clique, só o próprio documento é lido (p.arquivo): nada abriu processo nem documento citado (abrir pode
// marcar o processo como recebido).
const naoAbriu = (r, desde) => assert.deepEqual(r.pedidos.slice(desde).filter(p => !p.arquivo && /procedimento_trabalhar|protocolo_visualizar|documento_visualizar|arvore_visualizar/.test(p.acao || '')).map(p => p.acao), [])

test('T765 – Links para documento de outro processo e para número de processo no arquivo em HTML', { skip: SEM }, async () => {
  await comLinks(r => responderAcao(r, 'protocolo_pesquisa_rapida', resultados), async (pagina, opcao, r) => {
    const desde = r.pedidos.length
    const texto = await baixar(pagina, opcao)
    const acesso = 'acao=procedimento_trabalhar&amp;'
    assert.ok(texto.includes(`${acesso}id_procedimento=3332197&amp;id_documento=9000001"`), comConsola(r, 'outro processo'))
    assert.ok(texto.includes(`${acesso}id_procedimento=3332197" target="_blank">23236.003379/2026-99</a>`), 'número de processo')
    assert.ok(texto.includes(`${acesso}id_procedimento=3365963&amp;id_documento=${ID}"`), 'documento da árvore aberta')
    assert.ok(texto.includes('3000002') && !texto.includes('id_documento=9000002') && !texto.includes('protocolo_visualizar'), 'não achado fica em texto')
    const buscas = acoes(r, 'protocolo_pesquisa_rapida').map(p => new URLSearchParams(p.dados))
    assert.deepEqual(buscas.map(b => b.get('txtProtocoloPesquisa')), ['3412491', '3000002'], 'só os de fora, uma vez cada')
    assert.deepEqual([buscas[0].get('rdoPesquisarEm'), buscas[0].get('chkSinDocumentosRecebidos'), buscas[0].get('txtDataInicio')], ['D', 'S', ''])
    assert.equal(acoes(r, 'protocolo_pesquisar').length, 1, 'a tela de pesquisa é lida uma vez')
    naoAbriu(r, desde)
    assert.ok(r.consola.some(l => l.includes('a pesquisa não trouxe o documento 3000002')), comConsola(r, 'console'))
  })
})

test('T766 – Documento citado que o SEI não encontra ou quer abrir fica como texto', { skip: SEM }, async () => {
  const redirecionar = r => r.contexto.route(u => new URL(u).searchParams.get('acao') === 'protocolo_pesquisa_rapida', async rota => {
    r.pedidos.push({ metodo: rota.request().method(), acao: 'protocolo_pesquisa_rapida' })
    await rota.fulfill({ status: 302, headers: { location: '/sei/controlador.php?acao=procedimento_trabalhar&id_procedimento=1' } })
  })
  await comLinks(redirecionar, async (pagina, opcao, r) => {
    const desde = r.pedidos.length
    const texto = await baixar(pagina, opcao)
    assert.ok(texto.includes('3412491') && !texto.includes('id_documento=9000001') && !texto.includes('protocolo_visualizar'), 'fica em texto')
    assert.ok(texto.includes('id_procedimento=3332197" target="_blank">23236.003379/2026-99</a>'), 'o número de processo não precisa de pesquisa')
    assert.equal(acoes(r, 'protocolo_pesquisa_rapida').length, 1, 'para de pesquisar')
    naoAbriu(r, desde)
    assert.ok(r.consola.some(l => l.includes('o SEI quis abrir outra tela')), comConsola(r, 'console'))
    await esperar(pagina, async () => (await pagina.evaluate(() => document.body.textContent)).includes('2 links ficaram só como texto'), 20)
  })
})

test('T767 – Fechar a janela enquanto procura os documentos citados não baixa nada', { skip: SEM }, async () => {
  let soltar
  const presa = new Promise(resolve => { soltar = resolve })
  const prender = r => responderAcao(r, 'protocolo_pesquisa_rapida', async () => { await presa; return resultados() })
  await comLinks(prender, async (pagina, opcao, r) => {
    let baixou = false
    pagina.on('download', () => { baixou = true })
    await clicarSemComentarios(pagina, opcao)
    await esperar(pagina, () => acoes(r, 'protocolo_pesquisa_rapida').length > 0)
    assert.match(await pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].map(j => j.shadowRoot.textContent).join(' ')), /Procurando os documentos citados \(1 de 2\)/)
    await pagina.keyboard.press('Escape')
    soltar()
    await pagina.waitForTimeout(2000)
    assert.equal(baixou, false)
    assert.equal(acoes(r, 'protocolo_pesquisa_rapida').length, 1, 'não pesquisa o próximo')
  })
})
