// v0.64.1 (spec serproid-sempre): SerproID no login do Gov.br que a própria pessoa abre. As buscas da extensão
// continuam com o clique delas (clicarSerproId, fundo/base.js); a aba de uma busca fica fora daqui.
const logGovBr = globalThis.ExtensaoIFTO.registro.criar('SerproID sempre')
// Por aba: { quando, passo: 'clicou' | 'desistiu' }. Nunca o endereço (ele leva um código de entrada).
const CHAVE_LOGIN_GOVBR = 'loginGovBrAbas'
const VALE_A_ANOTACAO_MS = 10 * 60 * 1000
apagarAoIniciar(CHAVE_LOGIN_GOVBR)
const ARQUIVOS_SERPRO_SEMPRE = [...ARQUIVOS_DO_AVISO, 'comum/ajudas.js', 'sites/govbr/login.js', 'sites/govbr/serproid-sempre.js']

const filaDasAnotacoes = globalThis.ExtensaoIFTO.ajudas.emFila()
const lerAnotacoes = async () => (await navegador.storage.local.get(CHAVE_LOGIN_GOVBR))[CHAVE_LOGIN_GOVBR] || {}
// anotacao null apaga a da aba.
const gravarAnotacao = (idDaAba, anotacao) => filaDasAnotacoes(async () => {
  const anotacoes = await lerAnotacoes()
  if (anotacao) anotacoes[idDaAba] = anotacao
  else if (anotacoes[idDaAba]) delete anotacoes[idDaAba]
  else return
  await navegador.storage.local.set({ [CHAVE_LOGIN_GOVBR]: anotacoes })
})

// A aba é de uma busca da extensão que já clicou em "Entrar com Gov.br": o login é da busca.
async function abaDeUmaBusca (idDaAba) {
  const [sicaf, ic, lista, esperas] = await Promise.all([lerTarefa(), lerTarefaIc(), lerTarefaGuardada(CHAVE_LISTA), lerEsperasIc()])
  return [sicaf && sicaf.idAbaSicaf === idDaAba && sicaf, ic && ic.idAba === idDaAba && ic, lista && lista.idAba === idDaAba && lista, esperas[idDaAba]]
    // v0.66.5: a consulta de habilitação que espera a vez para o segundo login também é dona da aba.
    .some(tarefa => tarefa && (tarefa.cliqueiEntrar || (tarefa.habilitacao && tarefa.habilitacao.entrada === 'esperando')))
}

async function motivoParaNaoClicar (idDaAba) {
  const { entrarComSerproId, entrarComSerproIdSempre } = await globalThis.ExtensaoIFTO.configuracoes.lerConfiguracoes()
  if (!entrarComSerproId || !entrarComSerproIdSempre) return 'opção desligada'
  if (!await globalThis.ExtensaoIFTO.impressao.temAcessoProprio(navegador, regras.ORIGENS_GOVBR, 'govBr')) return 'sem o acesso ao Gov.br'
  if (await abaDeUmaBusca(idDaAba)) return 'aba de uma busca da extensão'
  return null
}

async function prepararLoginGovBr (idDaAba) {
  try {
    const motivo = await motivoParaNaoClicar(idDaAba)
    if (motivo) { logGovBr('página de login do Gov.br; não clico:', motivo); return }
    const anotada = (await lerAnotacoes())[idDaAba]
    const recente = anotada && Date.now() - anotada.quando < VALE_A_ANOTACAO_MS
    if (recente && anotada.passo === 'desistiu') { logGovBr('página de login do Gov.br; não clico: a pessoa está entrando de outro jeito'); return }
    logGovBr('página de login do Gov.br', recente ? '- a pessoa voltou ao login: não clico, mostro "Usar SerproID"' : '')
    await injetar(idDaAba, ARQUIVOS_SERPRO_SEMPRE, { voltou: Boolean(recente) })
  } catch (erro) {
    logGovBr.erro('não consegui preparar a página de login:', erro && erro.message)
  }
}

// A página de login conta o que vai fazer (ou que desistiu) e só segue depois da resposta.
async function anotarLoginGovBr (recado, remetente) {
  const aba = remetente.tab
  if (!aba || remetente.frameId || regras.paginaDoCompras(remetente.url || aba.url) !== 'loginGovBr' || !['clicou', 'desistiu'].includes(recado.passo)) return { ok: false, erro: 'recado fora da página de login' }
  await gravarAnotacao(aba.id, { quando: Date.now(), passo: recado.passo })
  return { ok: true }
}

aoAbrirPagina('SerproID sempre', url => regras.paginaDoCompras(url) === 'loginGovBr', prepararLoginGovBr)
navegador.tabs.onRemoved.addListener(idDaAba => gravarAnotacao(idDaAba, null))
