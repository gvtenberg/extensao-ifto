// v0.55.0 (spec consulta-habilitacao-licitacao, etapas 1b a 9): fila da consulta de habilitação de uma empresa.
// Roda cada verificação marcada (SICAF, TCU, CGU, Receita, Simples), guarda os PDFs na memória e, no fim, a janela
// manda salvar tudo na pasta da empresa em Downloads (D6). Nada fica guardado no navegador: fechar a janela para
// a fila e joga fora o que estava na memória (D19). O SICAF e o Simples usam a busca que já existe (busca-sicaf.js,
// com tarefa.habilitacao); o TCU usa buscarTcu; CGU, Receita e Portal da Transparência abrem uma aba cada; o CNJ é pedido direto (busca-cnj.js).
const hab = globalThis.ExtensaoIFTO.habilitacao
const logHab = globalThis.ExtensaoIFTO.registro.criar('consulta de habilitação')

const LIMITE_SICAF_MS = 15 * 60 * 1000 // pode pedir o login da pessoa no Compras.gov.br
const LIMITE_PORTAL_MS = 2 * 60 * 1000
const SUBSTITUIDA = 'Esta consulta foi substituída por outra. Faça a consulta de novo.'
// v0.66.4 (spec salvar-habilitacao, R9, R10): sem afirmar a causa (site fora do ar ou página mudada); ela fica no console.
const SICAF_NAO_ABRIU = 'O SICAF não abriu a consulta.'
const CPF_NAO_VEIO = 'Não consultado: o CPF vem do SICAF.'
const SICAF_OCUPADO = 'Há outra busca no SICAF em andamento. Termine e tente de novo.'
// Regras e janela, também na página do pregão (sem o aviso de andamento).
const ARQUIVOS_HABILITACAO = ['comum/registro.js', 'comum/recado-fundo.js', 'comum/ajudas.js', 'comum/sei.js', 'comum/sicaf-cnpj.js', 'comum/habilitacao.js', 'comum/janela-movel.js', 'comum/quadro.js']
// Arquivos injetados nas páginas dos sites (CGU, Receita, Portal): as ajudas, o aviso de andamento e a regra.
const ARQUIVOS_DA_PAGINA = [...ARQUIVOS_HABILITACAO, 'comum/aviso-do-site.js', 'sites/habilitacao/comecar.js']
const SITES_DE_ABA = {
  cgu: { url: 'https://certidoes.cgu.gov.br/', script: 'sites/cgu/certidao.js', principal: true },
  receita: { url: 'https://solucoes.receita.fazenda.gov.br/Servicos/cnpjreva/index.html', script: 'sites/receita/comprovante.js' },
  portal: { script: 'sites/portal/sancoes.js' }
}

// Um trabalho por vez (uma empresa). Só na memória.
// v0.55.1: cada trabalho tem um número; a janela de uma consulta antiga não mexe na nova.
let trabalho = null
let trabalhos = 0
const deOutraConsulta = numero => Boolean(numero) && (!trabalho || trabalho.numero !== numero)

// ---------- Permissões e partida ----------
function pedidoDePermissao () {
  const origins = [...regras.ORIGENS_COMPRAS, ...simples.ORIGENS_SIMPLES, ...globalThis.ExtensaoIFTO.tcu.ORIGENS_TCU, ...hab.ORIGENS_HABILITACAO]
  return { origins, permissions: ['downloads'] }
}

function novoTrabalho (recado, aba) {
  const ids = hab.emOrdem(recado.ids)
  return {
    numero: `${Date.now()}-${++trabalhos}`,
    cnpj: globalThis.ExtensaoIFTO.ajudas.soDigitos(recado.cnpj),
    idAbaSei: aba.id, windowId: aba.windowId, indiceDaAba: aba.index,
    ids,
    linhas: ids.map(id => hab.linhaNova(id, hab.porId(id).rotulo)),
    arquivos: new Map(), // nome do arquivo -> { base64, idDaLinha, situacao }; situacao: '' (falta salvar), 'salvo', 'falhou', 'repetido' (na pergunta), 'deixado' (Cancelar)
    nomes: {}, // nome da empresa lido por cada site: sicaf, receita, cgu, tcu
    cpfs: [], avisos: [],
    abas: new Set(), passo: null, esperaSicaf: null, idTcu: '',
    controle: new AbortController(), // fechar a janela aborta o pedido em andamento ao CNJ (C9)
    cnjForaDoAr: '', // o motivo, quando o site do CNJ cai: os outros documentos não são pedidos nesta consulta (C10)
    cancelado: false, fim: false, rodando: false, pasta: '', onde: '', copias: [] // copias: "(1)" que o navegador não apagou
  }
}

async function iniciarHabilitacao (recado, aba) {
  if (!recado || !aba) return { erro: 'Não encontrei a aba.' }
  if (!regras.cnpjValido(recado.cnpj)) return { erro: 'CNPJ inválido.' }
  if (!hab.emOrdem(recado.ids).length) return { erro: 'Marque ao menos uma consulta.' }
  if (!await navegador.permissions.contains(pedidoDePermissao())) { logHab.erro('sem a permissão dos sites da consulta de habilitação; não iniciei'); return { semPermissao: true } }
  if (trabalho && !trabalho.fim) return { ocupado: true }
  if (trabalho) await descartar()
  trabalho = novoTrabalho(recado, aba)
  logHab('consulta iniciada: CNPJ', trabalho.cnpj, '; verificações', trabalho.ids.join(', '))
  // Os PDFs ficam só na memória até a janela fechar (descartar): o fundo segue ligado até lá.
  const esteTrabalho = trabalho
  comFundoLigado(() => new Promise(resolver => { esteTrabalho.aoDescartar = resolver }))
  rodarFila(trabalho, trabalho.ids)
  return { ok: true, numero: trabalho.numero }
}

// ---------- Fila ----------
const linhaDe = (t, id) => t.linhas.find(linha => linha.id === id)
function marcarLinha (t, id, estado, motivo = '') {
  const linha = linhaDe(t, id)
  if (!linha) return
  linha.estado = estado
  linha.motivo = motivo
  if (estado === 'erro') logHab.erro(linha.rotulo + ':', motivo)
  else logHab(linha.rotulo + ':', estado)
}
function guardarArquivo (t, idDaLinha, nome, base64) {
  t.arquivos.set(nome, { base64, idDaLinha, situacao: '' })
  const linha = linhaDe(t, idDaLinha)
  if (linha && !linha.arquivos.includes(nome)) linha.arquivos.push(nome)
}
const comecar = (t, ids) => { for (const id of ids) { const linha = linhaDe(t, id); if (linha) Object.assign(linha, { estado: 'andando', motivo: '', link: '' }) } }
const falharTodas = (t, ids, motivo) => { for (const id of ids) marcarLinha(t, id, 'erro', motivo) }

// v0.66.5 (spec consultas-em-paralelo, R5): três linhas de trabalho ao mesmo tempo. O SICAF (relatórios e CPFs), o que
// roda sem ninguém (TCU e CNJ) e as abas em que a pessoa resolve captcha, uma por vez. Cada uma cuida dos próprios
// erros e marca só as próprias linhas; o fim (e o salvar) vem depois das três.
async function rodarFila (t, ids, portais = []) {
  t.rodando = true
  t.fim = false
  t.cnjForaDoAr = ''
  const sicaf = ids.filter(id => (hab.porId(id) || {}).site === 'sicaf')
  const precisaCpf = hab.precisaDeCpf(ids) && !t.cpfs.length
  const dosCpfs = precisaCpf ? ids.filter(id => hab.porId(id).porCpf) : []
  const doSicaf = linhaDeTrabalho(t, [...sicaf, ...dosCpfs], async () => {
    if (sicaf.length || precisaCpf) await passoSicaf(t, sicaf, precisaCpf)
  })
  const semNinguem = linhaDeTrabalho(t, ids.filter(id => id === 'tcu' || id === 'cnj-cpf'), async () => {
    if (ids.includes('tcu') && !t.cancelado) await passoTcu(t)
    if (!ids.includes('cnj-cpf')) return
    await doSicaf // os CPFs vêm do SICAF
    if (!t.cancelado) await passoCnj(t, ['cnj-cpf'])
  })
  const daFrente = [...ids.filter(id => /^(cgu|receita|simples)/.test(id)), ...portais.map(linha => linha.id)]
  const naFrente = linhaDeTrabalho(t, daFrente, async () => {
    await doSicaf
    if (ids.some(id => id.startsWith('cgu')) && !t.cancelado) await passoCgu(t, ids.filter(id => id.startsWith('cgu')))
    for (const linha of portais) if (!t.cancelado) await passoPortal(t, linha.origem, linha.sancao)
    if (ids.includes('receita') && !t.cancelado) await passoReceita(t)
    if (ids.includes('simples') && !t.cancelado) await passoSimples(t)
  })
  await Promise.all([doSicaf, semNinguem, naFrente])
  t.rodando = false
  t.fim = true
  logHab('fila terminada:', JSON.stringify(hab.resumoDaConsulta(t.linhas)))
}
// Uma linha de trabalho: se quebrar, só as linhas dela (e o Portal que elas abriram) ficam com o erro.
async function linhaDeTrabalho (t, ids, fazer) {
  try {
    await fazer()
  } catch (erro) {
    logHab.erro('uma parte da fila parou por erro:', erro && erro.message)
    for (const linha of t.linhas) {
      const daParte = ids.includes(linha.id) || ids.includes(linha.origem)
      if (daParte && (linha.estado === 'andando' || linha.estado === 'espera')) marcarLinha(t, linha.id, 'erro', 'A consulta parou por um erro. Tente de novo.')
    }
  }
}

// ---------- SICAF (etapa 2) ----------
// Mesma aba e mesmo script de captura da busca que já existe; o fim volta por habilitacaoSicafTerminou.
async function passoSicaf (t, sicaf, precisaCpf) {
  const relatorios = sicaf.filter(id => id !== 'sicaf-situacao')
  comecar(t, sicaf)
  if (precisaCpf) comecar(t, t.ids.filter(id => hab.porId(id).porCpf))
  const aba = { id: t.idAbaSei, windowId: t.windowId, index: t.indiceDaAba }
  const resposta = await iniciarBusca([t.cnpj], aba, [], null, { habilitacao: { relatorios, nivel1: precisaCpf, resultados: {} } })
  if (resposta && resposta.semPermissao) return falharTodas(t, sicaf, 'Falta a permissão de acesso. Abra as configurações da extensão.')
  if (resposta && resposta.ocupado) { falharTodas(t, sicaf, SICAF_OCUPADO); if (precisaCpf) falharCpf(t, SICAF_OCUPADO); return }
  const limite = new Promise(resolver => { t.esperaSicaf = resolver })
  const relogio = setTimeout(() => { logHab.erro('o SICAF passou de', LIMITE_SICAF_MS / 60000, 'minutos; paro a busca'); encerrarBuscaNoPrazo() }, LIMITE_SICAF_MS)
  const resultado = await limite
  clearTimeout(relogio)
  t.esperaSicaf = null
  aplicarSicaf(t, sicaf, precisaCpf, resultado)
}

// Chamada por terminar() (busca-sicaf.js) quando a tarefa é da consulta de habilitação.
async function habilitacaoSicafTerminou (tarefa, demorou = false) {
  if (!trabalho || !trabalho.esperaSicaf) return
  trabalho.esperaSicaf({ tarefa, demorou })
}

function aplicarSicaf (t, sicaf, precisaCpf, { tarefa, demorou } = {}) {
  const naoAbriu = Boolean(tarefa && tarefa.habilitacao && tarefa.habilitacao.semConsulta)
  let semResposta = demorou ? 'O SICAF não terminou a tempo.' : 'O SICAF não devolveu o PDF.'
  if (naoAbriu) semResposta = SICAF_NAO_ABRIU
  if (!tarefa) { falharTodas(t, sicaf, semResposta); if (precisaCpf) falharCpf(t, CPF_NAO_VEIO); return }
  const extras = (tarefa.habilitacao && tarefa.habilitacao.resultados) || {}
  const situacao = (tarefa.pdfs || {})[t.cnpj]
  if (situacao && situacao.nome) t.nomes.sicaf = situacao.nome
  for (const id of sicaf) {
    const achado = id === 'sicaf-situacao' ? (situacao ? { arquivo: situacao.arquivo } : { erro: (!naoAbriu && (tarefa.erros || {})[t.cnpj]) || semResposta }) : (extras[id] || { erro: semResposta })
    if (achado.arquivo) { guardarArquivo(t, id, hab.nomeDoArquivoDaConsulta(id), achado.arquivo); marcarLinha(t, id, 'salvo') } else marcarLinha(t, id, 'erro', achado.erro || semResposta)
  }
  if (!precisaCpf) return
  const nivel1 = tarefa.habilitacao && tarefa.habilitacao.nivel1Resultado
  if (!nivel1 || nivel1.semConsulta) { logHab.erro('Nível I do SICAF sem resultado:', (nivel1 && nivel1.erro) || 'a página não respondeu'); falharCpf(t, CPF_NAO_VEIO); return }
  if (nivel1.erro) { falharCpf(t, nivel1.erro); return }
  t.cpfs = nivel1.cpfs || []
  logHab('CPFs do responsável legal lidos no SICAF:', t.cpfs.length, '-', t.cpfs.map(hab.cpfParaConsole).join(', '))
  // O PDF do Nível I só é guardado quando há CPF a consultar (D9).
  if (t.cpfs.length && nivel1.arquivo) guardarArquivo(t, t.ids.find(id => hab.porId(id).porCpf), hab.nomeDoArquivoDaConsulta('nivel1'), nivel1.arquivo)
  if (!t.cpfs.length) falharCpf(t, 'O SICAF não mostrou o CPF do responsável legal.')
}
// Linhas que dependem do CPF ficam com o motivo (a consulta por CNPJ não depende disso).
function falharCpf (t, motivo) { for (const id of t.ids.filter(id => hab.porId(id).porCpf)) marcarLinha(t, id, 'erro', motivo) }

// ---------- Nível I do SICAF (D9) ----------
// Depois dos relatórios, a mesma aba vai à página do Nível I; o script dela devolve os CPFs e o PDF.
async function irParaNivel1 (tarefa, idDaAba) {
  tarefa.fase = 'nivel1'
  await gravarTarefa(tarefa)
  logHab('indo ao Nível I do SICAF')
  // v0.55.1: página do Nível I que não abre não prende a consulta nem perde os relatórios que já vieram.
  prazoNoFundo(async () => {
    const atual = await lerTarefa()
    if (!atual || atual.fase !== 'nivel1' || !atual.habilitacao) return
    atual.habilitacao.nivel1Resultado = { erro: 'A página do Nível I do SICAF não abriu a tempo.', semConsulta: true }
    await terminar(atual)
  }, LIMITE_PORTAL_MS)
  try { await navegador.tabs.update(idDaAba, { url: regras.URL_NIVEL1_SICAF }) } catch (erro) { logHab.erro('não consegui abrir o Nível I:', erro && erro.message); await terminar(tarefa) }
}
function injetarNivel1 (idDaAba) {
  return injetar(idDaAba, [...ARQUIVOS_HABILITACAO, 'comum/aviso-do-site.js', ...ARQUIVOS_REGRAS_SICAF.filter(arquivo => !ARQUIVOS_HABILITACAO.includes(arquivo)), 'sites/sicaf/relatorio.js', 'sites/sicaf/nivel1.js'])
}
async function nivel1QualCnpj (aba) {
  const tarefa = await lerTarefa()
  if (!tarefa || tarefa.fase !== 'nivel1' || !aba || aba.id !== tarefa.idAbaSicaf) return { fim: true }
  return { cnpj: tarefa.faltam[0], pesquisado: Boolean(tarefa.nivel1Pesquisado), soEmail: Boolean(tarefa.emailEmpresa) }
}
async function nivel1Pesquisei () {
  const tarefa = await lerTarefa()
  if (!tarefa || tarefa.fase !== 'nivel1') return { ok: false }
  tarefa.nivel1Pesquisado = true
  await gravarTarefa(tarefa)
  return { ok: true }
}
async function nivel1Resultado (recado, aba) {
  const tarefa = await lerTarefa()
  if (!tarefa || tarefa.fase !== 'nivel1' || !aba || aba.id !== tarefa.idAbaSicaf) return { fim: true }
  // v0.60.0 (spec certidoes-sicaf): a busca do e-mail (busca-email.js) usa a mesma página.
  if (tarefa.emailEmpresa) Object.assign(tarefa.emailEmpresa, recado.erro ? { erro: recado.erro } : { emails: recado.emails || [] })
  else tarefa.habilitacao.nivel1Resultado = recado.erro ? { erro: recado.erro, semConsulta: Boolean(recado.semConsulta) } : { cpfs: recado.cpfs || [], arquivo: recado.arquivo || '' }
  await terminar(tarefa)
  return { fim: true }
}

// ---------- TCU (etapa 1b; D11) ----------
async function passoTcu (t) {
  t.idTcu = `habilitacao-${t.numero}-${++trabalhos}`
  // v0.66.5 (R12): na fila atrás da consulta de outra janela, a linha fica "Esperando".
  const { semPermissao, resultados } = await buscarTcu([t.cnpj], t.idTcu, () => comecar(t, ['tcu']))
  if (t.cancelado) return
  if (semPermissao) return marcarLinha(t, 'tcu', 'erro', 'Falta a permissão de acesso. Abra as configurações da extensão.')
  const achado = resultados && resultados[t.cnpj]
  if (!achado || achado.erro) return marcarLinha(t, 'tcu', 'erro', (achado && achado.erro) || 'O site do TCU não respondeu.')
  if (achado.razaoSocial) t.nomes.tcu = achado.razaoSocial
  t.avisos.push(...(achado.avisos || []).map(aviso => ({ ...aviso, idDaLinha: 'tcu' })))
  guardarArquivo(t, 'tcu', hab.nomeDoArquivoDaConsulta('tcu'), achado.arquivo)
  if ((achado.avisos || []).some(aviso => aviso.cnj)) await cnjPeloCnpj(t)
  marcarLinha(t, 'tcu', 'salvo')
}
// D11, C6: o TCU não conseguiu consultar o CNJ: a certidão por CNPJ vem do site do CNJ e entra na linha do TCU. Sem
// ela, a linha segue "Pronto", com o aviso e o link do TCU.
async function cnjPeloCnpj (t) {
  const r = await pedirAoCnj(t, t.cnpj)
  if (t.cancelado) return
  if (r.erro) return logHab.erro('a certidão do CNJ pelo CNPJ não veio:', r.erro)
  guardarArquivo(t, 'tcu', hab.nomeDoArquivoDaConsulta('cnjCnpj'), r.arquivo)
  t.avisos = [...t.avisos.filter(aviso => !aviso.cnj), { idDaLinha: 'tcu', texto: 'O TCU não conseguiu consultar o CNJ. A certidão foi tirada no site do CNJ.' }]
  if (r.registro) avisarRegistroNoCnj(t, 'tcu', t.cnpj)
}

// ---------- Simples Nacional (D20) ----------
async function passoSimples (t) {
  comecar(t, ['simples'])
  const aba = { id: t.idAbaSei, windowId: t.windowId, index: t.indiceDaAba }
  const resposta = await iniciarBusca([], aba, [t.cnpj], null, { habilitacao: { soSimples: true } })
  if (resposta && resposta.semPermissao) return marcarLinha(t, 'simples', 'erro', 'Falta a permissão de acesso. Abra as configurações da extensão.')
  if (resposta && resposta.ocupado) return marcarLinha(t, 'simples', 'erro', SICAF_OCUPADO)
  const limite = new Promise(resolver => { t.esperaSicaf = resolver })
  const relogio = setTimeout(encerrarBuscaNoPrazo, hab.ESPERA_CAPTCHA_MS)
  const { tarefa, demorou } = await limite
  clearTimeout(relogio)
  t.esperaSicaf = null
  const consulta = tarefa && (tarefa.consultas || {})[t.cnpj]
  if (!consulta) return marcarLinha(t, 'simples', 'erro', (tarefa && (tarefa.simplesErros || {})[t.cnpj]) || (demorou ? 'O Simples Nacional não respondeu a tempo.' : 'A consulta do Simples Nacional não foi feita.'))
  guardarArquivo(t, 'simples', hab.nomeDoArquivoDaConsulta('simples'), consulta.arquivo)
  marcarLinha(t, 'simples', 'salvo')
}

// ---------- Sites com aba: CGU, Receita, Portal da Transparência ----------
// Abre a aba (à frente, para a pessoa resolver o captcha), injeta o script do site e espera o resultado dele.
function emAba (t, site, { url, dados, limiteMs }) {
  return new Promise(resolver => {
    const passo = { site, dados, resolver, idAba: null, relogio: null }
    const encerrar = resultado => {
      if (t.passo !== passo) return
      clearTimeout(passo.relogio)
      t.passo = null
      if (passo.idAba != null) { t.abas.delete(passo.idAba); fecharAba(passo.idAba) }
      trazerAbaParaFrente(t.idAbaSei)
      resolver(resultado)
    }
    passo.encerrar = encerrar
    passo.relogio = setTimeout(() => encerrar({ erro: 'Passou do tempo de espera (' + Math.round(limiteMs / 60000) + ' minutos).' }), limiteMs)
    t.passo = passo
    navegador.tabs.create({ url, ...aoLadoDe({ windowId: t.windowId, index: t.indiceDaAba }) }).then(aba => {
      if (t.passo !== passo) { fecharAba(aba.id); return }
      passo.idAba = aba.id
      t.abas.add(aba.id)
      // v0.66.3: no Firefox a aba nova já vem "complete", ainda em branco (sem endereço): entrar nela falha, e o
      // site de verdade avisa depois (onUpdated).
      if (aba.status === 'complete' && /^https?:/.test(aba.url || '')) injetarDoPasso(passo)
    }, erro => encerrar({ erro: 'Não consegui abrir o site: ' + (erro && erro.message) }))
  })
}
async function injetarDoPasso (passo) {
  const site = SITES_DE_ABA[passo.site]
  // CGU: o capturador do PDF roda no mundo da própria página (world MAIN) antes do script da extensão.
  if (passo.site === 'cgu') await navegador.scripting.executeScript({ target: { tabId: passo.idAba }, files: ['sites/cgu/captura-pdf.js'], world: 'MAIN' }).catch(erro => logHab.erro('capturador da CGU não entrou:', erro && erro.message))
  if (!await injetar(passo.idAba, [...ARQUIVOS_DA_PAGINA, site.script])) {
    logHab.erro('não consegui pôr o script do site', passo.site, 'na aba; falta a permissão?')
    if (trabalho) trabalho.passo === passo && passo.encerrar({ erro: 'Não consegui abrir o site. Confira a permissão nas configurações da extensão.' })
  }
}
navegador.tabs.onUpdated.addListener((idDaAba, mudanca) => {
  const passo = trabalho && trabalho.passo
  if (!passo || passo.idAba !== idDaAba || mudanca.status !== 'complete') return
  injetarDoPasso(passo)
})
navegador.tabs.onRemoved.addListener(idDaAba => {
  if (!trabalho) return
  if (idDaAba === trabalho.idAbaSei) { logHab('a aba que pediu a consulta foi fechada; paro tudo'); cancelarHabilitacao(); return }
  const passo = trabalho.passo
  if (passo && passo.idAba === idDaAba) { passo.idAba = null; passo.encerrar({ erro: 'A aba do site foi fechada antes do fim.' }) }
})
// A página pergunta o que fazer (CNPJ ou CPF a consultar) e devolve o resultado.
function habilitacaoQualPagina (aba) {
  const passo = trabalho && trabalho.passo
  if (!passo || !aba || passo.idAba !== aba.id) return { fim: true }
  return { ...passo.dados, esperaMs: hab.ESPERA_CAPTCHA_MS }
}
function habilitacaoPaginaPronta (recado, aba) {
  const passo = trabalho && trabalho.passo
  if (!passo || !aba || passo.idAba !== aba.id) return { fim: true }
  passo.encerrar(recado.resultado || { erro: 'O site não devolveu nada.' })
  return { ok: true }
}

// PDF que o site entrega pronto (CGU) ou montado a partir dos dados lidos da página (Receita, Portal; D13).
async function pdfDoResultado (resultado, titulo) {
  if (resultado.arquivo) return resultado.arquivo
  const { montarPdf, secoesDeTabela } = globalThis.ExtensaoIFTO.pdfRelatorio
  const secoes = resultado.secoes || (resultado.tabela ? secoesDeTabela(resultado.tabela.cabecalhos, resultado.tabela.linhas, 'Sanção') : [{ titulo: 'Resultado', linhas: [resultado.vazio || 'Nenhum registro encontrado.'] }])
  if (resultado.info) secoes.push({ titulo: '', linhas: [resultado.info] })
  const bytes = await montarPdf({ titulo, endereco: resultado.endereco, quando: new Date(), secoes })
  return regras.paraBase64(bytes)
}

// CGU e CNJ: um documento por vez (o CNPJ ou cada CPF do responsável legal). "consultar" guarda o arquivo e devolve
// '' ou o motivo da falha; um documento que falha não para os outros, e a linha diz qual foi.
async function umDocumentoPorVez (t, ids, consultar) {
  // v0.55.1: linha que já falhou (CPF não lido no SICAF) continua com o motivo dela.
  const validas = ids.filter(id => linhaDe(t, id).estado !== 'erro')
  comecar(t, validas)
  const falhas = {}
  for (const id of validas) {
    const porCpf = hab.porId(id).porCpf
    for (const documento of porCpf ? t.cpfs : [t.cnpj]) {
      if (t.cancelado) return
      const motivo = await consultar(id, documento, hab.nomeDoArquivoDaConsulta(id, documento))
      if (!motivo) continue
      // Documentos com o mesmo motivo ficam numa frase só ("A e B: motivo").
      const doMotivo = falhas[id] || (falhas[id] = new Map())
      doMotivo.set(motivo, [...(doMotivo.get(motivo) || []), ...(porCpf ? [hab.cpfParaConsole(documento)] : [])])
    }
  }
  const frase = ([motivo, quem]) => (quem.length ? globalThis.ExtensaoIFTO.ajudas.listaEmTexto(quem) + ': ' : '') + motivo
  for (const id of validas) {
    if (falhas[id]) marcarLinha(t, id, 'erro', [...falhas[id]].map(frase).join(' '))
    else if (linhaDe(t, id).estado === 'andando') marcarLinha(t, id, linhaDe(t, id).arquivos.length ? 'salvo' : 'erro', linhaDe(t, id).arquivos.length ? '' : 'Nada foi consultado.')
  }
}

// CGU (D12): o link da sanção leva ao Portal (D13).
function passoCgu (t, ids) {
  return umDocumentoPorVez(t, ids, async (id, documento, nome) => {
    const r = await emAba(t, 'cgu', { url: SITES_DE_ABA.cgu.url, dados: { site: 'cgu', documento }, limiteMs: hab.ESPERA_CAPTCHA_MS + 60000 })
    if (r.erro || !r.arquivo) return r.erro || 'A CGU não devolveu o PDF.'
    if (r.nome) t.nomes.cgu = t.nomes.cgu || r.nome
    guardarArquivo(t, id, nome, r.arquivo)
    if (r.links && r.links.length) await passoPortal(t, id, hab.portalDaSancao(r.links))
    return ''
  })
}

// CNJ (etapa 9): pedido direto, sem aba (D17). Com registro, a certidão positiva é guardada e a janela avisa (C4).
function passoCnj (t, ids) {
  return umDocumentoPorVez(t, ids, async (id, documento, nome) => {
    if (t.arquivos.has(nome)) return '' // "Tentar novamente": só o que faltou
    const r = await pedirAoCnj(t, documento)
    if (t.cancelado) return ''
    if (r.erro) { linhaDe(t, id).link = cnj.PAGINA_CNJ; return r.erro }
    guardarArquivo(t, id, nome, r.arquivo)
    if (r.registro) avisarRegistroNoCnj(t, id, documento)
    return ''
  })
}
// C10: com o site fora do ar, os documentos seguintes ficam com o mesmo motivo, sem pedido.
async function pedirAoCnj (t, documento) {
  if (t.cnjForaDoAr) return { erro: t.cnjForaDoAr }
  const resposta = await buscarCnj(documento, t.controle.signal)
  if (resposta.foraDoAr) t.cnjForaDoAr = resposta.erro
  return resposta
}
function avisarRegistroNoCnj (t, idDaLinha, documento) {
  const quem = hab.porId(idDaLinha) && hab.porId(idDaLinha).porCpf ? 'o CPF ' + hab.formatarCpf(documento) : 'o CNPJ'
  t.avisos.push({ idDaLinha, texto: `CNJ: há registro de condenação para ${quem}. Confira a certidão.`, link: cnj.PAGINA_CNJ })
  logHab('o CNJ tem registro de condenação; guardei a certidão positiva')
}

// Portal da Transparência (D13, D17): só quando a CGU mostra o link da sanção. Abre a aba e lê a tabela já preenchida.
async function passoPortal (t, idDaLinhaCgu, sancao) {
  if (!sancao || t.cancelado) return
  const id = 'portal-' + sancao.documento
  if (!linhaDe(t, id)) t.linhas.push(hab.linhaNova(id, 'Portal da Transparência – sanções'))
  // origem e sancao: o "Tentar novamente" refaz só o Portal.
  Object.assign(linhaDe(t, id), { estado: 'andando', motivo: '', origem: idDaLinhaCgu, sancao })
  const r = await emAba(t, 'portal', { url: sancao.endereco, dados: { site: 'portal', documento: sancao.documento }, limiteMs: LIMITE_PORTAL_MS })
  if (r.erro) return marcarLinha(t, id, 'erro', r.erro)
  if (r.tabela && hab.sancoesIncompletas(r.info, r.tabela.linhas.length)) {
    r.info += ' - ATENÇÃO: este arquivo tem só as sanções da primeira página.'
    t.avisos.push({ idDaLinha: id, texto: 'Portal da Transparência: o PDF tem só parte das sanções. Confira no site.', link: sancao.endereco })
  }
  guardarArquivo(t, id, hab.nomeDoPortal(sancao.documento), await pdfDoResultado(r, 'Portal da Transparência - Consulta de Sanções'))
  marcarLinha(t, id, 'salvo')
}

// Receita (D16): a pessoa resolve o captcha e clica em Consultar; a extensão monta o PDF da página do comprovante.
async function passoReceita (t) {
  comecar(t, ['receita'])
  const r = await emAba(t, 'receita', { url: SITES_DE_ABA.receita.url, dados: { site: 'receita', documento: t.cnpj }, limiteMs: hab.ESPERA_CAPTCHA_MS + 60000 })
  if (r.erro) return marcarLinha(t, 'receita', 'erro', r.erro)
  const dados = hab.dadosDoComprovante(r.secoes)
  if (dados.nome) t.nomes.receita = dados.nome
  if (dados.cnpj && dados.cnpj !== t.cnpj) return marcarLinha(t, 'receita', 'erro', 'A Receita mostrou outro CNPJ.')
  guardarArquivo(t, 'receita', hab.nomeDoArquivoDaConsulta('receita'), await pdfDoResultado(r, 'Comprovante de Inscrição e de Situação Cadastral'))
  marcarLinha(t, 'receita', 'salvo')
}

// ---------- Estado, arquivos, salvar, repetir, cancelar (a janela) ----------
// v0.66.5 (R6): arquivos e avisos na ordem da lista de consultas, nunca na de chegada; o do Portal logo depois da CGU.
function posicaoDaLinha (t, id) {
  const linha = linhaDe(t, id)
  const origem = linha && linha.origem
  return origem ? t.ids.indexOf(origem) + 0.5 : t.ids.indexOf(id)
}
const naOrdemDaLista = (t, itens, idDe) => [...itens].sort((a, b) => posicaoDaLinha(t, idDe(a)) - posicaoDaLinha(t, idDe(b)))
const arquivosEmOrdem = t => naOrdemDaLista(t, t.arquivos, ([, arquivo]) => arquivo.idDaLinha)
function estadoDaHabilitacao (numero) {
  const t = trabalho
  if (!t || deOutraConsulta(numero)) return { ativo: false }
  const nome = hab.nomeDaEmpresa(t.nomes)
  return { ativo: true, fim: t.fim, linhas: t.linhas, empresa: nome, avisos: naOrdemDaLista(t, t.avisos, aviso => aviso.idDaLinha), cpfs: t.cpfs.length, arquivos: arquivosEmOrdem(t).map(([nomeDoArquivo, a]) => ({ nome: nomeDoArquivo, idDaLinha: a.idDaLinha, salvo: a.situacao === 'salvo', deixado: a.situacao === 'deixado' })) }
}

// D6 e spec salvar-habilitacao: salva na pasta da empresa. Sem acao, salva o que falta; o arquivo que já estava na pasta tem
// a cópia nova apagada na hora e volta em "conflitos", para a pessoa escolher a acao: 'manter', 'substituir' ou 'cancelar'.
const salvarHabilitacao = (acao, numero) => comFundoLigado(() => salvarNaPasta(acao, numero)) // R7: até acabar, mesmo com a janela fechada
async function salvarNaPasta (acao, numero) {
  if (deOutraConsulta(numero)) return { erro: SUBSTITUIDA }
  const t = trabalho
  if (!t || !t.fim) return { erro: 'A consulta ainda não terminou.' }
  const { habilitacaoPasta } = await globalThis.ExtensaoIFTO.configuracoes.lerConfiguracoes()
  // R12: a pasta do primeiro arquivo vale até a janela fechar, mesmo que outro site escreva o nome de outro jeito.
  const pasta = t.pasta || hab.pastaDaEmpresa(habilitacaoPasta, t.cnpj, hab.nomeDaEmpresa(t.nomes))
  if (acao === 'cancelar') {
    for (const arquivo of t.arquivos.values()) if (arquivo.situacao === 'repetido') arquivo.situacao = 'deixado'
    return respostaDeSalvar(t, pasta)
  }
  // R5: a escolha só vale para os arquivos mostrados na pergunta.
  const daVez = acao ? ['repetido'] : ['', 'falhou']
  for (const [nome, arquivo] of arquivosEmOrdem(t).filter(([, achado]) => daVez.includes(achado.situacao))) {
    if (t.cancelado) break
    await salvarArquivo(t, pasta, nome, arquivo, acao)
  }
  return t.cancelado ? { erro: SUBSTITUIDA } : respostaDeSalvar(t, pasta)
}
async function salvarArquivo (t, pasta, nome, arquivo, acao) {
  const { ok, id, onde, nomeMudado } = await gravarOlhandoODisco(arquivo.base64, `${pasta}/${nome}`, acao === 'substituir' ? 'overwrite' : 'uniquify')
  if (!ok) { arquivo.situacao = 'falhou'; return }
  t.pasta = pasta
  if (!acao && nomeMudado) {
    arquivo.situacao = 'repetido'
    if (!await apagarCopia(id)) t.copias.push(nomeMudado)
    return
  }
  arquivo.situacao = 'salvo'
  t.onde = t.onde || onde
}
// A situação de cada arquivo fica no trabalho: a resposta soma todas as gravações da consulta.
function respostaDeSalvar (t, pasta) {
  const nomes = situacao => arquivosEmOrdem(t).filter(([, arquivo]) => arquivo.situacao === situacao).map(([nome]) => nome)
  const repetidos = nomes('repetido')
  return { pasta, onde: t.onde, salvos: nomes('salvo').length, falhas: nomes('falhou'), copias: [...t.copias], ...(repetidos.length ? { conflitos: repetidos } : {}) }
}
// "Incluir no processo" (D5): os PDFs que a pessoa marcou, em texto (base64), para a janela do SEI incluir.
function arquivosDaHabilitacao (nomes, numero) {
  const t = trabalho
  // v0.55.1: os PDFs só vão para a janela que começou a consulta.
  if (!t || !numero || deOutraConsulta(numero)) return { arquivos: [], substituida: true }
  // v0.66.5 (R6): na ordem da lista, não na ordem em que a pessoa marcou.
  return { arquivos: arquivosEmOrdem(t).filter(([nome]) => (nomes || []).includes(nome)).map(([nome, { base64 }]) => ({ nome, base64 })) }
}
// "Tentar novamente" (D18): só as linhas com falha; o que já deu certo fica.
function repetirHabilitacao (ids, numero) {
  const t = trabalho
  if (!t || !t.fim || deOutraConsulta(numero)) return { ok: false }
  const falhou = linha => Boolean(linha) && linha.estado === 'erro'
  const refazer = hab.emOrdem(ids).filter(id => falhou(linhaDe(t, id)))
  // Portal com falha: refaz só ele; o de uma CGU refeita sai, com os arquivos, e volta pela própria CGU.
  const portais = (ids || []).map(id => linhaDe(t, id)).filter(linha => falhou(linha) && linha.sancao && !refazer.includes(linha.origem))
  if (!refazer.length && !portais.length) return { ok: false }
  const saem = t.linhas.filter(linha => refazer.includes(linha.origem))
  // CNJ (C10): o site cai várias vezes ao dia; as certidões que já vieram (e os avisos delas) ficam.
  const doCnj = id => (hab.porId(id) || {}).site === 'cnj'
  const inteiras = [...saem, ...refazer.filter(id => !doCnj(id)).map(id => linhaDe(t, id))]
  for (const linha of inteiras) {
    for (const nome of linha.arquivos) t.arquivos.delete(nome)
    Object.assign(linha, { estado: 'espera', motivo: '', arquivos: [] })
  }
  for (const id of refazer.filter(doCnj)) Object.assign(linhaDe(t, id), { estado: 'espera', motivo: '', link: '' })
  t.linhas = t.linhas.filter(linha => !saem.includes(linha))
  // C7: o aviso de uma linha refeita sai; a consulta nova o traz de volta, se for o caso.
  const refeitas = new Set([...inteiras, ...portais].map(linha => linha.id))
  t.avisos = t.avisos.filter(aviso => !refeitas.has(aviso.idDaLinha))
  for (const linha of portais) Object.assign(linha, { estado: 'espera', motivo: '' })
  rodarFila(t, refazer, portais)
  return { ok: true }
}
async function descartar () {
  const t = trabalho
  trabalho = null
  if (!t) return
  t.cancelado = true
  t.controle.abort()
  if (t.aoDescartar) t.aoDescartar()
  if (t.passo) t.passo.encerrar({ erro: 'Cancelado.' })
  for (const idDaAba of [...t.abas]) fecharAba(idDaAba)
  if (t.esperaSicaf) { await cancelarBusca(); t.esperaSicaf({ demorou: true }) }
  cancelarTcu(t.idTcu)
}
async function cancelarHabilitacao (numero) {
  if (deOutraConsulta(numero)) return { ok: false }
  logHab('consulta cancelada pela pessoa; arquivos descartados')
  await descartar()
  return { ok: true }
}

// ---------- Página do pregão no Compras.gov.br (D14, etapa 8) ----------
// A cada página do pregão que termina de abrir (e logo depois da permissão), entra o botão que aparece ao selecionar
// um CNPJ. "Automática" e "Sempre ligada" mostram sempre aqui; "Desligada" não (a janela é a mesma do SEI).
async function porHabilitacaoNoCompras (idDaAba) {
  try {
    const { consultarHabilitacao } = await globalThis.ExtensaoIFTO.configuracoes.lerConfiguracoes()
    if (consultarHabilitacao === 'desligada') return
    if (!(await navegador.permissions.contains({ origins: regras.ORIGENS_COMPRAS }))) return
    await injetar(idDaAba, [...ARQUIVOS_HABILITACAO, 'sites/sei/sicaf-janela.js', 'comum/habilitacao-janela.js', 'sites/compras/habilitacao.js'])
  } catch (erro) {
    logHab.erro('não consegui pôr o botão no Compras, aba', idDaAba, '-', erro && erro.message)
  }
}
aoAbrirPagina('habilitação', hab.ehPaginaDeSelecao, porHabilitacaoNoCompras, { comMudancaDeUrl: true })
