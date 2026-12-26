// Spec testes-no-navegador (etapa 5, grupo B, parte 1): peças do Compras IFTO criadas no processo (janela de confirmação,
// Criar e salvar, restrito, aviso de repetido) e botão Parar da inclusão do SICAF. SEI falso: só o que o teste decide.
// O editor do SEI (colocar o texto e salvar) não abre aqui: o documento criado responde só com o link de visualizar.
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, configurar, faltam, fingirPermissao, seiFalso, hoje, comConsola, lerSalvo, responderAcao, respostaHtml, ESCOLHER, esperarJanela: esperarJanelaPor } = require('./ajudantes.js')
const { esperarBotao, clicarNaBarra, esperarJanela, clicarNaJanela, comecarBusca, entregar } = require('./sei-listas-b-ajuda.js')

const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const FORMULARIO = 'paginas-sei/incluir-documento-restrito.html' // formulário de um documento do editor, com a lista de hipóteses legais
const NUP_DO_PROCESSO = '23236.000808/2025-95'
const TEXTO_DA_PECA = 'Texto da peca de teste para o corpo do documento'
const peca = (fase, extra = {}) => ({ id: '1-' + fase, titulo: fase + ' – Pregão 90001/2026', fase, processo: '90001/2026', nup: NUP_DO_PROCESSO, html: `<p>${TEXTO_DA_PECA}</p>`, chegou: Date.now(), ...extra })

// SEI falso do "Incluir Documento" de documento do editor: lista de tipos, formulário e o Salvar (anotado em r.criados).
// semLink: a resposta do Salvar não traz o endereço do documento criado.
async function seiFalsoDoEditor (r, { semLink = false } = {}) {
  r.criados = []
  await r.contexto.route(u => /acao=(documento_escolher_tipo|documento_gerar|documento_alterar)(&|$)/.test(u.search) && !u.searchParams.get('salvo'), async rota => {
    const pedido = rota.request()
    const acao = new URL(pedido.url()).searchParams.get('acao')
    if (acao === 'documento_escolher_tipo') return rota.fulfill(respostaHtml(lerSalvo(pedido.method() === 'GET' ? ESCOLHER : FORMULARIO)))
    const campos = Object.fromEntries(new URLSearchParams(pedido.postData() || ''))
    r.criados.push(campos)
    return rota.fulfill(respostaHtml(semLink ? 'ok' : `<a href="controlador.php?acao=documento_visualizar&id_procedimento=2855478&id_documento=9100${r.criados.length}">ok</a>`))
  })
}

async function abrirListaDePecas (r, pecas) {
  await configurar(r, { comprasIfto: 'sempre' })
  await r.fundo.evaluate(p => chrome.storage.local.set({ pecasCompras: p }), pecas)
  const pagina = await abrirSei(r, DUAS_FATURAS)
  const { achado, lista } = await esperarBotao(pagina, /peças? do Compras IFTO/)
  assert.ok(achado, comConsola(r, 'barra: ' + lista.join(', ')))
  await clicarNaBarra(pagina, /peças? do Compras IFTO/)
  const { janela, janelas } = await esperarJanela(pagina, /Escolha a peça/)
  assert.ok(janela, 'lista de peças não abriu: ' + JSON.stringify(janelas))
  return pagina
}
// Espera a janela e, se ela não abrir, para aqui dizendo qual faltou.
async function abriu (r, pagina, padrao, tempo) {
  const { janela, janelas } = await esperarJanela(pagina, padrao, tempo)
  assert.ok(janela, 'a janela não abriu: ' + padrao + ' ' + comConsola(r, janelas))
}
// Clica em "Incluir neste processo" da primeira peça da lista.
const incluirPrimeira = pagina => pagina.evaluate(() => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('button.pequeno')].find(b => b.textContent === 'Incluir neste processo').click())
// Lê a janela de confirmação: tipo escolhido, hipóteses, prévia e avisos.
const lerConfirmacao = pagina => pagina.evaluate(() => {
  const raiz = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot
  const listas = [...raiz.querySelectorAll('select')]
  const tipo = listas[0]
  const hip = raiz.querySelector('label[hidden] select, label:not([hidden]) select:not(:first-child)')
  const previa = raiz.querySelector('iframe')
  return {
    titulo: raiz.host.dataset.titulo,
    tipoEscolhido: tipo && tipo.selectedOptions[0] ? tipo.selectedOptions[0].textContent : '',
    hipoteses: listas.length > 1 ? [...listas[1].options].map(o => o.textContent) : [],
    hipoteseVisivel: listas.length > 1 && !listas[1].closest('label').hidden,
    nSelect: listas.length,
    previa: previa ? previa.srcdoc : '',
    avisos: [...raiz.querySelectorAll('.aviso')].filter(a => a.checkVisibility()).map(a => a.className.replace('aviso ', '') + ': ' + a.textContent.replace(/\s+/g, ' ').trim()),
    texto: raiz.textContent.replace(/\s+/g, ' ')
  }
})

test('T98 – Janela de confirmação: tipo sugerido pelo nome, Restrito mostra as hipóteses legais, prévia do texto e aviso vermelho de NUP de outro processo', { skip: faltam(DUAS_FATURAS, FORMULARIO, ESCOLHER) }, async () => {
  const r = await abrirNavegador()
  try {
    await seiFalsoDoEditor(r)
    const pagina = await abrirListaDePecas(r, [peca('Termo de Referência', { nup: '23236.999999/2026-00' })])
    await incluirPrimeira(pagina)
    const aberta = await esperarJanela(pagina, /Tipo de documento no SEI/)
    assert.ok(aberta.janela, 'janela de confirmação não abriu: ' + JSON.stringify(aberta.janelas.map(j => j.texto)) + ' Console: ' + r.consola.join(' | '))
    let c = await lerConfirmacao(pagina)
    assert.equal(c.tipoEscolhido, 'Termo de Referência', 'tipo sugerido')
    assert.ok(c.previa.includes(TEXTO_DA_PECA), 'prévia do texto da peça')
    assert.ok(c.avisos.some(a => /^vermelho: O NUP da peça no Compras IFTO é 23236\.999999\/2026-00, diferente do processo aberto/.test(a)), 'aviso do NUP: ' + c.avisos.join(' | '))
    assert.equal(c.hipoteseVisivel, false, 'hipótese legal escondida em Público')
    // Restrito: a lista de hipóteses legais vem do formulário do próprio SEI.
    await pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('input[type="radio"]')[1].click())
    for (let i = 0; i < 30 && (await lerConfirmacao(pagina)).hipoteses.length < 2; i++) await pagina.waitForTimeout(200)
    c = await lerConfirmacao(pagina)
    assert.equal(c.hipoteseVisivel, true, 'hipótese legal visível em Restrito')
    assert.ok(c.hipoteses.length > 1 && /Escolha a hipótese legal/.test(c.hipoteses[0]), 'hipóteses: ' + c.hipoteses.join(' | '))
    await clicarNaJanela(pagina, 'Cancelar')
    assert.deepEqual(r.criados, [], 'nada foi criado ao fechar')
  } finally { await r.fechar() }
})

test('T99 – Criar e salvar (Público): o SEI recebe o documento do tipo escolhido sem texto inicial, e a janela diz "Documento criado: Termo de Referência"', { skip: faltam(DUAS_FATURAS, FORMULARIO, ESCOLHER) }, async () => {
  const r = await abrirNavegador()
  try {
    await seiFalsoDoEditor(r)
    const pagina = await abrirListaDePecas(r, [peca('Termo de Referência')])
    await incluirPrimeira(pagina)
    await abriu(r, pagina, /Tipo de documento no SEI/)
    await clicarNaJanela(pagina, 'Criar e salvar')
    const { janela, janelas } = await esperarJanela(pagina, /Documento criado: Termo de Referência/, 30000)
    assert.ok(janela, 'sem a mensagem de documento criado: ' + JSON.stringify(janelas.map(j => j.texto)) + ' Console: ' + r.consola.join(' | '))
    assert.equal(r.criados.length, 1, 'um documento criado')
    const [campos] = r.criados
    assert.deepEqual([campos.hdnIdSerie, campos.rdoTextoInicial, campos.rdoNivelAcesso, campos.hdnFlagDocumentoCadastro], ['344', 'N', '0', '2'], 'tipo, "Texto inicial: Nenhum", Público, Salvar')
    // O que ficou guardado para o aviso de repetido (T102).
    const criados = await r.fundo.evaluate(async () => (await chrome.storage.local.get('comprasCriados')).comprasCriados || [])
    assert.deepEqual(criados.map(c => [c.idTipo, c.data]), [['344', hoje()]])
  } finally { await r.fechar() }
})

test('T101 – Documento restrito: o SEI recebe o nível Restrito com a hipótese legal escolhida; sem escolher a hipótese, não cria', { skip: faltam(DUAS_FATURAS, FORMULARIO, ESCOLHER) }, async () => {
  const r = await abrirNavegador()
  try {
    await seiFalsoDoEditor(r)
    const pagina = await abrirListaDePecas(r, [peca('Termo de Referência')])
    await incluirPrimeira(pagina)
    await abriu(r, pagina, /Tipo de documento no SEI/)
    await pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('input[type="radio"]')[1].click())
    for (let i = 0; i < 30 && (await lerConfirmacao(pagina)).hipoteses.length < 2; i++) await pagina.waitForTimeout(200)
    await clicarNaJanela(pagina, 'Criar e salvar')
    const sem = await lerConfirmacao(pagina)
    assert.ok(sem.avisos.some(a => /Escolha a hipótese legal do documento restrito/.test(a)), 'sem hipótese: ' + sem.avisos.join(' | '))
    assert.deepEqual(r.criados, [], 'não criou sem a hipótese')
    const escolhida = await pagina.evaluate(() => {
      const lista = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('select')[1]
      lista.value = lista.options[1].value
      lista.dispatchEvent(new Event('change'))
      return lista.value
    })
    await clicarNaJanela(pagina, 'Criar e salvar')
    const { janela, janelas } = await esperarJanela(pagina, /Documento criado: Termo de Referência/, 30000)
    assert.ok(janela, 'sem a mensagem de documento criado: ' + JSON.stringify(janelas.map(j => j.texto)))
    assert.deepEqual([r.criados[0].rdoNivelAcesso, r.criados[0].selHipoteseLegal], ['1', escolhida], 'Restrito com a hipótese legal escolhida')
  } finally { await r.fechar() }
})

test('T102 – Peça já incluída hoje: aviso amarelo de documento repetido e só cria depois de marcar "Criar mesmo assim"', { skip: faltam(DUAS_FATURAS, FORMULARIO, ESCOLHER) }, async () => {
  const r = await abrirNavegador()
  try {
    await seiFalsoDoEditor(r)
    const pagina = await abrirListaDePecas(r, [peca('Termo de Referência')])
    await incluirPrimeira(pagina)
    await abriu(r, pagina, /Tipo de documento no SEI/)
    await clicarNaJanela(pagina, 'Criar e salvar')
    await abriu(r, pagina, /Documento criado: Termo de Referência/, 30000)
    assert.equal(r.criados.length, 1)
    // A mesma peça de novo (a lista é recarregada com a peça outra vez).
    await clicarNaJanela(pagina, 'Fechar')
    await r.fundo.evaluate(p => chrome.storage.local.set({ pecasCompras: p }), [peca('Termo de Referência')])
    await clicarNaBarra(pagina, /peças? do Compras IFTO/)
    await abriu(r, pagina, /Escolha a peça/)
    await incluirPrimeira(pagina)
    await abriu(r, pagina, /Tipo de documento no SEI/)
    const c = await lerConfirmacao(pagina)
    assert.ok(c.avisos.some(a => /^amarelo: Atenção: a extensão já criou um documento "Termo de Referência" hoje neste processo/.test(a)), 'aviso de repetido: ' + c.avisos.join(' | '))
    await clicarNaJanela(pagina, 'Criar e salvar')
    const bloqueado = await lerConfirmacao(pagina)
    assert.ok(bloqueado.avisos.some(a => /Marque "Criar mesmo assim"/.test(a)), 'não deve criar sem marcar: ' + bloqueado.avisos.join(' | '))
    assert.equal(r.criados.length, 1, 'ainda só o primeiro')
    await pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelector('label.escolha:not([hidden]) input[type="checkbox"]').click())
    await clicarNaJanela(pagina, 'Criar e salvar')
    for (let i = 0; i < 40 && r.criados.length < 2; i++) await pagina.waitForTimeout(250)
    assert.equal(r.criados.length, 2, 'criou depois de marcar "Criar mesmo assim"')
  } finally { await r.fechar() }
})

// v0.60.14: o SEI não diz o número do criado e a árvore volta com um documento antigo de uma pasta que estava fechada.
// O texto da peça é gravado no documento encontrado: o antigo nunca pode ser escolhido.
const ARVORE_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs_files/controlador_b7R5.html'
test('T722 – Peça do Compras IFTO: sem o número do criado, escolhe o documento novo, nunca um antigo', { skip: faltam(DUAS_FATURAS, FORMULARIO, ESCOLHER, ARVORE_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await seiFalsoDoEditor(r, { semLink: true })
    await responderAcao(r, 'procedimento_visualizar', () => {
      const html = lerSalvo(ARVORE_FATURAS)
      if (!r.criados.length) return html
      const [linha] = /^\s*Nos\[\d+\]\s*=\s*new infraArvoreNo\("DOCUMENTO","3666780".*$/m.exec(html)
      const no = (posicao, id, nome) => linha.replace(/Nos\[\d+\]/, `Nos[${posicao}]`).replace(/3666780/g, id).replace(/Ateste Fatura Servi.os 3388648/g, nome)
      return html.replace(linha, [no(900, '100001', 'Documento antigo 1000'), linha, no(901, '9000001', 'Termo de Referencia 9000')].join('\n'))
    })
    const pagina = await abrirListaDePecas(r, [peca('Termo de Referência')])
    await incluirPrimeira(pagina)
    await abriu(r, pagina, /Tipo de documento no SEI/)
    await clicarNaJanela(pagina, 'Criar e salvar')
    const { janela, janelas } = await esperarJanela(pagina, /Documento criado:/, 30000)
    assert.ok(janela, comConsola(r, janelas))
    assert.match(janela.texto, /Documento criado: Termo de Referencia 9000/, comConsola(r, janela))
    assert.ok(r.consola.some(l => l.includes('abrir o documento criado: 9000001')), comConsola(r, null))
  } finally { await r.fechar() }
})

// v0.60.8: era a causa de o T102 falhar às vezes: a árvore recarrega depois de criar o documento, e o clique no botão
// nessa hora não abria nada nem avisava.
test('T102 – Clicar no botão das peças com a árvore do processo ainda carregando: a lista abre quando a árvore termina', { skip: faltam(DUAS_FATURAS, FORMULARIO, ESCOLHER) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirListaDePecas(r, [peca('Termo de Referência')])
    await clicarNaJanela(pagina, 'Fechar')
    const endereco = await pagina.evaluate(async () => {
      const quadro = document.getElementById('ifrArvore')
      const antes = quadro.contentWindow.location.href
      await new Promise(resolve => { quadro.addEventListener('load', resolve, { once: true }); quadro.src = 'about:blank' })
      return antes
    })
    await clicarNaBarra(pagina, /peças? do Compras IFTO/)
    await pagina.waitForTimeout(1000)
    await pagina.evaluate(endereco => { document.getElementById('ifrArvore').src = endereco }, endereco)
    const { janela, janelas } = await esperarJanela(pagina, /Escolha a peça/)
    assert.ok(janela, 'a lista não abriu: ' + comConsola(r, janelas))
  } finally { await r.fechar() }
})

// ---------- SICAF continua incluindo os PDFs (T173) ----------
const ATESTE_FATURAS = 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html'
const ARQUIVOS_FATURAS = { 'Ateste Fatura Serviços 3388648': ATESTE_FATURAS, 'Fatura nº 2094': 'notas-fiscais/Fatura_2094.pdf', 'Fatura nº 2126': 'notas-fiscais/Fatura_2126.pdf' }
const CNPJ_FATURAS = '05929934000126'
const SEM_FATURAS = faltam(DUAS_FATURAS, ATESTE_FATURAS, ...Object.values(ARQUIVOS_FATURAS).slice(1))

test('T173 – Notas sem SICAF: a busca e a inclusão seguem como antes; os PDFs do Sicaf e da Consulta chegam ao SEI e o botão Parar mostra "Parando…"', { skip: SEM_FATURAS }, async () => {
  const r = await abrirNavegador({ pausasReais: true })
  try {
    await fingirPermissao(r)
    await seiFalso(r)
    r.demora = 1500 // Salvar lento: dá tempo de clicar em Parar
    const pagina = await abrirSei(r, DUAS_FATURAS, { arquivos: ARQUIVOS_FATURAS })
    await esperarBotao(pagina, /– Buscar$/)
    await clicarNaBarra(pagina, /– Buscar$/)
    const aberta = await esperarJanela(pagina, /Buscar SICAF e Simples/)
    assert.ok(aberta.janela, 'janela das notas não abriu: ' + JSON.stringify(aberta.janelas.map(j => j.texto)))
    const tarefa = await comecarBusca(r, pagina, aberta.janela.botoes.find(b => /^Buscar SICAF e Simples/.test(b)))
    // A janela mostra o andamento da busca.
    const andamento = await esperarJanela(pagina, /Buscando|Procurando|SICAF/)
    assert.ok(andamento.janela, 'janela sem o andamento da busca')
    await entregar(r, [{ cnpj: CNPJ_FATURAS, sicaf: 'ok', simples: 'ok' }], tarefa.idAbaSei)
    const lista = await esperarJanela(pagina, /Será incluído/)
    assert.ok(lista.janela, 'janela do que incluir não abriu: ' + JSON.stringify(lista.janelas.map(j => j.texto)))
    await clicarNaJanela(pagina, 'Incluir no processo (4)')
    const fazendo = await esperarJanelaPor(pagina, j => j.botoes.some(b => b.texto === 'Parar'))
    assert.ok(fazendo, 'sem o botão Parar durante a inclusão')
    await clicarNaJanela(pagina, 'Parar')
    const parando = await esperarJanelaPor(pagina, j => /Parando/.test(j.texto))
    assert.ok(parando, 'o botão Parar não mostrou "Parando…"')
    for (let i = 0; i < 60 && !r.enviados.length; i++) await pagina.waitForTimeout(150)
    assert.ok(r.enviados.length >= 1 && r.enviados.length < 4, 'o SEI recebeu o primeiro PDF e a inclusão parou antes do fim: ' + r.enviados.join(', '))
  } finally { await r.fechar() }
})
