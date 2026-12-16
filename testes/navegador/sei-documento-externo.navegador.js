// Spec testes-no-navegador (etapa 3): formulário do documento externo, nome e tamanho do arquivo, arquivos
// arrastados para a árvore e soltos num documento em branco. Páginas do SEI salvas, abertas com a extensão no Chromium.
/* global getComputedStyle */
const test = require('node:test')
const assert = require('node:assert')
const {
  abrirNavegador, abrirSei, configurar, faltam, hoje, comConsola, esperar, seiFalso, ESCOLHER, NOVO_EXTERNO: NOVO, ALTERAR_EXTERNO: EXISTENTE,
  soltar, documentoAberto, lerJanela, esperarJanela, naJanela
} = require('./ajudantes.js')

const MB = 1024 * 1024
const pdf = (nome, tamanho = 2000) => ({ name: nome, mimeType: 'application/pdf', buffer: Buffer.alloc(tamanho, 37) })

// Abre o formulário salvo; o "Anexar Arquivo..." do SEI (objUpload, script que não vem na página salva) é trocado
// por um que só anota o nome do arquivo que o SEI receberia.
async function formulario (r, rel = NOVO, acao = 'documento_receber') {
  const pagina = await abrirSei(r, rel, { acao })
  await pagina.evaluate(() => { window.enviados = []; window.objUpload = { executar () { window.enviados.push(document.getElementById('filArquivo').files[0].name) } } })
  await pagina.waitForTimeout(1500)
  return pagina
}
// Campos do formulário e avisos da extensão no alto dele.
const lerFormulario = pagina => pagina.evaluate(() => {
  const serie = document.getElementById('selSerie')
  return {
    data: document.getElementById('txtDataElaboracao').value,
    nato: document.getElementById('optNato').checked,
    publico: document.getElementById('optPublico').checked,
    tipo: serie.value && serie.value !== 'null' ? serie.options[serie.selectedIndex].textContent.trim() : '',
    nomeArvore: (document.getElementById('txtNomeArvore') || {}).value,
    enviados: window.enviados,
    avisos: [...document.querySelectorAll('#frmDocumentoCadastro > [data-extensao-ifto]')].map(a => ({ texto: a.textContent, fundo: getComputedStyle(a).backgroundColor, links: [...a.querySelectorAll('a')].map(l => l.href) }))
  }
})
const anexar = async (pagina, arquivo) => { await pagina.setInputFiles('#filArquivo', arquivo); await pagina.waitForTimeout(300); return lerFormulario(pagina) }
const AMARELO = 'rgb(255, 241, 214)'
const VERMELHO = 'rgb(253, 231, 228)'
const msg = (r, f) => JSON.stringify(f) + ' Console: ' + r.consola.join(' | ')

test('T28 – Documento externo novo já preenchido: data de hoje, Nato-digital e Público, com aviso', { skip: faltam(NOVO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await formulario(r)
    const f = await lerFormulario(pagina)
    assert.deepEqual(r.bloqueados, [], 'pedidos para fora do SEI')
    assert.equal(f.data, hoje(), msg(r, f))
    assert.ok(f.nato && f.publico, 'Nato-digital e Público não marcados: ' + msg(r, f))
    assert.ok(f.avisos.some(a => /^Preenchido pela extensão: confira/.test(a.texto)), 'sem o aviso "Preenchido pela extensão": ' + msg(r, f))
    assert.ok(!(await pagina.evaluate(() => document.body.innerText)).includes('Novo documento'), 'o botão "Novo documento" ainda aparece')
  } finally { await r.fechar() }
})

test('T29 – Documento externo que já existe não muda; com a opção desligada o novo vem em branco', { skip: faltam(NOVO, EXISTENTE) }, async () => {
  const r = await abrirNavegador()
  try {
    const existente = await lerFormulario(await formulario(r, EXISTENTE, 'documento_alterar_recebido'))
    assert.equal(existente.data, '26/11/2026', 'a data do documento existente mudou')
    assert.deepEqual(existente.avisos, [], 'aviso no documento existente: ' + msg(r, existente))
    await configurar(r, { preencherDocumentoExterno: false })
    const novo = await lerFormulario(await formulario(r))
    assert.equal(novo.data, '', 'data preenchida com a opção desligada')
    assert.ok(!novo.nato && !novo.publico, 'formato ou nível marcado com a opção desligada')
    assert.deepEqual(novo.avisos, [], 'aviso com a opção desligada: ' + msg(r, novo))
  } finally { await r.fechar() }
})

test('T169 – Tipo e Nome na Árvore pelo nome do arquivo; tipo já escolhido não muda', { skip: faltam(NOVO) }, async () => {
  const r = await abrirNavegador()
  try {
    let pagina = await formulario(r)
    const f = await anexar(pagina, pdf('Nota Fiscal 123.pdf'))
    assert.equal(f.tipo, 'Nota fiscal', msg(r, f))
    assert.equal(f.nomeArvore, '123', msg(r, f))
    assert.ok(f.avisos.some(a => /^Pelo nome do arquivo, a extensão escolheu/.test(a.texto)), 'sem o aviso do tipo: ' + msg(r, f))
    assert.deepEqual(f.enviados, ['Nota Fiscal 123.pdf'], 'o arquivo não foi para o SEI')
    // Tipo escolhido antes (Consulta): fica.
    pagina = await formulario(r)
    await pagina.evaluate(() => { document.getElementById('selSerie').value = '197' })
    const g = await anexar(pagina, pdf('Nota Fiscal 123.pdf'))
    assert.equal(g.tipo, 'Consulta', 'o tipo escolhido mudou: ' + msg(r, g))
  } finally { await r.fechar() }
})

test('T185 – Arquivo ConsultaOptantes escolhe o tipo Consulta', { skip: faltam(NOVO) }, async () => {
  const r = await abrirNavegador()
  try {
    const f = await anexar(await formulario(r), pdf('ConsultaOptantes_51866043000195_2026-11-19.pdf'))
    assert.equal(f.tipo, 'Consulta', msg(r, f))
  } finally { await r.fechar() }
})

test('T170 – Arquivo grande recusado (vermelho, com os links), "#" trocado por "_" e dica amarela no PDF médio; avisos feitos em amarelo', { skip: faltam(NOVO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await formulario(r)
    const preenchido = (await lerFormulario(pagina)).avisos.find(a => /^Preenchido/.test(a.texto))
    assert.equal(preenchido && preenchido.fundo, AMARELO, 'aviso do que a extensão fez não é amarelo')
    const grande = await anexar(pagina, pdf('teste tamanho C.pdf', 10600000))
    const erro = grande.avisos.find(a => /só aceita até 10 MB/.test(a.texto))
    assert.ok(erro, 'sem o aviso do tamanho: ' + msg(r, grande))
    assert.equal(erro.fundo, VERMELHO, 'aviso de erro não é vermelho')
    assert.ok(erro.links.some(l => /pdf24\.org/.test(l)) && erro.links.some(l => /ilovepdf\.com/.test(l)), 'sem os links: ' + erro.links)
    assert.deepEqual(grande.enviados, [], 'o arquivo grande foi para o SEI')
    const cerquilha = await anexar(pagina, pdf('teste 01-cerquilha-#.pdf'))
    assert.deepEqual(cerquilha.enviados, ['teste 01-cerquilha-_.pdf'], 'o "#" não foi trocado: ' + msg(r, cerquilha))
    const trocado = cerquilha.avisos.find(a => /trocou por "_"/.test(a.texto))
    assert.ok(trocado && trocado.fundo === AMARELO, 'sem o aviso amarelo da troca: ' + msg(r, cerquilha))
    const medio = await anexar(pagina, pdf('medio.pdf', 3 * MB))
    const dica = medio.avisos.find(a => /^Dica: o PDF/.test(a.texto))
    assert.ok(dica && dica.fundo === AMARELO, 'sem a dica amarela de diminuir: ' + msg(r, medio))
    assert.ok(medio.enviados.includes('medio.pdf'), 'o PDF médio não foi para o SEI')
  } finally { await r.fechar() }
})

test('T263 – Nome que serve a vários tipos: aviso com as portarias, nada escolhido (formulário)', { skip: faltam(NOVO) }, async () => {
  const r = await abrirNavegador()
  try {
    const f = await anexar(await formulario(r), pdf('portaria_12.pdf'))
    assert.equal(f.tipo, '', 'um tipo foi escolhido: ' + msg(r, f))
    const aviso = f.avisos.find(a => /^Escolha o tipo do documento/.test(a.texto))
    assert.ok(aviso && /Portaria de Pessoal/.test(aviso.texto) && aviso.fundo === AMARELO, 'sem o aviso amarelo com as portarias: ' + msg(r, f))
  } finally { await r.fechar() }
})

// ---------- Arquivos arrastados para a árvore do processo ----------
const PROCESSO = 'paginas-sei/SEI - 23236.005567_2026-51.html' // aberto na unidade

// Abre o processo, solta os arquivos na árvore e espera a lista de conferência.
async function arrastarParaArvore (r, arquivos) {
  await seiFalso(r)
  const pagina = await abrirSei(r, PROCESSO)
  await pagina.waitForTimeout(2000)
  const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
  const soltura = await soltar(arvore, arquivos)
  let janela = null
  for (let i = 0; i < 40 && !(janela && janela.cartoes.length); i++) { await pagina.waitForTimeout(150); janela = await lerJanela(pagina) }
  return { pagina, soltura, janela }
}
const ARVORE = [PROCESSO, ESCOLHER, NOVO]

test('T171 – Arrastar arquivos para o processo: lista conferida, o grande fica de fora, inclusão Nato-digital e Público', { skip: faltam(...ARVORE) }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina, soltura, janela } = await arrastarParaArvore(r, [{ nome: 'Nota Fiscal 123.pdf' }, { nome: 'qualquer coisa.pdf' }, { nome: 'grande.pdf', tamanho: 10600000 }])
    assert.match(soltura.area, /^Solte aqui para incluir os arquivos neste processo/)
    assert.ok(janela && janela.cartoes.length === 3, 'sem a lista com os 3 arquivos: ' + comConsola(r, janela))
    const [nota, outro, grande] = janela.cartoes
    assert.equal(nota.tipo, 'Nota fiscal')
    assert.equal(nota.nomeArvore, '123')
    assert.ok(nota.texto.includes('Data: ' + hoje()) && /0,1 MB/.test(nota.texto), 'sem data de hoje ou tamanho: ' + nota.texto)
    assert.equal(outro.tipo, '', 'arquivo sem tipo veio com tipo')
    assert.ok(grande.vermelho && /não será incluído/.test(grande.texto), 'o arquivo grande não está em vermelho: ' + grande.texto)
    assert.ok(janela.botoes.find(b => /^Incluir/.test(b.texto)).apagado, 'botão liberado com arquivo sem tipo')
    await naJanela(pagina, { cartao: 1, tipo: 'Documento' })
    const pronta = await lerJanela(pagina)
    assert.ok(!pronta.botoes.find(b => /^Incluir/.test(b.texto)).apagado, 'botão apagado com todos os tipos escolhidos')
    await naJanela(pagina, { clicar: 'Incluir' })
    await esperar(pagina, () => r.salvos.length === 2)
    assert.deepEqual(r.enviados, ['Nota Fiscal 123.pdf', 'qualquer coisa.pdf'], 'arquivos enviados ao SEI: ' + comConsola(r, r.enviados))
    assert.deepEqual(r.salvos.map(s => [s.selSerie, s.txtNomeArvore, s.rdoFormato, s.rdoNivelAcesso, s.txtDataElaboracao]), [['275', '123', 'N', '0', hoje()], ['264', 'qualquer coisa', 'N', '0', hoje()]])
  } finally { await r.fechar() }
})

test('T172 – Arrastar e cancelar: a janela fecha e nada é incluído', { skip: faltam(...ARVORE) }, async () => {
  const r = await abrirNavegador()
  try {
    let { pagina, janela } = await arrastarParaArvore(r, [{ nome: 'Nota Fiscal 123.pdf' }])
    assert.ok(janela, 'a lista não abriu: ' + comConsola(r, janela))
    await naJanela(pagina, { clicar: 'Cancelar' })
    assert.equal(await lerJanela(pagina), null, 'a janela não fechou no Cancelar')
    // "Tirar da lista" e fechar no ×.
    await pagina.close()
    ;({ pagina, janela } = await arrastarParaArvore(r, [{ nome: 'Nota Fiscal 123.pdf' }]))
    await naJanela(pagina, { clicar: 'Tirar da lista' })
    assert.match((await lerJanela(pagina)).texto, /Nenhum arquivo para incluir/)
    await naJanela(pagina, { clicar: '×' })
    await pagina.waitForTimeout(500)
    assert.equal(await lerJanela(pagina), null, 'a janela não fechou no ×')
    assert.deepEqual([r.salvos, r.enviados], [[], []], 'algo foi enviado ao SEI')
  } finally { await r.fechar() }
})

test('T262 T263 T287 – Tipo pelo nome na lista: maiúsculas, sinais e acento estragado; NF e RANFS; portarias primeiro', { skip: faltam(...ARVORE) }, async () => {
  const r = await abrirNavegador()
  try {
    const nomes = ['RELATÓRIO.pdf', 'Relatorio_-_obra.pdf', 'RelatÃ³rio.pdf', 'NF 123.pdf', 'NFS-e 45.pdf', 'RANFS 7 Empresa.pdf', 'portaria_12.pdf']
    const { janela } = await arrastarParaArvore(r, nomes.map(nome => ({ nome })))
    assert.ok(janela && janela.cartoes.length === nomes.length, 'sem a lista: ' + comConsola(r, janela))
    const [a, b, c, nf, nfse, ranfs, portaria] = janela.cartoes
    assert.deepEqual([a.tipo, b.tipo, c.tipo], ['Relatório', 'Relatório', 'Relatório'], 'T262')
    assert.deepEqual([nf.tipo, nf.nomeArvore, nfse.tipo, nfse.nomeArvore], ['Nota fiscal', '123', 'Nota fiscal', '45'], 'T287 NF')
    assert.deepEqual([ranfs.tipo, ranfs.nomeArvore], ['Documento', 'RANFS 7 Empresa'], 'T287 RANFS')
    assert.equal(portaria.tipo, '', 'T263: um tipo foi escolhido')
    assert.match(portaria.grupos[0] || '', /^Combinam com o nome: .*Portaria/, 'T263: portarias não vêm primeiro: ' + portaria.grupos)
  } finally { await r.fechar() }
})

test('T281 – Enter no Nome na Árvore inclui o documento; sem tipo, nada acontece', { skip: faltam(...ARVORE) }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina } = await arrastarParaArvore(r, [{ nome: 'qualquer coisa.pdf' }])
    await naJanela(pagina, { cartao: 0, enter: true })
    await pagina.waitForTimeout(500)
    const sem = await lerJanela(pagina)
    assert.ok(sem && /Escolha o tipo do arquivo/.test(sem.texto), 'sem o aviso para escolher o tipo: ' + comConsola(r, sem))
    assert.deepEqual(r.salvos, [], 'Enter sem tipo enviou ao SEI')
    await naJanela(pagina, { cartao: 0, tipo: 'Documento' })
    await naJanela(pagina, { cartao: 0, enter: true })
    await esperar(pagina, () => r.salvos.length === 1)
    assert.equal(r.salvos.length, 1, 'Enter com tipo não incluiu: ' + comConsola(r, r.salvos))
  } finally { await r.fechar() }
})

test('T304 – Arrastar 4 arquivos (NF e RANFS): os tipos vêm sozinhos e os 4 entram', { skip: faltam(...ARVORE) }, async () => {
  const r = await abrirNavegador()
  try {
    const nomes = ['NF 10.2026 - IFTO Palmas 03.pdf', 'RANFS 10.2026 - IFTO – Palmas 03.pdf', 'NF 10.2026 - IFTO Palmas 04.pdf', 'RANFS 10.2026 - IFTO – Palmas 04.pdf']
    const { pagina, janela } = await arrastarParaArvore(r, nomes.map(nome => ({ nome })))
    assert.deepEqual(janela.cartoes.map(c => c.tipo), ['Nota fiscal', 'Documento', 'Nota fiscal', 'Documento'], comConsola(r, janela))
    await naJanela(pagina, { clicar: 'Incluir' })
    await esperar(pagina, () => r.salvos.length === 4)
    assert.deepEqual(r.salvos.map(s => s.selSerie), ['275', '264', '275', '264'], 'documentos salvos: ' + comConsola(r, r.salvos.length))
    assert.deepEqual(r.enviados, nomes)
  } finally { await r.fechar() }
})

test('T607 – Mudar a ordem dos arquivos com ▲ e ▼: o SEI recebe na ordem da tela', { skip: faltam(...ARVORE) }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina } = await arrastarParaArvore(r, ['NF 1.pdf', 'NF 2.pdf', 'RANFS 1.pdf'].map(nome => ({ nome })))
    await naJanela(pagina, { cartao: 2, clicar: '▲' })
    await naJanela(pagina, { clicar: 'Incluir' })
    await esperar(pagina, () => r.salvos.length === 3)
    assert.deepEqual(r.enviados, ['NF 1.pdf', 'RANFS 1.pdf', 'NF 2.pdf'], comConsola(r, r.enviados))
  } finally { await r.fechar() }
})

// ---------- Arquivo solto na página de um documento externo em branco ----------
const BRANCO = 'paginas-sei/documento-externo-branco.html' // processo aberto na CGOC, com Anexos em branco
const EM_BRANCO = '3670301' // "Minuta Termo de Convênio", externo em branco (não é o último da árvore)
const COM_CONTEUDO = '3670548' // Anexo Justificativa de Preço Praticado (arquivo .zip)
const DOC_BRANCO = [BRANCO, EXISTENTE, NOVO]

// Abre o processo e o documento na direita (o mesmo clique da pessoa na árvore).
async function abrirDocumento (r, id) {
  await seiFalso(r)
  const pagina = await abrirSei(r, BRANCO)
  await pagina.waitForTimeout(2000)
  const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
  await arvore.click('#anchor' + id)
  await pagina.waitForTimeout(1500)
  return { pagina, arvore, direita: () => pagina.frame('ifrConteudoVisualizacao') }
}

test('T213 T261 T303 – Soltar arquivo num documento externo em branco: confere, anexa só o arquivo, a mensagem some e abre esse documento', { skip: faltam(...DOC_BRANCO) }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina, direita } = await abrirDocumento(r, EM_BRANCO)
    const soltura = await soltar(direita(), [{ nome: 'nota.pdf' }])
    assert.match(soltura.area, /^Solte aqui para anexar/, comConsola(r, soltura))
    const janela = await esperarJanela(pagina, 'Anexar arquivo ao documento')
    assert.ok(janela && /nota\.pdf/.test(janela.texto) && /Vai para: Minuta Termo de Conv/.test(janela.texto), 'janela sem o arquivo ou o documento: ' + comConsola(r, janela))
    await naJanela(pagina, { clicar: 'Anexar' })
    await esperar(pagina, () => r.salvos.length === 1)
    const salvo = r.salvos[0] || {}
    assert.deepEqual(r.enviados, ['nota.pdf'], comConsola(r, r.enviados))
    assert.match(salvo.hdnAnexos || '', /nota\.pdf/, 'o arquivo não foi no Salvar: ' + JSON.stringify(r.salvos).slice(0, 1500))
    assert.deepEqual([salvo.hdnIdSerie, salvo.txtDataElaboracao], ['84', '26/11/2026'], 'tipo ou data mudaram')
    assert.ok(await pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="mensagem"]')].some(m => /^Pronto/.test(m.dataset.texto))), 'sem a mensagem "Pronto"')
    // T303: abre à direita o documento que recebeu o arquivo (o SEI abriria o último da árvore).
    await esperar(pagina, () => r.consola.some(l => /abrir o documento incluído: \d+ aberto/.test(l)))
    assert.ok(r.consola.some(l => l.includes('abrir o documento incluído: ' + EM_BRANCO + ' aberto pelo link da árvore')), 'Console: ' + r.consola.join(' | '))
    await esperar(pagina, () => documentoAberto(pagina) === EM_BRANCO, 60) // o quadro da direita troca de página um pouco depois do log
    assert.equal(documentoAberto(pagina), EM_BRANCO, 'outro documento aberto à direita')
    // T261: a mensagem "Pronto" some sozinha.
    const temMensagem = () => pagina.evaluate(() => !!document.querySelector('[data-extensao-ifto="mensagem"]'))
    for (let i = 0; i < 40 && await temMensagem(); i++) await pagina.waitForTimeout(200)
    assert.ok(!(await temMensagem()), 'a mensagem não sumiu sozinha')
  } finally { await r.fechar() }
})

test('T303 – Dois arquivos num documento em branco: escolher um, com "Anexar" e "Cancelar"', { skip: faltam(...DOC_BRANCO) }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina, direita } = await abrirDocumento(r, EM_BRANCO)
    await soltar(direita(), [{ nome: 'um.pdf' }, { nome: 'dois.pdf' }])
    const janela = await esperarJanela(pagina, 'Anexar arquivo ao documento')
    assert.ok(janela && /um\.pdf/.test(janela.texto) && /dois\.pdf/.test(janela.texto), 'sem a lista para escolher: ' + comConsola(r, janela))
    assert.deepEqual(janela.botoes.map(b => b.texto).filter(t => /^(Anexar|Cancelar)$/.test(t)), ['Anexar', 'Cancelar'])
    await pagina.evaluate(() => { [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('input[type="radio"]')[1].click() })
    await naJanela(pagina, { clicar: 'Anexar' })
    await pagina.waitForTimeout(300)
    assert.match((await lerJanela(pagina)).texto, /dois\.pdf/, 'a confirmação não é do arquivo escolhido')
    assert.deepEqual(r.enviados, [], 'enviou antes da confirmação')
    await naJanela(pagina, { clicar: 'Cancelar' })
    assert.deepEqual([r.enviados, r.salvos], [[], []], 'algo foi enviado ao SEI')
  } finally { await r.fechar() }
})

test('T215 – Documento que já tem conteúdo não recebe arquivo', { skip: faltam(BRANCO) }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina, direita } = await abrirDocumento(r, COM_CONTEUDO)
    const soltura = await soltar(direita(), [{ nome: 'nota.pdf' }])
    await pagina.waitForTimeout(500)
    assert.deepEqual(soltura, { area: '', tomou: false }, 'área de soltar no documento com conteúdo')
    assert.equal(await lerJanela(pagina), null, 'janela da extensão abriu')
  } finally { await r.fechar() }
})

test('T264 T265 – Área de soltar com "× Fechar" some sozinha; no formulário do SEI o arquivo fica com o SEI', { skip: faltam(...DOC_BRANCO) }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina, arvore, direita } = await abrirDocumento(r, EM_BRANCO)
    for (const [onde, quadro] of [['árvore', arvore], ['documento em branco', direita()]]) {
      const passou = await soltar(quadro, [{ nome: 'nota.pdf' }], { soltar: false })
      assert.ok(passou.tomou && /× Fechar$/.test(passou.area), onde + ': sem a área com "× Fechar": ' + comConsola(r, passou))
      await pagina.waitForTimeout(1100)
      assert.equal(await quadro.$('[data-extensao-ifto="soltar"]'), null, onde + ': a área não sumiu em 1 segundo')
    }
    // "Consultar/Alterar Documento Externo" aberto à direita: o arquivo vai para o "Anexar Arquivo..." do SEI.
    await direita().goto('https://sei.ifto.edu.br/sei/controlador.php?acao=documento_alterar_recebido&id_documento=' + EM_BRANCO + '&salvo=' + encodeURIComponent(EXISTENTE))
    await pagina.waitForTimeout(1000)
    const noFormulario = await soltar(direita(), [{ nome: 'nota.pdf' }], { soltar: false })
    assert.deepEqual(noFormulario, { area: '', tomou: false }, 'a extensão tomou o arquivo do formulário do SEI')
    assert.equal(await lerJanela(pagina), null)
  } finally { await r.fechar() }
})

test('T261 – Parar no meio de três arquivos arrastados: a janela continua aberta com o aviso', { skip: faltam(...ARVORE) }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina } = await arrastarParaArvore(r, ['NF 1.pdf', 'NF 2.pdf', 'NF 3.pdf'].map(nome => ({ nome })))
    r.demora = 800
    await naJanela(pagina, { clicar: 'Incluir' })
    await pagina.waitForTimeout(200)
    await naJanela(pagina, { clicar: 'Parar' })
    await esperar(pagina, async () => /Inclusão parada/.test((await lerJanela(pagina) || {}).texto))
    const janela = await lerJanela(pagina)
    assert.ok(janela && /Inclusão parada/.test(janela.texto) && /Incluídos: /.test(janela.texto), 'sem o aviso de parada: ' + comConsola(r, janela))
    assert.ok(r.salvos.length < 3, 'os três entraram')
  } finally { await r.fechar() }
})
