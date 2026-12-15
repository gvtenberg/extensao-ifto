// v0.40.0 (spec instrumento-cobranca, etapa 2, D26, D27, D42): busca no Contratos.gov.br o Instrumento de
// Cobrança já cadastrado de cada nota e devolve o PDF da página "Visualizar" à aba do SEI (que o põe no Anexo).
// Uma aba, um contrato de cada vez: a lista do contrato abre, sites/contratos/busca-ic.js lê as linhas, acha a
// nota pelo número e monta o PDF. Nada é escrito no site. Nada fica guardado: os PDFs só existem durante a busca.
const CHAVE_IC = 'icTarefa'
navegador.runtime.onStartup.addListener(() => navegador.storage.local.remove(CHAVE_IC))
const icRegras = globalThis.ExtensaoIFTO.instrumentoCobranca

async function lerTarefaIc () {
  const { [CHAVE_IC]: tarefa } = await navegador.storage.local.get(CHAVE_IC)
  return tarefa || null
}
async function gravarTarefaIc (tarefa) {
  if (tarefa) await navegador.storage.local.set({ [CHAVE_IC]: { ...tarefa, ultimoPasso: Date.now() } })
  else await navegador.storage.local.remove(CHAVE_IC)
}

// pedidos: [{ id, notas: [{ notaId, numero, valor }] }] (um por contrato salvo).
async function iniciarBuscaIc (pedidos, abaSei) {
  if (!await navegador.permissions.contains({ origins: icRegras.ORIGENS_CONTRATOS })) return { semPermissao: true }
  const lista = (pedidos || []).filter(pedido => /^\d+$/.test(String(pedido.id)) && (pedido.notas || []).length)
  if (!lista.length) return { ok: true, faltam: 0 }
  const tarefa = { idAbaSei: abaSei.id, pedidos: lista, posicao: 0, resultados: {}, idAba: null, voltasAoInicio: 0 }
  await abrirAbaAnotada({ windowId: abaSei.windowId, index: abaSei.index + 1, active: true }, icRegras.enderecoLista(lista[0].id), idAba => { tarefa.idAba = idAba; return gravarTarefaIc(tarefa) })
  return { ok: true, faltam: lista.length }
}

// ---------- v0.41.1 (usuário, 02/12/2026): depois de salvar o cadastro, levar o PDF ao SEI ----------
// A aba do cadastro preenchido pela extensão fica anotada (2 horas) com a nota. Quando o site volta à lista do
// contrato nessa aba (depois de "Salvar"), a lista procura a nota como na busca; achou = o PDF vai para a aba do SEI
// com o processo aberto, que vem para a frente e pergunta se põe o PDF no Anexo (nada é gravado sem o clique).
const CHAVE_ESPERA_IC = 'icEsperaSalvar'
const VALIDADE_ESPERA_IC = 2 * 60 * 60 * 1000
navegador.runtime.onStartup.addListener(() => navegador.storage.local.remove(CHAVE_ESPERA_IC))
async function lerEsperasIc () {
  const { [CHAVE_ESPERA_IC]: esperas } = await navegador.storage.local.get(CHAVE_ESPERA_IC)
  const agora = Date.now()
  return Object.fromEntries(Object.entries(esperas || {}).filter(([, espera]) => espera && agora - (espera.quando || 0) < VALIDADE_ESPERA_IC))
}
async function guardarEsperaIc (idDaAba, espera) {
  const esperas = await lerEsperasIc()
  esperas[idDaAba] = { contratoId: String(espera.contratoId || ''), numero: String(espera.numero || ''), valor: espera.valor || null, processo: String(espera.processo || ''), quando: Date.now() }
  await navegador.storage.local.set({ [CHAVE_ESPERA_IC]: esperas })
}
async function tirarEsperaIc (idDaAba) {
  const esperas = await lerEsperasIc()
  delete esperas[idDaAba]
  await navegador.storage.local.set({ [CHAVE_ESPERA_IC]: esperas })
}
navegador.tabs.onRemoved.addListener(idDaAba => tirarEsperaIc(idDaAba))
// Leva o PDF à aba do SEI que está com o processo aberto (a primeira que aceitar) e a mostra.
async function icSalvoNaLista (recado, aba) {
  const espera = (await lerEsperasIc())[aba && aba.id]
  if (!espera) return { fim: true }
  const achado = (recado.resultados || {}).salvo
  if (!achado || !achado.arquivo) return { naoAchou: true, erro: (achado && achado.erro) || recado.erro || '' }
  const abasSei = await navegador.tabs.query({ url: 'https://sei.ifto.edu.br/*' })
  for (const abaSei of abasSei) {
    let resposta = null
    try { resposta = await navegador.tabs.sendMessage(abaSei.id, { tipo: 'icSalvo', processo: espera.processo, contratoId: espera.contratoId, numero: espera.numero, ic: achado }, { frameId: 0 }) } catch (erro) { /* aba sem a extensão */ }
    if (resposta && resposta.recebido) {
      await tirarEsperaIc(aba.id)
      await navegador.storage.local.remove('icSubmetido') // v0.54.6 (revisão): salvou; sem isto a próxima nota do contrato mostrava "Não salvei"
      await trazerAbaParaFrente(abaSei.id)
      return { levado: true }
    }
  }
  return { semSei: true, processo: espera.processo }
}

// A página da lista pergunta o que procurar (só na aba da busca e no contrato da vez).
// v0.41.1: ou na aba do cadastro que a pessoa acabou de salvar (a nota anotada, notaId "salvo").
async function icQualBusca (aba) {
  const tarefa = await lerTarefaIc()
  if (!tarefa || !aba || aba.id !== tarefa.idAba) {
    const espera = aba ? (await lerEsperasIc())[aba.id] : null
    if (espera && icRegras.idDaLista(aba.url) === espera.contratoId) return { id: espera.contratoId, notas: [{ notaId: 'salvo', numero: espera.numero, valor: espera.valor }], posicao: 0, total: 1, salvo: true }
    return { fim: true }
  }
  const pedido = tarefa.pedidos[tarefa.posicao]
  if (!pedido || icRegras.idDaLista(aba.url) !== String(pedido.id)) return { fim: true }
  return { id: pedido.id, notas: pedido.notas, posicao: tarefa.posicao, total: tarefa.pedidos.length }
}

// Resultado de um contrato: { notaId: { arquivo, nomeDoArquivo, numero, situacao, valor, ver } | { nenhum } | { erro } }.
async function receberIc (recado, aba) {
  const tarefa = await lerTarefaIc()
  if (!tarefa || !aba || aba.id !== tarefa.idAba) return icSalvoNaLista(recado, aba)
  const pedido = tarefa.pedidos[tarefa.posicao]
  if (!pedido || String(recado.id) !== String(pedido.id)) return { fim: true }
  for (const nota of pedido.notas) {
    const achado = (recado.resultados || {})[nota.notaId] || { erro: recado.erro || 'A lista do Contratos.gov.br não pôde ser lida.' }
    // Nota procurada em mais de um contrato: vale o que achou.
    const anterior = tarefa.resultados[nota.notaId]
    if (!anterior || !anterior.arquivo) tarefa.resultados[nota.notaId] = achado
  }
  tarefa.posicao++
  if (tarefa.posicao < tarefa.pedidos.length) {
    await gravarTarefaIc(tarefa)
    try { await navegador.tabs.update(aba.id, { url: icRegras.enderecoLista(tarefa.pedidos[tarefa.posicao].id) }) } catch (erro) { await terminarIc(tarefa) }
    return { proximo: true }
  }
  await terminarIc(tarefa)
  return { fim: true }
}

// "Pular" na janela do SEI, aba fechada ou fim: devolve o que veio (o resto fica com o motivo).
async function terminarIc (tarefa, motivo) {
  await gravarTarefaIc(null)
  for (const pedido of tarefa.pedidos) {
    for (const nota of pedido.notas) if (!tarefa.resultados[nota.notaId]) tarefa.resultados[nota.notaId] = { erro: motivo || 'Não consultado.' }
  }
  // v0.41.0 (usuário, 02/12/2026): nota sem Instrumento de Cobrança = a aba da busca fica aberta e vira a tela de
  // cadastro (o SEI prepara os dados da nota e pede icAbrirCadastro com esta aba); o SEI não vem para a frente.
  const semIc = !motivo && Object.values(tarefa.resultados).some(achado => achado && achado.nenhum)
  const abaLivre = semIc && tarefa.idAba != null ? tarefa.idAba : null
  if (abaLivre == null) { try { if (tarefa.idAba != null) await navegador.tabs.remove(tarefa.idAba) } catch (erro) { /* aba já fechada */ } }
  const entregue = await entregar(tarefa.idAbaSei, { tipo: 'icPronto', resultados: tarefa.resultados, abaLivre })
  if (entregue && abaLivre == null) await trazerAbaParaFrente(tarefa.idAbaSei)
}
async function pularIc () {
  const tarefa = await lerTarefaIc()
  if (tarefa) await terminarIc(tarefa, 'Não consultado: você pulou o Contratos.gov.br.')
  return { ok: true }
}
async function andamentoIc () {
  const tarefa = await lerTarefaIc()
  if (!tarefa) return { ativa: false }
  return { ativa: true, posicao: tarefa.posicao, total: tarefa.pedidos.length, semResposta: Date.now() - (tarefa.ultimoPasso || Date.now()) >= regras.SEM_RESPOSTA_MS }
}

navegador.tabs.onRemoved.addListener(async idDaAba => {
  const tarefa = await lerTarefaIc()
  if (!tarefa) return
  if (idDaAba === tarefa.idAbaSei) return gravarTarefaIc(null)
  if (idDaAba !== tarefa.idAba) return
  tarefa.idAba = null
  await terminarIc(tarefa, 'Não consultado: a aba do Contratos.gov.br foi fechada antes do fim.')
})

// v0.41.1 (usuário, 02/12/2026): entrada no Contratos.gov.br igual à do SICAF (fundo/busca-sicaf.js): na entrada do
// site clica em "Entrar com gov.br"; na página do Gov.br, SerproID (clicarSerproId, fundo/base.js). O site às vezes
// volta à entrada logo depois do login, e um novo clique entra sem pedir nada: por isso até 3 cliques por busca.
const MAX_CLIQUES_ENTRAR = 3
async function entrarNoContratos (idDaAba, tarefa, gravar) {
  const clicar = (tarefa.cliquesEntrar || 0) < MAX_CLIQUES_ENTRAR
  if (clicar) { tarefa.cliquesEntrar = (tarefa.cliquesEntrar || 0) + 1; tarefa.cliqueiEntrar = true; await gravar() }
  await injetar(idDaAba, ['comum/registro.js', 'comum/recado-fundo.js', 'comum/janela-movel.js', 'comum/quadro.js', 'comum/aviso-do-site.js', 'sites/contratos/aviso-ic.js'], { modo: 'entrar', clicar })
}
const ehEntradaDoContratos = url => /\/login\b/.test(url)
// v0.41.1 (usuário, 02/12/2026): a aba abre em branco, a tarefa é anotada com o número dela e só então vai ao
// endereço; antes, a entrada (login) podia abrir antes da anotação, e a extensão não reconhecia a aba.
async function abrirAbaAnotada (opcoes, url, anotar) {
  const aba = await navegador.tabs.create({ ...opcoes, url: 'about:blank' })
  await anotar(aba.id)
  await navegador.tabs.update(aba.id, { url })
  return aba
}
const ARQUIVOS_BUSCA_IC = ['comum/registro.js', 'comum/recado-fundo.js', 'comum/ajudas.js', 'comum/sei.js', 'comum/sicaf-cnpj.js', 'comum/sicaf-ateste.js', 'comum/sicaf-arvore.js', 'comum/sicaf-inclusao.js', 'comum/sicaf-selecao.js', 'comum/sicaf.js', 'comum/conferir-documento.js', 'comum/ic-contratos.js', 'comum/chave-nota.js', 'comum/ic-nota.js', 'comum/ic-preencher.js', 'comum/instrumento-cobranca.js', 'comum/pdf-texto.js', 'comum/janela-movel.js', 'comum/quadro.js', 'comum/aviso-do-site.js', 'sites/contratos/busca-ic.js']

// Cada página que termina de abrir na aba da busca (ou na aba do cadastro salvo): a lista do contrato procura as
// notas; a entrada (login) é feita como no SICAF; depois da entrada o site vai para o início, e a aba volta à lista
// (até 3 vezes).
navegador.tabs.onUpdated.addListener(async (idDaAba, mudanca, aba) => {
  if (mudanca.status !== 'complete' || !aba.url) return
  const govBr = regras.paginaDoCompras(aba.url) === 'loginGovBr'
  if (!govBr && !/^https?:\/\/contratos\.(sistema|comprasnet)\.gov\.br\//.test(aba.url)) return
  const tarefa = await lerTarefaIc()
  const pedido = tarefa && idDaAba === tarefa.idAba ? tarefa.pedidos[tarefa.posicao] : null
  if (pedido) {
    const gravar = () => gravarTarefaIc(tarefa)
    if (govBr) return clicarSerproId(idDaAba, tarefa, gravar)
    if (ehEntradaDoContratos(aba.url)) return entrarNoContratos(idDaAba, tarefa, gravar)
    if (icRegras.idDaLista(aba.url) === String(pedido.id)) return injetar(idDaAba, ARQUIVOS_BUSCA_IC)
    if (tarefa.voltasAoInicio >= 3) return injetar(idDaAba, ['comum/registro.js', 'comum/recado-fundo.js', 'comum/janela-movel.js', 'comum/quadro.js', 'comum/aviso-do-site.js', 'sites/contratos/aviso-ic.js'], { modo: 'naoAbriu', endereco: icRegras.enderecoLista(pedido.id) })
    tarefa.voltasAoInicio++
    await gravar()
    try { await navegador.tabs.update(idDaAba, { url: icRegras.enderecoLista(pedido.id) }) } catch (erro) { /* aba fechada */ }
    return
  }
  // v0.41.1: a aba do cadastro salvo voltou à lista do contrato: procura o Instrumento novo. Se a sessão venceu no
  // caminho, entra como acima e, depois da entrada, leva a aba de volta à lista do contrato (até 3 vezes).
  const esperas = await lerEsperasIc()
  const espera = esperas[idDaAba]
  if (!espera) return
  const gravar = () => { esperas[idDaAba] = espera; return navegador.storage.local.set({ [CHAVE_ESPERA_IC]: esperas }) }
  if (govBr) return clicarSerproId(idDaAba, espera, gravar)
  if (ehEntradaDoContratos(aba.url)) return entrarNoContratos(idDaAba, espera, gravar)
  if (icRegras.idDaLista(aba.url) === espera.contratoId) return injetar(idDaAba, ARQUIVOS_BUSCA_IC)
  // Outra página do site (ex.: o próprio cadastro antes de salvar): só volta à lista depois de uma entrada.
  if (!espera.cliqueiEntrar || (espera.voltas || 0) >= 3) return
  espera.voltas = (espera.voltas || 0) + 1
  await gravar()
  try { await navegador.tabs.update(idDaAba, { url: icRegras.enderecoLista(espera.contratoId) }) } catch (erro) { /* aba fechada */ }
})

// ---------- v0.40.0 (D45): abrir a lista de contratos para procurar o CNPJ, com a entrada no site ----------
// Mesmo caminho do SICAF: o site abre na entrada (login), a extensão clica em "Entrar com gov.br"; na página do
// Gov.br clica em SerproID (só com a opção ligada nas configurações); QR code e código são da pessoa. Depois da
// entrada o site vai para o início e a aba volta à lista (até 3 vezes). Quem procura o CNPJ é
// sites/contratos/lista-contratos.js, quando a lista abre.
const CHAVE_LISTA = 'icListaTarefa'
navegador.runtime.onStartup.addListener(() => navegador.storage.local.remove(CHAVE_LISTA))

async function abrirListaContratos (abaSei) {
  if (!await navegador.permissions.contains({ origins: icRegras.ORIGENS_CONTRATOS })) return { semPermissao: true }
  await abrirAbaAnotada({ windowId: abaSei.windowId, index: abaSei.index + 1, active: true }, icRegras.ENDERECO_LISTA_CONTRATOS, idAba => acompanharEntrada(idAba, null))
  return { ok: true }
}
// v0.41.1 (usuário, 02/12/2026): a aba da tela de cadastro (fundo/preencher-ic.js) faz a mesma entrada que a lista
// de contratos; cadastro = ID do contrato (destino: a tela de cadastro), null = lista de contratos.
async function acompanharEntrada (idAba, cadastro) {
  await navegador.storage.local.set({ [CHAVE_LISTA]: { idAba, cadastro, cliqueiEntrar: false, cliqueiSerpro: false, voltas: 0 } })
}

navegador.tabs.onRemoved.addListener(async idDaAba => {
  const { [CHAVE_LISTA]: tarefa } = await navegador.storage.local.get(CHAVE_LISTA)
  if (tarefa && tarefa.idAba === idDaAba) await navegador.storage.local.remove(CHAVE_LISTA)
})

navegador.tabs.onUpdated.addListener(async (idDaAba, mudanca, aba) => {
  if (mudanca.status !== 'complete' || !aba.url) return
  const { [CHAVE_LISTA]: tarefa } = await navegador.storage.local.get(CHAVE_LISTA)
  if (!tarefa || tarefa.idAba !== idDaAba) return
  let url
  try { url = new URL(aba.url) } catch (erro) { return }
  const gravar = () => navegador.storage.local.set({ [CHAVE_LISTA]: tarefa })
  if (url.hostname === 'sso.acesso.gov.br') {
    if (url.pathname === '/login') await clicarSerproId(idDaAba, tarefa, gravar)
    return
  }
  if (!/^contratos\.(sistema|comprasnet)\.gov\.br$/.test(url.hostname)) return
  if (ehEntradaDoContratos(aba.url)) return entrarNoContratos(idDaAba, tarefa, gravar)
  const chegou = tarefa.cadastro ? icRegras.idDaTelaDeCadastro(aba.url) === tarefa.cadastro : /^\/gescon\/contrato\/?$/.test(url.pathname)
  if (chegou) { await navegador.storage.local.remove(CHAVE_LISTA); return }
  // Depois da entrada o site vai para o início: volta à lista (ou à tela de cadastro, só depois de uma entrada,
  // porque o endereço de entrada automática passa por outras páginas antes do cadastro).
  if (tarefa.cadastro && !tarefa.cliqueiEntrar) return
  if (tarefa.voltas >= 3) { await navegador.storage.local.remove(CHAVE_LISTA); return }
  tarefa.voltas++
  await gravar()
  const destino = tarefa.cadastro ? icRegras.enderecoCadastro(tarefa.cadastro) : icRegras.ENDERECO_LISTA_CONTRATOS
  try { await navegador.tabs.update(idDaAba, { url: destino }) } catch (erro) { /* aba fechada */ }
})

// v0.41.2 (usuário, 03/12/2026): a pessoa fechou (×) uma janela do Instrumento de Cobrança no SEI: para tudo o que a
// extensão fazia por causa dela. A procura em andamento termina como "pulada" (o SEI recebe o aviso e se arruma);
// os recados guardados (CNPJ a procurar, dados do cadastro, abas acompanhadas) são apagados, e a extensão deixa de
// mexer no Contratos.gov.br. As abas do site que a pessoa já está usando ficam como estão.
async function cancelarFluxoIc () {
  await pularIc()
  await navegador.storage.local.remove(icRegras.CHAVES_PENDENTES_IC)
  logFundo('Instrumento de Cobrança: fluxo cancelado pela pessoa; recados apagados.')
  return { ok: true }
}

// v0.45.0 (spec instrumento-cobranca-preencher, etapa 4d1, F15): a pessoa confirmou na lista de contratos o contrato do
// tipo Empenho da nota de material. Leva a escolha à aba do SEI que tem a nota à espera (processo + empenho); ela
// prepara os dados e pede icAbrirCadastro nesta mesma aba. Nenhuma aba do SEI aceitou: a lista avisa a pessoa.
async function levarContratoDoEmpenho (recado, aba) {
  if (!aba || !recado.contrato || !/^\d+$/.test(String(recado.contrato.id || ''))) return { ok: false, erro: 'Pedido sem contrato.' }
  const abasSei = await navegador.tabs.query({ url: 'https://sei.ifto.edu.br/*' })
  logFundo('contrato do tipo Empenho', recado.empenho, 'escolhido no site (contrato', recado.contrato.id + '): procurando entre', abasSei.length, 'aba(s) do SEI a que tem a nota à espera')
  for (const abaSei of abasSei) {
    let resposta = null
    try { resposta = await navegador.tabs.sendMessage(abaSei.id, { tipo: 'icContratoEmpenho', processo: recado.processo, empenho: recado.empenho, contrato: recado.contrato, aba: aba.id }, { frameId: 0 }) } catch (erro) { /* aba sem a extensão */ }
    if (resposta && resposta.recebido) {
      logFundo('contrato do tipo Empenho', recado.empenho, 'levado ao SEI (processo', recado.processo + ')')
      return { ok: true }
    }
  }
  logFundo.erro('contrato do tipo Empenho: nenhuma aba do SEI tem a nota à espera (processo', recado.processo + ')')
  return { ok: false, semSei: true }
}

// v0.43.0 (usuário, 03/12/2026): pedidos de "Unidades Descentralizadas" feitos pela tela do IC
// (contratos.sistema.gov.br), que só existem em contratos.comprasnet.gov.br. Só aceita endereços do comprasnet.
const CAMINHOS_DO_CONTRATOS = /^\/(gescon\/contrato\/\d+\/contratounidadedescentralizada(\/create)?|api\/unidade|meus-contratos\/\d+\/instrumento-cobranca\/create)\/?$/
async function lerContratos (recado) {
  const endereco = String(recado.endereco || '')
  if (!endereco.startsWith(icRegras.ORIGEM_UNIDADES + '/')) return { erro: 'endereço fora do Contratos.gov.br' }
  const opcoes = recado.opcoes || {}
  // v0.43.0 (revisão): só GET e POST, e só o que a tela do IC usa; erro de rede vira recado com a causa no console.
  const metodo = String(opcoes.method || 'GET').toUpperCase()
  if (metodo !== 'GET' && metodo !== 'POST') return { erro: 'método não permitido' }
  // v0.55.1: só as páginas e os cabeçalhos que a tela do IC usa.
  if (!CAMINHOS_DO_CONTRATOS.test(new URL(endereco).pathname)) return { erro: 'página não permitida' }
  const cabecalhos = Object.fromEntries(Object.entries(opcoes.headers || {}).filter(([nome]) => /^(accept|content-type|x-requested-with|x-csrf-token)$/i.test(nome)))
  let resposta
  let texto
  try {
    resposta = await fetch(endereco, { credentials: 'include', cache: 'no-store', method: metodo, headers: cabecalhos, body: opcoes.body })
    texto = await resposta.text()
  } catch (erro) {
    logFundo.erro('unidade descentralizada: o pedido pelo fundo falhou:', metodo, endereco.split('?')[0], erro.message)
    return { erro: 'não consegui falar com o Contratos.gov.br' }
  }
  logFundo('unidade descentralizada: pedido pelo fundo', opcoes.method || 'GET', endereco.split('?')[0], '- resposta', resposta.status, '- o site foi para', resposta.url.split('?')[0])
  return { status: resposta.status, url: resposta.url, texto }
}
