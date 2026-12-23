// v0.60.1 (spec consulta-direta-saldo-empenho, etapa 4): saldo de um empenho pelo id, pedido pelo menu "Consultar Saldo
// Empenho" do contratos.comprasnet.gov.br. A lista de subelementos e o saldo só existem em contratos.sistema.gov.br, por
// isso o pedido sai daqui, com a sessão da pessoa. Só consulta. A ordem da leitura é a de comum/saldo-empenho.js.
const SITE_DO_SALDO = 'https://contratos.sistema.gov.br'
const logSaldo = globalThis.ExtensaoIFTO.registro.criar('saldo do empenho')
// Uma leitura por aba; a mais nova (ou fechar a janela) para a anterior.
const leiturasDeSaldo = new Map()
const pararSaldoDoEmpenho = remetente => { if (remetente.tab) leiturasDeSaldo.delete(remetente.tab.id); return { ok: true } }

async function pedirAoSistema (caminho, opcoes = {}) {
  const resposta = await fetch(SITE_DO_SALDO + caminho, { credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(15000), ...opcoes })
  const texto = await resposta.text()
  // Sem entrada no site: manda para /login (ou recusa o pedido).
  if (/\/(login|autenticar)/.test(new URL(resposta.url).pathname) || resposta.status === 401 || resposta.status === 419) throw Object.assign(new Error('sem entrada no site'), { semEntrada: true })
  return { status: resposta.status, texto }
}

// Subelementos do empenho: [{ id, texto }], página por página (até 20), ou null.
async function subelementosNoSistema (id, token) {
  const achados = []
  const cabecalhos = { 'X-CSRF-TOKEN': token, 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' }
  for (let pagina = 1; pagina <= 20; pagina++) {
    const corpo = new URLSearchParams({ empenho_id: id, page: String(pagina) }).toString()
    const { status, texto } = await pedirAoSistema('/listasubelementoparainstrumentocobranca', { method: 'POST', headers: cabecalhos, body: corpo })
    let resposta = null
    try { resposta = JSON.parse(texto) } catch (erro) { logSaldo.erro('lista de subelementos: resposta', status, 'não é uma lista') }
    const lote = Array.isArray(resposta) ? resposta : resposta && resposta.data
    if (!Array.isArray(lote)) return null
    achados.push(...lote.filter(item => item && /^\d+$/.test(String(item.id))).map(item => ({ id: String(item.id), texto: String(item.descricao_subelemento || '').trim() })))
    if (Array.isArray(resposta) || !(resposta.last_page > pagina)) break
  }
  return achados.length ? achados : null
}

// recado: { id, numero }. Devolve { ok, saldo, subs: [{ texto, saldo }] } (centavos; null = não li) ou { ok: false, motivo }.
async function lerSaldoDoEmpenho (recado, remetente) {
  const id = String(recado.id || '')
  const saldos = globalThis.ExtensaoIFTO.saldoEmpenho
  if (!remetente.tab || !saldos.enderecoDoSaldo(id)) return { ok: false, motivo: 'falha' }
  if (!await navegador.permissions.contains({ origins: icRegras.ORIGENS_CONTRATOS })) { logSaldo('sem a permissão do Contratos.gov.br'); return { ok: false, motivo: 'permissao' } }
  const aba = remetente.tab.id
  const esta = {}
  leiturasDeSaldo.set(aba, esta)
  const conferirParado = () => { if (leiturasDeSaldo.get(aba) !== esta) throw Object.assign(new Error('parado'), { parado: true }) }
  const de = `empenho ${String(recado.numero || '')} (id ${id})`
  const ler = async subelemento => {
    try {
      const saldo = saldos.lerSaldo((await pedirAoSistema(saldos.enderecoDoSaldo(id, subelemento))).texto)
      logSaldo(de, 'subelemento', subelemento, saldo == null ? 'não li' : globalThis.ExtensaoIFTO.ajudas.valorDeCentavos(saldo))
      return saldo
    } catch (erro) {
      if (erro.semEntrada) throw erro
      logSaldo.erro(de, 'subelemento', subelemento, 'não li:', erro.message)
      return null
    }
  }
  try {
    const inicio = await pedirAoSistema('/dashboard')
    const token = (/<meta name="csrf-token" content="([^"]+)"/.exec(inicio.texto) || [])[1]
    if (!token) { logSaldo.erro('a página inicial (', inicio.status, ') não trouxe o código de segurança'); return { ok: false, motivo: 'falha' } }
    const subs = await subelementosNoSistema(id, token)
    if (!subs) return { ok: false, motivo: 'subelementos' }
    const lido = await saldos.lerSubelementos({ subs, lerTotal: () => ler(0), lerSub: sub => ler(sub.id), conferirParado })
    // Todos lidos e sem soma: o site repetiu o total gravado (SIAFI fora do ar), e os valores não servem.
    const repetiu = lido.saldo == null && lido.subs.every(sub => sub.saldo != null)
    if (repetiu) logSaldo(de, ': o site repetiu o total gravado num subelemento; não uso')
    return { ok: true, saldo: lido.saldo, semSiafi: repetiu, subs: lido.subs.map(sub => ({ texto: sub.texto, saldo: repetiu ? null : sub.saldo })) }
  } catch (erro) {
    if (erro.parado) return { ok: false, motivo: 'parado' }
    if (erro.semEntrada) { logSaldo('sem entrada no', SITE_DO_SALDO); return { ok: false, motivo: 'entrada' } }
    logSaldo.erro(de, ':', erro.message)
    return { ok: false, motivo: 'falha' }
  }
}
