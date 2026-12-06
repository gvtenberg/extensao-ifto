// Grupo E (spec testes-no-navegador): Instrumento de Cobrança, janelas de busca e quadros (T384, T442, T373, T464, T418, T392).
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')

// O Chromium do teste não dá as permissões opcionais: a cópia da extensão já vem com sites e "downloads" liberados.
// Precisa vir antes de ajudantes.js, que lê montarPasta ao carregar.
const empacotar = require('../../scripts/empacotar-chrome.js')
const montarOriginal = empacotar.montarPasta
empacotar.montarPasta = destino => {
  montarOriginal(destino)
  const arq = path.join(destino, 'manifest.json')
  const m = JSON.parse(fs.readFileSync(arq, 'utf8'))
  m.host_permissions = [...m.host_permissions, ...(m.optional_host_permissions || [])]
  m.permissions = [...m.permissions, ...(m.optional_permissions || [])]
  fs.writeFileSync(arq, JSON.stringify(m))
}
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, comConsola, esperar, textoSalvo, fingirPermissao, responderAcao, seiFalso, documentoAberto, copiarProcesso, esperarJanela, naJanela, lerJanela, lerSalvo, SALVOS } = require('./ajudantes.js')

const botoesSei = pag => botoesDaBarra(pag)
const clicarNaBarra = async (pag, padrao) => {
  const ok = await pag.evaluate(fonte => {
    const re = new RegExp(fonte)
    const barra = document.querySelector('[data-extensao-ifto="barra"]')
    const b = barra && [...barra.shadowRoot.querySelectorAll('.botoes button')].find(b => b.checkVisibility() && re.test(b.textContent.replace(/\s+/g, ' ').trim()))
    if (b) b.click()
    return Boolean(b)
  }, padrao.source)
  assert.ok(ok, 'botão não encontrado na barra: ' + padrao)
}
// Texto, título e botões das janelas e quadros da extensão numa página.
const janelas = pag => pag.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto]')].filter(q => q.shadowRoot && q.dataset.extensaoIfto !== 'barra').map(q => ({
  tipo: q.dataset.extensaoIfto,
  texto: [...q.shadowRoot.children].filter(n => n.nodeName !== 'STYLE').map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim(),
  botoes: [...q.shadowRoot.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.replace(/\s+/g, ' ').trim())
}))).catch(() => [])
const esperarJanelaComTexto = async (pag, padrao, vezes = 200) => {
  let achada = null
  await esperar(pag, async () => { achada = (await janelas(pag)).find(j => padrao.test(j.texto)); return achada }, vezes)
  return achada
}
const clicarNoX = (pag, tipo) => pag.evaluate(tipo => {
  const q = [...document.querySelectorAll(`[data-extensao-ifto="${tipo}"]`)].pop()
  const x = q && [...q.shadowRoot.querySelectorAll('button')].find(b => /^×$|fechar/i.test(b.textContent.trim() + (b.getAttribute('aria-label') || '') + (b.title || '')))
  if (x) x.click()
  return Boolean(x)
}, tipo)

// ---------- T384: × em "Procurando no Contratos.gov.br" ----------
const PROCESSO_IC = 'paginas-sei/SEI - 23236.010039_2022-91.html'
const NOTA_1238 = 'notas-fiscais/NOTA_1238___IFTO_PALMAS.pdf'
const CONTRATO_SALVO = { id: '144270', processo: '23236.010039/2022-91', tipoLista: 'PRESTAÇÃO DE SERVIÇOS', contrato: '00011/2022', cnpj: '', fornecedor: 'RG SEGURANCA E VIGILANCIA LTDA' }
test('T384 – × em "Procurando no Contratos.gov.br" fecha a janela e a aba da busca; a extensão não abre mais nada e o botão "Instrumento de Cobrança" volta a funcionar', { skip: faltam(PROCESSO_IC, NOTA_1238) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true, contratosIc: [CONTRATO_SALVO] })
    const pag = await abrirSei(r, PROCESSO_IC, { arquivos: { 'Nota fiscal n': NOTA_1238 } })
    const abas = []
    r.contexto.on('page', p => abas.push(p))
    await esperar(pag, async () => (await botoesSei(pag)).some(b => /^Instrumento de Cobrança$/.test(b)), 100)
    await clicarNaBarra(pag, /^Instrumento de Cobrança$/)
    assert.ok(await esperarJanelaComTexto(pag, /Procurando no Contratos\.gov\.br o Instrumento de Cobrança da nota 1238/), comConsola(r, await janelas(pag)))
    await esperar(pag, async () => abas.length > 0, 60)
    assert.ok(abas.length >= 1, comConsola(r, 'a aba da busca não abriu'))
    const janelasAntes = (await janelas(pag)).filter(j => j.tipo === 'janela').length
    assert.ok(await clicarNoX(pag, 'janela'), 'sem × na janela')
    await esperar(pag, async () => !(await janelas(pag)).some(j => /Procurando no Contratos/.test(j.texto)), 40)
    assert.ok(!(await janelas(pag)).some(j => /Procurando no Contratos/.test(j.texto)), 'a janela não fechou')
    await esperar(pag, async () => abas.every(a => a.isClosed()), 60)
    assert.ok(abas.every(a => a.isClosed()), 'a aba da busca continua aberta: ' + abas.map(a => a.url()).join(' , '))
    // Nada abre sozinho depois: nem janela nem aba nova.
    const antes = abas.length
    await pag.waitForTimeout(4000)
    assert.equal(abas.length, antes, 'abriu outra aba depois do ×')
    assert.ok((await janelas(pag)).filter(j => j.tipo === 'janela').length < janelasAntes, 'abriu outra janela depois do ×')
    // O botão do SEI funciona de novo.
    await clicarNaBarra(pag, /^Instrumento de Cobrança$/)
    assert.ok(await esperarJanelaComTexto(pag, /Procurando no Contratos\.gov\.br o Instrumento de Cobrança da nota 1238/, 100), comConsola(r, 'o botão não voltou a funcionar'))
  } finally { await r.fechar() }
})

// ---------- T442: janelas do SICAF e do Instrumento de Cobrança com o quadro novo ----------
const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const ATESTE_FATURAS = 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html'
const ARQUIVOS_FATURAS = { 'Ateste Fatura Serviços 3388648': ATESTE_FATURAS, 'Fatura nº 2094': 'notas-fiscais/Fatura_2094.pdf', 'Fatura nº 2126': 'notas-fiscais/Fatura_2126.pdf' }
// Aparência e jeito do quadro (última janela da página): borda verde fina, cantos redondos, etiqueta IFTO, – e ×, um só botão cheio.
const aparencia = pag => pag.evaluate(() => {
  const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
  const raiz = h.shadowRoot
  const j = raiz.querySelector('.janela')
  const cs = getComputedStyle(j)
  const visivel = b => b.checkVisibility()
  return {
    borda: cs.borderTopColor, largura: cs.borderTopWidth, raio: cs.borderTopLeftRadius,
    marca: (raiz.querySelector('.marca') || {}).textContent,
    icones: [...raiz.querySelectorAll('.topo button')].map(b => b.textContent.trim()),
    cheios: [...raiz.querySelectorAll('button.acao.principal')].filter(visivel).length
  }
})
const posicao = pag => pag.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); const r = h.shadowRoot.querySelector('.janela').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) } })
const recolhida = pag => pag.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); const j = h.shadowRoot.querySelector('.janela'); return { classe: j.classList.contains('recolhida'), corpo: [...j.children].filter(n => !n.classList.contains('topo') && n.checkVisibility()).length } })
async function conferirQuadro (r, pag, nome) {
  const a = await aparencia(pag)
  assert.equal(a.borda, 'rgb(30, 94, 51)', nome + ': borda verde ' + JSON.stringify(a))
  assert.equal(a.largura, '1px', nome + ': borda fina')
  assert.equal(a.raio, '8px', nome + ': cantos redondos')
  assert.equal(a.marca, 'IFTO', nome + ': etiqueta')
  assert.deepEqual(a.icones, ['–', '×'], nome + ': botões do topo')
  assert.ok(a.cheios <= 1, nome + ': mais de um botão verde cheio: ' + a.cheios)
  // Arrasta pelo título.
  const antes = await posicao(pag)
  const alvo = await pag.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); const m = h.shadowRoot.querySelector('.topo .marca').getBoundingClientRect(); return { x: m.x + m.width / 2, y: m.y + m.height / 2 } })
  await pag.mouse.move(alvo.x, alvo.y)
  await pag.mouse.down()
  await pag.mouse.move(alvo.x - 150, alvo.y + 70, { steps: 15 })
  await pag.mouse.up()
  // Com o computador ocupado a janela demora a mexer: espera até 3 s.
  let depois = await posicao(pag)
  for (let i = 0; i < 30 && depois.x === antes.x && depois.y === antes.y; i++) { await pag.waitForTimeout(100); depois = await posicao(pag) }
  assert.ok(depois.x !== antes.x || depois.y !== antes.y, nome + ': não arrastou ' + JSON.stringify({ antes, depois }))
  // "–" deixa só o título; clicar de novo traz tudo de volta.
  const clicar = simbolo => pag.evaluate(simbolo => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); h.shadowRoot.querySelector('.topo').querySelectorAll('button').forEach(b => { if (b.textContent.trim() === simbolo) b.click() }) }, simbolo)
  await clicar('–')
  let rec = await recolhida(pag)
  assert.ok(rec.classe && rec.corpo === 0, nome + ': "–" não deixou só o título ' + JSON.stringify(rec))
  await clicar('–')
  rec = await recolhida(pag)
  assert.ok(!rec.classe && rec.corpo > 0, nome + ': o segundo "–" não reabriu')
  // Tab mostra o contorno verde no que está em foco.
  await pag.keyboard.press('Tab')
  const foco = await pag.evaluate(() => {
    const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
    const f = h.shadowRoot.activeElement
    if (!f) return null
    const cs = getComputedStyle(f)
    return { estilo: cs.outlineStyle, cor: cs.outlineColor, largura: cs.outlineWidth }
  })
  assert.ok(foco && foco.estilo !== 'none' && foco.cor === 'rgb(30, 94, 51)', nome + ': Tab sem contorno verde ' + JSON.stringify(foco))
}
test('T442 – Janelas do SICAF e do Instrumento de Cobrança: borda verde fina, cantos redondos, etiqueta IFTO, – e ×, um só botão cheio; arrasta pelo título; "–" deixa só o título; Tab mostra contorno verde; Esc fecha', { skip: faltam(DUAS_FATURAS, ATESTE_FATURAS, ARQUIVOS_FATURAS['Fatura nº 2094'], PROCESSO_IC, NOTA_1238) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true, contratosIc: [CONTRATO_SALVO] })
    // Janela das notas sem SICAF/Simples.
    const sei = await abrirSei(r, DUAS_FATURAS, { arquivos: ARQUIVOS_FATURAS })
    await esperar(sei, async () => (await botoesSei(sei)).some(b => /– Buscar$/.test(b)), 100)
    await clicarNaBarra(sei, /– Buscar$/)
    assert.ok(await esperarJanelaComTexto(sei, /Incluir no processo:/), comConsola(r, await janelas(sei)))
    await conferirQuadro(r, sei, 'janela das notas')
    await sei.keyboard.press('Escape')
    await esperar(sei, async () => !(await janelas(sei)).some(j => /Incluir no processo:/.test(j.texto)), 40)
    assert.ok(!(await janelas(sei)).some(j => /Incluir no processo:/.test(j.texto)), 'Esc não fechou a janela das notas')
    // Janela do Instrumento de Cobrança.
    const ic = await abrirSei(r, PROCESSO_IC, { arquivos: { 'Nota fiscal n': NOTA_1238 } })
    const abas = []
    r.contexto.on('page', p => abas.push(p))
    await esperar(ic, async () => (await botoesSei(ic)).some(b => /^Instrumento de Cobrança$/.test(b)), 100)
    await clicarNaBarra(ic, /^Instrumento de Cobrança$/)
    assert.ok(await esperarJanelaComTexto(ic, /Procurando no Contratos\.gov\.br/), comConsola(r, await janelas(ic)))
    await conferirQuadro(r, ic, 'janela do Instrumento de Cobrança')
    // Esc fecha a janela e para a busca (a aba do site fecha).
    await ic.keyboard.press('Escape')
    await esperar(ic, async () => !(await janelas(ic)).some(j => /Procurando no Contratos/.test(j.texto)), 40)
    assert.ok(!(await janelas(ic)).some(j => /Procurando no Contratos/.test(j.texto)), 'Esc não fechou a janela da busca')
    await esperar(ic, async () => abas.every(a => a.isClosed()), 60)
    assert.ok(abas.every(a => a.isClosed()), 'Esc não parou a busca: aba aberta ' + abas.map(a => a.url()).join(' , '))
  } finally { await r.fechar() }
})


// ---------- T464: IC no Anexo vazio "NF nº ?", sem contrato ligado ao processo (processo 021489, nota 7600) ----------
const P7600 = 'paginas-sei/SEI - 23236.021489_2026-32.html'
const ATESTE_7600 = 'paginas-sei/SEI - 23236.021489_2026-32_files/controlador_data/controlador_dVvh.html'
const NOTA_12 = 'notas-fiscais/NOTA_12.pdf'
const textoDoHtml = rel => textoSalvo(rel).replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<\/(p|div|tr|li|h\d)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ')
const corpoDaJanela = pag => pag.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); return h ? h.shadowRoot.querySelector('.corpo').innerText.replace(/\s+/g, ' ') : '' })
async function cnpjDoAteste7600 (r, pag, apenas) {
  await r.fundo.evaluate(async ([cnpj, texto, id]) => {
    const achado = ExtensaoIFTO.sicaf.cnpjDaSelecao(cnpj) // eslint-disable-line no-undef
    const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' }) // eslint-disable-line no-undef
    await levarParaOSei({ tipo: 'sicafCnpj', cnpj: achado ? achado.cnpj : null, valido: Boolean(achado && achado.valido), texto: cnpj, origem: 'menu', endereco: 'https://sei.ifto.edu.br/sei/controlador.php?acao=documento_visualizar&id_documento=' + id, textoDoDocumento: texto }, aba) // eslint-disable-line no-undef
  }, ['06.144.922/0001-59', textoDoHtml(ATESTE_7600), '3400591'])
}
test('T464 – IC no Anexo vazio: a janela não pede o empenho, diz que o processo ainda não tem contrato ligado, "Abrir Contratos.gov.br" procura pelo CNPJ; a linha da nota diz "vai para o Anexo vazio 3400870" (primeira parte; depois de salvar o contrato fica para teste manual)', { skip: faltam(P7600, ATESTE_7600, NOTA_12) }, async () => {
  // A árvore salva deste processo não tem "Incluir Documento" no nó do processo (como se estivesse fechado): a cópia ganha o link, como num processo aberto.
  const copia = copiarProcesso(P7600, 'e5-' + process.pid, [[/Nos\[0\]\.acoes = '(?=<a href="controlador\.php\?acao=procedimento_escolher_tipo_relacionado)/, `Nos[0].acoes = '<a href="controlador.php?acao=documento_escolher_tipo&acao_origem=arvore_visualizar&id_procedimento=3636010&arvore=1" tabindex="451"><img alt="Incluir Documento" title="Incluir Documento"/></a>`], [/(Anexo Instrumento de Cobran.{1,2}a NF n.{1,2}) 7\.600/g, '$1 ?'],
    // O Anexo 3400870 volta a ser um documento externo sem arquivo (o salvo já tem o PDF).
    [/(Nos\[23\] = new infraArvoreNo\("DOCUMENTO","3679697"[^\n]*?)svg\/documento_pdf\.svg\?25","svg\/documento_pdf\.svg\?25","svg\/documento_pdf\.svg\?25"/, '$1svg/documento_externo.svg?25","svg/documento_externo.svg?25","svg/documento_externo.svg?25"'],
    [/(Nos\[23\]\.acoes = '<a href="controlador\.php\?)acao=documento_consultar_recebido([^\n]*?)Consultar Documento Externo" title="Consultar Documento Externo"/, '$1acao=documento_alterar_recebido$2Alterar Documento Externo" title="Alterar Documento Externo"'],
    [/(Nos\[23\]\.src = ')controlador\.php\?acao=documento_download_anexo[^']*/, '$1controlador.php?acao=documento_consultar_recebido']])
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true, documentosCnpj: 'ic' })
    await fingirPermissao(r)
    const pag = await abrirSei(r, copia.rel, { arquivos: { 'Nota Fiscal AGROINDUSTRIAIS': NOTA_12, 'Ateste Fatura Materiais 3400591': ATESTE_7600 } })
    await pag.waitForTimeout(3000)
    await cnpjDoAteste7600(r, pag)
    assert.ok(await esperarJanela(pag, x => x.botoes.some(b => b.texto === 'Incluir')), comConsola(r, 'a janela do CNPJ não abriu'))
    const antes = await corpoDaJanela(pag)
    assert.match(antes, /Nota 7600 \(3400355\) – vai para o Anexo vazio 3400870/, antes)
    await naJanela(pag, { clicar: 'Incluir' })
    await pag.waitForTimeout(3000)
    const depois = await corpoDaJanela(pag) // v0.43.2: "Será incluído" só ganha a linha do Anexo depois que o Instrumento de Cobrança é salvo no site (parte do teste que falta)
    assert.match(depois, /Este processo ainda não tem contrato ligado/, comConsola(r, depois))
    assert.ok(!/empenho/i.test(depois), 'a janela pediu o empenho: ' + depois)
    // "Abrir Contratos.gov.br": a procura é pelo CNPJ da empresa (sem empenho).
    const abas = []
    r.contexto.on('page', p => abas.push(p))
    await pag.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); [...h.shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Abrir Contratos.gov.br').click() })
    await esperar(pag, async () => abas.length > 0, 60)
    assert.ok(abas.length > 0, comConsola(r, 'a aba do Contratos.gov.br não abriu'))
    const pendente = await r.fundo.evaluate(async () => (await chrome.storage.local.get('icProcessoPendente')).icProcessoPendente) // eslint-disable-line no-undef
    assert.ok(pendente && !pendente.empenho, 'busca por empenho: ' + JSON.stringify(pendente))
    assert.match(JSON.stringify(pendente), /06\.?144\.?922\/?0001-?59/, 'sem o CNPJ da empresa: ' + JSON.stringify(pendente))
  } finally { await r.fechar(); copia.apagar() }
})


// ---------- T418: PDF posto num Anexo vazio de pasta fechada abre sozinho ----------
const P3626 = 'paginas-sei/SEI - 23236.023830_2025-11.html'
const ARVORE_3626 = 'paginas-sei/SEI - 23236.023830_2025-11_files/controlador_gwo5.html'
const HM_CONTRATO = { id: '1086787', processo: '23236.023830/2025-11', tipoLista: 'Empenho', contrato: '2026NE000174', cnpj: '14.159.957/0006-02', fornecedor: 'HM COMERCIO IMPORTACAO E EXPORTACAO LTDA' }
// O Anexo 3385631 (nota 3626, pasta IX fechada) deixa de ter o PDF: volta a ser documento externo vazio, com "Alterar Documento Externo".
const ANEXO_3626_VAZIO = [
  [/(Nos\[186\] = new infraArvoreNo\("DOCUMENTO","3663598"[^\n]*?)svg\/documento_pdf\.svg\?25","svg\/documento_pdf\.svg\?25","svg\/documento_pdf\.svg\?25"/, '$1svg/documento_externo.svg?25","svg/documento_externo.svg?25","svg/documento_externo.svg?25"'],
  [/(Nos\[186\]\.acoes = '<a href="controlador\.php\?)acao=documento_consultar_recebido([^\n]*?)Consultar Documento Externo" title="Consultar Documento Externo"/, '$1acao=documento_alterar_recebido$2Alterar Documento Externo" title="Alterar Documento Externo"'],
  [/(Nos\[186\]\.src = ')controlador\.php\?acao=documento_download_anexo[^']*/, '$1controlador.php?acao=documento_consultar_recebido']
]
test('T418 – "Pôr o PDF no Anexo" no Anexo vazio de uma pasta fechada: o PDF entra nele (sem criar outro) e o documento abre à direita; console "aberto pelo link da árvore"', { skip: faltam(P3626, ARVORE_3626, 'notas-fiscais/nota-fiscal-hm-processo-23236.023830_2025-1.pdf') }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true, contratosIc: [HM_CONTRATO] })
    await seiFalso(r, { processo: '3237278' })
    // O Salvar do Alterar Documento Externo devolve o link do próprio documento alterado (o SEI de verdade faz assim), não um número novo.
    await r.contexto.route(u => /acao=documento_alterar_recebido/.test(u.search) && !u.searchParams.get('salvo'), async rota => {
      const pedido = rota.request()
      const campos = new URLSearchParams(pedido.postData() || '')
      if (pedido.method() !== 'POST' || campos.get('hdnFlagDocumentoCadastro') !== '2') return rota.fallback()
      r.salvos.push(Object.fromEntries(campos))
      return rota.fulfill({ status: 200, contentType: 'text/html; charset=iso-8859-1', body: Buffer.from('<a href="controlador.php?acao=procedimento_visualizar&id_procedimento=3237278&id_documento=3663598">ok</a>', 'latin1') })
    })
    // O SEI devolve as pastas fechadas (procedimento_paginar) com os nós da árvore completa salva, com o Anexo da nota 3626 vazio.
    const linhas = ANEXO_3626_VAZIO.reduce((texto, [de, para]) => texto.replace(de, para), lerSalvo(ARVORE_3626)).split('\n')
    await responderAcao(r, 'procedimento_paginar', pedido => {
      const pasta = (/hdnPastaAtual=(PASTA\d+)/.exec(pedido.postData() || '') || [])[1]
      if (!pasta) return ''
      const nos = []
      linhas.forEach(l => { const m = /^\s*Nos\[(\d+)\]\s*=\s*new infraArvoreNo\("DOCUMENTO","\d+","([^"]+)"/.exec(l); if (m && m[2] === pasta) nos.push(m[1]) })
      return nos.map((k, i) => linhas.filter(l => new RegExp('^\\s*Nos\\[' + k + '\\]').test(l)).map(l => l.replace('Nos[' + k + ']', 'Nos[' + (i + 1) + ']')).join('\n')).join('\n') + '\n'
    })
    const pag = await abrirSei(r, P3626, {})
    await pag.waitForTimeout(3000)
    const pdf = fs.readFileSync(path.join(SALVOS, 'notas-fiscais/nota-fiscal-hm-processo-23236.023830_2025-1.pdf')).toString('base64')
    const entregue = await r.fundo.evaluate(async arquivo => {
      const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' }) // eslint-disable-line no-undef
      return chrome.tabs.sendMessage(aba.id, { tipo: 'icSalvo', processo: '23236.023830/2025-11', contratoId: '1086787', numero: '3626', ic: { arquivo, nomeDoArquivo: 'IC_3626.pdf', numero: '17/2026', situacao: 'Pendente', valor: 'R$ 914,60' } }, { frameId: 0 }) // eslint-disable-line no-undef
    }, pdf)
    assert.ok(entregue && entregue.recebido, comConsola(r, 'o SEI não recebeu o recado do IC salvo: ' + JSON.stringify(entregue)))
    assert.ok(await esperarJanelaComTexto(pag, /Instrumento de Cobrança nº 17\/2026.*salvo no Contratos\.gov\.br/), comConsola(r, await janelas(pag)))
    const aviso = (await janelas(pag)).find(j => /salvo no Contratos/.test(j.texto)).texto
    assert.match(aviso, /vai para o Anexo vazio .*3385631/, aviso)
    await naJanela(pag, { clicar: 'Pôr o PDF no Anexo' })
    await esperar(pag, async () => r.consola.some(l => /abrir o documento incluído: \d+ /.test(l)), 250)
    assert.ok(r.consola.some(l => /abrir o documento incluído: 3663598 aberto pelo link da árvore/.test(l)), comConsola(r, 'linha do documento aberto'))
    assert.equal(r.salvos.length, 1, 'um só documento alterado: ' + JSON.stringify(r.salvos.map(x => x.txtNomeArvore)))
    assert.equal(r.enviados.length, 1, 'um PDF enviado: ' + r.enviados.join(', '))
    await esperar(pag, async () => documentoAberto(pag) === '3663598', 40)
    assert.equal(documentoAberto(pag), '3663598', 'o documento do Anexo não abriu à direita')
  } finally { await r.fechar() }
})
