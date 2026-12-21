// Grupo C (etapa 5, parte 2): Ordem Bancária arrastada para a árvore ou para um documento em branco (v0.48.0).
// PDFs reais de documentos-externos-sei/ são soltos no quadro; o SEI é falso (seiFalso) e nada sai do navegador.
/* global DataTransfer, File, DragEvent */
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, copiarProcesso, abrirSei, configurar, faltam, comConsola, esperar, responderAcao, lerSalvo, seiFalso, lerJanela, esperarJanela: esperarJanelaH, naJanela, SALVOS } = require('./ajudantes.js')

const PASTA_OB = 'documentos-externos-sei'
const PROCESSO = 'paginas-sei/SEI - 23236.019425_2022-48-aberto-cgoc.html'
const VAZIO_CEF = 'paginas-sei/documento-externo-criado-por-outra-unidade.html'
const obPdf = n => { const nome = fs.readdirSync(path.join(SALVOS, PASTA_OB)).find(f => f.startsWith('OB 2026OB000' + n + ' ') && !/\(\d\)/.test(f)); return nome ? path.join(PASTA_OB, nome) : PASTA_OB + '/OB ' + n }
const SEM = faltam(PROCESSO, VAZIO_CEF, obPdf('627'), obPdf('670'), obPdf('672'))
const VAZIO_DA_UNIDADE = () => lerSalvo(VAZIO_CEF).replace(/(id="hdnIdUnidadeGeradoraProtocolo"[^>]*value=")110000228/, '$1110000225')

// Solta arquivos de verdade (os bytes dos PDFs) no quadro: [{ nome, rel }] ou [{ nome, bytes }].
async function soltarReais (quadro, arquivos) {
  const lista = arquivos.map(a => ({ nome: a.nome || path.basename(a.rel), base64: (a.bytes || fs.readFileSync(path.join(SALVOS, a.rel))).toString('base64') }))
  return quadro.evaluate(lista => {
    const dados = new DataTransfer()
    for (const a of lista) dados.items.add(new File([Uint8Array.from(atob(a.base64), c => c.charCodeAt(0))], a.nome, { type: 'application/pdf' }))
    document.body.dispatchEvent(new DragEvent('dragover', { dataTransfer: dados, bubbles: true, cancelable: true }))
    document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: dados, bubbles: true, cancelable: true }))
  }, lista)
}
async function arrastar (r, arquivos, { rel = PROCESSO, config = { ordensBancarias: 'sempre', ordensBancariasArrastar: true } } = {}) {
  await configurar(r, config)
  await seiFalso(r, { processo: 3584328 })
  await responderAcao(r, 'documento_alterar_recebido', p => p.method() === 'GET' ? VAZIO_DA_UNIDADE() : '')
  const pagina = await abrirSei(r, rel)
  await pagina.waitForTimeout(2500)
  const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
  await soltarReais(arvore, arquivos)
  let janela = null
  for (let i = 0; i < 100 && !(janela && janela.cartoes.length >= arquivos.length); i++) { await pagina.waitForTimeout(250); janela = await lerJanela(pagina) }
  return { pagina, janela }
}

test('T520 – OB arrastada: a da NF com documento vazio vai para o vazio (sem Nome na Árvore) e a outra vira documento novo', { skip: SEM }, async () => {
  let copia
  const r = await abrirNavegador()
  try {
    // Cópia do processo em que a NF 1299 não tem OB (o documento passa a ser da NF 1200); apagada no fim.
    copia = copiarProcesso(PROCESSO, 'ob-sem-1299', [[/C M S MATOS - NF 1299 \(3366159\)/g, 'C M S MATOS - NF 1200 (3366159)']])
    // A página salva cita a pasta pelo nome com %20: a cópia passa a citar a pasta dela.
    const html = fs.readFileSync(path.join(SALVOS, copia.rel), 'latin1').split('SEI%20-%2023236.019425_2022-48-aberto-cgoc_files').join('SEI%20-%2023236.019425_2022-48-aberto-cgoc-ob-sem-1299_files')
    fs.writeFileSync(path.join(SALVOS, copia.rel), html, 'latin1')
    const { pagina, janela } = await arrastar(r, [{ rel: obPdf('670') }, { rel: obPdf('627') }], { rel: copia.rel })
    assert.ok(janela && janela.cartoes.length === 2, comConsola(r, janela))
    const [vazio, novo] = janela.cartoes
    assert.match(vazio.texto, /Ordem Bancária do SIAFI/)
    assert.match(vazio.texto, /Vai para o documento vazio 3400572\./)
    assert.ok(!/Nome na Árvore/.test(vazio.texto), 'o vazio mostra o Nome na Árvore: ' + vazio.texto)
    assert.match(novo.texto, /Ordem Bancária do SIAFI/)
    assert.equal(novo.nomeArvore, 'C M S MATOS - NF 1299')
    await naJanela(pagina, { clicar: 'Incluir' })
    await esperar(pagina, () => r.salvos.length >= 1 && r.enviados.length >= 2, 80)
    assert.deepEqual(r.salvos.map(s => [s.txtNomeArvore, s.rdoFormato, s.rdoNivelAcesso]), [['C M S MATOS - NF 1299', 'N', '0']], 'só o documento novo é salvo: ' + comConsola(r, r.salvos))
    assert.deepEqual([...r.enviados].sort(), ['OB 2026OB000627 - C M S MATOS LTDA.pdf', 'OB 2026OB000670 - C M S MATOS LTDA.pdf'])
    // O vazio: o PDF entra no documento dele, com o nome e a data que ele já tinha.
    const alterar = r.pedidos.find(p => p.metodo === 'POST' && /recebido/.test(p.acao))
    assert.ok(alterar && /txtDataElaboracao=27%2F11%2F2026/.test(alterar.dados) && /txtNomeArvore=C\+M\+S\+MATOS\+-\+NF\+1301/.test(alterar.dados), 'o vazio mudou: ' + (alterar && alterar.dados))
  } finally { await r.fechar(); if (copia) copia.apagar() }
})

test('T521 – OB arrastada desmarcada com o motivo (já no processo, de outro processo, repetida); o arquivo comum segue as regras; "Incluir mesmo assim" deixa entrar', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    const bytes627 = fs.readFileSync(path.join(SALVOS, obPdf('627')))
    const { pagina, janela } = await arrastar(r, [
      { rel: obPdf('627') }, { rel: obPdf('672') }, { nome: 'OB 627 - cópia.pdf', bytes: bytes627 },
      { nome: 'Nota Fiscal 123.pdf', bytes: Buffer.alloc(2000) }
    ])
    assert.ok(janela && janela.cartoes.length === 4, comConsola(r, janela))
    const [ja, outro, copia, comum] = janela.cartoes
    assert.match(ja.texto, /Já existe a Ordem Bancária da NF 1299 com arquivo neste processo\./)
    assert.match(outro.texto, /Esta OB é do processo 23236\.012601\/2024-82/)
    assert.match(copia.texto, /Mesma OB do arquivo "OB 2026OB000627/)
    assert.equal(comum.tipo, 'Nota fiscal', 'o arquivo comum segue as regras de sempre')
    // As três OBs começam desmarcadas: cada uma tem "Incluir mesmo assim".
    for (const c of [ja, outro, copia]) assert.match(c.texto, /Incluir mesmo assim/, c.nome)
    assert.ok(!/Incluir mesmo assim/.test(comum.texto))
    // "Incluir mesmo assim" na OB de outro processo e inclui.
    await pagina.evaluate(() => {
      const raiz = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot
      const cartao = [...raiz.querySelectorAll('.cartao')].find(c => /Esta OB é do processo/.test(c.textContent))
      cartao.querySelector('input[type="checkbox"]').click()
    })
    await naJanela(pagina, { clicar: 'Incluir' })
    await esperar(pagina, () => r.enviados.length >= 2, 80)
    await pagina.waitForTimeout(1500)
    assert.deepEqual([...r.enviados].sort(), ['Nota Fiscal 123.pdf', 'OB 2026OB000672 - BANCO DO BRASIL SA.pdf'], 'só o arquivo comum e a OB marcada entram: ' + comConsola(r, r.enviados))
    assert.ok(r.salvos.some(s => /BANCO DO BRASIL - NF/.test(s.txtNomeArvore)) && r.salvos.length === 2, JSON.stringify(r.salvos.map(s => s.txtNomeArvore)))
  } finally { await r.fechar() }
})

test('T521 – "Ordens Bancárias" desligada: a OB arrastada é um arquivo como os outros (nenhum aviso de OB nem "Incluir mesmo assim")', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    const { janela } = await arrastar(r, [{ rel: obPdf('627') }, { rel: obPdf('672') }], { config: { ordensBancarias: 'desligada', ordensBancariasArrastar: true } })
    assert.ok(janela && janela.cartoes.length === 2, comConsola(r, janela))
    for (const c of janela.cartoes) {
      assert.ok(!/Incluir mesmo assim|Já existe a Ordem Bancária|Esta OB é do processo|Mesma OB do arquivo/.test(c.texto), 'tratou como OB: ' + c.texto)
      assert.match(c.texto, /Tipo do documento/, 'sem a escolha do tipo do arquivo: ' + c.texto)
    }
  } finally { await r.fechar() }
})

// ---------- PDF de OB solto num documento em branco ----------
const BRANCO = 'paginas-sei/documento-externo-branco.html' // processo aberto na CGOC, com Anexos em branco
const EM_BRANCO = '3670301' // "Minuta Termo de Convênio", externo em branco
test('T522 – PDF de OB solto num documento em branco de outra NF/processo: aviso amarelo, mas ainda dá para anexar e o nome fica', { skip: faltam(BRANCO, obPdf('627')) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { ordensBancarias: 'sempre', ordensBancariasArrastar: true })
    await seiFalso(r)
    const pagina = await abrirSei(r, BRANCO)
    await pagina.waitForTimeout(2000)
    await pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url())).click('#anchor' + EM_BRANCO)
    await pagina.waitForTimeout(1500)
    await soltarReais(pagina.frame('ifrConteudoVisualizacao'), [{ rel: obPdf('627') }])
    const janela = await esperarJanelaH(pagina, j => /Anexar arquivo ao documento/.test(j.titulo), 60)
    assert.ok(janela, comConsola(r, 'sem a janela'))
    assert.match(janela.texto, /Esta OB é do processo 23236\.019425\/2022-48, não deste\./)
    assert.ok(janela.botoes.some(b => b.texto === 'Anexar' && !b.apagado), 'ainda dá para anexar')
    await naJanela(pagina, { clicar: 'Anexar' })
    await esperar(pagina, () => r.salvos.length === 1, 80)
    assert.deepEqual(r.enviados, ['OB 2026OB000627 - C M S MATOS LTDA.pdf'])
    assert.equal(r.salvos.length, 1, 'anexou mesmo com o aviso')
  } finally { await r.fechar() }
})
