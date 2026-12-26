// v0.38.0 (saiu de fundo.js): peças do Compras IFTO para o editor do SEI (spec compras-ifto-no-sei).
// ---------- Peças do Compras IFTO para o SEI (v0.19.0, spec compras-ifto-no-sei) ----------
// A ponte entra na página do Compras IFTO só com a permissão opcional dada (D2): a cada página que termina
// de abrir e logo depois que a pessoa permite (abas já abertas).
// v0.43.2 (teste no navegador T96, T97): "compras" era usado sem ser definido (a ponte e o recebimento das peças paravam).
const compras = globalThis.ExtensaoIFTO.comprasIfto
async function porPonte (idDaAba) {
  // v0.39.0: só com a permissão do próprio Compras IFTO (não basta "todos os sites", da impressão).
  if (!(await globalThis.ExtensaoIFTO.impressao.temAcessoProprio(navegador, compras.ORIGENS_COMPRAS, 'comprasIfto'))) return
  try {
    await navegador.scripting.executeScript({ target: { tabId: idDaAba }, files: ['comum/registro.js', 'comum/recado-fundo.js', 'comum/ajudas.js', 'comum/compras-ifto.js', 'sites/compras-ifto/ponte.js'] })
  } catch (erro) {
    // Sem permissão ou aba fechada: nada a fazer.
  }
}
aoAbrirPagina('Compras IFTO', compras.ehDoCompras, porPonte, { origens: compras.ORIGENS_COMPRAS })

// D8: lista de peças esperando, no navegador (storage.local "pecasCompras").
async function receberPeca (peca, remetente) {
  const endereco = remetente.url || (remetente.tab && remetente.tab.url) || ''
  if (!compras.ehDoCompras(endereco)) return { erro: 'endereço não permitido' }
  const lida = compras.lerPeca({ origem: 'compras-ifto', tipo: 'enviar-ao-sei', peca })
  if (lida.erro) return { erro: lida.erro }
  const { pecasCompras } = await navegador.storage.local.get('pecasCompras')
  const lista = compras.juntarPeca(pecasCompras, lida.peca, Date.now())
  await navegador.storage.local.set({ pecasCompras: lista })
  return { ok: true, total: lista.length }
}

// Etapa 3: abre o editor do documento recém-criado numa janela, põe o texto e salva (nunca assina).
// A página do SEI recebe o resultado pelo recado "comprasResultado".
const CHAVE_EDITOR = 'comprasTarefa'
const ESPERA_DO_EDITOR = 120000
async function abrirEditor ({ urlEditor, idDocumento, html }, abaSei) {
  let endereco
  try { endereco = new URL(urlEditor) } catch (erro) { return { erro: 'endereço do editor inválido' } }
  if (endereco.hostname !== 'sei.ifto.edu.br' || endereco.searchParams.get('acao') !== 'editor_montar') return { erro: 'endereço do editor inválido' }
  if (!abaSei || typeof html !== 'string' || !html) return { erro: 'pedido incompleto' }
  // v0.37.0 (T260): a janela do editor abre sem tirar o foco de onde a pessoa está (navegador que não aceita
  // "focused: false" abre do jeito de antes).
  const opcoesDaJanela = { url: endereco.href, type: 'popup', width: 1100, height: 820 }
  const janela = await navegador.windows.create({ ...opcoesDaJanela, focused: false }).catch(() => navegador.windows.create(opcoesDaJanela))
  const idAba = janela.tabs && janela.tabs[0] ? janela.tabs[0].id : null
  const tarefa = { idAbaSei: abaSei.id, idJanela: janela.id, idAba, idDocumento: String(idDocumento || ''), html, inicio: Date.now() }
  await gravarTarefaGuardada(CHAVE_EDITOR, tarefa)
  prazoNoFundo(async () => {
    const atual = await lerTarefaGuardada(CHAVE_EDITOR)
    if (atual && atual.inicio === tarefa.inicio) concluirEditor({ ok: false, erro: 'O editor do SEI demorou demais para salvar.' }, false)
  }, ESPERA_DO_EDITOR)
  return { ok: true }
}
// v0.66.7: roda na página do editor cada vez que ela termina de abrir: 'salvou' (recarregou depois do Salvar), 'escrevendo' (o
// mesmo aviso outra vez, com o preenchimento já andando) ou 'comecar'. Antes, a segunda abertura valia sempre como "salvou".
function situacaoDaPaginaDoEditor () {
  if (globalThis.extensaoIftoComprasEscrevendo) return 'escrevendo'
  const salvou = sessionStorage.getItem('extensaoIftoComprasSalvar')
  sessionStorage.removeItem('extensaoIftoComprasSalvar')
  if (salvou) return 'salvou'
  globalThis.extensaoIftoComprasEscrevendo = true
  return 'comecar'
}
navegador.tabs.onUpdated.addListener(async (idDaAba, mudanca, aba) => {
  if (mudanca.status !== 'complete' || !aba.url || !/[?&]acao=editor_montar/.test(aba.url)) return
  const tarefa = await lerTarefaGuardada(CHAVE_EDITOR)
  if (!tarefa || (tarefa.idAba !== null && tarefa.idAba !== idDaAba)) return
  // O navegador não disse qual é a aba da janela: vale a primeira que abrir este documento.
  if (tarefa.idAba === null) {
    if (new URL(aba.url).searchParams.get('id_documento') !== tarefa.idDocumento) return
    tarefa.idAba = idDaAba
    await gravarTarefaGuardada(CHAVE_EDITOR, tarefa)
  }
  // v0.55.1: segunda conferência: HTML com script ou evento nunca vai para o editor.
  if (/<\s*(script|iframe|object|embed)\b|<[^>]*\son[a-z]+\s*=/i.test(String(tarefa.html))) { concluirEditor({ ok: false, erro: 'O texto da peça tem conteúdo não permitido.' }, false); return }
  let situacao
  try {
    const [execucao] = await navegador.scripting.executeScript({ target: { tabId: idDaAba }, world: 'MAIN', func: situacaoDaPaginaDoEditor })
    situacao = execucao && execucao.result
  } catch (erro) {
    logFundo.erro('Compras: a página do editor não abriu; espero ela recarregar:', erro && erro.message)
    return
  }
  // A pessoa pode ter fechado a janela "Incluindo" enquanto a página respondia.
  const atual = await lerTarefaGuardada(CHAVE_EDITOR)
  if (!atual || atual.inicio !== tarefa.inicio) return
  if (situacao === 'salvou') { concluirEditor({ ok: true, salvou: 'recarregou' }, true); return }
  if (situacao !== 'comecar') return
  try {
    const resultado = await rodarNoAlvo({ tabId: idDaAba })(globalThis.ExtensaoIFTO.editorPreencher, [tarefa.html])
    // Sem resposta (página recarregando): o próximo "complete" conclui ou escreve novamente.
    if (!resultado.semResposta) concluirEditor(resultado, resultado.ok)
  } catch (erro) {
    logFundo('Compras: a página do editor recarregou no meio do preenchimento:', erro && erro.message)
  }
})
// Fecha a janela do editor só quando deu certo (com erro, a pessoa vê o editor e termina à mão).
async function concluirEditor (resultado, fecharJanela) {
  const tarefa = await lerTarefaGuardada(CHAVE_EDITOR)
  if (!tarefa) return
  logFundo(resultado.ok ? 'Compras: texto escrito e salvo no editor' : 'Compras: o editor não terminou:', resultado.salvou || '', resultado.erro || '')
  await gravarTarefaGuardada(CHAVE_EDITOR, null)
  if (fecharJanela) { try { await navegador.windows.remove(tarefa.idJanela) } catch (erro) { /* janela já fechada */ } }
  await entregar(tarefa.idAbaSei, { tipo: 'comprasResultado', idDocumento: tarefa.idDocumento, resultado })
  await trazerAbaParaFrente(tarefa.idAbaSei)
}
apagarAoIniciar(CHAVE_EDITOR)
// v0.42.1 (usuário, 03/12/2026): × na janela "Incluindo": para o preenchimento e fecha a janela do editor.
// O documento já criado no SEI fica como está (a pessoa vê o aviso e termina à mão).
async function cancelarEditor () {
  const tarefa = await lerTarefaGuardada(CHAVE_EDITOR)
  if (tarefa) {
    await gravarTarefaGuardada(CHAVE_EDITOR, null)
    try { await navegador.windows.remove(tarefa.idJanela) } catch (erro) { /* janela já fechada */ }
  }
  logFundo('Compras: preenchimento do editor cancelado pela pessoa.')
  return { ok: true }
}
