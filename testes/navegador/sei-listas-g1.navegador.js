// Grupo G (etapa 5, parte 2): busca do SICAF pelas janelas do CNPJ e das notas (filial sem SICAF, SICAF que já está no processo).
// Os sites de fora (SICAF, Simples, TCU) são servidos por este arquivo, como em sites-externos.navegador.js; nada sai do navegador.
/* global chrome */
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')

// O Chromium do teste não dá as permissões opcionais dos sites: a cópia da extensão deste processo já vem com elas.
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
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, textoSalvo, comConsola, seiFalso, SALVOS } = require('./ajudantes.js')
const { janelasAbertas, esperarJanela, clicarNaJanela, esperarBotao, clicarNaBarra, abrirProcesso } = require('./pecas-grupo-c.js')
const pdfTexto = require('../../comum/pdf-texto.js')

const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const SICAF_VAZIO = 'pagina-compras/SICAF - Sistema de Cadastramento Unificado de Fornecedores2.html'
const SICAF_RESULTADO = 'pagina-compras/SICAF - Sistema de Cadastramento Unificado de Fornecedores3.html'
const SIMPLES_FORMULARIO = 'simples-nacional/Simples Nacional_files/consultaoptantes_p1CI.html'
const SIMPLES_RESULTADO = 'simples-nacional/Simples Nacional2_files/ConsultarCnpj_ZwC_.html'

const MATRIZ = '05.929.934/0001-26'
const FILIAL = '05.929.934/0002-07'
const NOME = 'EMPRESA DAS FATURAS LTDA'

const limpar = html => html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/\son[a-z]+=("[^"]*"|'[^']*')/gi, '')
const comScript = (html, js) => html.replace(/<\/body>/i, `<script>${js}</script></body>`)
const pagina = html => ({ status: 200, contentType: 'text/html; charset=utf-8', body: Buffer.from(html, 'utf8') })
const pdf = linhas => Buffer.from(pdfTexto.gerarPdf(linhas.map(texto => ({ estilo: 'texto', texto }))))
// O link "Situação do Fornecedor" aperta o botão escondido "abrirRelatorio" (o que o programa do site faz).
const SCRIPT_SICAF = `document.addEventListener('click', e => {
  const a = e.target.closest('a[id$=":detalharLink"]')
  if (!a) return
  e.preventDefault()
  document.getElementById('form').requestSubmit(document.getElementById('form:componentAbrirRelatorio:abrirRelatorio'))
})`
const SCRIPT_SIMPLES = `document.addEventListener('click', e => {
  if (!e.target.closest('#btnMaisInfo')) return
  e.preventDefault()
  setTimeout(() => { document.getElementById('maisInfoComplementar').innerHTML = '<p>Opções pelo Simples Nacional em Períodos Anteriores: Não Existem</p>' }, 300)
})`

// Serve SICAF e Simples. s.semSicaf: CNPJs (só números) que o SICAF não acha ("filial sem SICAF"). Pedidos em s.pedidos.
async function sitesFalsos (r, s = {}) {
  s.pedidos = []
  s.semSicaf = s.semSicaf || []
  await r.contexto.route(u => /^(www3\.comprasnet\.gov\.br|consopt\.www8\.receita\.fazenda\.gov\.br|certidoes-apf\.apps\.tcu\.gov\.br)$/.test(u.hostname), async rota => {
    const pedido = rota.request()
    const url = new URL(pedido.url())
    const site = url.hostname.startsWith('www3') ? 'sicaf' : url.hostname.startsWith('consopt') ? 'simples' : 'tcu'
    const corpo = pedido.postData() || ''
    s.pedidos.push({ site, metodo: pedido.method(), caminho: url.pathname, corpo })
    if (site === 'sicaf') {
      if (!/consultarSituacaoFornecedor/i.test(url.pathname)) return rota.fulfill(pagina('<html><body>SICAF</body></html>'))
      const decodificado = decodeURIComponent(corpo).replace(/\+/g, ' ')
      if (pedido.method() === 'POST' && /abrirRelatorio/.test(decodificado)) {
        const cnpj = s.cnpjPdf || s.ultimoCnpj || MATRIZ
        return rota.fulfill({ status: 200, contentType: 'application/pdf', body: pdf(['Sistema de Cadastramento Unificado de Fornecedores - SICAF', 'Dados do Fornecedor', `CNPJ: ${cnpj} DUNS®: 1`, `Razão Social: ${s.nome || NOME}`, 'Nome Fantasia:', 'Situação do Fornecedor: Credenciado']) })
      }
      if (pedido.method() === 'POST') {
        const digitado = (decodificado.match(/cnpjPesquisa=([\d./-]+)/) || [])[1] || ''
        const numeros = digitado.replace(/\D/g, '')
        if (s.semSicaf.includes(numeros)) return rota.fulfill(pagina(limpar(textoSalvo(SICAF_VAZIO)).replace(/<\/body>/i, '<div class="ui-messages-error">Nenhum fornecedor encontrado para o CNPJ informado.</div></body>')))
        s.ultimoCnpj = digitado.length === 14 ? digitado : numeros.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
        const html = textoSalvo(SICAF_RESULTADO).replace(/14\.159\.957\/0006-02 - HM COMERCIO IMPORTACAO E EXPORTACAO LTDA\./g, `${s.cnpjPdf || s.ultimoCnpj} - ${s.nome || NOME}`).replace(/14\.159\.957\/0006-02/g, s.cnpjPdf || s.ultimoCnpj)
        return rota.fulfill(pagina(comScript(limpar(html), SCRIPT_SICAF)))
      }
      return rota.fulfill(pagina(limpar(textoSalvo(SICAF_VAZIO))))
    }
    if (site === 'simples') {
      if (url.pathname !== '/consultaoptantes') return rota.fulfill({ status: 404, body: '' })
      if (pedido.method() !== 'POST') return rota.fulfill(pagina(limpar(textoSalvo(SIMPLES_FORMULARIO))))
      const digitado = new URLSearchParams(corpo).get('Cnpj') || ''
      const html = textoSalvo(SIMPLES_RESULTADO).replace(/14\.159\.957\/0001-90/g, s.cnpjPdf || MATRIZ).replace(/HM COMERCIO IMPORTACAO E EXPORTACAO LTDA\./g, s.nome || NOME).replace(/value="\d*" id="hdnCnpj"/, `value="${digitado}" id="hdnCnpj"`)
      return rota.fulfill(pagina(comScript(limpar(html), SCRIPT_SIMPLES)))
    }
    return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ cnpj: '05929934000126', razaoSocial: NOME, certidoes: [{ tipo: 'TCU', situacao: 'NADA_CONSTA' }] }) }).catch(() => {})
  })
  r.contexto.on('page', p => p.on('console', m => { if (/Extens[aã]o IFTO|extensão IFTO/i.test(m.text())) r.consola.push(m.text()) }))
  return s
}

// Marca a caixa da janela da extensão pelo texto (começa com).
const marcarCaixa = (pag, nome) => pag.evaluate(nome => {
  for (const q of [...document.querySelectorAll('[data-extensao-ifto="janela"]')].reverse()) {
    const l = [...q.shadowRoot.querySelectorAll('label.escolha')].find(l => l.textContent.trim().startsWith(nome))
    if (l) { if (!l.querySelector('input').checked) l.querySelector('input').click(); return true }
  }
  return false
}, nome).then(ok => assert.ok(ok, 'caixa não encontrada: ' + nome))

// Menu do botão direito "Incluir documentos deste CNPJ": o fundo leva o CNPJ para a aba do SEI (como em sei-sicaf.navegador.js).
async function menuDoCnpj (r, texto) {
  await r.fundo.evaluate(async texto => {
    const achado = ExtensaoIFTO.sicaf.cnpjDaSelecao(texto)
    const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' })
    // eslint-disable-next-line no-undef
    await levarParaOSei({ tipo: 'sicafCnpj', cnpj: achado ? achado.cnpj : null, valido: Boolean(achado && achado.valido), texto, origem: 'menu', endereco: aba.url, textoDoDocumento: '' }, aba)
  }, texto)
}
const SEM_PAGINAS = faltam(DUAS_FATURAS, SICAF_VAZIO, SICAF_RESULTADO, SIMPLES_FORMULARIO, SIMPLES_RESULTADO)

test('T349 – Filial sem SICAF: o cartão mostra o erro e "Buscar a matriz"; a matriz volta com o PDF e aviso amarelo, sem buscar o resto de novo', { skip: SEM_PAGINAS }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { incluirSicaf: 'sempre', documentosCnpj: 'sicaf,simples', instrumentoCobranca: false, copiaSicaf: false, copiaConsulta: false })
    const s = await sitesFalsos(r, { semSicaf: [FILIAL.replace(/\D/g, '')] })
    const pag = await abrirProcesso(r, DUAS_FATURAS)
    await esperarBotao(pag, /^Incluir SICAF$/)
    await menuDoCnpj(r, FILIAL)
    let { janela, janelas } = await esperarJanela(pag, /CNPJ da empresa/)
    assert.ok(janela, comConsola(r, janelas))
    await clicarNaJanela(pag, 'Incluir')
    ;({ janela, janelas } = await esperarJanela(pag, /Buscar a matriz/, 90000))
    assert.ok(janela, comConsola(r, janelas))
    // Cartão da filial: erro do SICAF e o botão com a matriz (8 primeiros números + 0001).
    assert.match(janela.texto, /05\.929\.934\/0002-07 SICAF: Nenhum fornecedor encontrado/, janela.texto)
    assert.ok(janela.botoes.some(b => b.texto === 'Buscar a matriz ' + MATRIZ), JSON.stringify(janela.botoes))
    assert.match(janela.texto, /Simples Nacional obtido agora/, 'o Simples já estava na janela: ' + janela.texto)
    const simplesAntes = s.pedidos.filter(p => p.site === 'simples' && p.metodo === 'POST').length
    const sicafAntes = s.pedidos.filter(p => p.site === 'sicaf' && p.metodo === 'POST').length
    assert.equal(simplesAntes, 1)
    await clicarNaJanela(pag, 'Buscar a matriz ' + MATRIZ)
    ;({ janela, janelas } = await esperarJanela(pag, /SICAF da matriz 05\.929\.934\/0001-26: a filial não tem SICAF próprio/, 90000))
    assert.ok(janela, comConsola(r, janelas))
    // Mesma janela, com o PDF do SICAF da matriz no lugar do que faltou; sem o botão da matriz.
    assert.ok(!janela.botoes.some(b => /Buscar a matriz/.test(b.texto)), 'o botão da matriz continuou: ' + janela.texto)
    assert.match(janela.texto, /Sicaf EMPRESA DAS FATURAS LTDA \(com o PDF\)/, janela.texto)
    assert.ok(!/sem PDF/.test(janela.texto), 'o Sicaf continuou sem PDF: ' + janela.texto)
    // Aviso amarelo (classe aviso amarelo no shadow DOM).
    const amarelos = await pag.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].flatMap(q => [...q.shadowRoot.querySelectorAll('.aviso.amarelo')].filter(a => !a.hidden).map(a => a.textContent.trim())))
    assert.ok(amarelos.some(a => /SICAF da matriz 05\.929\.934\/0001-26/.test(a)), 'aviso amarelo: ' + JSON.stringify(amarelos))
    // Só o SICAF da matriz foi pesquisado; o Simples não foi buscado de novo.
    assert.equal(s.pedidos.filter(p => p.site === 'simples' && p.metodo === 'POST').length, simplesAntes, 'o Simples foi buscado de novo')
    const pesquisas = s.pedidos.filter(p => p.site === 'sicaf' && p.metodo === 'POST' && !/abrirRelatorio/.test(decodeURIComponent(p.corpo)))
    assert.match(decodeURIComponent(pesquisas.at(-1).corpo), /cnpjPesquisa=(05\.929\.934\/0001-26|05929934000126)/, 'pesquisou a matriz')
    assert.ok(s.pedidos.filter(p => p.site === 'sicaf' && p.metodo === 'POST').length > sicafAntes)
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [], 'gravou no SEI sem confirmação')
  } finally { await r.fechar() }
})

// ---------- Processo de serviço da Telecomunicações Brasília (23236.003685/2025-44): nota 5971 com Sicaf e Consulta, sem Instrumento ----------
const TELECOM = 'paginas-sei/SEI - 23236.003685_2025-44.html'
const NOTA_5971 = 'notas-fiscais/5971_IF_PALMAS_TO.pdf'
const SEM_TELECOM = faltam(TELECOM, NOTA_5971)
// Ateste de serviços da nota 5971 (página mínima, escrita na pasta de teste e apagada no fim).
function atesteDaNota5971 () {
  const copia = 'paginas-sei/ateste-g1-nota-5971.html'
  const html = '<html><head><meta http-equiv="Content-Type" content="text/html; charset=iso-8859-1"></head><body><p>ateste de fatura de serviços</p><p>Atesto, para os devidos fins, que os serviços constantes na nota fiscal em anexo foram executados.</p><p>Contrato: 03/2025</p><p>Empresa: TELECOMUNICACOES BRASILIA LTDA</p><p>CNPJ: 18.843.645/0001-51</p><p>Número da nota fiscal: 5971 (3406270)</p><p>Valor da nota fiscal: R$ 1.708,00 (mil setecentos e oito reais)</p><p>Palmas, 30 de novembro de 2026.</p></body></html>'
  fs.writeFileSync(path.join(SALVOS, copia), html, 'latin1')
  return { copia, apagar: () => fs.rmSync(path.join(SALVOS, copia), { force: true }) }
}
// A Folha de Encaminhamento 296 também vira outro documento: a nota 5971 passa a ser a última, depois da última Folha.
const SEM_IC_5971 = [['Anexo Instrumento de Cobrança NF nº 5971 (3409577)', 'Despacho Outro NF nº 5971 (3409577)'], ['Folha de Encaminhamento 296 (3409638)', 'Despacho 296 (3409638)']]
const CONTRATO_TELECOM = { id: '9001', processo: '23236.003685/2025-44', tipoLista: 'PRESTAÇÃO DE SERVIÇOS', contrato: '03/2025', cnpj: '18.843.645/0001-51', fornecedor: 'TELECOMUNICACOES BRASILIA LTDA' }
const ARQUIVOS_5971 = ateste => ({ 'Nota fiscal nº 5971 Novembro/2026': NOTA_5971, 'Ateste Fatura Serviços 3406272': ateste })

// PDFs de Sicaf e Consulta que já estão no processo (gravados na pasta de teste e apagados no fim).
function pdfsDoProcesso () {
  const dir = path.join(SALVOS, 'notas-fiscais')
  const sicaf = 'notas-fiscais/g1-sicaf-telecom.pdf'
  const consulta = 'notas-fiscais/g1-consulta-telecom.pdf'
  fs.writeFileSync(path.join(SALVOS, sicaf), pdf(['Sistema de Cadastramento Unificado de Fornecedores - SICAF', 'Dados do Fornecedor', 'CNPJ: 18.843.645/0001-51 DUNS®: 1', 'Razão Social: TELECOMUNICACOES BRASILIA LTDA', 'Situação do Fornecedor: Credenciado']))
  fs.writeFileSync(path.join(SALVOS, consulta), pdf(['Consulta Optantes', 'CNPJ: 18.843.645/0001-51', 'Nome empresarial: TELECOMUNICACOES BRASILIA LTDA', 'Situação no Simples Nacional: NÃO optante']))
  assert.ok(fs.existsSync(dir))
  return { sicaf, consulta, apagar: () => { for (const a of [sicaf, consulta]) fs.rmSync(path.join(SALVOS, a), { force: true }) } }
}
const comSicafEConsulta = (ateste, pdfs) => ({ ...ARQUIVOS_5971(ateste), 'Sicaf TELECOMUNICACOES BRASILIA LTDA (3409574)': pdfs.sicaf, 'Consulta Simples Nacional TELECOMUNICACOES BRASILIA LTDA (3409575)': pdfs.consulta })
const OPCOES_5971 = { incluirSicaf: 'automatica', instrumentoCobranca: true, contratosIc: [CONTRATO_TELECOM], copiaSicaf: false, copiaConsulta: false }

test('T335 – Processo com Sicaf e Consulta, sem Instrumento: marcar também "SICAF" busca de novo e oferece um Sicaf novo com o PDF de hoje; o antigo fica', { skip: SEM_PAGINAS || SEM_TELECOM }, async () => {
  const ateste = atesteDaNota5971()
  const pdfs = pdfsDoProcesso()
  const r = await abrirNavegador()
  try {
    await configurar(r, OPCOES_5971)
    const s = await sitesFalsos(r, { cnpjPdf: '18.843.645/0001-51', nome: 'TELECOMUNICACOES BRASILIA LTDA' })
    const pag = await abrirProcesso(r, TELECOM, { arquivos: comSicafEConsulta(ateste.copia, pdfs), trocas: SEM_IC_5971 })
    await esperarBotao(pag, /– Buscar$/, 30000)
    await clicarNaBarra(pag, /– Buscar$/)
    let { janela, janelas } = await esperarJanela(pag, /Incluir no processo:/)
    assert.ok(janela, comConsola(r, janelas))
    const caixas = janela.caixas.map(c => [c.texto, c.marcada])
    assert.deepEqual(caixas.slice(0, 2), [['SICAF', false], ['Simples Nacional', false]], 'Sicaf e Consulta já estão no processo: ' + JSON.stringify(caixas))
    await marcarCaixa(pag, 'SICAF')
    await pag.waitForTimeout(300)
    const botao = (await janelasAbertas(pag)).flatMap(j => j.botoes).map(b => b.texto).find(b => /^Buscar /.test(b))
    assert.match(botao, /SICAF/, 'o botão não mudou para buscar o SICAF: ' + botao)
    await clicarNaJanela(pag, botao)
    // O Instrumento de Cobrança continua marcado: a procura no Contratos.gov.br é pulada (o site é bloqueado no teste).
    ;({ janela, janelas } = await esperarJanela(pag, /Procurando no Contratos\.gov\.br|Será incluído:/, 60000))
    assert.ok(janela, comConsola(r, janelas))
    if (!/Será incluído:/.test(janela.texto)) {
      await clicarNaJanela(pag, 'Pular o Contratos.gov.br')
      ;({ janela, janelas } = await esperarJanela(pag, /Será incluído:/, 60000))
    }
    assert.ok(janela, comConsola(r, janelas))
    // Buscou o SICAF de novo (só o SICAF: o Simples e o TCU não) e oferece o Sicaf novo com o PDF de hoje.
    const pesquisa = s.pedidos.find(p => p.site === 'sicaf' && p.metodo === 'POST' && !/abrirRelatorio/.test(decodeURIComponent(p.corpo)))
    assert.ok(pesquisa, 'o SICAF não foi buscado de novo')
    assert.match(decodeURIComponent(pesquisa.corpo), /cnpjPesquisa=(18\.843\.645\/0001-51|18843645000151)/)
    assert.ok(!s.pedidos.some(p => p.site === 'simples' || p.site === 'tcu'), 'buscou o Simples ou o TCU sem pedir')
    assert.match(janela.texto, /PDF do SICAF obtido agora\./)
    assert.ok(!/O Sicaf deste fornecedor já está no processo/.test(janela.texto), 'o Sicaf novo foi descartado: ' + janela.texto)
    assert.match(janela.texto, /Será incluído:.*Sicaf TELECOMUNICACOES BRASILIA LTDA \(com o PDF\)/)
    assert.ok(janela.botoes.some(b => /^Incluir no processo/.test(b.texto) && !b.apagado), JSON.stringify(janela.botoes))
    // O Sicaf antigo continua: nada é apagado nem gravado antes de a pessoa confirmar.
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [], 'gravou no SEI sem confirmação')
  } finally { await r.fechar(); ateste.apagar(); pdfs.apagar() }
})

// ---------- T394: último passo do Sicaf + Consulta + Anexo ----------
const FOLHA_MODELO = 'paginas-sei/SEI-folha-encaminhamento-1.html'
// Os três documentos da nota 5971 somem da árvore (e a Folha 296 também); depois de incluir, a árvore volta com eles.
const SEM_OS_TRES = [...SEM_IC_5971, ['Sicaf TELECOMUNICACOES BRASILIA LTDA (3409574)', 'Despacho A (3409574)'], ['Consulta Simples Nacional TELECOMUNICACOES BRASILIA LTDA (3409575)', 'Despacho B (3409575)']]

// Abre o processo da nota 5971 (com o que sumiu da árvore), busca o que a pessoa marca e inclui pela janela.
// trocasDepois: o que a árvore passa a ter depois da inclusão (o SEI falso não muda a árvore sozinho).
async function incluirPelaJanela (r, ateste, pdfs, { sem, marcar, depois }) {
  await configurar(r, { ...OPCOES_5971, incluirSicaf: 'sempre' })
  const s = await sitesFalsos(r, { cnpjPdf: '18.843.645/0001-51', nome: 'TELECOMUNICACOES BRASILIA LTDA' })
  await seiFalso(r, { processo: 2891560 })
  const trocas = [...sem]
  const pag = await abrirProcesso(r, TELECOM, { arquivos: { ...comSicafEConsulta(ateste.copia, pdfs), 'Folha de Encaminhamento 268 (3376780)': FOLHA_MODELO }, trocas })
  await esperarBotao(pag, /– Buscar$/, 30000)
  await clicarNaBarra(pag, /– Buscar$/)
  let { janela, janelas } = await esperarJanela(pag, /Incluir no processo:/)
  assert.ok(janela, comConsola(r, janelas))
  for (const nome of marcar) await marcarCaixa(pag, nome)
  await pag.waitForTimeout(300)
  const botao = (await janelasAbertas(pag)).flatMap(j => j.botoes).map(b => b.texto).find(b => /^(Buscar|Incluir) /.test(b))
  await clicarNaJanela(pag, botao)
  ;({ janela, janelas } = await esperarJanela(pag, /Procurando no Contratos\.gov\.br|Será incluído:/, 60000))
  assert.ok(janela, comConsola(r, janelas))
  if (!/Será incluído:/.test(janela.texto)) {
    await clicarNaJanela(pag, 'Pular o Contratos.gov.br')
    ;({ janela, janelas } = await esperarJanela(pag, /Será incluído:/, 60000))
  }
  assert.ok(janela, comConsola(r, janelas))
  trocas.length = 0
  trocas.push(...depois)
  await clicarNaJanela(pag, janela.botoes.find(b => /^Incluir no processo/.test(b.texto)).texto)
  return { pag, s }
}

test('T394 – Sicaf, Consulta e Anexo incluídos: depois de "Pronto." a janela mostra "Criar Folha de Encaminhamento" e a Folha já lista o Sicaf e a Consulta novos', { skip: SEM_PAGINAS || SEM_TELECOM || faltam(FOLHA_MODELO) }, async () => {
  const ateste = atesteDaNota5971()
  const pdfs = pdfsDoProcesso()
  const r = await abrirNavegador()
  try {
    const { pag } = await incluirPelaJanela(r, ateste, pdfs, { sem: SEM_OS_TRES, marcar: ['SICAF', 'Simples Nacional'], depois: SEM_IC_5971.slice(1) })
    let { janela, janelas } = await esperarJanela(pag, /Pronto\./, 90000)
    assert.ok(janela, comConsola(r, janelas))
    assert.match(janela.texto, /Incluídos: Sicaf .*, Consulta Simples Nacional .* e Anexo Instrumento de Cobrança/, janela.texto)
    assert.deepEqual(janela.botoes.map(b => b.texto).slice(2), ['Fechar', 'Criar Folha de Encaminhamento'], 'botões depois de Pronto.')
    assert.equal(r.salvos.length, 3, 'três documentos salvos')
    await clicarNaJanela(pag, 'Criar Folha de Encaminhamento')
    ;({ janela, janelas } = await esperarJanela(pag, /Sicaf \d+ · .*Criar Folha de Encaminhamento/, 60000))
    assert.ok(janela, comConsola(r, janelas))
    // A Folha lê a árvore de novo e já lista os dois documentos novos (números SEI do Sicaf e da Consulta).
    assert.match(janela.texto, /Sicaf 3409574 · simples nacional 3409575/, comConsola(r, janela.texto))
    assert.ok(!/não encontrei o Sicaf|não encontrei a Consulta/.test(janela.texto), janela.texto)
  } finally { await r.fechar(); ateste.apagar(); pdfs.apagar() }
})

test('T394 – Só o Anexo incluído (sem Sicaf e sem Consulta): não aparece "Criar Folha de Encaminhamento" e a janela fecha como antes', { skip: SEM_PAGINAS || SEM_TELECOM || faltam(FOLHA_MODELO) }, async () => {
  const ateste = atesteDaNota5971()
  const pdfs = pdfsDoProcesso()
  const r = await abrirNavegador()
  try {
    // Sicaf e Consulta já estão no processo (só o Anexo falta): nada de Sicaf e Consulta entre os documentos incluídos.
    const { pag } = await incluirPelaJanela(r, ateste, pdfs, { sem: SEM_IC_5971, marcar: [], depois: SEM_IC_5971.slice(1) })
    for (let i = 0; i < 100 && r.salvos.length < 1; i++) await pag.waitForTimeout(150)
    await pag.waitForTimeout(2500)
    assert.equal(r.salvos.length, 1, 'só o Anexo foi salvo: ' + JSON.stringify(r.salvos.map(x => x.txtNomeArvore)))
    const janelas = await janelasAbertas(pag)
    assert.ok(!janelas.some(j => j.botoes.some(b => b.texto === 'Criar Folha de Encaminhamento')), 'o botão apareceu: ' + JSON.stringify(janelas.map(j => j.texto)))
    assert.ok(!janelas.some(j => /Incluindo|Pronto\./.test(j.texto)), 'a janela de inclusão não fechou: ' + JSON.stringify(janelas.map(j => j.texto)))
  } finally { await r.fechar(); ateste.apagar(); pdfs.apagar() }
})
