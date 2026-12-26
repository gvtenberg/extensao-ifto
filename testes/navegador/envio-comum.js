// v0.62.0 (spec enviar-empenhos-fornecedores): os processos salvos para os testes de "Enviar empenhos": a unidade do
// almoxarifado na página, os PDFs e páginas de cada documento e, no de atas, a resposta da pasta I. v0.65.2: o processo
// vem como opção (ATAS, o padrão, ou DISPENSA).
const fs = require('fs')
const path = require('path')
const sei = require('../../comum/sei.js')
const { extrairEmails } = require('../../comum/ajudas.js')
const { abrirNavegador, abrirSei, copiarProcesso, configurar, lerSalvo, reescrever, responderAcao, respostaHtml, SALVOS } = require('./ajudantes.js')
const { esperarBotao, clicarNaBarra } = require('./ajudantes-janelas.js')
const { gravarCopia } = require('./copias.js')

const PROCESSO = 'paginas-sei/SEI - 23236.025580_2026-27.html'
const ARVORE = 'paginas-sei/SEI - 23236.025580_2026-27_files/controlador_VHvd.html'
const PASTA_I = 'paginas-sei/SEI - 23236.025580_2026-27_files/controlador_data/controlador_002_VHvd.html'
const DOCUMENTOS = 'paginas-sei/SEI_23236.025580_2026_27'
const ARQUIVOS = [PROCESSO, ARVORE, PASTA_I, DOCUMENTOS]
const UNIDADE = 'SAL/CMM/GISE/DAP/PAL/REI/IFTO'
// pastas: { número: arquivo com a resposta da pasta fechada }.
const ATAS = { processo: PROCESSO, arvore: ARVORE, documentos: DOCUMENTOS, pastas: { 1: PASTA_I }, arquivos: ARQUIVOS }
// v0.65.2 (etapa 10): 23236.025670/2025-37, dispensa, um empenho, todas as pastas abertas.
const DISPENSA = {
  processo: 'paginas-sei/SEI - 23236.025670_2025-37.html',
  arvore: 'paginas-sei/SEI - 23236.025670_2025-37_files/controlador_F7qZ.html',
  documentos: 'paginas-sei/SEI_23236.025670_2025_37',
  pastas: {}
}
DISPENSA.arquivos = [DISPENSA.processo, DISPENSA.arvore, DISPENSA.documentos]
const LOGIN = '<!DOCTYPE html><html><body><form action="login.php"><input type="password" id="pwdSenha"></form></body></html>'

const arquivoDoNumero = (numero, documentos = DOCUMENTOS) => fs.readdirSync(path.join(SALVOS, documentos)).find(nome => nome.includes(`-${numero}_`))
// O e-mail do fornecedor da dispensa, lido da Solicitação de nota de empenho salva (nunca escrito aqui: o repositório é
// público). '' sem ferramentas-de-teste/ (os testes são pulados).
function emailDoFornecedor () {
  const pasta = path.join(SALVOS, DISPENSA.documentos)
  const nome = fs.existsSync(pasta) && arquivoDoNumero('3354387', DISPENSA.documentos)
  return nome ? extrairEmails(texto(`${DISPENSA.documentos}/${nome}`)).find(email => !/@ifto\.edu\.br$/i.test(email)) || '' : ''
}
// { id do anexo ou do documento: arquivo do documento } dos nós de uma árvore.
function arquivosDaArvore (texto, documentos) {
  const mapa = new Map()
  for (const doc of sei.lerArvore(texto.replace(/\r/g, '') + '\n').documentos) {
    const numero = (/\(?(\d{6,})\)?\s*$/.exec(doc.rotulo) || [])[1]
    const id = (/id_anexo=(\d+)/.exec(doc.link) || /id_documento=(\d+)/.exec(doc.link) || [])[1]
    const arquivo = numero && arquivoDoNumero(numero, documentos)
    if (id && arquivo) mapa.set(id, `${documentos}/${arquivo}`)
  }
  return mapa
}
const texto = rel => { const bytes = fs.readFileSync(path.join(SALVOS, rel)); const utf8 = bytes.toString('utf8'); return utf8.includes('�') ? bytes.toString('latin1') : utf8 }
const pastaDoPedido = pedido => Number((/hdnPastaAtual=PASTA(\d+)/.exec(pedido.postData() || '') || [])[1] || 0)

// Um nó de documento para pôr numa árvore de teste; e um e-mail enviado, com a página dele.
let proximoNo = 1000
const no = (pasta, id, rotulo) => {
  const n = proximoNo++
  return `Nos[${n}] = new infraArvoreNo("DOCUMENTO","${id}","PASTA${pasta}","controlador.php?acao=arvore_visualizar&id_documento=${id}",null,"${rotulo}","${rotulo}","svg/documento_pdf.svg",null,null,false,true,null,null,null);\nNos[${n}].src = 'controlador.php?acao=documento_download_anexo&id_anexo=${id}';\n`
}
const paginaDoEmail = (para, anexos, data, assunto = 'Nota de Empenho') => `<!DOCTYPE html><html><body><p>De:</p><p>IFTO</p><p>Para:</p><p>${para}</p><p>Assunto:</p><p>${assunto}</p><p>Data de Envio :</p><p>${data} 10:00:00</p><p>Mensagem:</p><p>Segue.</p><p>Anexos:</p>${anexos.map((nome, i) => `<p><a href="controlador.php?acao=documento_download_anexo&id_anexo=88000${i}">${nome}</a></p>`).join('')}</body></html>`
const noDeEmail = (pasta, id, rotulo) => no(pasta, id, rotulo).replace('documento_pdf.svg', 'documento_email.svg')
  .replace(/controlador\.php\?acao=documento_download_anexo&id_anexo=(\d+)/, 'controlador.php?acao=documento_visualizar&id_documento=$1')

// A tela de e-mail salva, como a do documento pedido: o SEI já traz o próprio documento anexado. semAnexar: sem a
// lista de anexos.
const EMAIL = 'paginas-sei/email-processo-com-sicaf-anexado.html'
async function servirTelaDoEmail (r, { semAnexar = false } = {}) {
  const idDe = pedido => new URL(pedido.url()).searchParams.get('id_documento')
  await responderAcao(r, 'arvore_visualizar', pedido => `<html><script>var linkDocumentoEnviarEmail = 'controlador.php?acao=documento_enviar_email&id_documento=${idDe(pedido)}';</script></html>`)
  await responderAcao(r, 'documento_enviar_email', pedido => {
    const id = idDe(pedido)
    const tela = reescrever(lerSalvo(EMAIL), EMAIL, new Set()).replace(/3678805±3400023 - Sicaf A A ROCHA LTDA/, `${id}±Empenho`).replace(/3678805/g, id)
    return semAnexar ? tela.replace(/id="selDocumentos"/, 'id="outraLista"') : tela
  })
}

// Abre o processo numa cópia própria. opcoes: unidade, trocas (na árvore), pastas ({ número: resposta da pasta, ou
// função do pedido }), arquivos ({ id: arquivo } que valem no lugar dos salvos), configuracoes.
async function abrirProcesso ({ processo = ATAS, unidade = UNIDADE, trocas = [], pastas = null, arquivos = {}, configuracoes = null, prefixo = 'envio' } = {}) {
  const r = await abrirNavegador()
  const copia = copiarProcesso(processo.processo, `${prefixo}-${process.pid}-${Date.now()}`, [[/$/, '\n<!-- teste -->'], ...trocas])
  const principal = path.join(SALVOS, copia.rel)
  gravarCopia(copia.rel, fs.readFileSync(principal, 'latin1').replace(/CGOC\/GAC\/DAP\/PAL\/REI\/IFTO(?=<\/a>)/g, unidade), 'latin1')
  if (configuracoes) await configurar(r, configuracoes)
  const respostas = pastas || Object.fromEntries(Object.entries(processo.pastas).map(([numero, arquivo]) => [numero, () => lerSalvo(arquivo)]))
  await r.contexto.route(url => new URL(url).searchParams.get('acao') === 'procedimento_paginar', async rota => {
    const pedido = rota.request()
    r.pedidos.push({ metodo: pedido.method(), acao: 'procedimento_paginar', url: pedido.url(), dados: pedido.postData() })
    const resposta = respostas[pastaDoPedido(pedido)]
    const corpo = typeof resposta === 'function' ? await resposta(pedido) : resposta
    await rota.fulfill(respostaHtml(corpo || '<!DOCTYPE html><html><body></body></html>'))
  })
  const pagina = await abrirSei(r, copia.rel)
  const salvos = [processo.arvore, ...Object.values(processo.pastas)].flatMap(rel => [...arquivosDaArvore(texto(rel), processo.documentos)])
  for (const [id, arquivo] of [...salvos, ...Object.entries(arquivos)]) r.arquivos.set(id, arquivo)
  const fechar = r.fechar
  r.fechar = async () => { await fechar(); copia.apagar() }
  return { r, pagina }
}

// Clica em "Enviar empenhos" e espera a leitura terminar (o botão "Fechar" volta).
async function abrirJanela (r, pagina) {
  const { achado, lista } = await esperarBotao(pagina, /^Enviar empenhos$/)
  if (!achado) throw new Error('sem o botão "Enviar empenhos": ' + JSON.stringify(lista) + ' Console: ' + r.consola.join(' | '))
  await clicarNaBarra(pagina, /^Enviar empenhos$/)
}
// Texto visível da janela da extensão e os botões.
const lerEnvio = pagina => pagina.evaluate(() => {
  const h = [...document.querySelectorAll('[data-extensao-ifto="janela"][data-titulo="Enviar empenhos"]')].pop()
  if (!h) return null
  const raiz = h.shadowRoot
  return {
    texto: raiz.querySelector('.corpo').innerText,
    // Campos pela chave (data-chave): marcado, ou o que está digitado.
    campos: Object.fromEntries([...raiz.querySelectorAll('[data-chave]')].map(c => [c.dataset.chave, c.type === 'checkbox' ? c.checked : c.value])),
    botoes: [...raiz.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim())
  }
})
async function esperarEnvio (r, pagina, quer = j => j.botoes.includes('Fechar'), vezes = 200) {
  let j = null
  for (let i = 0; i < vezes; i++) {
    j = await lerEnvio(pagina)
    if (j && quer(j)) return j
    await pagina.waitForTimeout(150)
  }
  throw new Error('a janela não chegou ao esperado: ' + JSON.stringify(j) + ' Console: ' + r.consola.join(' | '))
}
const clicarNoEnvio = (pagina, nome) => pagina.evaluate(nome => {
  const h = [...document.querySelectorAll('[data-extensao-ifto="janela"][data-titulo="Enviar empenhos"]')].pop()
  const botao = [...h.shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim().startsWith(nome))
  botao.click()
}, nome)

// Muda uma caixa ou um campo da janela pela chave, como a pessoa.
const mudarNoEnvio = (pagina, chave, valor) => pagina.evaluate(([chave, valor]) => {
  const h = [...document.querySelectorAll('[data-extensao-ifto="janela"][data-titulo="Enviar empenhos"]')].pop()
  const campo = [...h.shadowRoot.querySelectorAll('[data-chave]')].find(c => c.dataset.chave === chave)
  if (campo.type === 'checkbox') {
    if (campo.checked !== valor) campo.click()
  } else {
    campo.value = valor
    campo.dispatchEvent(new Event('input', { bubbles: true }))
    campo.dispatchEvent(new Event('change', { bubbles: true }))
  }
}, [chave, valor])

// A releitura da árvore, pelo endereço do quadro dela (no processo de dispensa, sem o nome do arquivo salvo).
// r.novos: nós que aparecem na árvore depois de enviado.
async function servirReleitura (r, processo) {
  r.novos = ''
  await r.contexto.route(url => url.searchParams.get('acao') === 'procedimento_visualizar', rota => {
    const arvore = texto(processo.arvore).replace('NosAcoes[1]', () => `${r.novos}\nNosAcoes[1]`)
    return rota.fulfill({ status: 200, contentType: 'text/html; charset=iso-8859-1', body: Buffer.from(reescrever(arvore, processo.arvore, new Set()), 'latin1') })
  })
}

// A tela de e-mail do SEI que um botão da janela abre, e o que veio nela.
const abrirTela = async (r, pagina, empresa) => {
  const [tela] = await Promise.all([r.contexto.waitForEvent('page'), clicarNoEnvio(pagina, empresa)])
  await tela.waitForLoadState('load')
  return tela
}
const campos = tela => tela.evaluate(() => ({
  assunto: document.getElementById('txtAssunto').value,
  corpo: document.getElementById('txaMensagem').value,
  para: [...document.querySelectorAll('#s2id_hdnDestinatario li.select2-search-choice > div')].map(d => d.textContent.trim()),
  anexos: document.getElementById('hdnDocumentos').value.split('¥'),
  faltam: [...document.querySelectorAll('[data-extensao-ifto="enviar-email-sem-anexo"]')].map(a => a.textContent),
  semSicaf: !!document.querySelector('[data-extensao-ifto="enviar-email-sem-sicaf"]')
}))
const prontoParaAbrir = (r, pagina, padrao) => esperarEnvio(r, pagina, j => j.botoes.some(b => padrao.test(b)) && !/Aguarde/.test(j.texto))

// Fixa o "hoje" só dentro da extensão (o relógio continua andando, para as esperas). data: "dd/mm/aaaa".
async function fixarHoje (pagina, data) {
  const [dia, mes, ano] = data.split('/').map(Number)
  const sessao = await pagina.context().newCDPSession(pagina)
  const mundos = []
  sessao.on('Runtime.executionContextCreated', ({ context }) => mundos.push(context))
  await sessao.send('Runtime.enable')
  const daExtensao = mundos.filter(mundo => mundo.auxData?.type === 'isolated' && /IFTO/i.test(mundo.name))
  if (!daExtensao.length) throw new Error('não achei o mundo da extensão para fixar o dia: ' + mundos.map(mundo => mundo.name).join(', '))
  const expression = `(() => { const Real = Date; const salto = new Real(${ano}, ${mes - 1}, ${dia}, 12).getTime() - Real.now()
    globalThis.Date = class extends Real { constructor (...a) { super(...(a.length ? a : [Real.now() + salto])) } static now () { return Real.now() + salto } } })()`
  for (const mundo of daExtensao) await sessao.send('Runtime.evaluate', { expression, contextId: mundo.id })
}

module.exports = { emailDoFornecedor, servirReleitura, abrirTela, campos, prontoParaAbrir, fixarHoje, no, noDeEmail, paginaDoEmail, EMAIL, servirTelaDoEmail, ATAS, DISPENSA, mudarNoEnvio, PROCESSO, ARVORE, PASTA_I, DOCUMENTOS, ARQUIVOS, UNIDADE, LOGIN, abrirProcesso, abrirJanela, lerEnvio, esperarEnvio, clicarNoEnvio, arquivoDoNumero, texto }
