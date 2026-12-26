// Editor do SEI com a extensão: timbre e unidades, capa, cargo, conferir novamente, duplicar documento e o ciclo de
// Desfazer e Refazer (peças em sei-editor-5-comum.js; dividido de sei-editor-5 para rodar em paralelo).
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, ate, responderAcao, textoSalvo, configurar, faltam, comConsola, esperar, lerSalvo, cicloDeCorrigir, exigirCiclo } = require('./ajudantes.js')
const { usarNavegador, antesDeCada, abrirEditor, AGU, comCorpo, abrirComCorpo, EDITAL, ultimoId, TR } = require('./sei-editor-5-comum.js')
const { prepararEditor, DESPACHO_COM_ESPACO, PASTA_EDITOR, avisos, esperarAviso, clicarAviso, secoes, semTags, mudadas, CAPA, DESPACHO, desfazer } = require('./sei-editor-1-comum.js')

let r
test.before(async () => {
  r = await abrirNavegador()
  usarNavegador(r)
  await prepararEditor(r)
})
test.after(async () => { if (r) await r.fechar() })
test.beforeEach(antesDeCada)

const unidadesGuardadas = async () => ((await r.fundo.evaluate(() => chrome.storage.local.get('configuracoes'))).configuracoes || {}).unidades || []

test('T248 – Corrigir timbre: o timbre fica certo e "Campus" fica em itálico', { skip: faltam(DESPACHO_COM_ESPACO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, DESPACHO_COM_ESPACO)
  const a = await esperarAviso(pagina, 'conferir-cabecalho')
  assert.ok(a && a.botoes.includes('Corrigir cabeçalho'), comConsola(r, await avisos(pagina)))
  const antes = await secoes(pagina)
  await clicarAviso(pagina, 'conferir-cabecalho', 'Corrigir cabeçalho')
  await esperar(pagina, async () => mudadas(antes, await secoes(pagina)).length)
  const depois = await secoes(pagina)
  const [parte] = mudadas(antes, depois)
  assert.ok(parte, comConsola(r, await avisos(pagina)))
  assert.match(depois[parte], /<i>Campus<\/i>|<em>Campus<\/em>/, 'Campus sem itálico: ' + depois[parte].slice(0, 600))
  assert.match(semTags(depois[parte]), /Campus Palmas/)
  await pagina.close()
})

test('T251 T252 – guardar o timbre e o rodapé: a confirmação mostra o texto; "Agora não" não guarda e o aviso volta; cada unidade guarda os seus dados', { skip: faltam(DESPACHO_COM_ESPACO, PASTA_EDITOR) }, async () => {
  const trocar = t => t.replaceAll('3236-4012', '3236-4066')
  // Agora não: nada guardado e o aviso volta ao abrir de novo.
  let pagina = await abrirEditor(r, DESPACHO_COM_ESPACO, { trocar, dialogo: d => d.dismiss() })
  await esperarAviso(pagina, 'guardar-unidade')
  await clicarAviso(pagina, 'guardar-unidade')
  await esperar(pagina, () => r.dialogos.length > 0, 30)
  assert.match(r.dialogos[0], /Guardar como padrão da unidade PAL\/REI\/IFTO\?/, comConsola(r, r.dialogos))
  assert.match(r.dialogos[0], /Cabeçalho: Diretoria de Administração e Planejamento/)
  assert.match(r.dialogos[0], /3236-4066/, 'a confirmação não mostra o telefone mudado')
  await pagina.waitForTimeout(500)
  assert.equal((await unidadesGuardadas()).length, 0, 'guardou sem confirmar')
  await pagina.close()
  pagina = await abrirEditor(r, DESPACHO_COM_ESPACO, { trocar })
  assert.ok(await esperarAviso(pagina, 'guardar-unidade'), 'o aviso não voltou')
  // Confirma na unidade PAL e depois na REI (outra sigla): cada uma fica com os seus dados.
  await clicarAviso(pagina, 'guardar-unidade')
  assert.ok(await esperarAviso(pagina, 'guardar-unidade', x => x.resolvido), comConsola(r, await avisos(pagina)))
  await pagina.close()
  const outra = await abrirEditor(r, DESPACHO_COM_ESPACO, { unidade: 'DAP/PAL/REI/IFTO', trocar: t => t.replaceAll('3236-4012', '3236-4055') })
  assert.ok(await esperarAviso(outra, 'guardar-unidade'), comConsola(r, (await avisos(outra)).map(x => x.nome + ': ' + x.texto.slice(0, 200))))
  await clicarAviso(outra, 'guardar-unidade')
  assert.ok(await esperarAviso(outra, 'guardar-unidade', x => x.resolvido), comConsola(r, await avisos(outra)))
  const u = await unidadesGuardadas()
  assert.equal(u.length, 2, JSON.stringify(u))
  const pal = u.find(x => x.sigla === 'PAL/REI/IFTO')
  const gac = u.find(x => x.sigla === 'DAP/PAL/REI/IFTO')
  assert.ok(pal && gac && /4066/.test(pal.telefone) && /4055/.test(gac.telefone), JSON.stringify(u))
  await outra.close()
})

test('T481 – corrigir o timbre faz sumir o botão de guardá-lo como padrão', { skip: faltam(DESPACHO_COM_ESPACO, PASTA_EDITOR) }, async () => {
  await configurar(r, { unidades: [{ sigla: 'PAL/REI/IFTO', linhas: ['Diretoria Guardada Antes'] }] })
  const pagina = await abrirEditor(r, DESPACHO_COM_ESPACO)
  const a = await esperarAviso(pagina, 'conferir-cabecalho')
  assert.ok(a && a.botoes.some(b => /^Guardar este cabeçalho como padrão/.test(b)) && a.botoes.includes('Corrigir cabeçalho'), comConsola(r, await avisos(pagina)))
  await clicarAviso(pagina, 'conferir-cabecalho', 'Corrigir cabeçalho')
  await esperar(pagina, async () => /Cabeçalho corrigido/.test(((await avisos(pagina)).find(x => x.nome === 'conferir-cabecalho') || {}).texto || ''), 30)
  const depois = (await avisos(pagina)).find(x => x.nome === 'conferir-cabecalho')
  assert.ok(!depois || !depois.botoes.some(b => /^Guardar este cabeçalho/.test(b)), comConsola(r, depois))
  await pagina.close()
})

// Muda o texto das seções (initialData) do editor salvo: fn(dados) muda o objeto { seção: html }.
const noTexto = fn => texto => texto.replace(/(window\.INFRA_EDITOR_CONFIG = )(\{[\s\S]*?\});<\/script>/, (tudo, a, json) => {
  const cfg = JSON.parse(json)
  fn(cfg.initialData)
  return a + JSON.stringify(cfg).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/<\//g, '<\\/') + ';</script>'
})
const guardarProcesso = (dados) => r.fundo.evaluate(async d => {
  const { dadosDosProcessos = {} } = await chrome.storage.local.get('dadosDosProcessos')
  for (const p of ['23236.023326/2026-94', '23236.016968/2026-37']) dadosDosProcessos[p] = { ...d, em: new Date().toISOString() }
  await chrome.storage.local.set({ dadosDosProcessos })
}, dados)
const INTERESSADOS = ['Empresa Alfa Ltda', 'Empresa Beta S.A.', 'Empresa Gama ME']

test('T267 – Capa: interessado faltando é corrigido numa linha só, separados por "; " e sem ";" no fim; capa certa com um por linha não dá aviso', { skip: faltam(CAPA, PASTA_EDITOR) }, async () => {
  await guardarProcesso({ autuacao: '12/08/2026', tipo: 'Gestão de Contrato: Processo de Pagamento', interessados: INTERESSADOS })
  const porLinha = nomes => noTexto(d => { d.txaEditor_1488 = d.txaEditor_1488.replace(/<p class="Texto_Justificado"><strong>Interessado\(s\):<\/strong>[\s\S]*?<\/p>/, nomes.map((n, i) => `<p class="Texto_Justificado">${i ? '' : '<strong>Interessado(s):</strong> '}${n}</p>`).join('')) })
  // Um interessado só (faltam dois): aviso, corrige.
  let pagina = await abrirEditor(r, CAPA, { unidade: 'DGP/REI/IFTO', trocar: porLinha([INTERESSADOS[0]]) })
  const a = await esperarAviso(pagina, 'conferir-capa')
  assert.ok(a && /Interessado\(s\)/.test(a.texto), comConsola(r, await avisos(pagina)))
  await clicarAviso(pagina, 'conferir-capa')
  assert.ok(await esperarAviso(pagina, 'conferir-capa', x => x.resolvido), comConsola(r, await avisos(pagina)))
  const texto = Object.values(await secoes(pagina)).join('\n')
  assert.ok(texto.includes(`Interessado(s):</strong>&nbsp;${INTERESSADOS.join('; ')}</p>`) || texto.includes(INTERESSADOS.join('; ')), 'interessados fora de uma linha: ' + (texto.match(/Interessado[\s\S]{0,300}/) || [''])[0])
  assert.ok(!/Gama ME;/.test(texto), 'sobrou ";" no fim')
  await pagina.close()
  // Capa certa, um por linha: sem aviso da capa.
  pagina = await abrirEditor(r, CAPA, { unidade: 'DGP/REI/IFTO', trocar: porLinha(INTERESSADOS) })
  await esperarAviso(pagina, 'conferir-processo')
  await pagina.waitForTimeout(1500)
  assert.ok(!(await avisos(pagina)).some(x => x.nome === 'conferir-capa'), comConsola(r, await avisos(pagina)))
  await pagina.close()
})

// Avisa o editor do documento "id" como o SEI faz ao clicar em "Abrir o editor para corrigir" (recado pelo fundo).
const conferirDeNovo = (pagina, id) => r.fundo.evaluate(async d => { for (const t of await chrome.tabs.query({})) chrome.tabs.sendMessage(t.id, { tipo: 'editorConferirDeNovo', documento: d }).catch(() => {}) }, id)

test('T245 – cargo da diretora-geral: aviso e botão com "Campus" em itálico, Ctrl+Z desfaz, outra unidade sem aviso', { skip: faltam(AGU + EDITAL + '.html', DESPACHO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirComCorpo(EDITAL)
  const a = await esperarAviso(pagina, 'conferir-cargo')
  assert.ok(a && a.botoes.includes('Corrigir cargo para "Diretora-Geral do Campus Palmas"'), comConsola(r, await avisos(pagina)))
  const antes = await secoes(pagina)
  await clicarAviso(pagina, 'conferir-cargo')
  await esperar(pagina, async () => mudadas(antes, await secoes(pagina)).length)
  const depois = await secoes(pagina)
  const [parte] = mudadas(antes, depois)
  assert.ok(parte && /Diretora-Geral do <i>Campus<\/i> Palmas|Diretora-Geral do <em>Campus<\/em> Palmas/.test(depois[parte]), 'cargo sem o itálico só no Campus: ' + (depois[parte] || '').slice(-400))
  await desfazer(pagina)
  assert.equal(semTags((await secoes(pagina))[parte]).includes('Diretora-geral'), true, 'Ctrl+Z não devolveu o cargo antigo')
  await pagina.close()
  const outra = await abrirEditor(r, DESPACHO, { unidade: 'DGP/REI/IFTO', trocar: comCorpo('', '<p>Maria Exemplo Souza</p><p>Diretora-geral do Campus Palmas</p>') })
  await outra.waitForTimeout(3000)
  assert.ok(!(await avisos(outra)).some(x => x.nome === 'conferir-cargo'), 'aviso do cargo em outra unidade')
  await outra.close()
})

test('T268 – editor já aberto: conferir de novo acha o que falta; depois de corrigir, "Nada a corrigir… clique em Salvar"', { skip: faltam(AGU + EDITAL + '.html', DESPACHO, PASTA_EDITOR) }, async () => {
  // Só o cargo ligado, para não sobrar outro aviso (com um aviso à vista a mensagem "Nada a corrigir" não aparece).
  await configurar(r, { formatacaoAgu: 'desligada', numeracaoEdital: false, espacamentoDocumento: false, conferirProcesso: false, conferirCabecalho: false, conferirRodape: false, conferirData: false, conferirItalico: false })
  try {
    const pagina = await abrirComCorpo(EDITAL)
    const id = ultimoId()
    assert.ok(await esperarAviso(pagina, 'conferir-cargo'), comConsola(r, await avisos(pagina)))
    await conferirDeNovo(pagina, id)
    await pagina.waitForTimeout(800)
    assert.ok((await avisos(pagina)).some(x => x.nome === 'conferir-cargo') && !(await avisos(pagina)).some(x => x.nome === 'conferido'), 'com o cargo errado não devia dizer "Nada a corrigir"')
    await clicarAviso(pagina, 'conferir-cargo')
    assert.ok(await esperarAviso(pagina, 'conferir-cargo', x => x.resolvido), comConsola(r, await avisos(pagina)))
    await conferirDeNovo(pagina, id)
    const nada = await esperarAviso(pagina, 'conferido', x => /Nada a corrigir neste documento\. Se você corrigiu algo, clique em Salvar/.test(x.texto), 40)
    assert.ok(nada, comConsola(r, await avisos(pagina)))
    await pagina.close()
  } finally {
    await configurar(r, { formatacaoAgu: 'sempre', numeracaoEdital: true, espacamentoDocumento: true, conferirProcesso: true, conferirCabecalho: true, conferirRodape: true, conferirData: true, conferirItalico: true })
  }
})

// ---------- Duplicar documento do SEI (árvore do processo; SEI falso) ----------
const ARVORE_DESPACHO = 'paginas-sei/SEI - 23236.023277_2026-90.html'
const ESCOLHER_TIPO = 'paginas-sei/SEI-gerar-documento.html'
const CADASTRO = 'paginas-sei/formulario-documento.html'
const GERAR = 'paginas-sei/pagina-sei-adicionar-edital-gabinete.html'
const campoSalvo = (html, id) => ((new RegExp(`<input[^>]*id="${id}"[^>]*>`).exec(html) || [''])[0].match(/value="([^"]*)"/) || [])[1] || ''
const quadroGerar = pagina => pagina.frames().find(q => /acao=documento_gerar/.test(q.url()))

test('T315 – Duplicar documento do SEI: a extensão cria o documento novo sozinha (mesmo tipo, original como modelo, descrição, interessados, assuntos e nível de acesso do original)', { skip: faltam(ARVORE_DESPACHO, ESCOLHER_TIPO, CADASTRO, GERAR) }, async () => {
  const salvos = []
  const formulario = () => lerSalvo(GERAR).replace(/<input[^>]*id="hdnIdSerie"[^>]*>/, c => c.replace(/value="\d*"/, 'value="315"')).replace(/<input[^>]*id="hdnIdProcedimento"[^>]*>/, c => c.replace(/value="\d*"/, 'value="3669881"'))
  await responderAcao(r, 'documento_escolher_tipo', pedido => pedido.method() === 'POST' ? formulario() : lerSalvo(ESCOLHER_TIPO))
  await responderAcao(r, 'documento_alterar', () => lerSalvo(CADASTRO))
  await responderAcao(r, 'documento_gerar', pedido => {
    if (pedido.method() === 'POST' && /sbmCadastrar|btnSalvar|hdnFlagDocumentoCadastro/.test(pedido.postData() || '')) { salvos.push(Object.fromEntries(new URLSearchParams(pedido.postData()))); return '<!DOCTYPE html><html><body></body></html>' }
    return formulario()
  })
  const pagina = await abrirSei(r, ARVORE_DESPACHO)
  await pagina.waitForTimeout(2500)
  const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
  await arvore.click('#anchorImg3671153')
  const escolha = arvore.locator('#serialtip a[data-extensao-ifto="duplicar-documento"]:visible', { hasText: 'Duplicar documento' }).first()
  await escolha.waitFor({ timeout: 8000 })
  await escolha.evaluate(e => e.click())
  assert.ok(await ate(async () => salvos.length > 0 || Boolean(quadroGerar(pagina) && await quadroGerar(pagina).$('[data-extensao-ifto]').catch(() => null)), 20000), 'nem salvou nem deixou o formulário com aviso. ' + comConsola(r, ''))
  assert.equal(salvos.length, 1, 'a extensão não criou o documento sozinha (formulário aberto à espera?). ' + comConsola(r, ''))
  const campos = salvos[0]
  const cadastro = textoSalvo(CADASTRO)
  assert.equal(campos.hdnIdSerie, '315', 'tipo diferente')
  assert.equal(campos.txtProtocoloDocumentoTextoBase, '3392797', 'o original não é o modelo')
  assert.equal(campos.txtDescricao || '', campoSalvo(cadastro, 'txtDescricao'), 'descrição diferente')
  for (const nome of ['Interessados', 'Destinatarios', 'Assuntos']) {
    const ids = lista => (lista || '').split('¥').filter(Boolean).map(i => i.split('±')[0])
    assert.deepEqual([...new Set(ids(campos['hdn' + nome]))], [...new Set(ids(campoSalvo(cadastro, 'hdn' + nome)))], nome + ' diferentes')
  }
  assert.ok(campos.rdoNivelAcesso !== undefined || campos.hdnStaNivelAcessoLocal !== undefined, 'sem nível de acesso: ' + Object.keys(campos).join(','))
  await pagina.close()
})

// v0.56.4: avisos "Corrigir…" com Desfazer e Refazer (títulos provisórios: o número vem no merge).
test('T650 – cargo da diretora-geral: Corrigir, Desfazer e Refazer; o texto do editor confere a cada passo', { skip: faltam(AGU + EDITAL + '.html', DESPACHO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirComCorpo(EDITAL)
  await esperarAviso(pagina, 'conferir-cargo')
  exigirCiclo(await cicloDeCorrigir(pagina, 'conferir-cargo'), await avisos(pagina))
  await pagina.close()
})

test('T651 – caixas escondidas: Tirar o texto, Desfazer e Refazer; o texto do editor confere a cada passo', { skip: faltam(AGU + TR + '.html', DESPACHO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirComCorpo(TR)
  await esperarAviso(pagina, 'numeracao-caixas')
  exigirCiclo(await cicloDeCorrigir(pagina, 'numeracao-caixas'), await avisos(pagina))
  await pagina.close()
})

test('T652 – capa de processo: Corrigir, Desfazer e Refazer; o texto do editor confere a cada passo', { skip: faltam(CAPA, PASTA_EDITOR) }, async () => {
  await guardarProcesso({ autuacao: '12/08/2026', tipo: 'Gestão de Contrato: Processo de Pagamento', interessados: INTERESSADOS })
  const pagina = await abrirEditor(r, CAPA, { unidade: 'DGP/REI/IFTO' })
  await esperarAviso(pagina, 'conferir-capa')
  exigirCiclo(await cicloDeCorrigir(pagina, 'conferir-capa'), await avisos(pagina))
  await pagina.close()
})
