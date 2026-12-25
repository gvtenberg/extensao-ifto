// Spec melhorias-pequenas-sei (etapa 7): "Duplicar vários documentos", com o SEI de mentira (nada vai ao SEI).
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, abrirSei, configurar, faltam, SALVOS, ate, responderAcao, comConsola, lerSalvo } = require('./ajudantes.js')

// Processo 23236.023277/2026-90: a "Capa de Processo" (3391581) e o "Despacho 71" (3392797) são feitos no SEI.
const DESPACHO = 'paginas-sei/SEI - 23236.023277_2026-90.html'
const ARVORE = 'paginas-sei/SEI - 23236.023277_2026-90_files/controlador_wvLy.html'
const ESCOLHER_TIPO = 'paginas-sei/SEI-gerar-documento.html'
const CADASTRO = 'paginas-sei/formulario-documento.html'
const GERAR = 'paginas-sei/pagina-sei-adicionar-edital-gabinete.html'
const PROCESSO = '3669881'
const CAPA = '3669883'
const DESPACHO_71 = '3671153'
const SEM = faltam(DESPACHO, ARVORE, ESCOLHER_TIPO, CADASTRO, GERAR)

// SEI de mentira. respostas: o que cada Salvar faz, na ordem: 'criar', 'recusar', 'calar' (não se sabe se criou) ou
// 'cair' (a sessão termina antes do Salvar).
async function seiFalsoDeCopias (r, respostas) {
  const salvos = []
  const criados = []
  let caiu = false
  const formulario = () => lerSalvo(GERAR).replace(/<input[^>]*id="hdnIdSerie"[^>]*>/, c => c.replace(/value="\d*"/, 'value="315"'))
    .replace(/<input[^>]*id="hdnIdProcedimento"[^>]*>/, c => c.replace(/value="\d*"/, `value="${PROCESSO}"`))
  await responderAcao(r, 'documento_escolher_tipo', pedido => {
    if (pedido.method() !== 'POST') return lerSalvo(ESCOLHER_TIPO)
    if (respostas[salvos.length] === 'cair') caiu = true
    return formulario()
  })
  await responderAcao(r, 'documento_alterar', pedido => lerSalvo(CADASTRO).replace(/<input[^>]*id="hdnIdDocumento"[^>]*>/, c => c.replace(/value="\d*"/, `value="${new URL(pedido.url()).searchParams.get('id_documento')}"`)))
  await responderAcao(r, 'documento_gerar', pedido => {
    if (pedido.method() !== 'POST' || !/hdnFlagDocumentoCadastro=2/.test(pedido.postData() || '')) return formulario()
    salvos.push(new URLSearchParams(pedido.postData()))
    const resposta = respostas[salvos.length - 1] || 'criar'
    if (resposta === 'recusar') return formulario()
    if (resposta === 'calar') return '<!DOCTYPE html><html><body></body></html>'
    const id = String(9000000 + salvos.length)
    criados.push(id)
    return `<!DOCTYPE html><html><body><script>var u = 'controlador.php?acao=editor_montar&id_documento=${id}&infra_hash=x';</script></body></html>`
  })
  // A árvore lida de novo no SEI: a salva, mais um documento para cada cópia criada.
  await r.contexto.route(url => url.search.includes('salvo=') && url.search.includes('controlador_wvLy'), async rota => {
    if (rota.request().resourceType() === 'document' || !(criados.length || caiu)) return rota.fallback()
    if (caiu) return rota.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><html><body><input id="pwdSenha" type="password"></body></html>' })
    const linhas = fs.readFileSync(path.join(SALVOS, ARVORE), 'latin1')
    const indice = (new RegExp(`Nos\\[(\\d+)\\] = new infraArvoreNo\\("DOCUMENTO","${DESPACHO_71}"`).exec(linhas) || [])[1]
    const molde = linhas.split('\n').filter(l => l.startsWith(`Nos[${indice}]`)).join('\n')
    const novas = criados.map((id, i) => molde.replaceAll(`Nos[${indice}]`, `Nos[${900 + i}]`).replaceAll(DESPACHO_71, id)).join('\n')
    return rota.fulfill({ status: 200, contentType: 'text/html; charset=iso-8859-1', body: Buffer.from(linhas.replace(molde, () => molde + '\n' + novas), 'latin1') })
  })
  return salvos
}

async function duplicar (r, ids) {
  const pagina = await abrirSei(r, DESPACHO)
  await pagina.waitForTimeout(2500)
  const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
  await arvore.click(`#anchorImg${PROCESSO}`)
  const escolha = arvore.locator('#serialtip a[data-extensao-ifto="duplicar-varios"]:visible').first()
  await escolha.waitFor({ timeout: 8000 })
  await escolha.evaluate(e => e.click())
  const caixa = id => arvore.locator(`#anchorImg${id}`).first().locator('xpath=preceding-sibling::input[1]')
  for (const id of ids) {
    assert.ok(await ate(async () => (await caixa(id).count()) > 0, 8000), comConsola(r, 'sem caixa de ' + id))
    await caixa(id).check()
  }
  const janela = pagina.locator('[data-extensao-ifto="janela"]', { hasText: 'Duplicar vários documentos' })
  await janela.locator('button', { hasText: `Duplicar ${ids.length} documentos` }).click()
  return { pagina, janela }
}
const resumo = async (r, janela, texto) => assert.ok(await ate(async () => (await janela.getByText(texto).count()) > 0, 30000), comConsola(r, 'sem o resumo: ' + texto))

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
    assert.ok((await janela.getByText('Confira no processo antes de tentar de novo.').count()) > 0, comConsola(r, 'sem o aviso de dúvida'))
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
