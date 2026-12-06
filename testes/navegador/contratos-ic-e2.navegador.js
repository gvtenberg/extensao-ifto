// Spec testes-no-navegador (etapa 6, grupo E): nota de material no SEI (empenho do ateste, v0.43.0 e v0.45.0).
// Processo 23236.023830/2025-11 salvo: a árvore da página só traz 14 documentos e 9 pastas fechadas; o SEI devolve
// as pastas quando a extensão as pede (procedimento_paginar). Aqui o pedido é respondido com os nós da árvore completa
// que está salva (controlador_gwo5.html). O CNPJ é "selecionado" pelo mesmo caminho do menu do botão direito.
// Nada é gravado: só se lê a janela e o recado que a extensão guardaria para a lista do Contratos.gov.br.
/* global ExtensaoIFTO, levarParaOSei, chrome */
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
/* global Event */
const { abrirNavegador, abrirSei, configurar, faltam, esperar, esperarJanela, naJanela, responderAcao, fingirPermissao, comConsola, textoSalvo, lerSalvo, SALVOS } = require('./ajudantes.js')

const PROCESSO = 'paginas-sei/SEI - 23236.023830_2025-11.html'
const ARVORE = 'paginas-sei/SEI - 23236.023830_2025-11_files/controlador_gwo5.html'
const ATESTE = 'paginas-sei/ateste-sei-3388446.html' // Ateste Fatura Materiais 3388446 (notas 2195 e 2190)
const IMG = 'notas-fiscais/Nota_Fiscal_Qualividros-img.pdf'
const HM = 'notas-fiscais/nota-fiscal-hm-processo-23236.023830_2025-1.pdf'
const FALTA = faltam(PROCESSO, ARVORE, ATESTE, IMG)

// Texto do ateste como a extensão o recebe do documento aberto (linhas separadas).
const textoDoHtml = rel => textoSalvo(rel).replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<\/(p|div|tr|li|h\d)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ')

// Responde as pastas fechadas com os nós da árvore completa salva (renumerados a partir de 1).
async function pastasDaArvoreCompleta (r, trocas = []) {
  const linhas = trocas.reduce((texto, [de, para]) => texto.replace(de, para), lerSalvo(ARVORE)).split('\n')
  await responderAcao(r, 'procedimento_paginar', pedido => {
    const pasta = (/hdnPastaAtual=(PASTA\d+)/.exec(pedido.postData() || '') || [])[1]
    if (!pasta) return ''
    const nos = []
    linhas.forEach(l => { const m = /^\s*Nos\[(\d+)\]\s*=\s*new infraArvoreNo\("DOCUMENTO","\d+","([^"]+)"/.exec(l); if (m && m[2] === pasta) nos.push(m[1]) })
    return nos.map((k, i) => linhas.filter(l => new RegExp('^\\s*Nos\\[' + k + '\\]').test(l)).map(l => l.replace('Nos[' + k + ']', 'Nos[' + (i + 1) + ']')).join('\n')).join('\n') + '\n'
  })
}
const corpoDaJanela = pagina => pagina.evaluate(() => {
  const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
  return h ? h.shadowRoot.querySelector('.corpo').innerText.replace(/\s+/g, ' ') : ''
})
const botoesDaJanela = pagina => pagina.evaluate(() => {
  const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
  return h ? [...h.shadowRoot.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()) : []
})

// Seleciona o CNPJ no ateste (menu do botão direito), clica em "Incluir" e devolve a janela das notas.
async function pedirIc ({ r, cnpj, ateste = ATESTE, idAteste = '3666571', nomeAteste = 'Ateste Fatura Materiais 3388446', arquivos = {}, config = {}, trocas = [] }) {
  await configurar(r, { instrumentoCobranca: true, documentosCnpj: 'ic', ...config })
  await fingirPermissao(r)
  await pastasDaArvoreCompleta(r, trocas)
  const pagina = await abrirSei(r, PROCESSO, { arquivos: { [nomeAteste]: ateste, ...arquivos } })
  await pagina.waitForTimeout(3000)
  await r.fundo.evaluate(async ([cnpj, texto, id]) => {
    const achado = ExtensaoIFTO.sicaf.cnpjDaSelecao(cnpj)
    const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' })
    await levarParaOSei({ tipo: 'sicafCnpj', cnpj: achado ? achado.cnpj : null, valido: Boolean(achado && achado.valido), texto: cnpj, origem: 'menu', endereco: 'https://sei.ifto.edu.br/sei/controlador.php?acao=documento_visualizar&id_documento=' + id, textoDoDocumento: texto }, aba)
  }, [cnpj, textoDoHtml(ateste), idAteste])
  const j = await esperarJanela(pagina, x => x.botoes.some(b => b.texto === 'Incluir'))
  assert.ok(j, comConsola(r, 'a janela do CNPJ não abriu'))
  await naJanela(pagina, { clicar: 'Incluir' })
  await esperar(pagina, async () => /\(material\)|Nota fiscal \d/.test(await corpoDaJanela(pagina)), 80)
  await pagina.waitForTimeout(1500)
  return pagina
}
const pendente = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('icProcessoPendente')).icProcessoPendente)

test('T420 – Ateste com duas notas: cada nota procura o seu empenho (2195 → 2026NE167, 2190 → 2026NE171)', { skip: FALTA }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await pedirIc({ r, cnpj: '29.524.989/0001-14', arquivos: { 'Nota fiscal nº 002.195': IMG, 'Nota fiscal nº 002.190': IMG } })
    const texto = await corpoDaJanela(pagina)
    assert.match(texto, /Nota fiscal 2195 \(material\) Empenho 2026NE167/, comConsola(r, texto))
    assert.match(texto, /Nota fiscal 2190 \(material\) Empenho 2026NE171/, texto)
    // O botão da nota 2190 (o segundo) guarda o empenho dela para a lista do site.
    await pagina.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); [...h.shadowRoot.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Abrir Contratos.gov.br')[1].click() })
    await esperar(pagina, async () => (await pendente(r)), 40)
    const p = await pendente(r)
    assert.equal(p && p.empenho, '2026NE171', comConsola(r, p))
    assert.equal(p.processo, '23236.023830/2025-11')
  } finally { await r.fechar() }
})

// Ateste mínimo (mesmas linhas do ateste de materiais salvo) escrito só durante o teste: os atestes dessas notas não estão salvos.
// notas: [{ numero: '3.626', sei: '3384844', empenho: '2026NE174 ( 3615117 )' | '', valor: 'R$ 914,60' }]
function escreverAteste (empresa, cnpj, notas) {
  const nome = `paginas-sei/ateste-e2-${process.pid}-${Math.random().toString(36).slice(2, 6)}.html`
  const linhas = notas.map(n => `<p>Número da nota fiscal: ${n.numero} ( ${n.sei} )</p>${n.empenho ? `<p>Nota de Empenho: ${n.empenho}</p>` : ''}<p>Valor da nota fiscal: ${n.valor} (valor por extenso)</p>`).join('')
  fs.writeFileSync(path.join(SALVOS, nome), `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Ateste</title></head><body><p>ateste de fatura de materiais</p><p>Atesto, para os devidos fins, que os materiais constantes na nota fiscal em anexo foram recebidos.</p><p>Empresa: ${empresa}</p><p>CNPJ: ${cnpj}</p>${linhas}<p>Palmas, 17 de novembro de 2026.</p></body></html>`, 'utf8')
  return nome
}
test('T403 – CNPJ do ateste de materiais: a nota 3626 procura o empenho 2026NE174 (não o CNPJ) no Contratos.gov.br', { skip: FALTA || faltam(HM) }, async () => {
  const ateste = escreverAteste('HM COMERCIO IMPORTACAO E EXPORTACAO LTDA', '14.159.957/0006-02', [{ numero: '3.626', sei: '3384844', empenho: '2026NE174 ( 3615117 )', valor: 'R$ 914,60' }])
  const r = await abrirNavegador()
  try {
    const pagina = await pedirIc({ r, cnpj: '14.159.957/0006-02', ateste, idAteste: '3662771', nomeAteste: 'Ateste Fatura Materiais 3384848', arquivos: { 'Nota fiscal nº 3.626': HM }, trocas: [[/Anexo Instrumento de Cobran.{1,2}a NF nº 3626[^"(]*/g, 'Anexo Outro ']] })
    const texto = await corpoDaJanela(pagina)
    assert.match(texto, /Nota fiscal 3626 \(material\)/, comConsola(r, texto))
    assert.match(texto, /Empenho 2026NE174/, texto)
    await pagina.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); [...h.shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Abrir Contratos.gov.br').click() })
    await esperar(pagina, async () => r.consola.some(l => /abrindo a lista de contratos para procurar o empenho 2026NE174 \(nota de material\)/.test(l)), 40)
    assert.ok(r.consola.some(l => /abrindo a lista de contratos para procurar o empenho 2026NE174 \(nota de material\)/.test(l)), comConsola(r, 'linha do empenho'))
    const p = await pendente(r)
    assert.equal(p && p.empenho, '2026NE174')
    assert.equal(p.material, true)
  } finally { await r.fechar(); fs.rmSync(path.join(SALVOS, ateste), { force: true }) }
})

// Variante da nota 3626 (HM): ateste com ou sem empenho e a nota fiscal (PDF) que o SEI devolveria.
const SEM_ANEXO_3626 = [[/Anexo Instrumento de Cobran.{1,2}a NF nº 3626[^"(]*/g, 'Anexo Outro ']]
async function nota3626 ({ r, empenhoNoAteste, pdf }) {
  const ateste = escreverAteste('HM COMERCIO IMPORTACAO E EXPORTACAO LTDA', '14.159.957/0006-02', [{ numero: '3.626', sei: '3384844', empenho: empenhoNoAteste, valor: 'R$ 914,60' }])
  try {
    const pagina = await pedirIc({ r, cnpj: '14.159.957/0006-02', ateste, idAteste: '3662771', nomeAteste: 'Ateste Fatura Materiais 3384848', arquivos: { 'Nota fiscal nº 3.626': pdf }, trocas: SEM_ANEXO_3626 })
    return pagina
  } finally { fs.rmSync(path.join(SALVOS, ateste), { force: true }) }
}

test('T421 – Ateste e nota de material sem empenho: a janela pede o empenho; formato errado = aviso vermelho e nada abre; formato certo procura esse empenho', { skip: FALTA || faltam('notas-fiscais/DANFE_16_10_A_15_11.pdf') }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await nota3626({ r, empenhoNoAteste: '', pdf: 'notas-fiscais/DANFE_16_10_A_15_11.pdf' })
    assert.match(await corpoDaJanela(pagina), /Nem o ateste nem a nota fiscal trazem o empenho/, comConsola(r, await corpoDaJanela(pagina)))
    const digitar = valor => pagina.evaluate(v => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); const c = h.shadowRoot.querySelector('input[placeholder*="2026NE"]'); c.value = v; c.dispatchEvent(new Event('input', { bubbles: true })); [...h.shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === 'Abrir Contratos.gov.br').click() }, valor)
    await digitar('')
    await esperar(pagina, async () => /Digite o empenho no formato 2026NE167\./.test(await corpoDaJanela(pagina)), 30)
    assert.match(await corpoDaJanela(pagina), /Digite o empenho no formato 2026NE167\./)
    await digitar('abc')
    await pagina.waitForTimeout(800)
    assert.match(await corpoDaJanela(pagina), /Digite o empenho no formato 2026NE167\./)
    assert.equal(await pendente(r), undefined, 'abriu o site com empenho inválido')
    await digitar('2026NE167')
    await esperar(pagina, async () => (await pendente(r)), 40)
    const p = await pendente(r)
    assert.equal(p && p.empenho, '2026NE167', comConsola(r, p))
  } finally { await r.fechar() }
})

test('T430 – Aviso do Instrumento de Cobrança: empenho em negrito, de onde veio e se foi conferido na nota fiscal (nota sem empenho no ateste, igual e diferente)', { skip: FALTA || faltam('notas-fiscais/Nota_Fiscal_Qualividros-pdf.pdf') }, async () => {
  const pdf = 'notas-fiscais/Nota_Fiscal_Qualividros-pdf.pdf' // a nota traz 2026NE195
  let r = await abrirNavegador()
  try {
    // O ateste não traz o empenho: vem da nota, "Não conferido".
    const a = await nota3626({ r, empenhoNoAteste: '', pdf })
    const forte = await a.evaluate(() => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('strong')].map(e => e.textContent))
    assert.ok(forte.includes('2026NE195') && forte.includes('da nota fiscal') && forte.includes('Não conferido'), 'negrito: ' + forte.join(' | '))
    assert.match(await corpoDaJanela(a), /Empenho 2026NE195, tirado da nota fiscal Não conferido: o ateste não traz o empenho\. A extensão procura este empenho no Contratos\.gov\.br e você confirma\./)
    assert.ok(r.consola.some(l => /empenho no ateste: nenhum · modelo da nota: nfe · empenhos na nota: 2026NE195 · conferido: não/.test(l)), comConsola(r, 'console'))
  } finally { await r.fechar() }
  // Ateste e nota iguais: "do ateste" e "Conferido".
  r = await abrirNavegador()
  try {
    const b = await nota3626({ r, empenhoNoAteste: '2026NE195 ( 3333082 )', pdf })
    assert.match(await corpoDaJanela(b), /Empenho 2026NE195, tirado do ateste Conferido: a nota fiscal traz o mesmo empenho\./, comConsola(r, await corpoDaJanela(b)))
  } finally { await r.fechar() }
  // Diferentes: "Atenção".
  r = await abrirNavegador()
  try {
    const c = await nota3626({ r, empenhoNoAteste: '2026NE174 ( 3615117 )', pdf })
    assert.match(await corpoDaJanela(c), /Atenção: a nota fiscal traz outro empenho: 2026NE195\. Confira qual é o certo antes de seguir\./, comConsola(r, await corpoDaJanela(c)))
  } finally { await r.fechar() }
})
