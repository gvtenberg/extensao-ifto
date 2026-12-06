// Spec testes-no-navegador (etapas 3, 6 e 7): inclusão no processo depois da busca (SICAF, Simples), Instrumento de Cobrança
// no Contratos.gov.br e Folha de Encaminhamento. Sites de fora servidos por este arquivo (copiado de sites-externos).
/* global Event */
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
const { abrirNavegador, abrirSei, copiarProcesso, botoesDaBarra, configurar, faltam, textoSalvo, comConsola, seiFalso, esperar } = require('./ajudantes.js')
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
const TODAS = { SICAF: true, 'Simples Nacional': true, 'Consulta TCU': false, 'Instrumento de Cobrança': true }

const semAcento = t => t.replace(/[^ -~]/g, '?')

test('T73, T80 – Incluir no processo depois da busca: Sicaf com PDF, Consulta Simples com PDF e um Anexo em branco por nota, sem erro; o botão das notas some', { skip: FALTAM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: false, copiaSicaf: false, copiaConsulta: false })
    await sitesFalsos(r)
    await seiFalso(r)
    const pag = await comecarBusca(r, TODAS)
    const { janela, janelas } = await esperarJanela(pag, /Será incluído:/, 60000)
    assert.ok(janela, comConsola(r, janelas))
    assert.deepEqual(r.salvos, [], 'gravou antes do clique')
    const botao = janela.botoes.find(b => /^Incluir no processo/.test(b))
    assert.ok(botao, 'sem o botão de incluir: ' + janela.botoes.join(', '))
    await clicarNaJanela(pag, botao)
    const pronto = await esperarJanela(pag, /Pronto\. Incluídos/, 60000)
    assert.ok(pronto.janela, comConsola(r, pronto.janelas))
    assert.ok(!/404|erro/i.test(pronto.janela.texto), 'mensagem de erro: ' + pronto.janela.texto)
    // T73/T80: nomes na árvore e quais levam o PDF (Sicaf e Consulta) ou ficam em branco (Anexos).
    assert.deepEqual(r.salvos.map(s => semAcento(s.txtNomeArvore)), ['EMPRESA DAS FATURAS LTDA', 'Simples Nacional EMPRESA DAS FATURAS LTDA', semAcento('Instrumento de Cobrança Fatura nº 2094'), semAcento('Instrumento de Cobrança Fatura nº 2126')], comConsola(r, r.salvos.map(s => s.txtNomeArvore)))
    assert.deepEqual(r.salvos.map(s => Boolean(s.hdnAnexos)), [true, true, false, false], 'PDF no Sicaf e na Consulta; Anexos em branco')
    assert.equal(r.enviados.length, 2, 'dois PDFs enviados: ' + r.enviados.join(', '))
    assert.ok(r.enviados.every(n => /\.pdf$/i.test(n)), r.enviados.join(', '))
    // T80: o botão da barra some (as notas já têm SICAF e Simples).
    await esperar(pag, async () => !(await botoesDaBarra(pag)).some(b => /– Buscar$/.test(b)), 40)
    assert.ok(!(await botoesDaBarra(pag)).some(b => /– Buscar$/.test(b)), 'botão ficou: ' + (await botoesDaBarra(pag)).join(', '))
  } finally { await r.fechar() }
})

test('T82 – "Sempre ligada": "Incluir SICAF" na barra, CNPJ digitado e só o Sicaf com o PDF é incluído, sem Consulta nem Anexo', { skip: FALTAM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { incluirSicaf: 'sempre', documentosCnpj: 'sicaf', instrumentoCobranca: false, copiaSicaf: false })
    await sitesFalsos(r)
    await seiFalso(r)
    const pag = await abrirSei(r, DUAS_FATURAS, { arquivos: ARQUIVOS_FATURAS })
    const { achado, lista } = await esperarBotao(pag, /^Incluir SICAF$/)
    assert.ok(achado, 'barra: ' + lista.join(', '))
    assert.ok(!lista.some(b => /– Buscar$/.test(b)), 'aviso de notas na barra: ' + lista.join(', '))
    await clicarNaBarra(pag, /^Incluir SICAF$/)
    assert.ok((await esperarJanela(pag, /CNPJ da empresa/, 10000)).janela, comConsola(r, 'janela do CNPJ'))
    await pag.evaluate(cnpj => {
      const campo = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelector('input[type="text"]')
      campo.value = cnpj
      campo.dispatchEvent(new Event('input'))
    }, CNPJ_F)
    await pag.waitForTimeout(300)
    await clicarNaJanela(pag, 'Incluir')
    const antes = await esperarJanela(pag, /Será incluído:/, 60000)
    assert.ok(antes.janela, comConsola(r, antes.janelas))
    await clicarNaJanela(pag, 'Incluir no processo (1)')
    await esperar(pag, async () => r.salvos.length > 0, 100)
    await pag.waitForTimeout(1500)
    assert.deepEqual(r.salvos.map(s => s.txtNomeArvore), ['EMPRESA DAS FATURAS LTDA'], 'só o Sicaf')
    assert.ok(r.salvos[0].hdnAnexos, 'com o PDF')
  } finally { await r.fechar() }
})

// ---------- Folha de Encaminhamento (etapa 3) ----------
const FOLHA_PENDENTE = 'paginas-sei/processo-folha-pendente.html'
const SEM_FOLHA = 'paginas-sei/processo-sem-folha.html'
const EMPENHO_195 = 'paginas-sei/empenho-2026NE195.pdf'
const FALTAM_FOLHA = faltam(FOLHA_PENDENTE, SEM_FOLHA, EMPENHO_195, 'paginas-sei/ateste-materiais.html', 'notas-fiscais/NOTA_1.pdf')
// BUG: o botão "Folha de Encaminhamento" nasce escondido (barra.botao) e nada o mostra (falta barra.mostrar);
// aqui o teste clica no botão escondido para provar o resto.
const ARQUIVOS_FOLHA = { 'Nota Fiscal 000.037.203 Qualividros': 'notas-fiscais/NOTA_1.pdf', 'Ateste Fatura Materiais 3400679': 'paginas-sei/ateste-materiais.html', 'Empenho (-) n': EMPENHO_195 }
async function abrirFolha (r, rel = FOLHA_PENDENTE) {
  const pag = await abrirSei(r, rel, { arquivos: ARQUIVOS_FOLHA })
  await esperar(pag, () => pag.evaluate(() => Boolean(document.querySelector('[data-extensao-ifto="barra"]'))), 40)
  await pag.waitForTimeout(500)
  await pag.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].filter(b => /Folha de Encaminhamento/.test(b.textContent)).forEach(b => b.click()))
  return pag
}

test('T390 – botão da Folha de Encaminhamento aparece na barra num processo da CGOC', { skip: FALTAM_FOLHA }, async () => {
  const r = await abrirNavegador()
  try {
    const pag = await abrirSei(r, FOLHA_PENDENTE)
    const { achado, lista } = await esperarBotao(pag, /^Folha de Encaminhamento$/)
    assert.ok(achado, 'barra: ' + lista.join(', '))
  } finally { await r.fechar() }
})

const lerFolha = pag => janelasAbertas(pag).then(l => l.find(j => j.titulo === 'Folha de Encaminhamento'))
const fecharFolha = async (pag, como) => {
  if (como === 'Esc') await pag.keyboard.press('Escape')
  else if (como === '×') await clicarNoX(pag, 'janela')
  else await clicarNaJanela(pag, 'Cancelar')
  await esperar(pag, async () => !(await lerFolha(pag)), 20)
}

test('T390 – Janela da Folha de Encaminhamento: nota (número, empresa em maiúsculas, data), Sicaf e Consulta com os números SEI, aviso do que falta; nada é criado; ×, Esc e Cancelar fecham', { skip: FALTAM_FOLHA }, async () => {
  const r = await abrirNavegador()
  try {
    const pag = await abrirFolha(r)
    const folha = (await esperarJanela(pag, /Nota \d+/, 40000)).janela
    assert.ok(folha, comConsola(r, 'janela da Folha'))
    assert.match(folha.itens[0], /^Nota 7600 – QUALIVIDROS – emitida em 26\/11\/2026 · .*Sicaf 3412490 · simples nacional 3412491/, folha.itens[0])
    assert.ok(folha.amarelos.some(a => /não encontrei o ateste/.test(a)), 'aviso amarelo do que falta: ' + folha.amarelos.join(' | '))
    assert.ok(r.consola.some(l => /Folha de Encaminhamento: dados lidos/.test(l)), comConsola(r, 'linha do console'))
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [], 'criou algo no SEI')
    for (const como of ['×', 'Esc', 'Cancelar']) {
      await fecharFolha(pag, como)
      assert.ok(!(await lerFolha(pag)), como + ' não fechou a janela')
      await pag.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(b => /Folha de Encaminhamento/.test(b.textContent)).click())
      await esperarJanela(pag, /Nota \d+/, 40000)
    }
  } finally { await r.fechar() }
})

test('Processo sem Folha (parte do primeiro passo do T395): a janela pede o número SEI de uma Folha de outro processo para servir de modelo', { skip: FALTAM_FOLHA }, async () => {
  const r = await abrirNavegador()
  try {
    const pag = await abrirFolha(r, SEM_FOLHA)
    const folha = (await esperarJanela(pag, /Não há Folha|Digite o número/, 40000)).janela
    assert.ok(folha, comConsola(r, 'janela da Folha'))
    assert.match(folha.texto, /Não há Folha de Encaminhamento neste processo\. Digite o número SEI de uma Folha de outro processo, para servir de modelo/, folha.texto)
    assert.ok(folha.botoes.includes('Criar Folha de Encaminhamento'), folha.botoes.join(', '))
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [], 'criou algo no SEI')
  } finally { await r.fechar() }
})

// v0.49.0 (spec ateste-nao-confiavel, etapa 4, D4, D9): a nota de empenho (PDF) vale mais que o ateste. Cópia do processo em que o
// "Despacho 98" da árvore passa a se chamar "Empenho 2026NE196" (o PDF dele é a nota de empenho salva, da L. DE NARDIN).
// A nota do processo é da Qualividros: a empresa difere, e a pessoa escolhe. Nada é criado no SEI.
const EMPENHO_196 = 'paginas-sei/NE_158336_2026NE000196_v002_47363565000105_20261029164339.pdf'
test('T538 – Folha de Encaminhamento: sem a nota de empenho, aviso e campo do número SEI; com ela, empresa diferente do ateste = escolha com o PDF marcado', { skip: faltam(FOLHA_PENDENTE, EMPENHO_196, 'paginas-sei/ateste-materiais.html', 'notas-fiscais/NOTA_1.pdf') }, async () => {
  const copia = copiarProcesso(FOLHA_PENDENTE, 'empenho-folha', [[/Despacho 98 \(3396602\)/g, 'Empenho 2026NE196 (3396602)']])
  const r = await abrirNavegador()
  try {
    const pag = await abrirSei(r, copia.rel, { arquivos: { ...ARQUIVOS_FOLHA, 'Empenho 2026NE196': EMPENHO_196 } })
    await esperar(pag, () => pag.evaluate(() => Boolean(document.querySelector('[data-extensao-ifto="barra"]'))), 40)
    await pag.waitForTimeout(500)
    await pag.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].filter(b => /Folha de Encaminhamento/.test(b.textContent)).forEach(b => b.click()))
    const sem = (await esperarJanela(pag, /Nota \d+/, 40000)).janela
    assert.ok(sem, comConsola(r, 'janela da Folha'))
    assert.match(sem.texto, /Não encontrei a nota de empenho no processo\./, sem.texto)
    assert.ok(sem.texto.includes('Número SEI da nota de empenho'), sem.texto)
    // O número SEI do documento "Empenho 2026NE196": a nota de empenho entra, com a empresa do PDF e o empenho dele.
    await pag.evaluate(() => {
      const raiz = document.querySelector('[data-extensao-ifto="janela"]').shadowRoot
      raiz.querySelector('input[placeholder="Ex.: 3384844"]').value = '3396602'
      ;[...raiz.querySelectorAll('button')].find(b => b.textContent === 'Usar').click()
    })
    const com = (await esperarJanela(pag, /empresa diferente entre a nota de empenho e o ateste/, 20000)).janela
    assert.ok(com, comConsola(r, 'janela com a escolha'))
    assert.match(com.itens[0], /L\. DE NARDIN LTDA .* empenho 2026NE196/, 'o valor do PDF vem marcado: ' + com.itens[0])
    assert.ok(com.texto.includes('(nota de empenho)') && com.texto.includes('(ateste)'), com.texto)
    // A pessoa escolhe o do ateste: a linha da nota volta à empresa de antes.
    await pag.evaluate(() => {
      const raiz = document.querySelector('[data-extensao-ifto="janela"]').shadowRoot
      const marca = [...raiz.querySelectorAll('label.escolha')].find(l => l.textContent.includes('(ateste)')).querySelector('input')
      marca.click()
    })
    await esperar(pag, async () => /QUALIVIDROS/.test((await lerFolha(pag)).itens[0]), 20)
    assert.ok(r.consola.some(l => /Folha de Encaminhamento: nota de empenho: nota .*a pessoa escolheu empresa do ateste/.test(l)), comConsola(r, 'linha do console'))
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [], 'criou algo no SEI')
  } finally { await r.fechar(); copia.apagar() }
})

// ---------- Instrumento de Cobrança: botão do SEI com contrato salvo ----------
const PROCESSO_IC = 'paginas-sei/SEI - 23236.010039_2022-91.html'
const CONTRATO_SALVO = { id: '144270', processo: '23236.010039/2022-91', tipoLista: 'PRESTAÇÃO DE SERVIÇOS', contrato: '00011/2022', cnpj: '', fornecedor: 'RG SEGURANCA E VIGILANCIA LTDA' }

test('Instrumento de Cobrança com contrato salvo: a janela confere a nota e abre a procura no Contratos.gov.br (parte do T337/T336, sem escrever em lugar nenhum)', { skip: faltam(PROCESSO_IC, 'notas-fiscais/NOTA_1238___IFTO_PALMAS.pdf') }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true, contratosIc: [CONTRATO_SALVO] })
    const pag = await abrirSei(r, PROCESSO_IC, { arquivos: { 'Nota fiscal n': 'notas-fiscais/NOTA_1238___IFTO_PALMAS.pdf' } })
    const { achado, lista } = await esperarBotao(pag, /^Instrumento de Cobrança$/)
    assert.ok(achado, comConsola(r, lista))
    await clicarNaBarra(pag, /^Instrumento de Cobrança$/)
    const { janela, janelas } = await esperarJanela(pag, /Procurando no Contratos\.gov\.br o Instrumento de Cobrança da nota 1238/, 30000)
    assert.ok(janela, comConsola(r, janelas))
    assert.ok(janela.botoes.includes('Pular o Contratos.gov.br'), janela.botoes.join(', '))
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [], 'gravou no SEI')
  } finally { await r.fechar() }
})
