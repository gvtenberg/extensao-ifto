// v0.41.0 (spec instrumento-cobranca-preencher, etapas 4b e 4c): preenche o cadastro do Instrumento de Cobrança na
// aba do Contratos.gov.br que pediu. O código que mexe na página (jQuery, select2, flatpickr do site) só alcança
// esses recursos no world MAIN; ele nunca salva. Devolve { ok, itens, escolhidos } ou { ok: false, erro }.
async function preencherIc (remetente, recado) {
  if (!remetente.tab || !recado.plano) return { ok: false, erro: 'Pedido sem aba ou sem dados.' }
  const alvo = { tabId: remetente.tab.id, frameIds: [remetente.frameId || 0] }
  await navegador.scripting.executeScript({ target: alvo, world: 'MAIN', files: ['comum/conferir-documento.js', 'comum/instrumento-cobranca.js', 'sites/contratos/ic-pagina.js'] })
  const [execucao] = await navegador.scripting.executeScript({ target: alvo, world: 'MAIN', func: (plano, arquivo) => globalThis.ExtensaoIFTO.icPagina.preencher(plano, arquivo), args: [recado.plano, recado.arquivo || null] })
  const resultado = execucao && execucao.result
  // v0.46.1 (usuário, 03/12/2026): sem resultado, mostra o motivo no console da página (o Firefox devolve o erro em
  // execucao.error quando o preenchimento para no meio); antes só dizia "não respondeu".
  if (!resultado) {
    const erro = execucao && execucao.error
    const detalhe = erro ? String((erro && erro.message) || erro) : 'a página não devolveu resultado (recarregou ou fechou?)'
    console.error('Extensão IFTO: preencher o Instrumento de Cobrança falhou:', detalhe, erro || '')
    return { ok: false, erro: 'A página do Contratos.gov.br não respondeu.', detalhe }
  }
  // v0.41.1 (usuário, 02/12/2026): depois de a pessoa salvar, o site volta à lista do contrato nesta aba; aí a
  // extensão acha o Instrumento novo, monta o PDF e o leva ao SEI (fundo/busca-ic.js, icSalvoNaLista).
  if (resultado && recado.espera) await guardarEsperaIc(remetente.tab.id, recado.espera)
  return { ok: true, ...resultado }
}

// v0.41.0 (usuário, 02/12/2026): abre a tela de cadastro do contrato numa aba nova, a pedido do SEI, quando a busca
// não achou o Instrumento de Cobrança da nota (o SEI já guardou os dados da nota para a tela se preencher).
async function abrirCadastroIc (recado) {
  if (!/^\d+$/.test(String(recado.id || ''))) return { ok: false, erro: 'Contrato sem ID.' }
  const regrasIc = globalThis.ExtensaoIFTO.instrumentoCobranca
  const url = regrasIc.enderecoCadastro(recado.id)
  // A aba da busca, quando veio: vira a tela de cadastro (sem fechar e abrir outra).
  // v0.41.1 (usuário, 02/12/2026): a aba é acompanhada como a lista de contratos: se o site pedir a entrada (login),
  // a extensão clica e depois volta à tela de cadastro (acompanharEntrada, fundo/busca-ic.js).
  if (recado.aba != null) {
    try { await acompanharEntrada(recado.aba, String(recado.id)); await navegador.tabs.update(recado.aba, { url, active: true }); return { ok: true } } catch (erro) { /* aba fechada: abre outra */ }
  }
  await abrirAbaAnotada({ active: recado.ativa !== false }, url, idAba => acompanharEntrada(idAba, String(recado.id)))
  return { ok: true }
}

// A aba da busca ficou aberta, mas nenhuma nota precisou de cadastro (ex.: mais de um contrato): fecha.
async function fecharAbaIc (recado) {
  try { if (recado.aba != null) await navegador.tabs.remove(recado.aba) } catch (erro) { /* já fechada */ }
  return { ok: true }
}
