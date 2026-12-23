// Cadastro do Instrumento de Cobrança no Contratos.gov.br falso (peças em ic-e4-comum.js).
const test = require('node:test')
const assert = require('node:assert')
const { CADASTRO, ITENS, GRADE, servirCadastro, esperarFim, valores, P2195, ARVORE_2195, ATESTE_2195, IMG, LISTA_174, HM, atesteHm, pedirIcDeMaterial, cadastroDeMaterialSemUg, SEM_UG, janelaDaLista, esperarAvisoDaUg, listaComTresContratos, abrirNavegador, faltam, lerSalvo, comConsola, esperar, SALVOS, fs, path } = require('./ic-e4-comum.js')
test('T406 – Contrato sem a UG 158336: aviso vermelho, link e botão; "Adicionar" envia a UG 9298, depois a extensão abre o cadastro e o preenche, com a unidade na lista', SEM_UG, async () => {
  const r = await abrirNavegador()
  let ateste
  try {
    const aberto = await cadastroDeMaterialSemUg(r)
    const aba = aberto.aba
    ateste = aberto.ateste
    const j = await esperarAvisoDaUg(aba)
    assert.ok(j, comConsola(r, 'o aviso da UG não apareceu'))
    assert.match(j.texto, /UASG 158336 não é unidade descentralizada deste contrato/, j.texto)
    assert.ok(j.links.some(l => /Ver as unidades descentralizadas do contrato/.test(l)), j.links.join(' | '))
    assert.ok(j.botoes.some(b => b.startsWith('Adicionar a UG 158336')), j.botoes.join(' | '))
    assert.deepEqual(r.enviados, [], 'enviou ao site antes do clique')
    assert.ok(!r.consola.some(l => /preenchimento do Instrumento de Cobrança levou/.test(l)), comConsola(r, 'preencheu antes do clique'))
    await aba.evaluate(() => [...document.querySelector('[data-extensao-ifto="lista-contratos"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim().startsWith('Adicionar a UG 158336')).click())
    await esperar(aba, async () => r.enviados.some(e => e.metodo === 'POST'), 100)
    const post = r.enviados.find(e => e.metodo === 'POST')
    assert.ok(post, comConsola(r, 'nenhum envio'))
    const campos = new URLSearchParams(post.dados)
    assert.deepEqual([campos.get('unidades[]'), campos.get('save_action')], ['9298', 'save_and_back'], post.dados)
    await esperar(aba, async () => /instrumento-cobranca\/create/.test(aba.url()), 150)
    assert.match(aba.url(), /instrumento-cobranca\/create/, comConsola(r, 'não abriu o cadastro depois de adicionar a UG'))
    const f = await esperarFim(aba, 300)
    assert.ok(f, comConsola(r, 'o cadastro não foi preenchido depois de adicionar a UG'))
    assert.match(f.texto, /Cadastro preenchido \(não salvo\)/, f.texto)
    assert.match((await valores(aba)).tipolistafatura_id, /fornecimento de bens/i, f.texto)
    assert.ok(r.consola.some(l => /unidade descentralizada: .*9298/.test(l)) && r.consola.some(l => /está na lista Unidade/.test(l)), comConsola(r, 'linhas do console'))
  } finally { await r.fechar(); if (ateste) fs.rmSync(path.join(SALVOS, ateste), { force: true }) }
})

test('T406 – "×" no aviso da UG: a janela some e a extensão não faz mais nada (nada preenchido, nada enviado)', SEM_UG, async () => {
  const r = await abrirNavegador()
  let ateste
  try {
    const aberto = await cadastroDeMaterialSemUg(r)
    const aba = aberto.aba
    ateste = aberto.ateste
    assert.ok(await esperarAvisoDaUg(aba), comConsola(r, 'o aviso da UG não apareceu'))
    await aba.evaluate(() => { const raiz = document.querySelector('[data-extensao-ifto="lista-contratos"]').shadowRoot; [...raiz.querySelectorAll('button')].find(b => b.textContent.trim() === '×' || /fechar/i.test(b.getAttribute('aria-label') || b.title || '')).click() })
    await aba.waitForTimeout(2500)
    assert.equal(await janelaDaLista(aba), null, 'a janela continuou aberta')
    assert.deepEqual(r.enviados, [], 'enviou ao site')
    assert.ok(!r.consola.some(l => /preenchimento do Instrumento de Cobrança levou/.test(l)), comConsola(r, 'preencheu depois de fechar'))
  } finally { await r.fechar(); if (ateste) fs.rmSync(path.join(SALVOS, ateste), { force: true }) }
})

test('T422 – Nota de material em PDF só com imagem (nota 2195): aviso no console; cadastro com valor do ateste, quantidade e valor unitário do site (aviso amarelo), país para escolher, datas em vermelho; nada é salvo', { skip: faltam(P2195, ARVORE_2195, ATESTE_2195, IMG, LISTA_174, CADASTRO) }, async () => {
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.paginas['/gescon/contrato'] = () => lerSalvo(LISTA_174).replace(/2026NE000174/g, '2026NE000167').replace(/14\.159\.957\/0006-02/g, '29.524.989/0001-14').replace(/HM COMERCIO IMPORTACAO E EXPO(RTACAO LTDA)?(\.\.\.)?/g, 'ARNOU ARAUJO ROCHA')
    r.estado.respostas.itens = [ITENS[0]]
    r.estado.respostas.empenhos = [{ id: 14237424, descricao: '2026NE000167 - (UG 158336) - 29.524.989/0001-14 - 15/11/2026 - Saldo Empenho a Liquidar: 900,00' }]
    r.estado.respostas.grade = [{ ...GRADE, valorunitario: '136,8500', quantidade: '2.00000000000000000', tipo_item_id: 149, tipo: 'Material' }]
    const abas = []
    r.contexto.on('page', p => { abas.push(p); p.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) }) })
    const sei = await pedirIcDeMaterial(r, { cnpj: '29.524.989/0001-14', ateste: ATESTE_2195, idAteste: '3666571', nomeAteste: 'Ateste Fatura Materiais 3388446', arquivos: { 'Nota fiscal nº 002.195': IMG, 'Nota fiscal nº 002.190': IMG, 'Consulta Simples Nacional A A ROCHA': 'notas-fiscais/consulta-simples-pdf.pdf' }, trocas: [[/Anexo Instrumento de Cobran.{1,2}a NF nº 2195[^"(]*/g, 'Anexo Outro ']] })
    await sei.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); [...h.shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Abrir Contratos.gov.br').click() })
    await esperar(sei, async () => abas.some(a => /instrumento-cobranca\/create/.test(a.url())), 200)
    const aba = abas.find(a => /instrumento-cobranca\/create/.test(a.url()))
    if (false) console.log('LISTAQ', await abas[1].evaluate(() => { const h = document.querySelector('[data-extensao-ifto="lista-contratos"]'); return h ? h.shadowRoot.querySelector('.janela').innerText.replace(/\s+/g, ' ') : 'sem quadro' }), r.consola.filter(l => /Empenho|empenho|contrato/.test(l) && !/CNPJ selecionado/.test(l)).slice(-6).join(' ## '))
    assert.ok(aba, comConsola(r, 'o cadastro não abriu: ' + abas.map(a => a.url()).join(' , ')))
    const q = await esperarFim(aba, 300)
    assert.ok(q, comConsola(r, 'o cadastro não foi preenchido'))
    assert.ok(r.consola.some(l => /Instrumento de Cobrança, nota 2195 - o PDF da nota foi baixado, mas é só imagem/.test(l)), comConsola(r, 'linha do PDF só imagem'))
    const v = await valores(aba)
    assert.equal(v.tipo_de_instrumento_de_cobranca_id, 'Nota Fiscal Eletrônica')
    assert.equal(v['contratofaturasempenhos[0][valorref]'], '273,70')
    assert.equal(v['contratofaturasitem[0][valortotal_faturado]'], '273,70')
    assert.deepEqual([v['contratofaturasitem[0][quantidade_faturado]'], v['contratofaturasitem[0][valorunitario_faturado]']], ['2.00000000000000000', '136,8500'], 'quantidade e valor unitário trocados')
    assert.notEqual(v['contratofaturasitem[0][paisfabricacao_id]'], 'Não se aplica', 'país de fabricação escolhido sozinho')
    assert.match(q.texto, /Item: quantidade e valor unitário: deixei o que o site pôs/, q.texto)
    assert.match(q.texto, /Dt\. Emissão: não consegui ler da nota/, q.texto)
    assert.match(q.texto, /Referência: não consegui ler o mês da nota/, q.texto)
    assert.match(q.texto, /o PDF da nota é só imagem/, q.texto)
    assert.equal(v.emissao, '', 'data de emissão inventada')
    assert.deepEqual(r.enviados.filter(e => e.metodo === 'POST'), [], 'gravou no site')
  } finally { await r.fechar() }
})
test('T414 – Contrato do tipo Empenho: a lista mostra a coluna da unidade; só os contratos da UG 158336 viram botão; os de outra unidade ficam atrás de "Mostrar contratos de outras unidades"; o console conta os dois grupos', { skip: faltam(P2195, ARVORE_2195, LISTA_174, HM, CADASTRO) }, async () => {
  const ateste = atesteHm()
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.paginas['/gescon/contrato'] = listaComTresContratos
    const abas = []
    r.contexto.on('page', p => { abas.push(p); p.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) }) })
    const sei = await pedirIcDeMaterial(r, { cnpj: '14.159.957/0006-02', ateste, idAteste: '3662771', nomeAteste: 'Ateste Fatura Materiais 3384848', arquivos: { 'Nota fiscal nº 3.626': HM }, trocas: [[/Anexo Instrumento de Cobran.{1,2}a NF nº 3626[^"(]*/g, 'Anexo']] })
    await sei.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); [...h.shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Abrir Contratos.gov.br').click() })
    await esperar(sei, async () => abas.some(a => /gescon\/contrato/.test(a.url())), 100)
    const lista = abas.find(a => /gescon\/contrato/.test(a.url()))
    assert.ok(lista, comConsola(r, 'a lista de contratos não abriu'))
    const botoes = () => lista.evaluate(() => { const h = document.querySelector('[data-extensao-ifto="lista-contratos"]'); return h ? [...h.shadowRoot.querySelectorAll('button')].map(b => b.textContent.replace(/\s+/g, ' ').trim()) : [] })
    await esperar(lista, async () => (await botoes()).some(t => /Mostrar contratos de outras unidades/.test(t)), 200)
    const principais = await botoes()
    assert.ok(principais.some(t => /Mostrar contratos de outras unidades \(1\)/.test(t)), comConsola(r, 'botões: ' + principais.join(' | ')))
    const doEmpenho = principais.filter(t => /^Empenho 2026NE000174/.test(t))
    assert.equal(doEmpenho.length, 2, 'só os 2 contratos da UG 158336 viram botão: ' + principais.join(' | '))
    assert.ok(!doEmpenho.some(t => /UG 158131/.test(t)), 'contrato de outra unidade virou botão na tela principal')
    assert.ok(r.consola.some(l => /contrato do tipo Empenho: coluna Unidade Gestora Origem do Contrato (já aparece na lista|pelo código do site)/.test(l)), comConsola(r, 'linha da coluna'))
    assert.ok(r.consola.some(l => /da UG 158336 2 · de outras unidades 1/.test(l)), comConsola(r, 'linha da contagem'))
    // O de outra unidade só aparece depois do clique, com a UG no nome do botão.
    await lista.evaluate(() => { const h = document.querySelector('[data-extensao-ifto="lista-contratos"]'); [...h.shadowRoot.querySelectorAll('button')].find(b => /Mostrar contratos de outras unidades/.test(b.textContent)).click() })
    await esperar(lista, async () => (await botoes()).some(t => /UG 158131/.test(t)), 50)
    assert.ok((await botoes()).some(t => /^Empenho 2026NE000174.*UG 158131/.test(t)), comConsola(r, 'botão da outra unidade: ' + (await botoes()).join(' | ')))
  } finally { await r.fechar(); fs.rmSync(path.join(SALVOS, ateste), { force: true }) }
})
