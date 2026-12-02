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
  const aba = await navegador.tabs.create({ url: icRegras.enderecoLista(lista[0].id), windowId: abaSei.windowId, index: abaSei.index + 1, active: true })
  tarefa.idAba = aba.id
  await gravarTarefaIc(tarefa)
  return { ok: true, faltam: lista.length }
}

// A página da lista pergunta o que procurar (só na aba da busca e no contrato da vez).
async function icQualBusca (aba) {
  const tarefa = await lerTarefaIc()
  if (!tarefa || !aba || aba.id !== tarefa.idAba) return { fim: true }
  const pedido = tarefa.pedidos[tarefa.posicao]
  if (!pedido || icRegras.idDaLista(aba.url) !== String(pedido.id)) return { fim: true }
  return { id: pedido.id, notas: pedido.notas, posicao: tarefa.posicao, total: tarefa.pedidos.length }
}

// Resultado de um contrato: { notaId: { arquivo, nomeDoArquivo, numero, situacao, valor, ver } | { nenhum } | { erro } }.
async function receberIc (recado, aba) {
  const tarefa = await lerTarefaIc()
  if (!tarefa || !aba || aba.id !== tarefa.idAba) return { fim: true }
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

// Cada página do Contratos.gov.br que termina de abrir na aba da busca: a lista do contrato procura as notas; a
// entrada (login) ganha um aviso; depois da entrada o site vai para o início, e a aba volta à lista (até 3 vezes).
navegador.tabs.onUpdated.addListener(async (idDaAba, mudanca, aba) => {
  if (mudanca.status !== 'complete' || !aba.url || !/^https?:\/\/contratos\.(sistema|comprasnet)\.gov\.br\//.test(aba.url)) return
  const tarefa = await lerTarefaIc()
  if (!tarefa || idDaAba !== tarefa.idAba) return
  const pedido = tarefa.pedidos[tarefa.posicao]
  if (!pedido) return
  if (icRegras.idDaLista(aba.url) === String(pedido.id)) {
    await injetar(idDaAba, ['comum/sei.js', 'comum/sicaf.js', 'comum/conferir-documento.js', 'comum/instrumento-cobranca.js', 'comum/pdf-texto.js', 'sites/contratos/busca-ic.js'])
    return
  }
  if (/\/login\b/.test(aba.url)) {
    await injetar(idDaAba, ['sites/contratos/aviso-ic.js'], { modo: 'login' })
    return
  }
  if (tarefa.voltasAoInicio >= 3) {
    await injetar(idDaAba, ['sites/contratos/aviso-ic.js'], { modo: 'naoAbriu', endereco: icRegras.enderecoLista(pedido.id) })
    return
  }
  tarefa.voltasAoInicio++
  await gravarTarefaIc(tarefa)
  try { await navegador.tabs.update(idDaAba, { url: icRegras.enderecoLista(pedido.id) }) } catch (erro) { /* aba fechada */ }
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
  const aba = await navegador.tabs.create({ url: icRegras.ENDERECO_LISTA_CONTRATOS, windowId: abaSei.windowId, index: abaSei.index + 1, active: true })
  await navegador.storage.local.set({ [CHAVE_LISTA]: { idAba: aba.id, cliqueiEntrar: false, cliqueiSerpro: false, voltas: 0 } })
  return { ok: true }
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
  if (/^\/gescon\/contrato\/?$/.test(url.pathname)) { await navegador.storage.local.remove(CHAVE_LISTA); return }
  if (/\/login\b/.test(url.pathname)) {
    const clicar = !tarefa.cliqueiEntrar
    if (clicar) { tarefa.cliqueiEntrar = true; await gravar() }
    await injetar(idDaAba, ['sites/contratos/aviso-ic.js'], { modo: 'entrar', clicar })
    return
  }
  // Depois da entrada o site vai para o início: volta à lista.
  if (tarefa.voltas >= 3) { await navegador.storage.local.remove(CHAVE_LISTA); return }
  tarefa.voltas++
  await gravar()
  try { await navegador.tabs.update(idDaAba, { url: icRegras.ENDERECO_LISTA_CONTRATOS }) } catch (erro) { /* aba fechada */ }
})
