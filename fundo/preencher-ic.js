// v0.41.0 (spec instrumento-cobranca-preencher, etapas 4b e 4c): preenche o cadastro do Instrumento de Cobrança na
// aba do Contratos.gov.br que pediu. O código que mexe na página (jQuery, select2, flatpickr do site) só alcança
// esses recursos no world MAIN; ele nunca salva. Devolve { ok, itens, escolhidos } ou { ok: false, erro }.
async function preencherIc (remetente, recado) {
  if (!remetente.tab || !recado.plano) return { ok: false, erro: 'Pedido sem aba ou sem dados.' }
  await navegador.scripting.executeScript({ target: abaQuePediu(remetente), world: 'MAIN', files: ['comum/ajudas.js', 'comum/conferir-documento.js', 'comum/ic-contratos.js', 'comum/chave-nota.js', 'comum/ic-nota.js', 'comum/ic-preencher.js', 'comum/instrumento-cobranca.js', 'comum/saldo-empenho.js', 'sites/contratos/ic-campos.js', 'sites/contratos/ic-empenho-pagina.js', 'sites/contratos/ic-pagina.js'] })
  const { resultado, detalhe, erro } = await naPaginaIc(remetente, 'preencher', [recado.plano, recado.arquivo || null])
  // v0.46.1 (usuário, 03/12/2026): sem resultado, mostra o motivo no console da página (o Firefox devolve o erro em
  // execucao.error quando o preenchimento para no meio); antes só dizia "não respondeu".
  if (!resultado) {
    logFundo.erro('preencher o Instrumento de Cobrança falhou:', detalhe, erro || '')
    return { ok: false, erro: 'A página do Contratos.gov.br não respondeu.', detalhe }
  }
  return { ok: true, ...resultado }
}

// v0.41.1 (usuário, 02/12/2026): depois de a pessoa salvar, o site volta à lista do contrato nesta aba; aí a
// extensão acha o Instrumento novo, monta o PDF e o leva ao SEI (fundo/busca-ic.js, icSalvoNaLista).
// v0.60.4: pedido ao abrir o cadastro, antes de preencher (antes, só depois de o preenchimento terminar).
async function esperarSalvarIc (remetente, recado) {
  if (!remetente.tab || !recado.espera) return { ok: false, erro: 'Pedido sem aba ou sem a nota.' }
  await guardarEsperaIc(remetente.tab.id, recado.espera)
  return { ok: true }
}
// v0.60.4: a pessoa clicou em criar: tira dos guardados os dados da nota deste cadastro.
async function tirarPacoteUsadoIc (recado) {
  const { icPreencher } = await navegador.storage.local.get('icPreencher')
  await navegador.storage.local.set({ icPreencher: globalThis.ExtensaoIFTO.instrumentoCobranca.semPacote(icPreencher, recado) })
  return { ok: true }
}

// v0.57.2: roda icPagina[nome](...args) na aba que pediu (world MAIN). Devolve { resultado } ou, sem resultado,
// { erro, detalhe } (o motivo, para o console). Antes, os mesmos passos no preenchimento e nos empenhos.
async function naPaginaIc (remetente, nome, args) {
  const [execucao] = await navegador.scripting.executeScript({ target: abaQuePediu(remetente), world: 'MAIN', func: (qual, valores) => globalThis.ExtensaoIFTO.icPagina[qual](...valores), args: [nome, args] })
  const resultado = execucao && execucao.result
  if (resultado) return { resultado }
  const erro = execucao && execucao.error
  return { erro, detalhe: erro ? String((erro && erro.message) || erro) : 'a página não devolveu resultado (recarregou ou fechou?)' }
}

// v0.57.0 (spec consulta-direta-saldo-empenho, etapas 2 e 3): a lista dos empenhos do campus com o saldo e a troca do
// empenho por clique. Rodam no script que o preenchimento já pôs na página (sem pôr de novo); nunca salvam.
async function empenhosNaPagina (remetente, nomeDaFuncao, args) {
  if (!remetente.tab) return { ok: false, erro: 'Pedido sem aba.' }
  const { resultado, detalhe } = await naPaginaIc(remetente, nomeDaFuncao, args)
  if (resultado) return resultado
  logFundo.erro(`${nomeDaFuncao} (empenhos do Instrumento de Cobrança) sem resultado:`, detalhe)
  return { ok: false, erro: 'A página do Contratos.gov.br não respondeu.' }
}
const listarEmpenhosIc = remetente => empenhosNaPagina(remetente, 'listarEmpenhos', [])
// v0.59.1 (spec empenho-mais-antigo-com-saldo, D10): saldo do subelemento que a pessoa escolheu numa linha.
function saldoDoSubelementoIc (remetente, recado) {
  if (![recado.id, recado.subelemento].every(valor => /^\d+$/.test(String(valor || '')))) return Promise.resolve({ ok: false, erro: 'Pedido inválido.' })
  return empenhosNaPagina(remetente, 'saldoDoSubelemento', [String(recado.id), String(recado.subelemento)])
}
function trocarEmpenhoIc (remetente, recado) {
  if (!/^\d{4}NE\d+$/.test(String(recado.numero || ''))) return Promise.resolve({ ok: false, erro: 'Empenho inválido.' })
  return empenhosNaPagina(remetente, 'trocarEmpenho', [recado.numero, String(recado.valor || '')])
}

// v0.41.0 (usuário, 02/12/2026): abre a tela de cadastro do contrato numa aba nova, a pedido do SEI, quando a busca
// não achou o Instrumento de Cobrança da nota (o SEI já guardou os dados da nota para a tela se preencher).
async function abrirCadastroIcNumaAba (recado) {
  if (!/^\d+$/.test(String(recado.id || ''))) { logFundo.erro('abrir o cadastro do Instrumento de Cobrança: pedido sem o ID do contrato'); return { ok: false, erro: 'Contrato sem ID.' } }
  logFundo('abrir o cadastro do Instrumento de Cobrança: contrato', recado.id, '· aba da lista:', recado.aba != null ? recado.aba : 'nenhuma (abre outra)')
  const regrasIc = globalThis.ExtensaoIFTO.instrumentoCobranca
  const url = regrasIc.enderecoCadastro(recado.id)
  // A aba da busca, quando veio: vira a tela de cadastro (sem fechar e abrir outra).
  // v0.41.1 (usuário, 02/12/2026): a aba é acompanhada como a lista de contratos: se o site pedir a entrada (login),
  // a extensão clica e depois volta à tela de cadastro (acompanharEntrada, fundo/busca-ic.js).
  if (recado.aba != null && await ehAbaDoContratos(recado.aba)) {
    try { await acompanharEntrada(recado.aba, String(recado.id)); await navegador.tabs.update(recado.aba, { url, active: true }); return { ok: true } } catch (erro) { logFundo.erro('abrir o cadastro do Instrumento de Cobrança: não consegui usar a aba', recado.aba, '-', erro && erro.message, '- abro outra aba') }
  }
  await abrirAbaAnotada({ active: recado.ativa !== false }, url, idAba => acompanharEntrada(idAba, String(recado.id)))
  return { ok: true }
}

// v0.55.1: o recado só mexe em aba do Contratos (ou da entrada gov.br), nunca em outra.
async function ehAbaDoContratos (id) {
  try {
    const aba = await navegador.tabs.get(id)
    return /^https:\/\/([\w-]+\.)*(sistema|comprasnet|acesso)\.gov\.br\//.test((aba && aba.url) || '')
  } catch (erro) {
    return false
  }
}

// A aba da busca ficou aberta, mas nenhuma nota precisou de cadastro (ex.: mais de um contrato): fecha.
async function fecharAbaIc (recado) {
  if (recado.aba != null && await ehAbaDoContratos(recado.aba)) await fecharAba(recado.aba)
  return { ok: true }
}

// v0.43.0 (usuário, 03/12/2026): liga a coluna da lista de contratos pelo DataTables do site (world MAIN), o mesmo que o
// menu "Visibilidade da coluna" faz, sem abrir o menu na tela. Só muda a tela; nada vai para o site.
async function mostrarColunaContratos (remetente, recado) {
  if (!remetente.tab || !recado.titulo) return { ok: false, erro: 'Pedido sem aba ou sem título.' }
  const [execucao] = await navegador.scripting.executeScript({
    target: abaQuePediu(remetente),
    world: 'MAIN',
    args: [recado.titulo],
    func: titulo => {
      const $ = globalThis.jQuery
      if (!$ || !$.fn || !$.fn.dataTable || !$.fn.dataTable.isDataTable('#crudTable')) return { ok: false, erro: 'a tabela do site não usa DataTables ou ainda não abriu' }
      const tabela = $('#crudTable').DataTable()
      const indice = tabela.columns().header().toArray().findIndex(th => th.textContent.replace(/\s+/g, ' ').trim() === titulo)
      if (indice < 0) return { ok: false, erro: 'a tabela não tem a coluna' }
      const antes = tabela.column(indice).visible()
      if (!antes) tabela.column(indice).visible(true)
      return { ok: true, indice, jaAparecia: antes }
    }
  })
  return (execucao && execucao.result) || { ok: false, erro: (execucao && execucao.error && String(execucao.error)) || 'a página não respondeu' }
}
