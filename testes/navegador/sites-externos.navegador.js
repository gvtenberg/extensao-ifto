// Spec testes-no-navegador (etapa 7): busca do SICAF, do Simples Nacional e do TCU pedida no SEI, com os sites de fora
// servidos por este arquivo (páginas salvas sem os scripts do site + um script pequeno que faz o papel do site).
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
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, textoSalvo, comConsola } = require('./ajudantes.js')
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

test('T55, T67, T75, T76, T79, T84, T109, T161, T271, T274, T305, T341 – Busca do SICAF e do Simples pela janela das notas: as abas pesquisam sozinhas, fecham e o SEI mostra os PDFs e o que será incluído', { skip: FALTAM }, async () => {
  const r = await abrirNavegador()
  try {
    // T84: sem a cópia do SICAF em Downloads; a do Simples continua. Instrumento de Cobrança sem busca no Contratos.gov.br.
    await configurar(r, { instrumentoCobranca: false, copiaSicaf: false, copiaConsulta: true })
    const s = await sitesFalsos(r)
    const pag = await comecarBusca(r, TODAS)
    // T271: com os sites no ar, a busca abre sem a pergunta.
    const aba = await abaDoSite(r, /comprasnet\.gov\.br/)
    assert.ok(aba, comConsola(r, 'a aba do SICAF não abriu'))
    // T447 (parte): o aviso da busca na aba do SICAF.
    const aviso = await esperarJanela(aba, /buscando o SICAF do CNPJ 05\.929\.934\/0001-26 \(1 de 1\)/, 10000)
    assert.ok(aviso.janela, comConsola(r, 'aviso na aba do SICAF: ' + JSON.stringify(aviso.janelas)))
    const { janela, janelas } = await esperarJanela(pag, /Será incluído:/, 60000)
    assert.ok(janela, comConsola(r, { janelas, pedidos: s.pedidos.map(p => p.site + ' ' + p.metodo + ' ' + p.caminho) }))
    // T55/T341: Pesquisar com o CNPJ e o pedido do PDF ("abrirRelatorio"); T67: o Simples consultado com o CNPJ.
    const pesquisa = s.pedidos.find(p => p.site === 'sicaf' && p.metodo === 'POST' && !/abrirRelatorio/.test(decodeURIComponent(p.corpo)))
    assert.match(decodeURIComponent(pesquisa.corpo).replace(/\+/g, ' '), /cnpjPesquisa=(05\.929\.934\/0001-26|05929934000126)/, 'CNPJ pesquisado no SICAF')
    assert.ok(s.pedidos.some(p => p.site === 'simples' && p.metodo === 'POST' && /Cnpj=05929934000126/.test(p.corpo)), 'consulta do Simples')
    // T76: título só "CNPJ – NOME" (nome do PDF do SICAF); T79/T274: PDFs obtidos e "Ver o PDF".
    assert.match(janela.texto, /05\.929\.934\/0001-26 – EMPRESA DAS FATURAS LTDA PDF do SICAF obtido agora\. Ver o PDF/, janela.texto)
    assert.match(janela.texto, /PDF do Simples Nacional obtido agora \(cópia na pasta Downloads\)\. Ver o PDF/, 'T84: só o Simples vai para Downloads: ' + janela.texto)
    assert.equal(janela.pdfs.length, 2, 'dois "Ver o PDF"')
    // T75: sem "Não consegui ler o PDF do SICAF".
    assert.deepEqual([...janela.vermelhos, ...janela.amarelos].filter(a => /PDF do SICAF/.test(a)), [], 'aviso do PDF do SICAF')
    // T79/T305: Sicaf, Consulta e um Anexo por Fatura ("Instrumento de Cobrança Fatura nº").
    assert.ok(janela.itens.some(i => /^Sicaf EMPRESA DAS FATURAS LTDA.*\(com o PDF\)/.test(i)), 'Sicaf com o PDF: ' + janela.itens.join(' | '))
    assert.ok(janela.itens.some(i => /^Consulta Simples Nacional EMPRESA DAS FATURAS LTDA.*\(com o PDF\)/.test(i)), 'Consulta com o PDF: ' + janela.itens.join(' | '))
    assert.equal(janela.itens.filter(i => /Instrumento de Cobrança Fatura nº (2094|2126)/.test(i)).length, 2, 'um Anexo por Fatura: ' + janela.itens.join(' | '))
    // T109/T161: a aba da busca fechou sozinha; nada foi gravado no SEI.
    assert.ok(aba.isClosed(), 'a aba da busca não fechou')
    assert.equal(await tarefaDoSicaf(r), null, 'a tarefa ficou guardada')
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [], 'gravou no SEI sem confirmação')
  } finally { await r.fechar() }
})

test('T65 – PDF da Consulta do Simples com texto: CNPJ, "optante" e "Consulta feita em"', { skip: FALTAM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: false })
    await sitesFalsos(r)
    const pag = await comecarBusca(r, { SICAF: false, 'Simples Nacional': true, 'Consulta TCU': false, 'Instrumento de Cobrança': false })
    const { janela, janelas } = await esperarJanela(pag, /Será incluído:/, 60000)
    assert.ok(janela, comConsola(r, janelas))
    // O PDF que a extensão fez, lido pelo próprio leitor da extensão na página.
    // O PDF da extensão não é comprimido: o texto fica legível entre parênteses no próprio arquivo.
    const bytes = await pag.evaluate(async href => [...new Uint8Array(await (await fetch(href)).arrayBuffer())], janela.pdfs[0])
    const texto = [...Buffer.from(bytes).toString('latin1').matchAll(/\(((?:\\.|[^\\)])*)\)/g)].map(m => m[1]).join('')
    assert.match(texto, /05\.929\.934\/0001-26/, texto)
    assert.match(texto, /optante/i, texto)
    assert.match(texto, /Consulta feita em \d{2}\/\d{2}\/\d{4}/, texto)
  } finally { await r.fechar() }
})

test('T298 – SICAF com "falha do sistema" duas vezes: a extensão tenta de novo e o PDF chega', { skip: FALTAM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: false })
    await sitesFalsos(r, { falhasSicaf: 2 })
    const pag = await comecarBusca(r, { SICAF: true, 'Simples Nacional': false, 'Consulta TCU': false, 'Instrumento de Cobrança': false })
    const { janela, janelas } = await esperarJanela(pag, /PDF do SICAF obtido agora|SICAF: (?!\d)/, 60000)
    assert.ok(janela, comConsola(r, janelas))
    assert.match(janela.texto, /PDF do SICAF obtido agora/, comConsola(r, janela.texto))
  } finally { await r.fechar() }
})

test('T433 – Simples Nacional com "Ocorreu um erro": a janela do SEI diz que o problema é do site', { skip: FALTAM || faltam(SIMPLES_ERRO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: false })
    await sitesFalsos(r, { simplesErro: true })
    const pag = await comecarBusca(r, { SICAF: false, 'Simples Nacional': true, 'Consulta TCU': false, 'Instrumento de Cobrança': false })
    const { janela, janelas } = await esperarJanela(pag, /Simples Nacional: o site|obtido agora/, 25000)
    assert.ok(janela, comConsola(r, janelas))
    assert.match(janela.texto, /Simples Nacional: o site está com problema e não fez a consulta \(ele respondeu: "Ocorreu um erro ao tentar consultar o CNPJ\."\)\. O problema é do site da Receita, não da extensão nem do CNPJ: tente de novo mais tarde\./, janela.texto)
    assert.ok(r.consola.some(l => /Simples Nacional recusou a consulta do CNPJ 05\.929\.934\/0001-26 - mensagem do site: Ocorreu um erro/.test(l)), comConsola(r, 'linha do console'))
  } finally { await r.fechar() }
})

test('T322, T339 – Consulta Consolidada do TCU: sem aba, janela "Consultando o TCU", PDF e aviso amarelo de cadastro fora do ar', { skip: FALTAM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: false })
    const s = await sitesFalsos(r, { cnjFora: true, demoraTcu: 1500 })
    const paginasAntes = r.contexto.pages().length
    const pag = await comecarBusca(r, { SICAF: false, 'Simples Nacional': false, 'Consulta TCU': true, 'Instrumento de Cobrança': true }, /^(Buscar|Incluir)/)
    const consultando = await esperarJanela(pag, /Consultando a Consulta Consolidada do TCU de 1 empresa/, 10000)
    assert.ok(consultando.janela, comConsola(r, consultando.janelas))
    const { janela, janelas } = await esperarJanela(pag, /Será incluído:/, 30000)
    assert.ok(janela, comConsola(r, janelas))
    assert.equal(r.contexto.pages().length, paginasAntes + 1, 'abriu aba para o TCU')
    assert.ok(s.pedidos.some(p => p.site === 'tcu' && p.caminho === '/api/rest/publico/certidoes/' + CNPJ), 'pedido ao TCU')
    assert.match(janela.texto, /PDF do TCU obtido agora\. Ver o PDF/, janela.texto)
    assert.ok(janela.amarelos.some(a => /CNJ com sistema indisponível.*Consultar à mão/.test(a)), 'aviso do CNJ: ' + janela.amarelos.join(' | '))
    // T322: Consulta Consolidada TCU com o nome da empresa (com o PDF), depois os Anexos.
    const tcu = janela.itens.findIndex(i => /^Consulta Consolidada TCU EMPRESA DAS FATURAS LTDA.*\(com o PDF\)/.test(i))
    const anexo = janela.itens.findIndex(i => /Instrumento de Cobrança Fatura/.test(i))
    assert.ok(tcu >= 0 && anexo > tcu, 'ordem: ' + janela.itens.join(' | '))
  } finally { await r.fechar() }
})

test('T385 – × na janela "Consultando o TCU": a consulta para e nenhuma janela de incluir aparece', { skip: FALTAM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: false })
    await sitesFalsos(r, { demoraTcu: 5000 })
    const pag = await comecarBusca(r, { SICAF: false, 'Simples Nacional': false, 'Consulta TCU': true, 'Instrumento de Cobrança': false }, /^(Buscar|Incluir)/)
    const consultando = await esperarJanela(pag, /Consultando a Consulta Consolidada do TCU/, 10000)
    assert.ok(consultando.janela, comConsola(r, consultando.janelas))
    assert.ok(await clicarNoX(pag, 'janela'), 'sem o × na janela')
    await pag.waitForTimeout(6500)
    const janelas = await janelasAbertas(pag)
    assert.deepEqual(janelas.filter(j => /Será incluído|Consultando/.test(j.texto)), [], 'janela depois do ×')
  } finally { await r.fechar() }
})

test('T385, T447 – × no aviso da aba do SICAF, que arrasta pelo título: a busca para, a aba fecha e nada volta', { skip: FALTAM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: false })
    // Sem resultado na pesquisa: a aba fica esperando, como um site lento.
    const s = await sitesFalsos(r)
    await r.contexto.route(u => /consultarSituacaoFornecedor/.test(u.pathname), rota => rota.request().method() === 'POST' ? new Promise(() => {}) : rota.fallback())
    const pag = await comecarBusca(r, { SICAF: true, 'Simples Nacional': true, 'Consulta TCU': false, 'Instrumento de Cobrança': false })
    const aba = await abaDoSite(r, /comprasnet\.gov\.br/)
    assert.ok(aba, comConsola(r, 'aba do SICAF'))
    const aviso = await esperarJanela(aba, /buscando o SICAF/, 10000)
    assert.ok(aviso.janela, comConsola(r, aviso.janelas))
    assert.equal(aviso.janela.tipo, 'aviso-sicaf')
    assert.equal(aviso.janela.titulo || 'Consulta do SICAF', 'Consulta do SICAF')
    // Arrasta pelo título: o quadro muda de lugar (T447).
    const antes = await aba.evaluate(() => document.querySelector('[data-extensao-ifto="aviso-sicaf"]').shadowRoot.querySelector('.janela').getBoundingClientRect().toJSON())
    const caixa = await aba.locator('[data-extensao-ifto="aviso-sicaf"]').locator('.topo').first().boundingBox()
    assert.ok(caixa, 'sem a barra do título no aviso')
    {
      await aba.mouse.move(caixa.x + 20, caixa.y + caixa.height / 2)
      await aba.mouse.down()
      await aba.mouse.move(caixa.x - 200, caixa.y + 150, { steps: 5 })
      await aba.mouse.up()
      const depois = await aba.evaluate(() => document.querySelector('[data-extensao-ifto="aviso-sicaf"]').shadowRoot.querySelector('.janela').getBoundingClientRect().toJSON())
      assert.notDeepEqual([depois.x, depois.y], [antes.x, antes.y], 'o aviso não se moveu')
    }
    assert.ok(await clicarNoX(aba, 'aviso-sicaf'), 'sem o × no aviso')
    for (let i = 0; i < 30 && !aba.isClosed(); i++) await pag.waitForTimeout(200)
    assert.ok(aba.isClosed(), 'a aba do SICAF não fechou')
    assert.equal(await tarefaDoSicaf(r), null, 'tarefa ficou guardada')
    await pag.waitForTimeout(5000)
    const janelas = await janelasAbertas(pag)
    assert.deepEqual(janelas.filter(j => /Será incluído/.test(j.texto)), [], 'janela de resultado depois do ×')
    assert.ok(!s.pedidos.some(p => p.site === 'simples' && p.metodo === 'POST') && !r.contexto.pages().some(p => /consopt/.test(p.url())), 'seguiu para o Simples depois do ×')
  } finally { await r.fechar() }
})

test('T89, T91, T93 – SICAF sem responder: aviso de 45 s, "Pular" segue para o Simples; pular os dois não inclui nada; fechar a aba mostra "Não consultado"', { skip: FALTAM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: false })
    const s = await sitesFalsos(r)
    // SICAF e Simples "parados": a página abre e a pesquisa nunca responde.
    await r.contexto.route(u => /consultarSituacaoFornecedor|consultaoptantes/.test(u.pathname), rota => rota.request().method() === 'POST' ? new Promise(() => {}) : rota.fallback())
    let pag = await comecarBusca(r, { SICAF: true, 'Simples Nacional': true, 'Consulta TCU': false, 'Instrumento de Cobrança': true })
    assert.ok(await abaDoSite(r, /comprasnet\.gov\.br/), 'aba do SICAF')
    // 45 segundos sem passo: o teste volta a hora do último passo.
    for (let i = 0; i < 20 && !(await tarefaDoSicaf(r)); i++) await pag.waitForTimeout(250)
    let alerta = { janelas: [] }
    for (let i = 0; i < 10 && !alerta.janela; i++) {
      await r.fundo.evaluate(async () => { const { sicafTarefa: t } = await chrome.storage.local.get('sicafTarefa'); if (t) { t.ultimoPasso = Date.now() - 60000; await chrome.storage.local.set({ sicafTarefa: t }) } })
      alerta = await esperarJanela(pag, /O SICAF não responde há mais de 45 segundos/, 3500)
    }
    assert.ok(alerta.janela, comConsola(r, alerta.janelas))
    assert.ok(alerta.janela.botoes.includes('Pular o SICAF'), alerta.janela.botoes.join(', '))
    await clicarNaJanela(pag, 'Pular o SICAF')
    assert.ok(await abaDoSite(r, /consopt\.www8/), 'a busca não seguiu para o Simples')
    for (let i = 0; i < 40 && !(await janelasAbertas(pag)).some(j => j.botoes.includes('Pular o Simples Nacional')); i++) await pag.waitForTimeout(250)
    await clicarNaJanela(pag, 'Pular o Simples Nacional')
    // T93: os dois pulados: nada desta empresa para incluir (nem o Anexo).
    const fim = await esperarJanela(pag, /Não consultado: você pulou o Simples Nacional/, 20000)
    assert.ok(fim.janela, comConsola(r, fim.janelas))
    assert.match(fim.janela.texto, /SICAF: Não consultado: você pulou o SICAF\./, fim.janela.texto)
    assert.deepEqual(fim.janela.itens, [], 'T93: itens para incluir')
    assert.ok(!fim.janela.botoes.some(b => /^Incluir no processo/.test(b)), fim.janela.botoes.join(', '))
    // T91: nova busca; a pessoa fecha a aba do SICAF.
    pag = await comecarBusca(r, { SICAF: true, 'Simples Nacional': true, 'Consulta TCU': false, 'Instrumento de Cobrança': true })
    const aba = await abaDoSite(r, /comprasnet\.gov\.br/)
    await aba.close()
    const fechada = await esperarJanela(pag, /a aba do site foi fechada antes do fim/, 20000)
    assert.ok(fechada.janela, comConsola(r, fechada.janelas))
    assert.match(fechada.janela.texto, /SICAF: Não consultado: a aba do site foi fechada antes do fim\./)
    assert.match(fechada.janela.texto, /Simples Nacional: Não consultado: a aba do site foi fechada antes do fim\./)
    // O "Voltar" do E: do T91 só aparece quando há o que incluir; aqui (nada veio) a janela tem só "Fechar".
    assert.ok(s.pedidos.length > 0)
  } finally { await r.fechar() }
})

test('T271 – SICAF fora do ar antes da busca: pergunta com "Cancelar", "Pular o SICAF" e "Tentar assim mesmo"; pular segue com o Simples', { skip: FALTAM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: false })
    const s = await sitesFalsos(r, { foraDoAr: ['sicaf'] })
    const pag = await comecarBusca(r, { SICAF: true, 'Simples Nacional': true, 'Consulta TCU': false, 'Instrumento de Cobrança': false })
    const { janela, janelas } = await esperarJanela(pag, /O SICAF não está respondendo agora/, 15000)
    assert.ok(janela, comConsola(r, janelas))
    assert.deepEqual(janela.botoes.filter(b => /Cancelar|Pular|Tentar/.test(b)), ['Cancelar e voltar', 'Pular o SICAF', 'Tentar assim mesmo'])
    await clicarNaJanela(pag, 'Pular o SICAF')
    const fim = await esperarJanela(pag, /Será incluído:|Não consultado/, 60000)
    assert.ok(fim.janela, comConsola(r, fim.janelas))
    assert.match(fim.janela.texto, /SICAF: Não consultado: o SICAF não estava respondendo e você pulou\./, fim.janela.texto)
    assert.match(fim.janela.texto, /PDF do Simples Nacional obtido agora/, fim.janela.texto)
    assert.ok(!s.pedidos.some(p => p.site === 'sicaf' && p.metodo === 'POST'), 'pesquisou no SICAF pulado')
  } finally { await r.fechar() }
})

// ---------- Compras IFTO (outro sistema do campus): a ponte da extensão na página ----------
const COMPRAS_IFTO = 'https://compras-ifto-teste-v1-mbro.onrender.com'
// Página falsa do Compras IFTO: anota o que a extensão responde (window.recados) e envia peças como o botão "Enviar ao SEI".
const PAGINA_COMPRAS_IFTO = `<!DOCTYPE html><html><body><h1>Compras IFTO</h1><script>
window.recados = []
window.addEventListener('message', e => { if (e.data && e.data.origem === 'extensao-ifto') window.recados.push(e.data) })
window.enviar = (id, fase) => window.postMessage({ origem: 'compras-ifto', tipo: 'enviar-ao-sei', peca: { id, titulo: fase + ' – Pregão 90001/2026', fase, processo: '90001/2026', nup: '23236.000808/2025-95', html: '<p>Texto da ' + fase + '</p>' } }, location.origin)
</script></body></html>`
async function abrirComprasIfto (r) {
  await r.contexto.route(u => u.origin === COMPRAS_IFTO, rota => rota.fulfill(pagina(PAGINA_COMPRAS_IFTO)))
  const p = await r.contexto.newPage()
  p.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  await p.goto(COMPRAS_IFTO + '/processos/1/termo-de-referencia')
  return p
}
const recados = p => p.evaluate(() => window.recados)

test('T96, T97 – Compras IFTO: a ponte só com a permissão própria; as peças enviadas chegam à extensão sem duplicar', async () => {
  const r = await abrirNavegador()
  try {
    // Sem a permissão própria do Compras IFTO (anotada no clique do botão das configurações): a ponte não entra.
    // A cópia da extensão deste arquivo já vem com todos os sites liberados: o fundo finge que o Compras IFTO não está.
    await r.fundo.evaluate(() => {
      const p = chrome.permissions
      globalThis.permissoesOriginais = { getAll: p.getAll.bind(p), contains: p.contains.bind(p) }
      p.getAll = async () => { const t = await globalThis.permissoesOriginais.getAll(); return { ...t, origins: t.origins.filter(o => !/compras-ifto/.test(o)) } }
      p.contains = async () => false
    })
    let compras = await abrirComprasIfto(r)
    await compras.waitForTimeout(1500)
    assert.deepEqual(await recados(compras), [], 'T96: a ponte entrou sem a permissão')
    await r.fundo.evaluate(() => { Object.assign(chrome.permissions, globalThis.permissoesOriginais); return chrome.storage.local.set({ permissoesProprias: { comprasIfto: true } }) })
    await compras.close()
    compras = await abrirComprasIfto(r)
    for (let i = 0; i < 20 && !(await recados(compras)).length; i++) await compras.waitForTimeout(200)
    assert.equal((await recados(compras))[0]?.tipo, 'pronta', comConsola(r, 'T96: a página não soube da extensão'))
    // T97: duas fases e a mesma de novo.
    for (const [id, fase] of [['1-dfd', 'DFD'], ['1-tr', 'Termo de Referência'], ['1-tr', 'Termo de Referência']]) {
      await compras.evaluate(([id, fase]) => window.enviar(id, fase), [id, fase])
      await compras.waitForTimeout(400)
    }
    const respostas = (await recados(compras)).filter(x => x.tipo === 'peca-recebida')
    assert.deepEqual(respostas.map(x => [x.id, x.ok, x.total]), [['1-dfd', true, 1], ['1-tr', true, 2], ['1-tr', true, 2]], comConsola(r, respostas))
  } finally { await r.fechar() }
})

const PECAS = ['DFD', 'Termo de Referência'].map((fase, i) => ({ id: '1-' + i, titulo: fase + ' – Pregão 90001/2026', fase, processo: '90001/2026', nup: '23236.000808/2025-95', html: '<p>Texto</p>', chegou: Date.now() }))
test('T97, T103 – Peças do Compras IFTO no SEI: sem botão fora da CCL; com "Sempre ligada", "2 peças do Compras IFTO" abre a lista e "Tirar da lista" tira uma', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    // As peças já na lista da extensão (o envio pelo Compras IFTO está no teste acima).
    await r.fundo.evaluate(pecas => chrome.storage.local.set({ pecasCompras: pecas }), PECAS)
    let sei = await abrirSei(r, DUAS_FATURAS)
    await esperarBotao(sei, /– Buscar$/)
    assert.ok(!(await botoesDaBarra(sei)).some(b => /Compras IFTO/.test(b)), 'T103: botão fora da CCL')
    await configurar(r, { comprasIfto: 'sempre' })
    sei = await abrirSei(r, DUAS_FATURAS)
    const { achado, lista } = await esperarBotao(sei, /peças do Compras IFTO/)
    assert.equal(achado, '2 peças do Compras IFTO', comConsola(r, 'barra: ' + lista.join(', ')))
    await clicarNaBarra(sei, /peças do Compras IFTO/)
    const { janela } = await esperarJanela(sei, /Escolha a peça/, 5000)
    assert.ok(janela, 'lista de peças')
    assert.equal((janela.texto.match(/Tirar da lista/g) || []).length, 2, janela.texto)
    await sei.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelector('button.pequeno').click())
    let pecas = []
    for (let i = 0; i < 20; i++) { pecas = await r.fundo.evaluate(async () => (await chrome.storage.local.get('pecasCompras')).pecasCompras || []); if (pecas.length === 1) break; await sei.waitForTimeout(200) }
    assert.equal(pecas.length, 1, 'Tirar da lista')
    const depois = await esperarBotao(sei, /^1 peça do Compras IFTO$/, 5000)
    assert.ok(depois.achado, 'barra depois de tirar: ' + depois.lista.join(', '))
  } finally { await r.fechar() }
})

// ---------- Entrada no Compras.gov.br (sem login): Entrar com Gov.br → Área de Trabalho → menu do nome → SICAF ----------
const LOGIN_COMPRAS = 'pagina-compras/Faça o Login no Compras.gov.br.html'
const AREA_DE_TRABALHO = 'pagina-compras/Compras.gov.br - Área de Trabalho.html'
// Área de Trabalho falsa: o menu do nome abre a lista de sistemas (com rolagem); "SICAF" abre o endereço de entrada
// numa janela nova, como o site (o login de verdade com Gov.br fica no teste manual).
const SCRIPT_AREA = `document.getElementById('avatar-dropdown-trigger').addEventListener('click', () => {
  if (document.querySelector('.systems')) return
  const lista = document.createElement('div')
  lista.className = 'systems'
  lista.style.cssText = 'position:fixed;top:60px;right:10px;width:250px;height:120px;overflow:auto;background:#fff;z-index:9'
  for (let i = 0; i < 12; i++) lista.insertAdjacentHTML('beforeend', '<button class="system" style="display:block;height:30px">Sistema ' + i + '</button>')
  lista.insertAdjacentHTML('beforeend', '<button class="system" style="display:block;height:30px">SICAF</button>')
  lista.lastChild.addEventListener('click', () => { window.cliqueNoSicaf = true; window.open('https://www3.comprasnet.gov.br/sicaf-web/private/index.jsf?entrada=1') })
  document.body.append(lista)
})`
async function entradaFalsa (r, s) {
  await r.contexto.route(u => /^(comprasnet\.gov\.br|cnetmobile\.estaleiro\.serpro\.gov\.br)$/.test(u.hostname) || (u.hostname === 'www3.comprasnet.gov.br' && !s.logado), async rota => {
    const url = new URL(rota.request().url())
    s.pedidos.push({ site: url.hostname, metodo: rota.request().method(), caminho: url.pathname, corpo: '' })
    if (url.hostname === 'www3.comprasnet.gov.br') return rota.fulfill({ status: 302, headers: { location: 'https://www3.comprasnet.gov.br/sicaf-web/acessoNegado.jsf' } })
    if (/loginportaluasg/i.test(url.pathname)) {
      // "Entrar com Gov.br": o login de verdade fica fora; o teste já volta "logado" na Área de Trabalho.
      const html = limpar(textoSalvo(LOGIN_COMPRAS)).replace(/class="br-button is-primary"/, 'class="br-button is-primary" id="entrarGovBr"')
      return rota.fulfill(pagina(comScript(html, "document.getElementById('entrarGovBr').addEventListener('click', e => { e.preventDefault(); window.cliqueEntrar = true; location.href = 'https://cnetmobile.estaleiro.serpro.gov.br/comprasnet-area-trabalho-web/seguro/governo/area-trabalho' })")))
    }
    if (/area-trabalho/.test(url.pathname)) { s.logado = true; return rota.fulfill(pagina(comScript(limpar(textoSalvo(AREA_DE_TRABALHO)), SCRIPT_AREA))) }
    return rota.fulfill(pagina('<html><body></body></html>'))
  })
}

test('T187, T299, T307 – Sem login no Compras.gov.br: Entrar com Gov.br, "Abrindo o SICAF…" na Área de Trabalho, menu do nome rolado até "SICAF" e a busca continua até o PDF', { skip: FALTAM || faltam(LOGIN_COMPRAS, AREA_DE_TRABALHO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: false })
    const s = await sitesFalsos(r)
    await entradaFalsa(r, s)
    const pag = await comecarBusca(r, { SICAF: true, 'Simples Nacional': false, 'Consulta TCU': false, 'Instrumento de Cobrança': false })
    const area = await abaDoSite(r, /area-trabalho/, 20000)
    assert.ok(area, comConsola(r, { pedidos: s.pedidos.map(p => p.site + p.caminho) }))
    const aviso = await esperarJanela(area, /Abrindo o SICAF…/, 10000)
    assert.ok(aviso.janela, comConsola(r, aviso.janelas))
    const { janela, janelas } = await esperarJanela(pag, /PDF do SICAF obtido agora|SICAF: (?!\d)/, 60000)
    assert.ok(janela, comConsola(r, { janelas, pedidos: s.pedidos.map(p => p.site + ' ' + p.caminho) }))
    assert.match(janela.texto, /PDF do SICAF obtido agora/, comConsola(r, janela.texto))
    // Passou pela entrada de uso único do menu e só depois pela Situação do Fornecedor.
    const caminhos = s.pedidos.map(p => p.caminho)
    assert.ok(caminhos.indexOf('/sicaf-web/private/index.jsf') < caminhos.lastIndexOf('/sicaf-web/private/geral/consultarSituacaoFornecedor.jsf'), caminhos.join(', '))
  } finally { await r.fechar() }
})
