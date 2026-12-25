// v0.65.0 (spec folha-encaminhamento-material, etapa 4): na janela da Folha, a nota que ficou fora de uma Folha (S1) e o
// SICAF vencido (S11). Cópias do processo salvo, com PDFs inventados escritos só durante o teste.
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
const { SALVOS, abrirNavegador, abrirSei, copiarProcesso, faltam, comConsola, esperar, textoSalvo, responderAcao } = require('./ajudantes.js')
const { esperarBotao, clicarNaBarra, janelasDosSites, esperarJanelaComTexto, clicarNaJanelaComTexto } = require('./ajudantes-janelas.js')
const pdfTexto = require('../../comum/pdf-texto.js')

const PROCESSO = 'paginas-sei/processo-folha-pendente.html'
const ARVORE = 'paginas-sei/processo-folha-pendente_files/controlador_uX7h.html'
const FOLHA_281 = 'paginas-sei/3400095.html'
const ARQUIVOS = { 'Nota Fiscal 000.037.203 Qualividros': 'notas-fiscais/NOTA_1.pdf', 'Ateste Fatura Materiais 3400679': 'paginas-sei/ateste-materiais.html' }
const SEM = faltam(PROCESSO, ARVORE, FOLHA_281, ...Object.values(ARQUIVOS))
const TITULO = /^Folha de Encaminhamento$/
const COM_FOLHA = [/Empenho \(-\) n.2026NE85 N F DA SILVA LAMAR COMERCIO \(3402717\)/g, 'Folha de Encaminhamento 41 (3402717)']

// PDF de texto escrito só durante o teste; devolve { rel, apagar }.
function pdfDoTeste (nome, linhas) {
  const rel = `paginas-sei/folha-pendencias-${process.pid}-${nome}.pdf`
  fs.writeFileSync(path.join(SALVOS, rel), Buffer.from(pdfTexto.gerarPdf(linhas.map(texto => ({ estilo: 'texto', texto })))))
  return { rel, apagar: () => fs.rmSync(path.join(SALVOS, rel), { force: true }) }
}
const sicafVencido = () => pdfDoTeste('sicaf', ['SICAF', 'CNPJ: 11.222.333/0001-81', 'Razão Social: QUALIVIDROS LTDA',
  'Documento(s) assinalado(s) com "*" está(ão) com prazo(s) vencido(s).', 'FGTS Validade: 14/07/2026 (*)', 'Receita Municipal (Isento)', 'Emitido em: 23/12/2026 21:52'])

const janela = async (pag, titulo = TITULO) => (await janelasDosSites(pag)).find(j => titulo.test(j.titulo))
const esperarTexto = async (r, pag, padrao) => {
  const achada = (await esperarJanelaComTexto(pag, padrao, 40000, janelasDosSites)).janela
  assert.ok(achada, comConsola(r, 'não apareceu ' + padrao + ': ' + JSON.stringify(await janelasDosSites(pag))))
  return achada
}
async function pedirFolha (r, rel, arquivos) {
  const pag = await abrirSei(r, rel, { arquivos: { ...ARQUIVOS, ...arquivos } })
  await esperarBotao(pag, TITULO)
  await clicarNaBarra(pag, TITULO)
  return pag
}
const marcadas = pag => pag.evaluate(() => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('li input[type=checkbox]')].map(c => c.checked))
const semEscrita = r => assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [], 'criou algo no SEI')

test('T890 – Folha: nota que nenhuma Folha levou aparece desmarcada com "ficou fora da Folha 41"; "Procurar notas mais antigas" abre as pastas fechadas', { skip: SEM, timeout: 240000 }, async () => {
  const copia = copiarProcesso(PROCESSO, 'fora-da-folha', [COM_FOLHA])
  const r = await abrirNavegador()
  try {
    // As pastas I e II, fechadas no processo salvo: uma nota antiga (cópia do nó da nota) em cada pedido de pasta.
    const nos = textoSalvo(ARVORE).split('\n').filter(linha => /^\s*Nos\[19\](\.src)?\s*=/.test(linha))
    await responderAcao(r, 'procedimento_paginar', pedido => {
      const pasta = /hdnPastaAtual=(PASTA\d+)/.exec(pedido.postData() || '')[1]
      const id = pasta === 'PASTA1' ? '3000111' : '3000222'
      const numero = pasta === 'PASTA1' ? '111' : '222'
      return nos.map(linha => linha.replace(/Nos\[19\]/g, 'Nos[1]').replace(/3679492/g, id).replace(/3400675/g, id).replace(/PASTA3/g, pasta).replace(/000\.037\.203/g, numero)).join('\n') + '\n'
    })
    const pag = await pedirFolha(r, copia.rel, { 'Folha de Encaminhamento 41': FOLHA_281 })
    const primeira = await esperarTexto(r, pag, /ficou fora da Folha 41/)
    assert.match(primeira.texto, /Nota [\d.]+: ficou fora da Folha 41\./)
    assert.deepEqual(await marcadas(pag), [false], 'a nota que ficou fora começa desmarcada')
    assert.doesNotMatch(primeira.texto, /SEI 3000111/, 'sem o clique não abre pasta')
    assert.equal(r.pedidos.filter(p => p.acao === 'procedimento_paginar').length, 0)
    await clicarNaJanelaComTexto(pag, 'Procurar notas mais antigas', janelasDosSites)
    const depois = await esperarTexto(r, pag, /SEI 3000111/)
    assert.match(depois.texto, /SEI 3000222/)
    assert.equal(depois.texto.match(/ficou fora da Folha 41/g).length, 3, depois.texto)
    assert.deepEqual(await marcadas(pag), [false, false, false])
    assert.ok(!depois.botoes.includes('Procurar notas mais antigas'))
    semEscrita(r)
  } finally { await r.fechar(); copia.apagar() }
})

test('T891 – Folha: SICAF vencido sem e-mail desmarca a nota, mostra "Avisar a empresa" (a janela da Folha volta ao fechar) e "Conferir novamente"', { skip: SEM, timeout: 240000 }, async () => {
  const sicaf = sicafVencido()
  const r = await abrirNavegador()
  try {
    const pag = await pedirFolha(r, PROCESSO, { 'Sicaf QUALIVIDROS': sicaf.rel })
    const folha = await esperarTexto(r, pag, /com certidão vencida/)
    assert.match(folha.texto, /SICAF de 23\/12\/2026 com certidão vencida, sem e-mail à empresa no processo\./)
    assert.deepEqual(await marcadas(pag), [false])
    await clicarNaJanelaComTexto(pag, 'Avisar a empresa', janelasDosSites)
    await esperarTexto(r, pag, /Pular o SICAF|Abrir tela de e-mail|Lendo os documentos|Consultando o SICAF/)
    await esperar(pag, async () => Boolean(await janela(pag, /^Avisar a empresa$/)), 40)
    await pag.keyboard.press('Escape')
    await esperar(pag, async () => !(await janela(pag, /^Avisar a empresa$/)) && Boolean(await janela(pag)), 60)
    assert.ok(await janela(pag), comConsola(r, 'a janela da Folha não voltou'))
    await clicarNaJanelaComTexto(pag, 'Conferir novamente', janelasDosSites)
    await esperarTexto(r, pag, /com certidão vencida/)
    semEscrita(r)
  } finally { await r.fechar(); sicaf.apagar() }
})

test('T892 – Folha: com o e-mail sobre as certidões vencidas no processo (PDF), não há aviso do SICAF nem motivo do Sicaf para desmarcar', { skip: SEM, timeout: 240000 }, async () => {
  const sicaf = sicafVencido()
  const email = pdfDoTeste('email', ['Assunto: Certidão vencida no SICAF', 'Data de Envio: 24/12/2026', 'CNPJ 11.222.333/0001-81'])
  const copia = copiarProcesso(PROCESSO, 'com-email', [[/Empenho \(-\) n.2026NE86 N F DA SILVA LAMAR COMERCIO \(3402719\)/g, 'Comprovante e-mail enviado (3402719)']])
  const r = await abrirNavegador()
  try {
    const pag = await pedirFolha(r, copia.rel, { 'Sicaf QUALIVIDROS': sicaf.rel, 'Comprovante e-mail enviado': email.rel })
    await esperarTexto(r, pag, /Sicaf 3412490/)
    await esperar(pag, async () => r.consola.some(l => /e-mail sobre as certidões vencidas/.test(l)), 100)
    const folha = await janela(pag)
    assert.doesNotMatch(folha.texto, /com certidão vencida/, comConsola(r, folha.texto))
    // A nota é de 26/11/2026 e não tem ateste: os motivos para vir desmarcada são esses, nunca o Sicaf.
    assert.deepEqual([...folha.vermelhos].sort(), ['Nota 37203: não encontrei o ateste.', 'Nota 37203: passou do dia 25 do mês de emissão.'], folha.texto)
    semEscrita(r)
  } finally { await r.fechar(); copia.apagar(); sicaf.apagar(); email.apagar() }
})
