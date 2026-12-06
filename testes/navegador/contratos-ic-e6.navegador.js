// Grupo E (spec testes-no-navegador): Sicaf, Consulta e Instrumento de Cobrança incluídos de uma vez (T373). Sites de fora e janelas copiados de ic-sites-folha.navegador.js.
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
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, textoSalvo, comConsola, seiFalso, esperar } = require('./ajudantes.js')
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

// ---------- T373: o Instrumento de Cobrança salvo chega com a janela "Incluir no processo" aberta ----------
// A parte do cadastro no Contratos.gov.br (sem o aviso do Simples) fica no teste de leitura do cadastro; aqui vale o lado do SEI.
const CONTRATO_FATURAS = { id: '777001', processo: '23236.000808/2025-95', tipoLista: 'PRESTAÇÃO DE SERVIÇOS', contrato: '00001/2026', cnpj: CNPJ_F, fornecedor: NOME }
test('T373 – Com a janela "Incluir no processo" aberta, o Instrumento de Cobrança salvo não abre outra janela: ganha o aviso verde "Instrumento de Cobrança nº … salvo", o Anexo da nota diz "(com o PDF)" e entram Sicaf, Consulta e um Anexo por nota (o da nota com o PDF)', { skip: FALTAM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: false, copiaSicaf: false, copiaConsulta: false, contratosIc: [CONTRATO_FATURAS] })
    await sitesFalsos(r)
    await seiFalso(r)
    const pag = await comecarBusca(r, TODAS)
    const { janela, janelas } = await esperarJanela(pag, /Será incluído:/, 60000)
    assert.ok(janela, comConsola(r, janelas))
    // A busca no site já passou (a nota ficou com Anexo em branco); liga o Instrumento de Cobrança para o recado do cadastro salvo valer.
    await configurar(r, { instrumentoCobranca: true })
    await pag.waitForTimeout(1000)
    const antes = (await janelasAbertas(pag)).filter(j => j.tipo === 'janela').length
    const ic = pdf(['Visualizar Instrumentos de cobrança :: Contratos.gov.br', 'Número: 17/2026', 'Fatura 2094'])
    const entregue = await r.fundo.evaluate(async arquivo => {
      const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' }) // eslint-disable-line no-undef
      return chrome.tabs.sendMessage(aba.id, { tipo: 'icSalvo', processo: '23236.000808/2025-95', contratoId: '777001', numero: '2094', ic: { arquivo, nomeDoArquivo: 'IC_2094.pdf', numero: '17/2026', situacao: 'Pendente', valor: 'R$ 100,00' } }, { frameId: 0 }) // eslint-disable-line no-undef
    }, ic.toString('base64'))
    assert.ok(entregue && entregue.recebido, comConsola(r, 'recado do IC salvo não recebido: ' + JSON.stringify(entregue)))
    const com = (await esperarJanela(pag, /Instrumento de Cobrança nº 17\/2026 salvo no Contratos\.gov\.br/, 20000)).janela
    assert.ok(com, comConsola(r, await janelasAbertas(pag)))
    const todas = (await janelasAbertas(pag)).filter(j => j.tipo === 'janela')
    assert.equal(todas.length, antes, 'abriu outra janela: ' + todas.map(j => j.texto.slice(0, 60)).join(' | '))
    assert.ok(com.itens.some(i => /Instrumento de Cobrança Fatura nº 2094.*\(com o PDF\)/.test(i)), 'o Anexo da nota não ganhou o PDF: ' + com.itens.join(' | '))
    assert.ok(com.itens.some(i => /Instrumento de Cobrança Fatura nº 2126(?!.*com o PDF)/.test(i)), 'o Anexo da outra nota deve seguir em branco: ' + com.itens.join(' | '))
    const botao = com.botoes.find(b => /^Incluir no processo/.test(b))
    assert.ok(botao, com.botoes.join(', '))
    await clicarNaJanela(pag, botao)
    const pronto = await esperarJanela(pag, /Pronto\. Incluídos/, 60000)
    assert.ok(pronto.janela, comConsola(r, pronto.janelas))
    assert.deepEqual(r.salvos.map(s => semAcento(s.txtNomeArvore)), ['EMPRESA DAS FATURAS LTDA', 'Simples Nacional EMPRESA DAS FATURAS LTDA', semAcento('Instrumento de Cobrança Fatura nº 2094'), semAcento('Instrumento de Cobrança Fatura nº 2126')], comConsola(r, r.salvos.map(s => s.txtNomeArvore)))
    assert.deepEqual(r.salvos.map(s => Boolean(s.hdnAnexos)), [true, true, true, false], 'PDF no Sicaf, na Consulta e no Anexo da nota 2094 (o da 2126 em branco)')
    assert.equal(r.enviados.length, 3, 'três PDFs enviados: ' + r.enviados.join(', '))
  } finally { await r.fechar() }
})
const semAcento = t => t.replace(/[^ -~]/g, '?')

// ---------- Testes sem arquivo salvo (ver "ARQUIVOS QUE FALTAM" do relatório do grupo E) ----------
test('T392 – Folha criada: competência (mês seguinte ou anterior), empenho com ou sem link e cabeçalho "CONSULTA TCU"', { skip: 'falta arquivo: página do editor (Alterar Documento) da cópia da Folha de Encaminhamento, com a tabela' }, () => {})
test('T431 – IC lê a nota com outro número no nome do SEI (7.921.421 × 007.921.42)', { skip: 'falta arquivo: processo 23236.021491/2026-10 (ateste 3400587) e o PDF da nota 7.921.421' }, () => {})
test('T432 – IC: valor do ateste sem ponto de milhar (R$ 4.391,80) não gera aviso "Confira antes de criar"', { skip: 'falta arquivo: processo 23236.021491/2026-10 (ateste 3400587) e o PDF da nota 7.921.421' }, () => {})
