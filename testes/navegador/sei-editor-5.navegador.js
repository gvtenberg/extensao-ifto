// Spec testes-no-navegador (etapa 4, parte 5): editor do SEI com a extensão: Remover Formatação da AGU, caixas escondidas
// e números digitados. Peças em sei-editor-5-comum.js; dividido em 5 e 5a para rodar em paralelo.
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, faltam, comConsola, esperar } = require('./ajudantes.js')
const { usarNavegador, antesDeCada, AGU, abrirComCorpo, EDITAL, TR, abrirEditor, comCorpo } = require('./sei-editor-5-comum.js')
const { prepararEditor, secoes, DESPACHO, PASTA_EDITOR, avisos, esperarAviso, clicarAviso, desfazer, semTags } = require('./sei-editor-1-comum.js')

let r
test.before(async () => {
  r = await abrirNavegador()
  usarNavegador(r)
  await prepararEditor(r)
})
test.after(async () => { if (r) await r.fechar() })
test.beforeEach(antesDeCada)

// Painel de revisão (lista à esquerda): linhas (texto, marcada, apagada) e mensagem.
const painel = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="painel-revisao"]')
  if (!h) return null
  const s = h.shadowRoot
  return {
    titulo: h.dataset.titulo || '',
    texto: [...s.querySelectorAll('.explicacao')].map(e => e.textContent).join(' '),
    linhas: [...s.querySelectorAll('.lista li')].map(li => ({ texto: li.querySelector('.texto').textContent, detalhe: (li.querySelector('.detalhe') || {}).textContent || '', marcada: li.querySelector('input').checked, apagada: li.querySelector('input').disabled })),
    botao: (s.querySelector('button.acao.principal') || {}).textContent,
    mensagem: (s.querySelector('.botoes p:not([hidden])') || {}).textContent || ''
  }
})
const noPainel = (pagina, fazer, indice = 0) => pagina.evaluate(([f, i]) => {
  const s = document.querySelector('[data-extensao-ifto="painel-revisao"]').shadowRoot
  if (f === 'linha') s.querySelectorAll('.lista li button.ir')[i].click()
  if (f === 'caixa') s.querySelectorAll('.lista li input')[i].click()
  if (f === 'principal') s.querySelector('button.acao.principal').click()
  if (f === 'fechar') s.querySelector('.fechar, [aria-label*="Fechar"]').click()
}, [fazer, indice])

const contorno = pagina => pagina.evaluate(() => [...document.body.children].filter(e => e.tagName === 'DIV' && /122, 75, 0/.test(e.style.borderColor || e.style.border)).length)
const riscados = html => (html.match(/<s>|<s |line-through/g) || []).length
const TODO = pagina => secoes(pagina).then(o => Object.values(o).join('\n'))

test('T289 T290 T291 – Edital 3399512: aviso com os números, lista só com o clique (tudo marcado, contorno ao clicar numa linha); remover deixa o desmarcado e Ctrl+Z volta tudo', { skip: faltam(AGU + EDITAL + '.html', DESPACHO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirComCorpo(EDITAL)
  const a = await esperarAviso(pagina, 'formatacao-agu')
  assert.ok(a && /84 trechos riscados, 22 "Justificativa Modificação Item\(ns\)" e 56 trechos coloridos/.test(a.texto), comConsola(r, await avisos(pagina)))
  assert.equal(await painel(pagina), null, 'a lista abriu sozinha')
  const antes = await TODO(pagina)
  assert.ok(riscados(antes) > 0 && /Justificativa Modifica/.test(antes))
  await clicarAviso(pagina, 'formatacao-agu')
  await esperar(pagina, async () => (await painel(pagina)) !== null)
  const l = await painel(pagina)
  assert.ok(l && l.linhas.length > 3 && l.linhas.every(x => x.marcada), comConsola(r, l))
  assert.ok(l.linhas.some(x => /^Riscado:/.test(x.texto)), 'sem linha de riscado')
  // Clicar numa linha leva o texto até o trecho com contorno laranja.
  await noPainel(pagina, 'linha', 0)
  await esperar(pagina, async () => (await contorno(pagina)) > 0, 20)
  assert.ok((await contorno(pagina)) > 0, 'sem contorno laranja')
  // Desmarca o primeiro riscado e remove os marcados.
  const iRisc = l.linhas.length - 1 - [...l.linhas].reverse().findIndex(x => /^Riscado: "[^"]{12}/.test(x.texto))
  const textoDesmarcado = l.linhas[iRisc].texto.replace(/^Riscado: "|"$/g, '')
  await noPainel(pagina, 'caixa', iRisc)
  await noPainel(pagina, 'principal')
  await esperar(pagina, async () => /Pronto/.test((await painel(pagina) || { mensagem: '' }).mensagem), 40)
  const depois = await TODO(pagina)
  assert.ok(riscados(depois) > 0 && riscados(depois) < riscados(antes), `riscados ${riscados(antes)} -> ${riscados(depois)} ` + comConsola(r, await painel(pagina)))
  assert.ok(!/Justificativa Modifica/.test(depois), 'a "Justificativa…" ficou')
  assert.match(semTags(depois), /modalidade PREGÃO ELETRÔNICO ?, na forma/, 'palavras juntas ou texto perdido: ' + (semTags(depois).match(/.{60}modalidade.{80}/) || [''])[0])
  assert.ok(semTags(depois).includes(textoDesmarcado.slice(0, 12)), 'o trecho desmarcado sumiu')
  // T291: um Ctrl+Z desfaz tudo.
  await desfazer(pagina)
  const volta = await TODO(pagina)
  assert.equal(riscados(volta), riscados(antes), 'Ctrl+Z não devolveu os riscados')
  assert.ok(/Justificativa Modifica/.test(volta), 'Ctrl+Z não devolveu a "Justificativa…"')
  await pagina.close()
})

const TEXTO_DIGITADO = '<p class="Item_Nivel1">Do objeto</p><p class="Item_Nivel2">Primeiro item automático.</p><p class="Texto_Justificado">4.2. Segundo item digitado.</p><p class="Texto_Justificado">4.3. Terceiro item digitado.</p><p class="Texto_Justificado">Texto livre.</p>'
const CONTRATO = 'minuta-contrato-3399534-formatacao-agu'

test('T292 – Minuta de Contrato: a lista tem o trecho em branco (invisível) apagado; depois de remover, o texto escondido some junto com as "Justificativa…"', { skip: faltam(AGU + CONTRATO + '.html', DESPACHO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirComCorpo(CONTRATO)
  const a = await esperarAviso(pagina, 'formatacao-agu')
  assert.ok(a && /1 trecho em branco \(invisível\)/.test(a.texto), comConsola(r, await avisos(pagina)))
  await clicarAviso(pagina, 'formatacao-agu')
  await esperar(pagina, async () => (await painel(pagina)) !== null)
  const l = await painel(pagina)
  const branco = l.linhas.find(x => /trecho em branco \(invisível\) é apagado/.test(x.texto))
  assert.ok(branco && branco.marcada, comConsola(r, l))
  const antes = await TODO(pagina)
  const brancos = html => (html.match(/color:\s*(#fff(?:fff)?|white|rgb\(255,\s*255,\s*255\))/gi) || []).length
  await noPainel(pagina, 'principal')
  await esperar(pagina, async () => /Pronto/.test((await painel(pagina) || { mensagem: '' }).mensagem), 40)
  const depois = await TODO(pagina)
  assert.ok(brancos(depois) < brancos(antes), `brancos ${brancos(antes)} -> ${brancos(depois)}`)
  assert.ok(!/Justificativa Modifica/.test(depois), 'a "Justificativa…" ficou')
  await pagina.close()
})

test('T282 T283 – caixas escondidas: aviso com o botão; tirar o texto das caixas mantém o texto, mostra "Pronto" e Ctrl+Z desfaz; documento novo sem o aviso', { skip: faltam(AGU + TR + '.html', DESPACHO, PASTA_EDITOR) }, async () => {
  // O documento com caixas escondidas que temos salvo é o Termo de Referência (a Minuta de Ata salva não as tem).
  const pagina = await abrirComCorpo(TR)
  const a = await esperarAviso(pagina, 'numeracao-caixas')
  assert.ok(a && /Parte do texto está dentro de uma caixa escondida/.test(a.texto) && a.botoes.includes('Tirar texto das caixas escondidas'), comConsola(r, await avisos(pagina)))
  const antes = await secoes(pagina)
  await clicarAviso(pagina, 'numeracao-caixas')
  const pronto = await esperarAviso(pagina, 'numeracao-caixas', x => /✓ Texto tirado das caixas escondidas/.test(x.texto))
  assert.ok(pronto, comConsola(r, await avisos(pagina)))
  const depois = await secoes(pagina)
  assert.notEqual(JSON.stringify(depois), JSON.stringify(antes), 'nada mudou no editor')
  assert.equal(semTags(Object.values(depois).join(' ')), semTags(Object.values(antes).join(' ')), 'o texto mudou de lugar ou de conteúdo')
  await desfazer(pagina)
  assert.equal(JSON.stringify(await secoes(pagina)), JSON.stringify(antes), 'Ctrl+Z não desfez')
  await pagina.close()
  // Documento sem caixas (Edital final): sem o aviso.
  const outro = await abrirComCorpo('Edital-3399512-final')
  await esperarAviso(outro, 'formatacao-agu')
  await outro.waitForTimeout(1500)
  assert.ok(!(await avisos(outro)).some(x => x.nome === 'numeracao-caixas'), 'aviso das caixas num documento sem caixas')
  await outro.close()
})

test('T284 T285 – números digitados: a lista só abre com o clique; × não muda nada; converter só os marcados troca o número pelo automático', { skip: faltam(DESPACHO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, DESPACHO, { trocar: comCorpo('', TEXTO_DIGITADO) })
  const a = await esperarAviso(pagina, 'numeracao-digitada')
  assert.ok(a && /2 parágrafos têm o número digitado à mão/.test(a.texto) && a.botoes.includes('Revisar números digitados à mão'), comConsola(r, await avisos(pagina)))
  assert.equal(await painel(pagina), null, 'a lista abriu sozinha')
  const antes = await secoes(pagina)
  await clicarAviso(pagina, 'numeracao-digitada')
  await esperar(pagina, async () => (await painel(pagina)) !== null)
  const l = await painel(pagina)
  assert.equal(l.linhas.length, 2, comConsola(r, l))
  assert.ok(l.linhas.every(x => x.marcada), 'nem tudo vem marcado')
  assert.match(l.linhas[0].detalhe, /Vai mostrar 1\.2\. \(não 4\.2\.\)/)
  await noPainel(pagina, 'linha', 0)
  await esperar(pagina, async () => (await contorno(pagina)) > 0, 20)
  assert.ok((await contorno(pagina)) > 0, 'sem contorno laranja')
  await noPainel(pagina, 'fechar')
  await esperar(pagina, async () => (await painel(pagina)) === null, 20)
  assert.equal(JSON.stringify(await secoes(pagina)), JSON.stringify(antes), 'fechar no × mudou o texto')
  // Abre de novo, desmarca a segunda linha e converte.
  await clicarAviso(pagina, 'numeracao-digitada')
  await esperar(pagina, async () => (await painel(pagina)) !== null)
  await noPainel(pagina, 'caixa', 1)
  assert.equal((await painel(pagina)).botao, 'Converter os marcados (1)')
  await noPainel(pagina, 'principal')
  await esperar(pagina, async () => /Pronto|convertid/i.test((await painel(pagina) || { mensagem: '' }).mensagem), 40)
  const depois = Object.values(await secoes(pagina)).join('\n')
  assert.ok(!/4\.2\./.test(depois) && /Segundo item digitado/.test(depois), 'o 4.2. digitado ficou ou o texto sumiu: ' + depois)
  assert.ok(/4\.3\. Terceiro item digitado/.test(depois), 'o desmarcado mudou')
  assert.ok(/Item_Nivel2[^>]*>Segundo item/.test(depois), 'o estilo automático não foi posto: ' + depois)
  await pagina.close()
})
