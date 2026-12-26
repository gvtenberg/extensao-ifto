// v0.66.5 (saiu de busca-habilitacao.js): o SICAF, o Nível I e o Simples Nacional na consulta de habilitação. Os dois sites
// usam a busca que já existe (busca-sicaf.js, busca-simples.js), uma por vez, com tarefa.habilitacao.
const logHabSicaf = globalThis.ExtensaoIFTO.registro.criar('SICAF e Simples na consulta de habilitação')
// v0.66.4 (spec salvar-habilitacao, R9, R10): sem afirmar a causa (site fora do ar ou página mudada); ela fica no console.
const SICAF_NAO_ABRIU = 'O SICAF não abriu a consulta.'
const CPF_NAO_VEIO = 'Não consultado: o CPF vem do SICAF.'
const SICAF_OCUPADO = 'Há outra busca no SICAF em andamento. Termine-a e tente novamente.'
const SICAF_SEM_PDF = { prazo: 'O SICAF não terminou a tempo.', pulou: PULOU, semSessao: PEDIU_ENTRADA_OUTRA_VEZ }

// Começa a busca e espera o fim. Devolve { recusa } (não começou) ou { tarefa, como } (como: '', 'prazo', 'pulou', 'semSessao', 'cancelou').
// v0.66.5 (spec consultas-em-paralelo, R10): a chave é desta tentativa; o prazo e a entrega de outra não valem aqui.
// R9: o prazo do SICAF só começa com o login feito (habilitacaoEntrou); o do Simples, com a aba aberta, e para no "Consultar".
async function buscarPelaConsulta (t, { cnpjs = [], doSimples = [], dados, sicaf = [], limiteMs, sinal }) {
  const busca = { chave: `${t.numero}-${++trabalhos}`, sicaf, limiteMs, aberta: false, como: '', relogio: null, pedido: novoPedido(cnpjs.length ? '' : 'simples') }
  const fim = new Promise(resolver => { busca.entregar = resolver })
  t.busca = busca
  if (cnpjs.length) t.frente.vez = busca.pedido // o SICAF abre na frente: pode pedir o login ou um clique no menu
  sinal.addEventListener('abort', () => pararBusca(busca, 'pulou'))
  try {
    const aba = { id: t.idAbaSei, windowId: t.windowId, index: t.indiceDaAba }
    const resposta = await iniciarBusca(cnpjs, aba, doSimples, null, { chave: busca.chave, habilitacao: dados })
    if (resposta && resposta.semPermissao) return { recusa: SEM_PERMISSAO }
    if (resposta && resposta.ocupado) return { recusa: SICAF_OCUPADO }
    busca.aberta = true
    busca.pedido.idAba = resposta.idAba
    // R7: fechada ou pulada enquanto a aba abria.
    if (busca.como) await encerrarBusca(busca.chave, busca.como)
    else if (!cnpjs.length) ligarPrazo(busca)
    return await fim
  } finally {
    clearTimeout(busca.relogio)
    if (!busca.pedido.acabou) await largarPessoa(t, busca.pedido)
    if (t.busca === busca) t.busca = null
  }
}
function ligarPrazo (busca) {
  clearTimeout(busca.relogio)
  busca.relogio = setTimeout(() => { logHabSicaf.erro('a busca passou de', busca.limiteMs / 60000, 'minutos; paro'); pararBusca(busca, 'prazo') }, busca.limiteMs)
}
async function pararBusca (busca, como) {
  busca.como = busca.como || como
  if (busca.aberta) await encerrarBusca(busca.chave, busca.como)
}
const buscaDaTarefa = tarefa => trabalho && trabalho.busca && trabalho.busca.chave === tarefa.chave ? trabalho.busca : null
// O SICAF abriu em outra aba (busca-sicaf.js).
function habilitacaoMudouDeAba (tarefa) {
  const busca = buscaDaTarefa(tarefa)
  if (busca) busca.pedido.idAba = tarefa.idAbaSicaf
}
async function habilitacaoVaiFechar (tarefa) {
  const busca = buscaDaTarefa(tarefa)
  if (!busca) return
  busca.pedido.fechada = tarefa.idAbaSicaf == null
  await largarPessoa(trabalho, busca.pedido)
}
// Chamada por terminar() e encerrarBusca() (busca-sicaf.js).
function habilitacaoSicafTerminou (tarefa, como = '') {
  const busca = buscaDaTarefa(tarefa)
  if (busca) busca.entregar({ tarefa, como })
}

const ENTROU = ['feita', 'refeita']
// R1: o login acabou na primeira pesquisa do SICAF (ou no primeiro resultado dele, com ou sem erro).
// Quem chama grava a tarefa. habilitacao.entrada: '' → 'feita' → (sessão perdida) 'esperando' a vez → 'refazendo' → 'refeita'.
function habilitacaoEntrou (tarefa) {
  const busca = tarefa.habilitacao && buscaDaTarefa(tarefa)
  if (!busca || ENTROU.includes(tarefa.habilitacao.entrada)) return
  tarefa.habilitacao.entrada = tarefa.habilitacao.entrada === 'refazendo' ? 'refeita' : 'feita'
  logHabSicaf('login do SICAF feito; o prazo começa agora')
  ligarPrazo(busca)
  trabalho.aoEntrar()
  largarPessoa(trabalho, busca.pedido) // o SICAF segue atrás
}
// R11: o SICAF pediu o login novamente. true = a página que abriu não deve ser tratada agora. A pessoa entra uma segunda
// vez, quando chegar a vez desta aba; perdida outra vez, o SICAF acaba com o que veio.
async function habilitacaoSemSessao (tarefa, semSessao) {
  const { entrada } = tarefa.habilitacao
  if (entrada === 'esperando') return true
  const busca = buscaDaTarefa(tarefa)
  if (!semSessao || !busca) return false
  const voltavaAoNivel1 = entrada === 'refazendo' && tarefa.fase === 'nivel1'
  if (entrada === 'refeita' || voltavaAoNivel1) { await pararBusca(busca, 'semSessao'); return true }
  if (entrada !== 'feita') return false
  if (busca.pedido.aoChegar) return true // a mesma página avisa mais de uma vez
  busca.pedido = { ...novoPedido(''), idAba: tarefa.idAbaSicaf, aoChegar: () => entrarNovamente(busca) }
  clearTimeout(busca.relogio)
  logHabSicaf('o SICAF pediu o login novamente; espero a vez desta aba')
  tarefa.habilitacao.entrada = 'esperando'
  if (await gravarTarefa(tarefa)) pedirPessoa(trabalho, busca.pedido, true)
  return true
}
// Chegou a vez: a aba não avisa nada de novo, então trata a página que está aberta nela.
async function entrarNovamente (busca) {
  const tarefa = await lerTarefa()
  if (!tarefa || tarefa.chave !== busca.chave) return
  const voltarAoNivel1 = tarefa.fase === 'nivel1'
  Object.assign(tarefa, ENTRADA_DO_ZERO, { cliqueiSerpro: false, pesquisado: false })
  Object.assign(tarefa.habilitacao, { entrada: 'refazendo', voltarAoNivel1, semConsulta: false })
  if (!await gravarTarefa(tarefa)) return
  try {
    const { url } = await navegador.tabs.get(tarefa.idAbaSicaf)
    const pagina = regras.paginaDoCompras(url)
    if (pagina) await tratarPaginaDoCompras(tarefa.idAbaSicaf, pagina, tarefa)
  } catch (erro) { logHabSicaf.erro('não consegui voltar à entrada do SICAF:', erro && erro.message) }
}
// O Simples já foi pedido: daqui em diante o site pode mostrar a verificação, e só a pessoa encerra a espera.
function habilitacaoPediuAoSimples (tarefa) {
  const busca = tarefa.habilitacao && buscaDaTarefa(tarefa)
  if (!busca) return
  clearTimeout(busca.relogio)
  mostrarSeDemorar(trabalho, busca.pedido)
}

// ---------- SICAF ----------
const linhasDoCpf = t => t.ids.filter(id => hab.porId(id).porCpf)
async function passoSicaf (t, sicaf, precisaCpf) {
  const doCpf = precisaCpf ? linhasDoCpf(t) : []
  // R4: as linhas do CPF são as que rodam enquanto o SICAF lê o CPF (sem linha do SICAF, desde o começo).
  comecar(t, sicaf.length ? sicaf : doCpf)
  await comPular(t, [...sicaf, ...doCpf], async sinal => {
    const dados = { relatorios: sicaf.filter(id => id !== 'sicaf-situacao'), nivel1: precisaCpf, resultados: {} }
    const resultado = await buscarPelaConsulta(t, { cnpjs: [t.cnpj], dados, sicaf, limiteMs: LIMITE_SICAF_MS, sinal })
    if (resultado.recusa) { falharTodas(t, [...sicaf, ...doCpf], resultado.recusa); return }
    aplicarSicaf(t, sicaf, precisaCpf, resultado, sinal.reason)
  })
}
// linhaPulada: a linha em que a pessoa clicou em "Pular".
function aplicarSicaf (t, sicaf, precisaCpf, resultado, linhaPulada) {
  aplicarRelatorios(t, sicaf, resultado)
  if (precisaCpf) aplicarCpfs(t, resultado, linhaPulada)
}
// R8: os relatórios chegam antes do Nível I; as linhas deles acabam já, e as do CPF passam a rodar.
function habilitacaoRelatoriosChegaram (tarefa) {
  const busca = buscaDaTarefa(tarefa)
  if (!busca) return
  aplicarRelatorios(trabalho, busca.sicaf, { tarefa })
  comecar(trabalho, linhasDoCpf(trabalho))
}
function aplicarRelatorios (t, sicaf, { tarefa, como = '' }) {
  const { pdfs = {}, erros = {}, habilitacao = {} } = tarefa || {}
  const semResposta = habilitacao.semConsulta ? SICAF_NAO_ABRIU : (SICAF_SEM_PDF[como] || 'O SICAF não devolveu o PDF.')
  const situacao = pdfs[t.cnpj]
  if (situacao && situacao.nome) t.nomes.sicaf = situacao.nome
  const daSituacao = situacao ? { arquivo: situacao.arquivo } : { erro: habilitacao.semConsulta ? '' : erros[t.cnpj] }
  for (const id of sicaf.filter(id => linhaDe(t, id).estado === 'andando')) {
    const achado = (id === 'sicaf-situacao' ? daSituacao : (habilitacao.resultados || {})[id]) || {}
    if (!achado.arquivo) { marcarLinha(t, id, 'erro', achado.erro || semResposta); continue }
    guardarArquivo(t, id, hab.nomeDoArquivoDaConsulta(id), achado.arquivo)
    marcarLinha(t, id, 'salvo')
  }
}
function aplicarCpfs (t, { tarefa }, linhaPulada) {
  const nivel1 = tarefa && tarefa.habilitacao && tarefa.habilitacao.nivel1Resultado
  if (!nivel1 || nivel1.semConsulta) {
    logHabSicaf.erro('Nível I do SICAF sem resultado:', (nivel1 && nivel1.erro) || 'a página não respondeu')
    for (const id of linhasDoCpf(t)) marcarLinha(t, id, 'erro', id === linhaPulada ? PULOU : CPF_NAO_VEIO)
    return
  }
  if (nivel1.erro) { falharTodas(t, linhasDoCpf(t), nivel1.erro); return }
  t.cpfs = nivel1.cpfs || []
  logHabSicaf('CPFs do responsável legal lidos no SICAF:', t.cpfs.length, '-', t.cpfs.map(hab.cpfParaConsole).join(', '))
  if (!t.cpfs.length) { falharTodas(t, linhasDoCpf(t), 'O SICAF não mostrou o CPF do responsável legal.'); return }
  // O PDF do Nível I só é guardado quando há CPF a consultar (D9).
  if (nivel1.arquivo) guardarArquivo(t, linhasDoCpf(t)[0], hab.nomeDoArquivoDaConsulta('nivel1'), nivel1.arquivo)
  for (const id of linhasDoCpf(t)) marcarLinha(t, id, 'espera') // até a vez de cada site
}

// ---------- Nível I do SICAF (D9) ----------
// Depois dos relatórios, a mesma aba vai à página do Nível I; o script dela devolve os CPFs e o PDF.
async function irParaNivel1 (tarefa, idDaAba) {
  tarefa.fase = 'nivel1'
  if (!await gravarTarefa(tarefa)) return
  logHabSicaf('indo ao Nível I do SICAF')
  try { await navegador.tabs.update(idDaAba, { url: regras.URL_NIVEL1_SICAF }) } catch (erro) { logHabSicaf.erro('não consegui abrir o Nível I:', erro && erro.message); await terminar(tarefa) }
}
function injetarNivel1 (idDaAba) {
  return injetar(idDaAba, [...ARQUIVOS_HABILITACAO, 'comum/aviso-do-site.js', ...ARQUIVOS_REGRAS_SICAF.filter(arquivo => !ARQUIVOS_HABILITACAO.includes(arquivo)), 'sites/sicaf/relatorio.js', 'sites/sicaf/nivel1.js'])
}
async function nivel1QualCnpj (aba) {
  const tarefa = await lerTarefa()
  if (!tarefa || tarefa.fase !== 'nivel1' || !aba || aba.id !== tarefa.idAbaSicaf) return { fim: true }
  if (tarefa.habilitacao && tarefa.habilitacao.entrada === 'refazendo') { habilitacaoEntrou(tarefa); await gravarTarefa(tarefa) }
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

// ---------- Simples Nacional (D20) ----------
async function passoSimples (t) {
  comecar(t, ['simples'])
  await comPular(t, ['simples'], async sinal => {
    const { recusa, tarefa, como } = await buscarPelaConsulta(t, { doSimples: [t.cnpj], dados: { soSimples: true }, limiteMs: LIMITE_SITE_MS, sinal })
    if (recusa) return marcarLinha(t, 'simples', 'erro', recusa)
    const consulta = tarefa && (tarefa.consultas || {})[t.cnpj]
    const semConsulta = { prazo: 'O Simples Nacional não respondeu a tempo.', pulou: PULOU }[como] || 'A consulta do Simples Nacional não foi feita.'
    if (!consulta) return marcarLinha(t, 'simples', 'erro', (tarefa && (tarefa.simplesErros || {})[t.cnpj]) || semConsulta)
    guardarArquivo(t, 'simples', hab.nomeDoArquivoDaConsulta('simples'), consulta.arquivo)
    marcarLinha(t, 'simples', 'salvo')
  })
}
