// Spec melhorias-pequenas-sei (etapa 7): "Duplicar vários documentos", com o SEI de mentira (nada vai ao SEI).
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, configurar, comConsola, ate } = require('./ajudantes.js')
const { seiFalsoDeCopias, duplicar, resumo, DESPACHO, PROCESSO, CAPA, DESPACHO_71, SEM_COPIAS: SEM } = require('./sei-incluir-comum.js')

test('T751 – Duplicar vários: cria na ordem da árvore com o original como modelo e abre só o editor da primeira', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    const salvos = await seiFalsoDeCopias(r, ['criar', 'criar'])
    const { pagina, janela } = await duplicar(r, [DESPACHO_71, CAPA])
    await resumo(r, janela, '2 cópias criadas, de 2.')
    assert.deepEqual(salvos.map(s => s.get('txtProtocoloDocumentoTextoBase')), ['3391581', '3392797'])
    for (const salvo of salvos) {
      assert.deepEqual([salvo.get('rdoTextoInicial'), salvo.get('hdnIdSerie')], ['D', '315'])
      assert.ok(salvo.has('txtDescricao') && salvo.has('hdnInteressados') && salvo.has('hdnDestinatarios') && salvo.has('hdnAssuntos'), [...salvo.keys()].join(' '))
      assert.ok(!salvo.get('txtNumero'), 'Número copiado')
    }
    let editores = []
    assert.ok(await ate(async () => (editores = pagina.context().pages().filter(p => /acao=editor_montar/.test(p.url()))).length > 0, 20000), comConsola(r, 'sem a janela do editor'))
    assert.deepEqual(editores.map(p => new URL(p.url()).searchParams.get('id_documento')), ['9000001'], 'abriu outro editor')
  } finally { await r.fechar() }
})

test('T752 – Duplicar vários: cópia recusada pelo SEI aparece com o motivo e as outras seguem', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    const salvos = await seiFalsoDeCopias(r, ['recusar', 'criar'])
    const { janela } = await duplicar(r, [CAPA, DESPACHO_71])
    await resumo(r, janela, '1 cópia criada, de 2.')
    assert.equal(salvos.length, 2)
    assert.ok((await janela.getByText('Capa de Processo 3391581:').count()) > 0, comConsola(r, 'sem o documento recusado'))
  } finally { await r.fechar() }
})

test('T753 – Duplicar vários: sem saber se o SEI criou, não envia de novo e não cria os outros feitos no SEI', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    const salvos = await seiFalsoDeCopias(r, ['calar'])
    const { janela } = await duplicar(r, [CAPA, DESPACHO_71])
    await resumo(r, janela, '0 cópias criadas, de 2.')
    assert.equal(salvos.length, 1, 'enviou de novo')
    assert.ok((await janela.getByText('Confira no processo antes de tentar novamente.').count()) > 0, comConsola(r, 'sem o aviso de dúvida'))
    assert.ok((await janela.getByText('confira no processo a cópia de Capa de Processo 3391581').count()) > 0, comConsola(r, 'o segundo não diz por que não foi criado'))
  } finally { await r.fechar() }
})

test('Duplicar vários: a sessão do SEI terminou, para e diz o motivo, sem criar nada', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    const salvos = await seiFalsoDeCopias(r, ['cair'])
    const { janela } = await duplicar(r, [CAPA, DESPACHO_71])
    await resumo(r, janela, '0 cópias criadas, de 2 (parado).')
    assert.equal(salvos.length, 0)
    assert.equal(await janela.getByText('A sessão do SEI terminou.').count(), 1, comConsola(r, 'sem o motivo'))
  } finally { await r.fechar() }
})

test('T754 – "Duplicar vários" desligado nas configurações: a opção não aparece no menu do processo', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { duplicarVarios: false })
    const pagina = await abrirSei(r, DESPACHO)
    await pagina.waitForTimeout(2500)
    const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
    await arvore.click(`#anchorImg${PROCESSO}`)
    await pagina.waitForTimeout(1500)
    assert.equal(await arvore.locator('#serialtip a[data-extensao-ifto="duplicar-varios"]').count(), 0)
  } finally { await r.fechar() }
})
