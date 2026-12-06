// Grupo F (spec testes-no-navegador, etapa 7): SICAF, Simples e TCU depois de incluir; diagnóstico dessas buscas. Sites de fora
// servidos por este arquivo (infraestrutura copiada de sites-externos.navegador.js: valeria estar em ajudantes.js).
/* global chrome */
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')

// O navegador do teste não consegue dar as permissões opcionais (o Chromium só dá com o clique da pessoa e a pergunta
// dele). Sem elas a extensão não põe scripts nas abas do SICAF e do Simples: a cópia da extensão deste processo já vem
// com os sites e "downloads" liberados. Precisa vir antes de ajudantes.js, que lê montarPasta ao carregar.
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
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, textoSalvo, comConsola, seiFalso, esperar, copiarProcesso, SALVOS } = require('./ajudantes.js')
const pdfTexto = require('../../comum/pdf-texto.js')

const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const ATESTE_FATURAS = 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html'
const ARQUIVOS_FATURAS = {
  'Ateste Fatura Serviços 3388648': ATESTE_FATURAS,
  'Fatura nº 2094': 'notas-fiscais/Fatura_2094.pdf',
  'Fatura nº 2126': 'notas-fiscais/Fatura_2126.pdf'
}
const SICAF_VAZIO = 'pagina-compras/SICAF - Sistema de Cadastramento Unificado de Fornecedores2.html'
const SICAF_RESULTADO = 'pagina-compras/SICAF - Sistema de Cadastramento Unificado de Fornecedores3.html'
const SIMPLES_FORMULARIO = 'simples-nacional/Simples Nacional_files/consultaoptantes_p1CI.html'
const SIMPLES_RESULTADO = 'simples-nacional/Simples Nacional2_files/ConsultarCnpj_ZwC_.html'
const SIMPLES_ERRO = 'pagina-gov.br/Simples-Nacional-com-erro_files/consultaoptantes_u3ht.html'
const FALTAM = faltam(DUAS_FATURAS, ATESTE_FATURAS, ARQUIVOS_FATURAS['Fatura nº 2094'], ARQUIVOS_FATURAS['Fatura nº 2126'], SICAF_VAZIO, SICAF_RESULTADO, SIMPLES_FORMULARIO, SIMPLES_RESULTADO)

// Empresa das duas faturas do processo salvo.
const CNPJ = '05929934000126'
const CNPJ_F = '05.929.934/0001-26'
const NOME = 'EMPRESA DAS FATURAS LTDA'

// Página salva sem os scripts do site (eles chamariam o servidor de verdade) e sem os on*="…" que os chamam.
const limpar = html => html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/\son[a-z]+=("[^"]*"|'[^']*')/gi, '')
const comScript = (html, js) => html.replace(/<\/body>/i, `<script>${js}</script></body>`)
const pagina = html => ({ status: 200, contentType: 'text/html; charset=utf-8', body: Buffer.from(html, 'utf8') })
const pdf = linhas => Buffer.from(pdfTexto.gerarPdf(linhas.map(texto => ({ estilo: 'texto', texto }))))

// O SICAF: o link "Situação do Fornecedor" aperta o botão escondido "abrirRelatorio" (o que o programa do site faz);
// com falhas > 0 mostra antes a mensagem "falha do sistema" do SICAF, uma vez a cada clique.
const SCRIPT_SICAF = falhas => `let falhas = ${falhas}
document.addEventListener('click', e => {
  const a = e.target.closest('a[id$=":detalharLink"]')
  if (!a) return
  e.preventDefault()
  if (falhas-- > 0) { const g = document.createElement('div'); g.className = 'ui-growl-error'; g.textContent = 'Não foi possível realizar a operação devido a falha do sistema'; document.body.append(g); return }
  document.getElementById('form').requestSubmit(document.getElementById('form:componentAbrirRelatorio:abrirRelatorio'))
})`
// O Simples: "Mais informações" busca os dados à parte.
const SCRIPT_SIMPLES = `document.addEventListener('click', e => {
  if (!e.target.closest('#btnMaisInfo')) return
  e.preventDefault()
  setTimeout(() => { document.getElementById('maisInfoComplementar').innerHTML = '<p>Opções pelo Simples Nacional em Períodos Anteriores: Não Existem</p>' }, 300)
})`

// Serve SICAF, Simples Nacional e TCU. s: { falhasSicaf, simplesErro, foraDoAr: ['sicaf'|'simples'], demoraTcu, pdfSicaf }.
// Cada pedido fica em s.pedidos ({ site, metodo, caminho }).
async function sitesFalsos (r, s = {}) {
  s.pedidos = []
  s.pdfSicaf = s.pdfSicaf || pdf(['Sistema de Cadastramento Unificado de Fornecedores - SICAF', 'Dados do Fornecedor', `CNPJ: ${CNPJ_F} DUNS®: 1`, `Razão Social: ${NOME}`, 'Nome Fantasia:', 'Situação do Fornecedor: Credenciado'])
  s.pdfTcu = pdf(['Consulta Consolidada de Pessoa Jurídica', `CNPJ: ${CNPJ_F}`, `Razão Social: ${NOME}`])
  await r.contexto.route(u => /^(www3\.comprasnet\.gov\.br|consopt\.www8\.receita\.fazenda\.gov\.br|certidoes-apf\.apps\.tcu\.gov\.br)$/.test(u.hostname), async rota => {
    const pedido = rota.request()
    const url = new URL(pedido.url())
    const site = url.hostname.startsWith('www3') ? 'sicaf' : url.hostname.startsWith('consopt') ? 'simples' : 'tcu'
    const corpo = pedido.postData() || ''
    s.pedidos.push({ site, metodo: pedido.method(), caminho: url.pathname, corpo })
    if ((s.foraDoAr || []).includes(site)) return rota.abort()
    if (site === 'sicaf') {
      if (!/consultarSituacaoFornecedor/i.test(url.pathname)) return rota.fulfill(pagina('<html><body>SICAF</body></html>'))
      if (pedido.method() === 'POST' && /abrirRelatorio/.test(decodeURIComponent(corpo))) return rota.fulfill({ status: 200, contentType: 'application/pdf', body: s.pdfSicaf })
      if (pedido.method() === 'POST') {
        const html = textoSalvo(SICAF_RESULTADO).replace(/14\.159\.957\/0006-02 - HM COMERCIO IMPORTACAO E EXPORTACAO LTDA\./g, `${CNPJ_F} - ${NOME}`).replace(/14\.159\.957\/0006-02/g, CNPJ_F)
        return rota.fulfill(pagina(comScript(limpar(html), SCRIPT_SICAF(s.falhasSicaf || 0))))
      }
      return rota.fulfill(pagina(limpar(textoSalvo(SICAF_VAZIO))))
    }
    if (site === 'simples') {
      // Arquivos da página salva (CSS, quadros do hCaptcha): vazios, senão os quadros abririam o formulário de novo.
      if (url.pathname !== '/consultaoptantes') return rota.fulfill({ status: 404, body: '' })
      if (pedido.method() !== 'POST') return rota.fulfill(pagina(limpar(textoSalvo(SIMPLES_FORMULARIO))))
      if (s.simplesErro) return rota.fulfill(pagina(limpar(textoSalvo(SIMPLES_ERRO))))
      const digitado = new URLSearchParams(corpo).get('Cnpj') || ''
      const html = textoSalvo(SIMPLES_RESULTADO).replace(/14\.159\.957\/0001-90/g, CNPJ_F).replace(/HM COMERCIO IMPORTACAO E EXPORTACAO LTDA\./g, NOME).replace(/value="\d*" id="hdnCnpj"/, `value="${digitado}" id="hdnCnpj"`)
      return rota.fulfill(pagina(comScript(limpar(html), SCRIPT_SIMPLES)))
    }
    if (s.demoraTcu) await new Promise(resolve => setTimeout(resolve, s.demoraTcu))
    if (/application\/pdf/.test(pedido.headers().accept || '')) return rota.fulfill({ status: 200, contentType: 'application/pdf', body: s.pdfTcu }).catch(() => {})
    const certidoes = [{ tipo: 'TCU', situacao: 'NADA_CONSTA' }, { tipo: 'CNJ', situacao: s.cnjFora ? 'SISTEMA_INDISPONIVEL' : 'NADA_CONSTA', linkConsultaManual: 'https://www.cnj.jus.br/improbidade_adm/consultar_requerido.php' }]
    return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ cnpj: CNPJ, razaoSocial: NOME, certidoes }) }).catch(() => {})
  })
  // Linhas "Extensão IFTO" das abas dos sites também vão para o console do teste.
  r.contexto.on('page', p => p.on('console', m => { if (/Extens[aã]o IFTO|extensão IFTO/i.test(m.text())) r.consola.push(m.text()) }))
  return s
}

// ---------- Janelas da extensão (copiado de sei-sicaf.navegador.js) ----------
async function esperarBotao (pag, padrao, tempo = 15000) {
  const fim = Date.now() + tempo
  let lista = []
  while (Date.now() < fim) {
    lista = await botoesDaBarra(pag)
    const achado = lista.find(b => padrao.test(b))
    if (achado) return { achado, lista }
    await pag.waitForTimeout(250)
  }
  return { achado: null, lista }
}
async function clicarNaBarra (pag, padrao) {
  const ok = await pag.evaluate(fonte => {
    const re = new RegExp(fonte)
    const barra = document.querySelector('[data-extensao-ifto="barra"]')
    const b = barra && [...barra.shadowRoot.querySelectorAll('.botoes button')].find(b => b.checkVisibility() && re.test(b.textContent.replace(/\s+/g, ' ').trim()))
    if (b) b.click()
    return Boolean(b)
  }, padrao.source)
  assert.ok(ok, 'botão não encontrado na barra: ' + padrao)
}
// Janelas e avisos da extensão numa página (SEI ou site de fora).
async function janelasAbertas (pag) {
  return pag.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto]')].filter(q => q.shadowRoot && q.dataset.extensaoIfto !== 'barra').map(q => {
    const raiz = q.shadowRoot
    const ler = n => n.nodeType === 3 ? n.data : n.nodeName === 'STYLE' || n.hidden ? '' : [...(n.shadowRoot || n).childNodes].map(ler).join(' ')
    return {
      tipo: q.dataset.extensaoIfto,
      titulo: q.dataset.titulo || '',
      texto: ler(raiz).replace(/\s+/g, ' ').trim(),
      botoes: [...raiz.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.replace(/\s+/g, ' ').trim()),
      itens: [...raiz.querySelectorAll('li')].map(li => li.textContent.replace(/\s+/g, ' ').trim()),
      vermelhos: [...raiz.querySelectorAll('.aviso.vermelho')].filter(a => !a.hidden).map(a => a.textContent.trim()),
      amarelos: [...raiz.querySelectorAll('.aviso.amarelo')].filter(a => !a.hidden).map(a => a.textContent.trim()),
      pdfs: [...raiz.querySelectorAll('a')].filter(a => a.textContent === 'Ver o PDF').map(a => a.href)
    }
  })).catch(() => [])
}
async function esperarJanela (pag, padrao, tempo = 30000) {
  const fim = Date.now() + tempo
  let janelas = []
  while (Date.now() < fim) {
    janelas = await janelasAbertas(pag)
    const j = janelas.find(j => padrao.test(j.texto))
    if (j) return { janela: j, janelas }
    await pag.waitForTimeout(250)
  }
  return { janela: null, janelas }
}
async function clicarNaJanela (pag, texto) {
  const ok = await pag.evaluate(texto => {
    for (const q of document.querySelectorAll('[data-extensao-ifto="janela"], [data-extensao-ifto="quadro"]')) {
      const raiz = q.shadowRoot || q
      const b = [...raiz.querySelectorAll('button')].find(b => b.checkVisibility() && b.textContent.replace(/\s+/g, ' ').trim() === texto)
      if (b) { b.click(); return true }
    }
    return false
  }, texto)
  assert.ok(ok, 'botão "' + texto + '" não encontrado: ' + JSON.stringify(await janelasAbertas(pag)))
}
async function marcarCaixas (pag, valores) {
  await pag.evaluate(valores => {
    const raiz = document.querySelector('[data-extensao-ifto="janela"]').shadowRoot
    for (const l of raiz.querySelectorAll('label.escolha')) {
      const c = l.querySelector('input')
      const nome = l.textContent.trim()
      if (nome in valores && c.checked !== valores[nome]) c.click()
    }
  }, valores)
}
const tarefaDoSicaf = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('sicafTarefa')).sicafTarefa || null)
// × do quadro da extensão (janela do SEI ou aviso num site de fora), pelo data-extensao-ifto.
const clicarNoX = (pag, nome) => pag.evaluate(nome => {
  const q = [...document.querySelectorAll(`[data-extensao-ifto="${nome}"]`)].pop()
  const x = q && [...q.shadowRoot.querySelectorAll('button')].find(b => /×|fechar/i.test(b.textContent + (b.getAttribute('aria-label') || '') + (b.title || '')))
  if (x) x.click()
  return Boolean(x)
}, nome)

// Processo das duas faturas → janela das notas → caixas → botão de buscar. Devolve a página do SEI.
async function comecarBusca (r, caixas, padraoBotao = /^Buscar /) {
  const pag = await abrirSei(r, DUAS_FATURAS, { arquivos: ARQUIVOS_FATURAS })
  const { achado, lista } = await esperarBotao(pag, /– Buscar$/)
  assert.ok(achado, 'botão das notas. Barra: ' + lista.join(', ') + ' Console: ' + r.consola.join(' | '))
  await clicarNaBarra(pag, /– Buscar$/)
  const { janela } = await esperarJanela(pag, /Incluir no processo:/)
  assert.ok(janela, comConsola(r, 'janela das notas não abriu'))
  await marcarCaixas(pag, caixas)
  await pag.waitForTimeout(200)
  const botao = (await janelasAbertas(pag)).flatMap(j => j.botoes).find(b => padraoBotao.test(b))
  assert.ok(botao, 'sem o botão de buscar: ' + JSON.stringify(await janelasAbertas(pag)))
  await clicarNaJanela(pag, botao)
  return pag
}
// Aba do site aberta pela busca (a extensão usa chrome.tabs.create).
async function abaDoSite (r, padrao, tempo = 15000) {
  const fim = Date.now() + tempo
  while (Date.now() < fim) {
    const p = r.contexto.pages().find(p => padrao.test(p.url()))
    if (p) return p
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  return null
}
const TODAS = { SICAF: true, 'Simples Nacional': true, 'Consulta TCU': false, 'Instrumento de Cobrança': true }

// ---------- Diagnóstico (copiado de sites-f3.navegador.js) ----------
// O Chromium não dá permissão de área de transferência a páginas da extensão: o texto que o botão copiaria é anotado.
async function copiarDiagnostico (r) {
  const pag = await r.contexto.newPage()
  try {
    await pag.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.copiadoPeloBotao = t } } }) })
    await pag.goto(`chrome-extension://${r.extensaoId}/janela/index.html`)
    await pag.waitForTimeout(500)
    const botao = pag.locator('#copiar-diagnostico')
    if (!(await botao.isVisible())) return null
    await botao.click()
    await pag.waitForTimeout(400)
    return await pag.evaluate(() => window.copiadoPeloBotao)
  } finally { await pag.close() }
}
async function diagnosticoComLinha (r, padrao, vezes = 30) {
  let texto = ''
  for (let i = 0; i < vezes; i++) { texto = await copiarDiagnostico(r); if (texto && padrao.test(texto)) break; await new Promise(resolve => setTimeout(resolve, 300)) }
  return texto
}
// Sem senha nem CPF (000.000.000-00) nas linhas.
const semDadosPessoais = texto => !/\d{3}\.\d{3}\.\d{3}-\d{2}|senha\s*[:=]\s*\S/i.test(texto)

test('T523 – Diagnóstico da busca: linhas "busca no SICAF", "consulta do Simples Nacional" e "cópia em Downloads", sem senha nem CPF', { skip: FALTAM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { diagnostico: true, instrumentoCobranca: false, copiaSicaf: true, copiaConsulta: true })
    await sitesFalsos(r)
    const pag = await comecarBusca(r, TODAS)
    const { janela } = await esperarJanela(pag, /Será incluído:/, 60000)
    assert.ok(janela, comConsola(r, 'a busca não terminou'))
    const texto = await diagnosticoComLinha(r, /Simples Nacional/)
    assert.match(texto, /^\d\d:\d\d:\d\d \S+ busca no SICAF: /m, 'sem linha "busca no SICAF": ' + texto)
    assert.match(texto, /^\d\d:\d\d:\d\d \S+ consulta do Simples Nacional: /m, 'sem linha "consulta do Simples Nacional"')
    assert.match(texto, /^\d\d:\d\d:\d\d \S+ cópia em Downloads: /m, 'sem linha "cópia em Downloads"')
    assert.ok(semDadosPessoais(texto), 'senha ou CPF no diagnóstico')
  } finally { await r.fechar() }
})

// Menu do botão direito "Incluir documentos deste CNPJ": o fundo leva o CNPJ para a aba do SEI (o teste não abre o menu).
async function menuDoCnpj (r, texto) {
  await r.fundo.evaluate(async texto => {
    const achado = ExtensaoIFTO.sicaf.cnpjDaSelecao(texto)
    const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' })
    // eslint-disable-next-line no-undef
    await levarParaOSei({ tipo: 'sicafCnpj', cnpj: achado ? achado.cnpj : null, valido: Boolean(achado && achado.valido), texto, origem: 'menu', endereco: aba.url, textoDoDocumento: '' }, aba)
  }, texto)
}
const caixasDaJanela = async pag => (await janelasAbertas(pag)).flatMap(j => j.tipo === 'janela' ? [j] : []).pop()

const ANTIGO = 'paginas-sei/SEI - 23236.010039_2022-91.html' // Sicaf, Consulta e Anexo depois da Folha 248: o ateste vem antes
test('T344 – Incluir SICAF e Simples de um ateste antigo: três caixas marcadas, sem a Consulta TCU só Sicaf e Simples entram; a janela volta com as três marcadas', { skip: FALTAM || faltam(ANTIGO, 'notas-fiscais/sicaf-3400098.pdf') }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { documentosCnpj: 'sicaf,simples,tcu', instrumentoCobranca: false, copiaSicaf: false, copiaConsulta: false })
    await sitesFalsos(r)
    await seiFalso(r)
    const pag = await abrirSei(r, ANTIGO)
    await pag.waitForTimeout(2500)
    await menuDoCnpj(r, CNPJ_F)
    const aberta = await esperarJanela(pag, /Incluir no processo:/, 10000)
    assert.ok(aberta.janela, comConsola(r, aberta.janelas))
    const caixas = async () => pag.evaluate(() => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('label.escolha')].map(l => ({ nome: l.textContent.replace(/\s+/g, ' ').trim().replace(/ \(.*$/, '').replace(/ –.*$/, ''), marcada: l.querySelector('input').checked })))
    assert.deepEqual(await caixas(), [{ nome: 'SICAF', marcada: true }, { nome: 'Simples Nacional', marcada: true }, { nome: 'Consulta TCU', marcada: true }], 'caixas: ' + JSON.stringify(await caixas()))
    assert.ok(aberta.janela.texto.includes('05.929.934/0001-26') || (await pag.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelector('input[type="text"]').value)).includes('05.929.934/0001-26'), 'a janela não mostra o CNPJ')
    // O texto da caixa traz mais que o nome (dica depois do traço): clica pela que começa com "Consulta TCU".
    await pag.evaluate(() => { const l = [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('label.escolha')].find(l => l.textContent.trim().startsWith('Consulta TCU')); l.querySelector('input').click() })
    assert.equal((await caixas()).find(c => c.nome === 'Consulta TCU').marcada, false, 'não desmarcou o TCU')
    await clicarNaJanela(pag, 'Incluir')
    const antes = await esperarJanela(pag, /Será incluído:/, 60000)
    assert.ok(antes.janela, comConsola(r, antes.janelas))
    assert.ok(antes.janela.itens.some(i => /^Sicaf /.test(i)) && antes.janela.itens.some(i => /^Consulta Simples Nacional /.test(i)), 'itens: ' + antes.janela.itens.join(' | '))
    assert.ok(!antes.janela.itens.some(i => /TCU/i.test(i)), 'a Consulta TCU entrou: ' + antes.janela.itens.join(' | '))
    await clicarNaJanela(pag, `Incluir no processo (${antes.janela.itens.length})`)
    await esperar(pag, async () => r.salvos.length >= 2, 100)
    await pag.waitForTimeout(1200)
    assert.deepEqual(r.salvos.map(s => s.txtNomeArvore).sort(), ['EMPRESA DAS FATURAS LTDA', 'Simples Nacional EMPRESA DAS FATURAS LTDA'], 'o que foi salvo: ' + JSON.stringify(r.salvos.map(s => s.txtNomeArvore)))
    // Janela de novo: as três caixas voltam marcadas.
    await menuDoCnpj(r, CNPJ_F)
    assert.ok((await esperarJanela(pag, /Incluir no processo:/, 10000)).janela, 'a janela não abriu de novo')
    assert.deepEqual((await caixas()).map(c => c.marcada), [true, true, true], 'as três caixas não voltaram marcadas')
  } finally { await r.fechar() }
})

// Busca pela janela das notas até a janela "Será incluído:" e inclui no processo (SEI falso: nada vai ao SEI de verdade).
async function buscarEIncluir (r, config = {}, caixas = TODAS) {
  await configurar(r, { copiaSicaf: false, copiaConsulta: false, ...config })
  await sitesFalsos(r)
  await seiFalso(r)
  const erros = []
  r.contexto.on('page', p => p.on('pageerror', e => erros.push(e.message)))
  const pag = await comecarBusca(r, caixas)
  pag.on('pageerror', e => erros.push(e.message))
  const { janela, janelas } = await esperarJanela(pag, /Será incluído:/, 60000)
  assert.ok(janela, comConsola(r, janelas))
  return { pag, janela, erros }
}

test('T323, T484 – Pagamento rápido: busca do SICAF e do Simples pela janela das notas, notas sem SICAF, inclusão no SEI e Anexos do Instrumento de Cobrança, sem erro na página', { skip: FALTAM }, async () => {
  const r = await abrirNavegador()
  try {
    const { pag, janela, erros } = await buscarEIncluir(r, { instrumentoCobranca: false })
    assert.ok(janela.itens.some(i => /^Sicaf /.test(i)) && janela.itens.some(i => /^Consulta Simples Nacional /.test(i)), 'itens: ' + janela.itens.join(' | '))
    assert.equal(janela.itens.filter(i => /Instrumento de Cobrança Fatura nº/.test(i)).length, 2, 'Anexos do Instrumento de Cobrança: ' + janela.itens.join(' | '))
    await clicarNaJanela(pag, `Incluir no processo (${janela.itens.length})`)
    await esperar(pag, async () => r.salvos.length >= janela.itens.length, 120)
    await pag.waitForTimeout(1000)
    assert.equal(r.salvos.length, 4, 'documentos salvos: ' + JSON.stringify(r.salvos.map(s => s.txtNomeArvore)))
    assert.deepEqual(erros, [], 'erro na página: ' + erros.join(' | '))
    assert.ok(!r.consola.some(l => /Uncaught|TypeError|ReferenceError/.test(l)), 'erro no console: ' + r.consola.filter(l => /Uncaught|TypeError|ReferenceError/.test(l)).join(' | '))
  } finally { await r.fechar() }
})

// Cópia do processo das duas faturas em que, depois do ateste, vêm o Sicaf e a Consulta TCU da empresa (como no processo
// 23236.021489/2026-32, T434): o ateste ocupa o lugar da Fatura 2126, o Sicaf o do relatório e a Consulta TCU o do último
// documento. Em "erro", o ateste escreve o nome da empresa com uma letra a menos. Apagada no fim do teste.
function processoComSicafETcu (sufixo, erro) {
  const ATESTE = 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html'
  const copia = copiarProcesso(DUAS_FATURAS, sufixo, [
    [/Ateste Fatura Servi.os 3388648/g, 'Consulta Consolidada TCU CORP TRAVEL VIAGENS E TURISMO (3388650)'],
    [/Fatura n. 2126 - 01-15\/11\/2026 \(3388605\)/g, 'Ateste Fatura Serviços 3388648'],
    [/Relat.rio SCDP 01-15\/11\/2026 \(3388606\)/g, 'Sicaf CORP TRAVEL VIAGENS E TURISMO CORPORATIVO (3388606)']])
  const arqAteste = ATESTE.replace('VP6-.html', `VP6-${sufixo}.html`)
  const ateste = fs.readFileSync(path.join(SALVOS, ATESTE), 'latin1')
  fs.writeFileSync(path.join(SALVOS, arqAteste), erro ? ateste.replace('CORP TRAVEL VIAGENS E TURISMO CORPORATIVO LTDA', erro) : ateste, 'latin1')
  return { rel: copia.rel, arquivos: { 'Ateste Fatura Serviços 3388648': arqAteste }, apagar: () => { copia.apagar(); fs.rmSync(path.join(SALVOS, arqAteste), { force: true }) } }
}
// Janela do CNPJ aberta pelo menu, com o ateste (id 3666734 nesta cópia) como documento aberto.
async function janelaDoCnpjNoAteste (r, pag) {
  await r.fundo.evaluate(async () => {
    const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' })
    // eslint-disable-next-line no-undef
    await levarParaOSei({ tipo: 'sicafCnpj', cnpj: '05929934000126', valido: true, texto: '05.929.934/0001-26', origem: 'menu', endereco: aba.url + '&id_documento=3666734', textoDoDocumento: '' }, aba)
  })
  const { janela, janelas } = await esperarJanela(pag, /Incluir no processo:/, 10000)
  assert.ok(janela, comConsola(r, janelas))
  return janela
}

test('T434 – Sicaf e Consulta TCU achados no processo mesmo com o nome da empresa escrito errado no ateste; empresa diferente continua pedindo para incluir', { skip: FALTAM }, async () => {
  const errado = processoComSicafETcu('f434a', 'CORP TRAVEL VIAGEN E TURISMO CORPORATIVO LTDA')
  const outra = processoComSicafETcu('f434b', 'MORADORES DO JARDIM AURENY LTDA')
  const r = await abrirNavegador()
  try {
    await configurar(r, { documentosCnpj: 'sicaf,simples,tcu', incluirSicaf: 'sempre' })
    const pag = await abrirSei(r, errado.rel, { arquivos: errado.arquivos })
    await pag.waitForTimeout(2500)
    const janela = await janelaDoCnpjNoAteste(r, pag)
    assert.match(janela.texto, /SICAF – já tem: Sicaf CORP TRAVEL VIAGENS E TURISMO CORPORATIVO \(3388606\)/, janela.texto)
    assert.match(janela.texto, /Consulta TCU – já tem: Consulta Consolidada TCU CORP TRAVEL VIAGENS E TURISMO \(3388650\)/, janela.texto)
    assert.match(janela.texto, /Simples Nacional \(novo documento externo\)/, 'o Simples não está no processo: ' + janela.texto)
    // Empresas diferentes continuam diferentes (a primeira aba fecha: o menu fala com a aba do SEI aberta).
    await pag.close()
    const pag2 = await abrirSei(r, outra.rel, { arquivos: outra.arquivos })
    await pag2.waitForTimeout(2500)
    const janela2 = await janelaDoCnpjNoAteste(r, pag2)
    assert.doesNotMatch(janela2.texto, /já tem/, 'empresa diferente reconhecida: ' + janela2.texto)
  } finally {
    await r.fechar()
    errado.apagar()
    outra.apagar()
  }
})
