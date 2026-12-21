// Spec testes-no-navegador (etapa 4, parte 5): editor do SEI com a extensão: Remover Formatação da AGU, caixas escondidas,
// números digitados, cargo, timbre/unidades, capa e duplicar documento. O editor salvo (CKEditor 5) monta de verdade;
// nada é salvo no SEI. Documentos 'vistos' (Edital, Ata, Contrato, TR) entram como texto do editor do Despacho.
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, abrirSei, ate, responderAcao, textoSalvo, configurar, faltam, SALVOS, SEI, comConsola, esperar, lerSalvo, respostaHtml, cicloDeCorrigir, exigirCiclo } = require('./ajudantes.js')

const DESPACHO = 'paginas-sei/Tela-edicao-documento-SEI.html' // Despacho 3384977, CGOC, 12/11/2026, partes grudadas
const DESPACHO_COM_ESPACO = 'paginas-sei/Despacho-T266-antes.html' // Despacho 3399454, cabeçalho de outra unidade
const CAPA = 'paginas-sei/SEI_IFTO - 3392584 - Capa de Processo.htm' // número do processo errado
const PASTA_EDITOR = 'paginas-sei/Despacho-3392797-editor_files' // arquivos do CKEditor 5 do SEI (versão 2.0.25)
// v0.43.0: o dia com dois dígitos, como o SEI escreve ("05 de dezembro"); dia 1 é "1º".

// ---------- Peças deste arquivo (editor do SEI 5) ----------

// O carregador do SEI pede os arquivos do editor pelos endereços originais (/infra_js/editor/…): servidos de uma
// pasta salva. As cópias salvas desses arquivos (async, fora de ordem, quebram o editor) voltam vazias.
const ATIVOS = /\/infra_(?:js|css)\/editor\/(?:translations\/)?([\w.-]+?)\.(js|css)$|\/editor\/ck5\/dist\/(sei\.umd)\.(js)$/
const UNIDADE = '110000999'
let variantes = 0
async function prepararEditor (r) {
  await r.contexto.route(u => /\/__salvo\/.*_files\/(pt-br|ckeditor5|infra-editor|inicializador|sei)[._]/.test(decodeURIComponent(u.pathname)) && /\.js/.test(u.pathname), rota => rota.fulfill({ status: 200, contentType: 'text/javascript', body: '' }))
  await r.contexto.route(u => ATIVOS.test(u.pathname), rota => {
    const m = ATIVOS.exec(new URL(rota.request().url()).pathname)
    const base = m[1] || m[3]
    const ext = m[2] || m[4]
    const pasta = path.join(SALVOS, PASTA_EDITOR)
    const arquivo = fs.readdirSync(pasta).find(n => n.startsWith(base + '_') && n.endsWith('.' + ext))
    if (!arquivo) return rota.fulfill({ status: 404, body: '' })
    return rota.fulfill({ status: 200, contentType: ext === 'css' ? 'text/css' : 'text/javascript', body: fs.readFileSync(path.join(pasta, arquivo)) })
  })
}
const editorPronto = pagina => pagina.evaluate(() => { const e = window.infraEditor && window.infraEditor.editor; return Boolean(e && e.model && e.editing) }).catch(() => false)

// Abre o editor de uma página salva na unidade dada. trocar(texto): muda a página antes (outro tipo de documento,
// outra data, a marca MINUTA…). Servida por uma rota própria, com <base> na pasta salva para os arquivos dela.
async function abrirEditor (r, rel, { unidade = 'PAL/REI/IFTO', trocar = t => t, dialogo = d => d.accept() } = {}) {
  await r.fundo.evaluate(([n, u]) => chrome.storage.local.set({ unidadesSei: { [n]: u } }), [UNIDADE, unidade])
  const id = String(++variantes)
  const texto = trocar(lerSalvo(rel)).replace(/<head[^>]*>/i, cabeca => `${cabeca}<base href="${SEI}/__salvo/${path.posix.dirname(rel)}/">`)
  await r.contexto.route(u => u.searchParams.get('editor_teste') === id, rota => rota.fulfill(respostaHtml(texto)))
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  pagina.on('dialog', d => { r.dialogos.push(d.message()); dialogo(d) })
  await pagina.goto(`${SEI}/sei/controlador.php?acao=editor_montar&infra_unidade_atual=${UNIDADE}&id_documento=${id}&editor_teste=${id}`, { waitUntil: 'load' })
  await esperar(pagina, () => editorPronto(pagina), 100)
  assert.ok(await editorPronto(pagina), 'o editor do SEI não montou: ' + rel)
  return pagina
}

// Avisos da janela única do editor (data-extensao-ifto="avisos", shadow DOM).
const avisos = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="avisos"]')
  if (!h) return []
  return [...h.shadowRoot.querySelectorAll('.aviso-item')].map(i => ({
    nome: i.dataset.nome,
    texto: i.querySelector('.corpo').textContent,
    botoes: [...i.querySelectorAll('.corpo button')].map(b => b.textContent),
    fechar: Boolean(i.querySelector('.botoes-item .fechar')),
    resolvido: Boolean(i.dataset.resolvido)
  }))
})
async function esperarAviso (pagina, nome, condicao = () => true, vezes = 80) {
  let achado = null
  await esperar(pagina, async () => { achado = (await avisos(pagina)).find(a => a.nome === nome && condicao(a)); return achado }, vezes)
  return achado
}
// Clica no botão de um aviso (o principal ou o que começa com "texto").
const clicarAviso = (pagina, nome, texto) => pagina.evaluate(([n, t]) => {
  const item = [...document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelectorAll('.aviso-item')].find(i => i.dataset.nome === n)
  const botao = t ? [...item.querySelectorAll('.corpo button')].find(b => b.textContent.startsWith(t)) : item.querySelector('.principal')
  botao.click()
}, [nome, texto])
// Texto de cada seção do editor (o que o SEI salvaria) e o desfazer do editor (Ctrl+Z).
const secoes = pagina => pagina.evaluate(() => { const e = window.infraEditor.editor; return Object.fromEntries(e.model.document.getRootNames().map(n => [n, e.getData({ rootName: n })])) })
const desfazer = pagina => pagina.evaluate(() => window.infraEditor.editor.execute('undo'))
const semTags = html => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ')
// O editor numera os parágrafos de novo (data-c) quando uma parte muda: fora da comparação.
const mudadas = (antes, depois) => Object.keys(depois).filter(n => antes[n] !== depois[n])

let r
test.before(async () => {
  r = await abrirNavegador()
  r.dialogos = []
  await prepararEditor(r)
})
test.after(async () => { if (r) await r.fechar() })
test.beforeEach(async () => {
  r.consola.length = 0
  r.dialogos.length = 0
  await configurar(r, { conferirData: true, unidades: [], formatacaoAgu: 'sempre' })
})

const AGU = 'paginas-sei/'
// Documento "visto" (página salva do documento) posto como texto do editor: a página do Despacho serve de editor,
// e o corpo do documento (div.conteudo) entra na maior seção, as outras ficam vazias.
function comCorpo (rel, html) {
  const pagina = html ? '' : lerSalvo(rel)
  const ini = html ? 0 : pagina.indexOf('<div class="conteudo"><div>') + '<div class="conteudo"><div>'.length
  const fim = pagina.indexOf('<hr style="border:1px solid #c0c0c0;">Criado por')
  // v0.55.1: o documento salvo traz o nome de quem assina; troca pelo nome fictício das configurações do teste.
  const corpo = html || pagina.slice(ini, fim > 0 ? fim : undefined).replace(/>[^<>]+(<\/span><\/p><p [^>]*>Diretora-geral)/gi, '>MARIA EXEMPLO SOUZA$1')
  return texto => texto.replace(/(window\.INFRA_EDITOR_CONFIG = )(\{[\s\S]*?\});<\/script>/, (tudo, a, json) => {
    const cfg = JSON.parse(json)
    const nomes = Object.keys(cfg.initialData)
    // txaEditor_839: o texto principal (só nele os estilos Item_… são permitidos)
    const maior = html && nomes.includes('txaEditor_839') ? 'txaEditor_839' : nomes.sort((x, y) => cfg.initialData[y].length - cfg.initialData[x].length)[0]
    for (const n of nomes) cfg.initialData[n] = n === maior ? corpo : ''
    return a + JSON.stringify(cfg).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/<\//g, '<\\/') + ';</script>'
  })
}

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
const abrirComCorpo = (nome, opcoes = {}) => abrirEditor(r, DESPACHO, { trocar: comCorpo(AGU + nome + '.html'), ...opcoes })

const contorno = pagina => pagina.evaluate(() => [...document.body.children].filter(e => e.tagName === 'DIV' && /122, 75, 0/.test(e.style.borderColor || e.style.border)).length)
const riscados = html => (html.match(/<s>|<s |line-through/g) || []).length
const TODO = pagina => secoes(pagina).then(o => Object.values(o).join('\n'))
const EDITAL = 'Edital-3399512-formatacao-agu'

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
const TR = 'TR-3399516-formatacao-agu'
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
    const id = String(variantes)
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
test('Tx13 – cargo da diretora-geral: Corrigir, Desfazer e Refazer; o texto do editor confere a cada passo', { skip: faltam(AGU + EDITAL + '.html', DESPACHO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirComCorpo(EDITAL)
  await esperarAviso(pagina, 'conferir-cargo')
  exigirCiclo(await cicloDeCorrigir(pagina, 'conferir-cargo'), await avisos(pagina))
  await pagina.close()
})

test('Tx14 – caixas escondidas: Tirar o texto, Desfazer e Refazer; o texto do editor confere a cada passo', { skip: faltam(AGU + TR + '.html', DESPACHO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirComCorpo(TR)
  await esperarAviso(pagina, 'numeracao-caixas')
  exigirCiclo(await cicloDeCorrigir(pagina, 'numeracao-caixas'), await avisos(pagina))
  await pagina.close()
})

test('Tx15 – capa de processo: Corrigir, Desfazer e Refazer; o texto do editor confere a cada passo', { skip: faltam(CAPA, PASTA_EDITOR) }, async () => {
  await guardarProcesso({ autuacao: '12/08/2026', tipo: 'Gestão de Contrato: Processo de Pagamento', interessados: INTERESSADOS })
  const pagina = await abrirEditor(r, CAPA, { unidade: 'DGP/REI/IFTO' })
  await esperarAviso(pagina, 'conferir-capa')
  exigirCiclo(await cicloDeCorrigir(pagina, 'conferir-capa'), await avisos(pagina))
  await pagina.close()
})
