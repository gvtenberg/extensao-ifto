// Grupo E (spec testes-no-navegador): Sicaf, Consulta e Instrumento de Cobrança incluídos de uma vez (T373). Sites de fora e janelas copiados de ic-sites-folha.navegador.js.
/* global Event */
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')

// O navegador do teste não consegue dar as permissões opcionais (o Chromium só dá com o clique da pessoa e a pergunta
// dele). Sem elas a extensão não põe scripts nas abas do SICAF e do Simples: a cópia da extensão deste processo já vem
// com os sites e "downloads" liberados.
require('./ajudantes.js').liberarPermissoesOpcionais()
const { abrirNavegador, abrirSei, configurar, faltam, textoSalvo, comConsola, seiFalso, esperar, lerSalvo } = require('./ajudantes.js')
const { esperarBotao, clicarNaBarra, janelasDosSites: janelasAbertas, esperarJanelaComTexto, clicarNaJanelaComTexto, marcarCaixas } = require('./ajudantes-janelas.js')
const { listaFalsa, LISTA_TODOS, VISUALIZAR_1238 } = require('./ic-d-comum.js')
const e4 = require('./ic-e4-comum.js') // o cadastro do Contratos.gov.br com os scripts do site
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

// Serve SICAF, Simples Nacional e TCU. s: { falhasSicaf, simplesErro, foraDoAr: ['sicaf'|'simples'], demoraTcu, pdfSicaf, optante (a consulta diz que a empresa é optante) }.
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
      const resultado = s.optante ? html.replace(/N[ÃA]O optante pelo Simples Nacional/g, 'Optante pelo Simples Nacional desde 01/01/2020') : html
      if (s.optante) assert.notEqual(resultado, html, 'a página salva mudou: sem "NÃO optante pelo Simples Nacional"')
      return rota.fulfill(pagina(comScript(limpar(resultado), SCRIPT_SIMPLES)))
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

function esperarJanela (pag, padrao, tempo = 30000) { return esperarJanelaComTexto(pag, padrao, tempo, janelasAbertas) }
function clicarNaJanela (pag, texto) { return clicarNaJanelaComTexto(pag, texto, janelasAbertas) }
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

// ---------- T373: o Instrumento de Cobrança salvo chega com a janela "Incluir no processo" aberta ----------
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
    assert.ok(com.itens.some(i => /Instrumento de Cobrança Fatura nº 2\.094.*\(com o PDF\)/.test(i)), 'o Anexo da nota não ganhou o PDF: ' + com.itens.join(' | '))
    assert.ok(com.itens.some(i => /Instrumento de Cobrança Fatura nº 2\.126(?!.*com o PDF)/.test(i)), 'o Anexo da outra nota deve seguir em branco: ' + com.itens.join(' | '))
    const botao = com.botoes.find(b => /^Incluir no processo/.test(b))
    assert.ok(botao, com.botoes.join(', '))
    await clicarNaJanela(pag, botao)
    const pronto = await esperarJanela(pag, /Pronto\. Incluídos/, 60000)
    assert.ok(pronto.janela, comConsola(r, pronto.janelas))
    assert.deepEqual(r.salvos.map(s => semAcento(s.txtNomeArvore)), ['EMPRESA DAS FATURAS LTDA', 'Simples Nacional EMPRESA DAS FATURAS LTDA', semAcento('Instrumento de Cobrança Fatura nº 2.094'), semAcento('Instrumento de Cobrança Fatura nº 2.126')], comConsola(r, r.salvos.map(s => s.txtNomeArvore)))
    assert.deepEqual(r.salvos.map(s => Boolean(s.hdnAnexos)), [true, true, true, false], 'PDF no Sicaf, na Consulta e no Anexo da nota 2094 (o da 2126 em branco)')
    assert.equal(r.enviados.length, 3, 'três PDFs enviados: ' + r.enviados.join(', '))
  } finally { await r.fechar() }
})

// O Contratos.gov.br do contrato das faturas: a lista salva (a nota 1238 dela vira a 2094) só tem a nota depois de r.salvouNoSite.
const LISTA_IC = `/meus-contratos/${CONTRATO_FATURAS.id}/instrumento-cobranca`
async function contratosDasFaturas (r) {
  await e4.servirCadastro(r)
  r.estado.respostas.itens = [e4.ITENS[0]]
  r.estado.paginas[LISTA_IC] = () => listaFalsa(r.salvouNoSite ? '' : ' 1238 ').replace(/144270/g, CONTRATO_FATURAS.id).replace(/\b1238\b/g, '2094')
  r.estado.paginas[LISTA_IC + '/2532566/show'] = () => limpar(lerSalvo(VISUALIZAR_1238))
}
const abaDoCadastro = async (r, pag) => {
  const achar = () => r.contexto.pages().find(p => p.url().includes(LISTA_IC + '/create'))
  await esperar(pag, async () => Boolean(achar()), 400)
  assert.ok(achar(), comConsola(r, r.contexto.pages().map(p => p.url())))
  return achar()
}
const FALTAM_IC = FALTAM || faltam(e4.CADASTRO, LISTA_TODOS, VISUALIZAR_1238)
const janelasDoSei = async pag => (await janelasAbertas(pag)).filter(j => j.tipo === 'janela')

test('T373 – Os três documentos de uma vez, do pedido ao SEI: o cadastro usa a Consulta que a busca acabou de fazer (optante "Sim", sem aviso); depois de salvar no site, a janela aberta ganha o PDF e entram Sicaf, Consulta e um só Anexo da nota', { skip: FALTAM_IC }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true, copiaSicaf: false, copiaConsulta: false, contratosIc: [CONTRATO_FATURAS] })
    await sitesFalsos(r, { optante: true })
    await contratosDasFaturas(r)
    await seiFalso(r)
    const pag = await comecarBusca(r, TODAS)
    const aba = await abaDoCadastro(r, pag)
    const q = await e4.esperarFim(aba)
    assert.match(q && q.texto, /Cadastro preenchido \(não salvo\)/, comConsola(r, q))
    assert.doesNotMatch(q.texto, /Consulta do Simples Nacional|não encontrei na Consulta/, 'aviso da Consulta: ' + q.texto)
    const campos = await e4.valores(aba)
    assert.deepEqual([campos.numero, String(campos.optante_simples).trim()], ['2094', 'Sim'], comConsola(r, 'cadastro'))
    const { janela, janelas } = await esperarJanela(pag, /Será incluído:/, 60000)
    assert.ok(janela, comConsola(r, janelas))
    assert.ok(!janela.itens.some(i => /Fatura nº 2\.094.*\(com o PDF\)/.test(i)), 'o PDF antes de salvar: ' + janela.itens.join(' | '))
    const antes = (await janelasDoSei(pag)).length
    // A pessoa salva: o site volta à lista do contrato, agora com o Instrumento da nota.
    r.salvouNoSite = true
    await aba.goto('https://contratos.sistema.gov.br' + LISTA_IC)
    const com = (await esperarJanela(pag, /Instrumento de Cobrança nº \S+ salvo no Contratos\.gov\.br/, 60000)).janela
    assert.ok(com, comConsola(r, await janelasAbertas(pag)))
    assert.equal((await janelasDoSei(pag)).length, antes, 'abriu outra janela')
    assert.ok(com.itens.some(i => /Instrumento de Cobrança Fatura nº 2\.094.*\(com o PDF\)/.test(i)), 'o Anexo da nota não ganhou o PDF: ' + com.itens.join(' | '))
    await clicarNaJanela(pag, com.botoes.find(b => /^Incluir no processo/.test(b)))
    const pronto = await esperarJanela(pag, /Pronto\. Incluídos/, 60000)
    assert.ok(pronto.janela, comConsola(r, pronto.janelas))
    assert.deepEqual(r.salvos.map(s => [semAcento(s.txtNomeArvore), Boolean(s.hdnAnexos)]), [['EMPRESA DAS FATURAS LTDA', true], ['Simples Nacional EMPRESA DAS FATURAS LTDA', true], [semAcento('Instrumento de Cobrança Fatura nº 2.094'), true], [semAcento('Instrumento de Cobrança Fatura nº 2.126'), false]], comConsola(r, 'documentos incluídos'))
  } finally { await r.fechar() }
})

// ---------- T365 (segunda metade): a janela que ainda tem SICAF e Simples para incluir ----------
test('T365 – Contrato salvo com SICAF e Simples a incluir: ao clicar em "Procurar a nota no contrato", o cadastro abre preenchido e a janela continua aberta, com o aviso da nota atualizado', { skip: FALTAM_IC }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true, copiaSicaf: false, copiaConsulta: false, contratosIc: [] })
    await sitesFalsos(r)
    await contratosDasFaturas(r)
    await seiFalso(r)
    const pag = await comecarBusca(r, TODAS)
    const { janela, janelas } = await esperarJanela(pag, /Este processo ainda não tem contrato ligado.*Será incluído:/, 60000)
    assert.ok(janela, comConsola(r, janelas))
    assert.ok(janela.botoes.includes('Abrir Contratos.gov.br'), janela.botoes.join(', '))
    // O contrato salvo no quadro "Salvar este contrato?" do site: é o que ele grava.
    await configurar(r, { contratosIc: [CONTRATO_FATURAS] })
    const mudou = await esperarJanela(pag, /Nota 2094: contrato salvo\./, 10000)
    assert.ok(mudou.janela && mudou.janela.botoes.includes('Procurar a nota no contrato'), comConsola(r, mudou.janelas))
    await clicarNaJanela(pag, 'Procurar a nota no contrato')
    const aba = await abaDoCadastro(r, pag)
    const q = await e4.esperarFim(aba)
    assert.match(q && q.texto, /Cadastro preenchido \(não salvo\)/, comConsola(r, q))
    assert.equal((await e4.valores(aba)).numero, '2094')
    const depois = await esperarJanela(pag, /Nota 2094: ainda não tinha Instrumento de Cobrança\. Abri o cadastro no Contratos\.gov\.br, já preenchido: confira lá e salve\./, 20000)
    assert.ok(depois.janela, comConsola(r, depois.janelas))
    assert.doesNotMatch(depois.janela.texto, /Nota 2094: contrato salvo/, 'o aviso antigo ficou')
    assert.match(depois.janela.texto, /Será incluído:/, 'a janela perdeu o SICAF e o Simples: ' + depois.janela.texto)
    assert.ok(depois.janela.botoes.some(b => /^Incluir no processo/.test(b)), depois.janela.botoes.join(', '))
    assert.ok(!depois.janelas.some(j => /Procurando no Contratos\.gov\.br/.test(j.texto)), 'a janela da busca não fechou')
  } finally { await r.fechar() }
})

// ---------- T431 (a parte do erro do Simples Nacional) ----------
test('T431 (parte 2) – Erro no site do Simples Nacional: a mensagem do site aparece uma vez só, sem o "×" na frente', { skip: FALTAM || faltam(SIMPLES_ERRO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: false })
    await sitesFalsos(r, { simplesErro: true })
    const pag = await comecarBusca(r, { SICAF: false, 'Simples Nacional': true, 'Consulta TCU': false, 'Instrumento de Cobrança': false })
    const { janela, janelas } = await esperarJanela(pag, /Ocorreu um erro ao tentar consultar o CNPJ/, 25000)
    assert.ok(janela, comConsola(r, janelas))
    assert.equal(janela.texto.split('Ocorreu um erro ao tentar consultar o CNPJ').length - 1, 1, 'mensagem repetida: ' + janela.texto)
    const [aviso] = janela.vermelhos.filter(a => /Ocorreu um erro/.test(a))
    assert.match(aviso || '', /^Simples Nacional: o site está com problema e não fez a consulta \(ele respondeu: "Ocorreu um erro ao tentar consultar o CNPJ\."\)/, comConsola(r, janela.vermelhos))
  } finally { await r.fechar() }
})
