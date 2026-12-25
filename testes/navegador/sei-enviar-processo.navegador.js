// Spec enviar-financeiro: "Enviar processo" — configurações, botão na barra e tela do SEI preenchida, com o SEI
// de mentira (nada vai ao SEI e "Enviar" nunca é clicado).
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, abrirSei, configurar, copiarProcesso, botoesDaBarra, faltam, SALVOS, ate, responderAcao, comConsola, lerSalvo } = require('./ajudantes.js')
const { esperarBotao, clicarNaBarra, janelasDosSites, esperarJanelaComTexto, clicarNaJanelaComTexto } = require('./ajudantes-janelas.js')

const PROCESSO = 'paginas-sei/enviar-processo-sei.html'
const PESQUISA = 'paginas-sei/SEI - Pesquisa.html'
const PRONTO = 'Enviar para o financeiro'

const guardadas = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('configuracoes')).configuracoes.envios)
async function abrirEnvios (r) {
  const pagina = await r.contexto.newPage()
  pagina.on('dialog', dialogo => dialogo.accept())
  await pagina.goto(`chrome-extension://${r.extensaoId}/configuracoes/index.html#enviar-processo`)
  await pagina.locator('#listaEnvios .envio').first().waitFor({ timeout: 8000 })
  return pagina
}

test('T780 – Configurações: incluir, mudar e remover um envio, com o aviso do que falta', async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirEnvios(r)
    const blocos = pagina.locator('#listaEnvios .envio')
    assert.equal(await blocos.count(), 1)
    assert.equal(await blocos.first().locator('[data-campo="nome"]').inputValue(), PRONTO)
    assert.equal(await blocos.first().locator('[data-tipo]:checked').count(), 2, 'os dois tipos prontos vêm marcados, mesmo sem a lista do SEI')
    await pagina.locator('#novoEnvio').click()
    const novo = blocos.nth(1)
    await novo.locator('[data-campo="nome"]').fill('Enviar para a direção')
    await novo.locator('[data-campo="nome"]').press('Tab')
    assert.ok(await ate(async () => (await guardadas(r)).length === 2), 'não gravou o envio novo')
    assert.match(await novo.locator('.falta').innerText(), /o setor, o tipo de processo, a unidade de destino/)
    await novo.locator('[data-campo="setor"]').fill(' CGOC/GAC/DAP/PAL/REI/IFTO ')
    await novo.locator('[data-campo="destino"]').fill('PAL/REI/IFTO')
    await novo.locator('[data-campo="soComFolha"]').check()
    assert.ok(await ate(async () => (await guardadas(r))[1].soComFolha === true), 'caixa não gravada')
    const [pronto, segundo] = await guardadas(r)
    assert.deepEqual([segundo.setor, segundo.destino, segundo.tipos], ['CGOC/GAC/DAP/PAL/REI/IFTO', 'PAL/REI/IFTO', []])
    assert.notEqual(segundo.id, pronto.id)
    // As caixas do envio não viram configurações soltas.
    const soltas = await r.fundo.evaluate(async () => Object.keys((await chrome.storage.local.get('configuracoes')).configuracoes))
    assert.ok(!soltas.includes('') && !soltas.includes('undefined') && !soltas.includes('soComFolha'), soltas.join(' '))
    // Desmarcar um tipo grava; remover o envio pronto fica removido ao abrir de novo.
    await blocos.first().locator('[data-tipo="Finanças: Execução Financeira"]').uncheck()
    assert.ok(await ate(async () => (await guardadas(r))[0].tipos.length === 1), 'tipo não desmarcado')
    await blocos.first().locator('[data-acao="remover"]').click()
    assert.ok(await ate(async () => (await guardadas(r)).length === 1), 'não removeu')
    await pagina.reload()
    await pagina.locator('#listaEnvios .envio').first().waitFor()
    assert.equal(await blocos.count(), 1)
    assert.equal(await blocos.first().locator('[data-campo="nome"]').inputValue(), 'Enviar para a direção')
  } finally { await r.fechar() }
})

test('T781 – Configurações: "Buscar os tipos no SEI" lê a lista pela aba do SEI; sem aba ou sem sessão, avisa', { skip: faltam(PROCESSO, PESQUISA) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirEnvios(r)
    const situacao = pagina.locator('#situacaoDosTipos')
    await pagina.locator('#buscarTipos').click()
    assert.ok(await ate(async () => /Abra o SEI em outra aba/.test(await situacao.innerText()), 8000), comConsola(r, await situacao.innerText()))
    let resposta = () => '<!DOCTYPE html><html><body><form id="frmLogin"></form></body></html>'
    await responderAcao(r, 'protocolo_pesquisar', () => resposta())
    await abrirSei(r, PROCESSO)
    await pagina.waitForTimeout(1500)
    await pagina.locator('#buscarTipos').click()
    assert.ok(await ate(async () => /Não consegui ler os tipos/.test(await situacao.innerText()), 10000), comConsola(r, await situacao.innerText()))
    resposta = () => lerSalvo(PESQUISA)
    await pagina.locator('#buscarTipos').click()
    assert.ok(await ate(async () => /429 tipos/.test(await situacao.innerText()), 10000), comConsola(r, await situacao.innerText()))
    const bloco = pagina.locator('#listaEnvios .envio').first()
    assert.equal(await bloco.locator('[data-tipo]').count(), 429)
    const primeiros = await bloco.locator('[data-tipo]').evaluateAll(caixas => caixas.slice(0, 3).map(c => c.checked))
    assert.deepEqual(primeiros, [true, true, false], 'marcados primeiro')
    await bloco.locator('[data-busca]').fill('execucao financeira')
    assert.equal(await bloco.locator('.tipos label:visible').count(), 1)
    // Tipo marcado que não está na lista do SEI continua marcado e à vista.
    await r.fundo.evaluate(async () => chrome.storage.local.set({ tiposDeProcesso: { tipos: ['Outro tipo'], em: new Date().toISOString() } }))
    await bloco.locator('[data-busca]').fill('')
    assert.ok(await ate(async () => (await bloco.locator('[data-tipo]').count()) === 3))
    assert.equal(await bloco.locator('[data-tipo]:checked').count(), 2)
  } finally { await r.fechar() }
})

// ---------- Botão na barra e tela "Enviar Processo" preenchida (etapa 3) ----------
const FORM = 'paginas-sei/enviar-processo-sei_files/controlador_data/controlador_utuh.html'
const RESPOSTA_DA_BUSCA = 'paginas-sei/enviar-processo-busca-unidade.xml'
const SEM_TELA = faltam(PROCESSO, FORM, RESPOSTA_DA_BUSCA)
const CEF = '110000228'
const BOTAO = /^Enviar para o financeiro$/
const PRONTO_GRAVADO = { id: 'financeiro', nome: PRONTO, setor: 'CGOC/GAC/DAP/PAL/REI/IFTO', tipos: ['Finanças: Execução Financeira'], destino: 'CEF/DAP/PAL/REI/IFTO', soComFolha: true }

// Árvore montada: os documentos da pasta aberta (a III) no lugar dos salvos. opcoes: feito no SEI, assinado, sem PDF.
let proximoNo = 1000
function no (pasta, id, rotulo, { sei = false, assinado = false, vazio = false } = {}) {
  const n = proximoNo++
  const icone = sei ? 'documento_interno' : vazio ? 'documento_sem_conteudo' : 'documento_pdf'
  const src = sei ? `controlador.php?acao=documento_visualizar&id_documento=${id}` : vazio ? '' : `controlador.php?acao=documento_download_anexo&id_anexo=${id}`
  return `Nos[${n}] = new infraArvoreNo("DOCUMENTO","${id}","PASTA${pasta}","controlador.php?acao=arvore_visualizar&id_documento=${id}",null,"${rotulo}","${rotulo}","svg/${icone}.svg",null,null,false,true,null,null,null);\nNos[${n}].src = '${src}';\n` +
    (assinado ? `NosAcoes[${n}] = new infraArvoreAcao("ASSINATURA","A${id}","${id}","#","ifrVisualizacao","Assinado por:\\nAlguém","svg/assinatura2.svg",true);\n` : '')
}
const FEITO = { sei: true, assinado: true }
const folha = (pasta, id, rotulo = `Folha de Encaminhamento ${id}`, opcoes = FEITO) => no(pasta, id, rotulo, opcoes)
// Um pagamento completo depois de uma Folha anterior: nada falta.
const LIMPO = () => folha(3, '100') + no(3, '101', 'Nota Fiscal 1 Empresa (101)') + no(3, '102', 'Ateste 102', FEITO) +
  no(3, '103', 'Sicaf Empresa (103)') + no(3, '104', 'Consulta Simples Nacional (104)') + folha(3, '105')
const comCopia = (sufixo, documentos = LIMPO(), trocas = []) => copiarProcesso(PROCESSO, `${sufixo}-${process.pid}`, [[/Nos\[6\] = new[\s\S]*?(?=NosAcoes\[0\])/, () => documentos], ...trocas])

// A tela salva veio com a CEF já escolhida: esvazia (ou põe outra) antes.
function tela (lista = '', processo = '3332197') {
  const opcoes = lista.split('¥').filter(Boolean).map(item => item.split('±'))
  return lerSalvo(FORM)
    .replace(/<option value="110000228" selected="selected">[^<]*<\/option>/, () => opcoes.map(([id, nome]) => `<option value="${id}">${nome}</option>`).join(''))
    .replace(/(id="hdnUnidades"[^>]*value=")[^"]*/, (tudo, antes) => antes + Buffer.from(lista, 'latin1').toString('latin1'))
    .replace(/(id="hdnIdProtocolos"[^>]*value=")[^"]*/, '$1' + processo)
}
// SEI de mentira: a tela "Enviar Processo" e a busca de unidade. r.buscas guarda o corpo de cada busca.
async function seiFalsoDeEnvio (r, { pagina = () => tela(), busca = () => fs.readFileSync(path.join(SALVOS, RESPOSTA_DA_BUSCA)), arvore } = {}) {
  r.buscas = []
  // A árvore lida de novo (não é abertura de quadro): o arquivo da árvore da cópia.
  if (arvore) {
    await r.contexto.route(url => new URL(url).searchParams.get('acao') === 'procedimento_visualizar', async rota => {
      if (rota.request().isNavigationRequest()) return rota.fallback()
      await rota.fulfill({ status: 200, contentType: 'text/html; charset=iso-8859-1', body: fs.readFileSync(path.join(SALVOS, arvore.replace(/\.html$/, '_files'), 'controlador_utuh.html')) })
    })
  }
  await responderAcao(r, 'procedimento_enviar', () => pagina())
  await r.contexto.route(url => new URL(url).searchParams.get('acao_ajax') === 'unidade_auto_completar_envio_processo', async rota => {
    r.buscas.push(rota.request().postData())
    await rota.fulfill({ status: 200, contentType: 'text/xml; charset=ISO-8859-1', body: busca() })
  })
}
const quadroDaTela = pagina => pagina.frames().find(q => /acao=procedimento_enviar&/.test(q.url()))
const listaDaTela = pagina => quadroDaTela(pagina).evaluate(() => ({
  opcoes: [...document.querySelectorAll('#selUnidades option')].map(o => o.value),
  escondido: document.getElementById('hdnUnidades').value,
  caixas: ['chkSinManterAberto', 'chkSinRemoverAnotacoes', 'chkSinEnviarEmailNotificacao'].map(id => (document.getElementById(id) || {}).checked),
  texto: document.getElementById('txtUnidade').value
}))
const chegou = (r, pagina) => ate(async () => quadroDaTela(pagina) && (await listaDaTela(pagina).catch(() => null))?.opcoes.includes(CEF), 15000)
const nadaEnviado = r => assert.ok(!r.pedidos.some(p => p.acao === 'procedimento_enviar' && p.metodo === 'POST'), 'a tela foi enviada')
const textoDasJanelas = async pagina => (await janelasDosSites(pagina)).map(j => j.texto).join(' | ')

test('T782 – "Enviar para o financeiro": abre a tela do SEI com a CEF escolhida e não clica em Enviar', { skip: SEM_TELA }, async () => {
  const r = await abrirNavegador()
  const copia = comCopia('t782')
  try {
    await seiFalsoDeEnvio(r, { arvore: copia.rel })
    const pagina = await abrirSei(r, copia.rel)
    assert.ok((await esperarBotao(pagina, BOTAO)).achado, comConsola(r, 'sem o botão'))
    await clicarNaBarra(pagina, BOTAO)
    assert.ok(await chegou(r, pagina), comConsola(r, 'a CEF não veio escolhida'))
    const lista = await listaDaTela(pagina)
    assert.deepEqual(lista.opcoes, [CEF])
    assert.match(lista.escondido, /^110000228±CEF\/DAP\/PAL\/REI\/IFTO - Coordenação de Execução Financeira/)
    assert.deepEqual(lista.caixas, [false, false, false], 'mexeu em outro campo')
    assert.deepEqual(r.buscas, ['palavras_pesquisa=CEF%2FDAP%2FPAL%2FREI%2FIFTO&id_orgao=&unidade_atual=0'])
    await pagina.waitForTimeout(1000)
    nadaEnviado(r)
    assert.equal(await textoDasJanelas(pagina), '', 'sobrou janela')
  } finally { copia.apagar(); await r.fechar() }
})

test('T783 – "Enviar Processo": unidade já na lista fica como está; outra unidade na lista é mantida', { skip: SEM_TELA }, async () => {
  const r = await abrirNavegador()
  const copia = comCopia('t783')
  let lista = '5±OUTRA/REI/IFTO - Outra'
  try {
    await seiFalsoDeEnvio(r, { pagina: () => tela(lista), arvore: copia.rel })
    const pagina = await abrirSei(r, copia.rel)
    await esperarBotao(pagina, BOTAO)
    await clicarNaBarra(pagina, BOTAO)
    assert.ok(await chegou(r, pagina), comConsola(r, 'a CEF não entrou'))
    assert.deepEqual((await listaDaTela(pagina)).opcoes, ['5', CEF])
    lista = `${CEF}±CEF/DAP/PAL/REI/IFTO - Nome que já estava`
    await clicarNaBarra(pagina, BOTAO)
    assert.ok(await ate(async () => r.buscas.length === 2, 15000), comConsola(r, 'não buscou de novo'))
    await pagina.waitForTimeout(800)
    const agora = await listaDaTela(pagina)
    assert.deepEqual(agora.opcoes, [CEF])
    assert.match(agora.escondido, /Nome que j/)
    nadaEnviado(r)
  } finally { copia.apagar(); await r.fechar() }
})

test('T784 – Sem botão: processo sem Folha, outro setor, outro tipo e processo fechado', { skip: SEM_TELA }, async () => {
  const r = await abrirNavegador()
  const semIncluir = comCopia('t784', LIMPO(), [[/title="Incluir Documento"/g, 'title="Consultar"'], [/acao=documento_escolher_tipo/g, 'acao=nada']])
  const comFolha = comCopia('t784b')
  const semBotao = async (rel, motivo) => {
    const pagina = await abrirSei(r, rel)
    await pagina.waitForTimeout(3000)
    assert.deepEqual((await botoesDaBarra(pagina, { tudo: true })).filter(b => /financeiro/.test(b)), [], motivo)
    await pagina.close()
  }
  try {
    await semBotao(PROCESSO, 'sem Folha')
    await semBotao(semIncluir.rel, 'processo fechado na unidade')
    await configurar(r, { envios: [{ ...PRONTO_GRAVADO, setor: 'CEF/DAP/PAL/REI/IFTO' }] })
    await semBotao(comFolha.rel, 'outro setor')
    await configurar(r, { envios: [{ ...PRONTO_GRAVADO, tipos: ['Pessoal: Férias'] }] })
    await semBotao(comFolha.rel, 'outro tipo')
  } finally { semIncluir.apagar(); comFolha.apagar(); await r.fechar() }
})

test('T785 – Dois envios na barra; mudar o nome e remover valem com o SEI aberto', { skip: SEM_TELA }, async () => {
  const r = await abrirNavegador()
  const segundo = { ...PRONTO_GRAVADO, id: 'b', nome: 'Enviar para a direção', destino: 'PAL/REI/IFTO', soComFolha: false }
  try {
    await configurar(r, { envios: [PRONTO_GRAVADO, segundo] })
    await seiFalsoDeEnvio(r)
    // Sem a caixa da Folha, o segundo aparece no processo sem Folha.
    const pagina = await abrirSei(r, PROCESSO)
    assert.ok((await esperarBotao(pagina, /para a direção/)).achado, comConsola(r, 'sem o 2º botão'))
    assert.deepEqual((await botoesDaBarra(pagina, { tudo: true })).filter(b => /^Enviar (para|ao)/.test(b)), ['Enviar para a direção'])
    await configurar(r, { envios: [{ ...PRONTO_GRAVADO, soComFolha: false }, { ...segundo, nome: 'Enviar ao gabinete' }] })
    assert.ok((await esperarBotao(pagina, /ao gabinete/)).achado, comConsola(r, 'o nome não mudou'))
    assert.ok((await esperarBotao(pagina, BOTAO)).achado, comConsola(r, 'sem o 1º botão'))
    await configurar(r, { envios: [{ ...PRONTO_GRAVADO, soComFolha: false }] })
    assert.ok(await ate(async () => !(await botoesDaBarra(pagina)).some(b => /gabinete|direção/.test(b)), 8000), 'o removido ficou')
    // O clique lê o envio de novo: destino trocado sem recarregar.
    await configurar(r, { envios: [{ ...PRONTO_GRAVADO, soComFolha: false, destino: 'CEF/DAP' }] })
    await pagina.waitForTimeout(500)
    await clicarNaBarra(pagina, BOTAO)
    assert.ok(await ate(async () => r.buscas.length === 1, 15000), comConsola(r, 'sem a busca'))
    assert.match(r.buscas[0], /^palavras_pesquisa=CEF%2FDAP&/)
    assert.ok(await ate(async () => /Não encontrei a unidade CEF\/DAP\. Escolha no SEI\./.test(await textoDasJanelas(pagina)), 8000), comConsola(r, await textoDasJanelas(pagina)))
    assert.deepEqual((await listaDaTela(pagina)).opcoes, [])
    nadaEnviado(r)
  } finally { await r.fechar() }
})

test('T786 – Tela de outro processo, sessão encerrada e processo trocado: nada é preenchido', { skip: SEM_TELA }, async () => {
  const r = await abrirNavegador()
  const copia = comCopia('t786')
  let resposta = () => tela('', '999')
  try {
    await seiFalsoDeEnvio(r, { pagina: () => resposta(), arvore: copia.rel })
    const pagina = await abrirSei(r, copia.rel)
    await esperarBotao(pagina, BOTAO)
    await clicarNaBarra(pagina, BOTAO)
    assert.ok(await ate(async () => /outro processo/.test(await textoDasJanelas(pagina)), 15000), comConsola(r, await textoDasJanelas(pagina)))
    assert.deepEqual((await listaDaTela(pagina)).opcoes, [])
    resposta = () => '<!DOCTYPE html><html><body><form><input type="password" id="pwdSenha"></form></body></html>'
    await clicarNaBarra(pagina, BOTAO, { tudo: true })
    assert.ok(await ate(async () => /não abriu a tela/.test(await textoDasJanelas(pagina)), 15000), comConsola(r, await textoDasJanelas(pagina)))
    assert.equal(r.buscas.length, 0)
    // A árvore troca de processo enquanto a tela carrega: para sem preencher.
    resposta = async () => {
      await pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url())).evaluate(() => { for (const s of document.scripts) s.textContent = s.textContent.replaceAll('"3332197"', '"111"') })
      return tela()
    }
    await clicarNaBarra(pagina, BOTAO, { tudo: true })
    await pagina.waitForTimeout(3000)
    assert.equal(r.buscas.length, 0, 'preencheu com o processo trocado')
    nadaEnviado(r)
  } finally { copia.apagar(); await r.fechar() }
})

// ---------- Janela de leitura e avisos antes da tela (etapa 4) ----------
// Nota depois da última Folha, ateste e Folha sem assinatura, Sicaf sem PDF e nada de Consulta.
const COM_FALTAS = () => folha(3, '200') + no(3, '201', 'Nota Fiscal 1 Empresa (201)') + no(3, '202', 'Ateste 202', { sei: true }) +
  no(3, '203', 'Sicaf Empresa (203)', { vazio: true }) + folha(3, '204', 'Folha de Encaminhamento 204', { sei: true }) + no(3, '205', 'Nota Fiscal 2 Empresa (205)')
const telasAbertas = r => r.pedidos.filter(p => p.acao === 'procedimento_enviar').length
async function clicarNoEnvio (r, rel) {
  const pagina = await abrirSei(r, rel)
  assert.ok((await esperarBotao(pagina, BOTAO)).achado, comConsola(r, 'sem o botão'))
  await clicarNaBarra(pagina, BOTAO)
  return pagina
}
const janelaCom = async (pagina, padrao) => (await esperarJanelaComTexto(pagina, padrao, 15000, janelasDosSites)).janela
const clicarNaJanela = (pagina, texto) => clicarNaJanelaComTexto(pagina, texto, janelasDosSites)

test('T787 – Falta algo no pagamento: a janela lista cada aviso; "Cancelar" e × param; "Enviar mesmo assim" abre a tela', { skip: SEM_TELA }, async () => {
  const r = await abrirNavegador()
  const copia = comCopia('t787', COM_FALTAS())
  try {
    await seiFalsoDeEnvio(r, { arvore: copia.rel })
    const pagina = await clicarNoEnvio(r, copia.rel)
    const j = await janelaCom(pagina, /Sem assinatura/)
    assert.ok(j, comConsola(r, await textoDasJanelas(pagina)))
    for (const parte of [/Nota depois da última Folha de Encaminhamento/, /Nota Fiscal 2 Empresa \(205\)/, /Folha de Encaminhamento 204/, /Ateste 202/, /Sem PDF/, /Sicaf Empresa \(203\)/, /Há nota e não há Sicaf nem Consulta com arquivo/]) assert.match(j.texto, parte)
    assert.deepEqual(j.botoes.filter(b => !/^[–×]$/.test(b)), ['Enviar mesmo assim', 'Cancelar'])
    for (const botao of ['Cancelar', '×']) {
      if (botao === '×') { await clicarNaBarra(pagina, BOTAO); assert.ok(await janelaCom(pagina, /Sem assinatura/)) }
      await clicarNaJanela(pagina, botao)
      assert.ok(await ate(async () => (await textoDasJanelas(pagina)) === '', 5000), 'a janela ficou')
    }
    assert.equal(telasAbertas(r), 0, 'abriu a tela depois de cancelar')
    await clicarNaBarra(pagina, BOTAO)
    assert.ok(await janelaCom(pagina, /Sem assinatura/))
    await clicarNaJanela(pagina, 'Enviar mesmo assim')
    assert.ok(await chegou(r, pagina), comConsola(r, 'a CEF não veio escolhida'))
    assert.equal(await textoDasJanelas(pagina), '')
    nadaEnviado(r)
  } finally { copia.apagar(); await r.fechar() }
})

test('T788 – Envio sem a caixa da Folha: nenhum aviso, a tela abre direto', { skip: SEM_TELA }, async () => {
  const r = await abrirNavegador()
  const copia = comCopia('t788', COM_FALTAS())
  try {
    await configurar(r, { envios: [{ ...PRONTO_GRAVADO, soComFolha: false }] })
    await seiFalsoDeEnvio(r, { arvore: copia.rel })
    const pagina = await clicarNoEnvio(r, copia.rel)
    assert.ok(await chegou(r, pagina), comConsola(r, await textoDasJanelas(pagina)))
    assert.equal(await textoDasJanelas(pagina), '')
    nadaEnviado(r)
  } finally { copia.apagar(); await r.fechar() }
})

// A Folha sozinha na pasta aberta; o resto do bloco na pasta II, que vem do SEI.
const PASTA_II = no(2, '300', 'Folha de Encaminhamento 300', FEITO) + no(2, '301', 'Nota Fiscal 1 Empresa (301)') + no(2, '302', 'Ateste 302', FEITO)
const SO_A_FOLHA = () => folha(3, '303') + no(3, '304', 'Nota Fiscal 9 Depois (304)')

test('T789 – Processo com pastas: lê as pastas de antes até o começo do último bloco', { skip: SEM_TELA }, async () => {
  const r = await abrirNavegador()
  const copia = comCopia('t789', SO_A_FOLHA())
  try {
    await seiFalsoDeEnvio(r, { arvore: copia.rel })
    await responderAcao(r, 'procedimento_paginar', () => PASTA_II)
    const pagina = await clicarNoEnvio(r, copia.rel)
    const j = await janelaCom(pagina, /Há nota/)
    assert.ok(j, comConsola(r, await textoDasJanelas(pagina)))
    assert.match(j.texto, /Há nota e não há Sicaf nem Consulta com arquivo\s*Nota Fiscal 1 Empresa \(301\)/)
    assert.doesNotMatch(j.texto, /Não consegui ler todas as pastas/)
    assert.ok(r.pedidos.filter(p => p.acao === 'procedimento_paginar').every(p => /PASTA2/.test(p.corpo || 'PASTA2')), 'abriu a pasta I sem precisar')
    nadaEnviado(r)
  } finally { copia.apagar(); await r.fechar() }
})

test('T790 – Pasta que não abre: avisa, mostra só o que é certo e deixa seguir', { skip: SEM_TELA }, async () => {
  const r = await abrirNavegador()
  const copia = comCopia('t790', SO_A_FOLHA())
  try {
    await seiFalsoDeEnvio(r, { arvore: copia.rel })
    await responderAcao(r, 'procedimento_paginar', () => '<html></html>')
    const pagina = await clicarNoEnvio(r, copia.rel)
    const j = await janelaCom(pagina, /Não consegui ler todas as pastas do processo\./)
    assert.ok(j, comConsola(r, await textoDasJanelas(pagina)))
    assert.match(j.texto, /Nota Fiscal 9 Depois \(304\)/)
    assert.doesNotMatch(j.texto, /Há nota e não há/)
    await clicarNaJanela(pagina, 'Enviar mesmo assim')
    assert.ok(await chegou(r, pagina), comConsola(r, 'a CEF não veio escolhida'))
    nadaEnviado(r)
  } finally { copia.apagar(); await r.fechar() }
})

test('T791 – "Cancelar" durante a leitura para tudo; um novo clique cancela o anterior', { skip: SEM_TELA }, async () => {
  const r = await abrirNavegador()
  const copia = comCopia('t791', SO_A_FOLHA())
  let demora = 0
  try {
    await seiFalsoDeEnvio(r, { arvore: copia.rel })
    await responderAcao(r, 'procedimento_paginar', async () => { await new Promise(resolve => setTimeout(resolve, demora)); return PASTA_II })
    // O botão já leu a pasta II (sem demora não haveria o que cancelar: a janela lê de novo no SEI).
    const pagina = await abrirSei(r, copia.rel)
    await esperarBotao(pagina, BOTAO)
    demora = 2500
    await clicarNaBarra(pagina, BOTAO)
    assert.ok(await janelaCom(pagina, /Lendo os documentos…/), comConsola(r, await textoDasJanelas(pagina)))
    await clicarNaJanela(pagina, 'Cancelar')
    await pagina.waitForTimeout(3500)
    assert.equal(await textoDasJanelas(pagina), '')
    assert.equal(telasAbertas(r), 0)
    await clicarNaBarra(pagina, BOTAO)
    await janelaCom(pagina, /Lendo os documentos…/)
    await clicarNaBarra(pagina, BOTAO, { tudo: true })
    assert.ok(await janelaCom(pagina, /Há nota/), comConsola(r, await textoDasJanelas(pagina)))
    await pagina.waitForTimeout(1000)
    assert.equal((await janelasDosSites(pagina)).filter(j => j.tipo === 'janela').length, 1, 'duas janelas')
    nadaEnviado(r)
  } finally { copia.apagar(); await r.fechar() }
})
