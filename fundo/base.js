// v0.38.0: o que todas as partes de fundo usam: o navegador, as regras do SICAF e do Simples, os endereços do
// SEI e a entrega de recados às abas. Carregado antes das outras partes (manifest.json e importScripts).
const navegador = globalThis.browser || globalThis.chrome
const regras = globalThis.ExtensaoIFTO.sicaf
const simples = globalThis.ExtensaoIFTO.simplesNacional
// v0.49.0 (spec mensagens-console, etapa 2): linhas do fundo (guardadas para "Copiar diagnóstico").
const logFundo = globalThis.ExtensaoIFTO.registro.criar('segundo plano')
const MENU = 'buscar-sicaf'
const SEI = 'https://sei.ifto.edu.br/*'
// Páginas do SEI onde a extensão entra (as outras não respondem).
const PAGINAS_DO_SEI = 'https://sei.ifto.edu.br/*controlador.php?acao=*'

// Tarefa guardada (busca ou editor em andamento), pela chave dela. Gravar null apaga.
async function lerTarefaGuardada (chave) {
  return (await navegador.storage.local.get(chave))[chave] || null
}
// v0.18.5: cada passo gravado marca a hora (a janela do SEI avisa quando o site fica sem responder).
async function gravarTarefaGuardada (chave, tarefa) {
  if (tarefa) await navegador.storage.local.set({ [chave]: { ...tarefa, ultimoPasso: Date.now() } })
  else await navegador.storage.local.remove(chave)
}

// v0.57.2: o quadro da aba que mandou o recado, para executeScript (antes, a mesma linha em 12 funções).
const abaQuePediu = remetente => ({ tabId: remetente.tab.id, frameIds: [remetente.frameId || 0] })

// v0.60.16: o Firefox desliga o fundo em 30 s sem uso e apaga o que estava na memória, relógios incluídos. Quem espera um
// recado (recadoFundo.pedir) já o mantém ligado; isto é para o que o fundo continua a fazer sozinho depois de responder.
async function comFundoLigado (tarefa) {
  const relogio = setInterval(() => navegador.runtime.getPlatformInfo().catch(() => {}), 20000)
  try { return await tarefa() } finally { clearInterval(relogio) }
}
// No lugar de um setTimeout solto no fundo.
const prazoNoFundo = (funcao, ms) => comFundoLigado(() => new Promise(resolver => setTimeout(resolver, ms)).then(funcao))

async function entregar (idDaAba, recado) {
  try {
    const resposta = await navegador.tabs.sendMessage(idDaAba, recado, { frameId: 0 })
    return Boolean(resposta && resposta.recebido)
  } catch (erro) {
    logFundo.erro('não consegui entregar o recado', recado.tipo, 'à aba', idDaAba, '-', erro && erro.message)
    return false
  }
}

// v0.57.2: entrega o recado à primeira aba do SEI que aceitar (a que tem a extensão e entende o recado) e devolve
// essa aba; null se nenhuma aceitou. Opções: url (padrão: todo o SEI), recentesPrimeiro, sem (aba a pular).
async function entregarAUmaAbaDoSei (recado, { url = SEI, recentesPrimeiro = false, sem = null } = {}) {
  const abas = await navegador.tabs.query({ url })
  if (recentesPrimeiro) abas.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))
  for (const aba of abas) {
    if (sem && aba.id === sem.id) continue
    if (await entregar(aba.id, recado)) return aba
  }
  return null
}

// Mostra a aba do SEI dentro da janela dela (a aba pode já ter sido fechada).
// v0.37.0 (T260, dois monitores): não traz mais a janela para a frente. Isso tirava o foco de onde a pessoa
// estava digitando, no outro monitor; a aba fica pronta na janela do SEI, esperando a pessoa voltar.
async function trazerAbaParaFrente (idDaAba) {
  try {
    await navegador.tabs.update(idDaAba, { active: true })
  } catch (erro) {
    // Aba ou janela já fechada pela pessoa: nada a fazer.
  }
}
// A pessoa fechou a aba da busca: termina com o que já veio (antes a janela do SEI esperava para sempre).

// v0.57.2: listas de arquivos que vão para as páginas (antes, a mesma lista escrita em 4 a 6 lugares).
// Aviso de andamento sozinho num site (a ordem importa).
const ARQUIVOS_DO_AVISO = ['comum/registro.js', 'comum/recado-fundo.js', 'comum/janela-movel.js', 'comum/quadro.js', 'comum/aviso-do-site.js']
// Aviso das páginas do Compras (login, área de trabalho, "não abriu").
const ARQUIVOS_AVISO_COMPRAS = [...ARQUIVOS_DO_AVISO, 'comum/ajudas.js', 'sites/govbr/login.js', 'sites/compras/aviso.js']
// As regras do SICAF (ordem importa: cada arquivo usa os de antes).
const ARQUIVOS_REGRAS_SICAF = ['comum/registro.js', 'comum/recado-fundo.js', 'comum/ajudas.js', 'comum/sei.js', 'comum/sicaf-cnpj.js', 'comum/sicaf-ateste.js', 'comum/sicaf-arvore.js', 'comum/sicaf-inclusao.js', 'comum/sicaf-selecao.js', 'comum/sicaf.js']
// A consulta do SICAF (relatório e níveis).
const ARQUIVOS_CONSULTA_SICAF = [...ARQUIVOS_REGRAS_SICAF, 'comum/janela-movel.js', 'comum/quadro.js', 'comum/aviso-do-site.js', 'sites/sicaf/relatorio.js', 'sites/sicaf/consulta.js']
// Aviso das páginas do Contratos (entrar, "não abriu").
const ARQUIVOS_AVISO_IC = [...ARQUIVOS_DO_AVISO, 'sites/contratos/aviso-ic.js']

// v0.57.2: prepara a aba a cada página que termina de abrir (e, com `origens`, logo depois que a pessoa dá a
// permissão, nas abas já abertas). `ehPagina(url)` diz se a página interessa; `preparar(idDaAba)` faz o trabalho
// e cuida dos próprios erros. Com `comMudancaDeUrl`, a troca de endereço sem recarregar também vale.
function aoAbrirPagina (nome, ehPagina, preparar, { origens = null, comMudancaDeUrl = false } = {}) {
  navegador.tabs.onUpdated.addListener((idDaAba, mudanca, aba) => {
    if ((mudanca.status === 'complete' || (comMudancaDeUrl && mudanca.url)) && aba.url && ehPagina(aba.url)) preparar(idDaAba)
  })
  if (!origens || !navegador.permissions || !navegador.permissions.onAdded) return
  navegador.permissions.onAdded.addListener(async () => {
    try {
      for (const aba of await navegador.tabs.query({ url: origens })) if (aba.url && ehPagina(aba.url)) preparar(aba.id)
    } catch (erro) {
      logFundo.erro(nome + ': não consegui preparar as abas abertas:', erro.message)
    }
  })
}

// v0.57.2: leva uma aba a outro endereço (a pessoa pode tê-la fechado: nada a fazer).
async function levarAba (idDaAba, url) {
  try { await navegador.tabs.update(idDaAba, { url }) } catch (erro) { /* aba fechada */ }
}

// v0.57.2: fechar uma aba (a pessoa pode já tê-la fechado: nada a fazer; sem número: nada a fechar) e abrir uma
// aba nova logo à direita de outra (o SEI), na mesma janela. Antes, escritos à mão em 9 e 4 lugares.
const fecharAba = idDaAba => idDaAba == null ? Promise.resolve() : navegador.tabs.remove(idDaAba).catch(() => {})
const aoLadoDe = aba => ({ windowId: aba.windowId, index: aba.index + 1, active: true })

// v0.66.6: a pessoa pode clicar em "×" ou "Pular" com a aba do site ainda abrindo, antes de haver tarefa guardada; o clique se
// perdia. Quem abre passa por anotarAbertura(promessa); quem para, por depoisDeAbrir(parar), que espera a aba existir.
const aberturas = new Set()
function anotarAbertura (promessa) {
  const fim = promessa.catch(() => {}).then(() => aberturas.delete(fim)) // o erro segue em "promessa", para quem pediu
  aberturas.add(fim)
  return promessa
}
async function depoisDeAbrir (parar) {
  if (aberturas.size) logFundo('a pessoa parou com a aba do site ainda abrindo; atendo quando ela abrir')
  await Promise.all(aberturas)
  return parar()
}

// v0.57.2: tarefas guardadas que não valem depois que o navegador fecha: cada parte registra a chave; um só
// listener apaga todas (antes, um listener por parte).
const CHAVES_APAGAR_AO_INICIAR = []
const apagarAoIniciar = chave => { CHAVES_APAGAR_AO_INICIAR.push(chave) }
navegador.runtime.onStartup.addListener(() => navegador.storage.local.remove(CHAVES_APAGAR_AO_INICIAR))

// Avisos e scripts nas páginas do Compras/SICAF (só com a permissão opcional dada).
// `quadro` (v0.64.0): número do quadro da aba; sem ele, a página de cima.
async function injetar (idDaAba, arquivos, dados, quadro) {
  const target = quadro ? { tabId: idDaAba, frameIds: [quadro] } : { tabId: idDaAba }
  try {
    if (dados) await navegador.scripting.executeScript({ target, func: valor => { globalThis.extensaoIftoAviso = valor }, args: [dados] })
    await navegador.scripting.executeScript({ target, files: arquivos })
    return true
  } catch (erro) {
    // Página fechada ou sem permissão: a busca continua quando a aba voltar ao SICAF.
    logFundo.erro('não consegui pôr o aviso na página', idDaAba, '-', erro && erro.message)
    return false
  }
}

// Página de login do Gov.br (SICAF e lista de contratos): só quando a própria extensão clicou em "Entrar com
// Gov.br" (tarefa.cliqueiEntrar) e com a opção do SerproID ligada nas configurações (v0.21.3), clica uma vez em
// SerproID; QR code e código são da pessoa. gravar() guarda a tarefa depois de marcar o clique.
async function clicarSerproId (idDaAba, tarefa, gravar) {
  if (!tarefa.cliqueiEntrar) return
  const { entrarComSerproId } = await globalThis.ExtensaoIFTO.configuracoes.lerConfiguracoes()
  if (!entrarComSerproId) return
  const clicar = !tarefa.cliqueiSerpro
  if (clicar) { tarefa.cliqueiSerpro = true; await gravar() }
  await injetar(idDaAba, ARQUIVOS_AVISO_COMPRAS, { modo: 'loginGovBr', clicar })
}
