// v0.54.0 (spec nota-imagem, etapa 3, D3, D4, D7): conferência da NF-e no Portal da NF-e. A extensão abre o site numa aba
// nova com a chave já escrita; a pessoa resolve o desafio (captcha) e clica em "Continuar"; a extensão lê o resultado e volta
// à aba do SEI. Sem resposta em 2 minutos, ou com o site fora do ar, a conferência falha (D7); fechar a aba ou o aviso para tudo.
const portalNfe = globalThis.ExtensaoIFTO.portalNfe
const logPortal = globalThis.ExtensaoIFTO.registro.criar('Portal da NF-e')
const BASE_PORTAL = ['comum/registro.js', 'comum/recado-fundo.js', 'comum/ajudas.js', 'comum/janela-movel.js', 'comum/quadro.js', 'comum/aviso-do-site.js', 'comum/conferir-documento.js', 'comum/ic-contratos.js', 'comum/chave-nota.js', 'comum/portal-nfe.js']
// v0.54.1 (etapa 4): chave de 50 números = NFS-e Nacional (site e leitor próprios); 44 = NF-e (Portal da NF-e).
const ehNfse = chave => String(chave).length === 50

// Uma conferência por vez: { chave, idAbaPortal, idAbaOrigem, resolver, relogio }.
let conferenciaDoPortal = null

function terminarPortal (resultado) {
  if (!conferenciaDoPortal) return
  const { idAbaPortal, idAbaOrigem, resolver, relogio } = conferenciaDoPortal
  clearTimeout(relogio)
  conferenciaDoPortal = null
  logPortal('conferência terminada:', resultado.portal ? 'nota lida' : resultado.cancelado ? 'cancelada pela pessoa' : resultado.falhou || 'sem motivo')
  navegador.tabs.remove(idAbaPortal).catch(() => {})
  if (idAbaOrigem != null) trazerAbaParaFrente(idAbaOrigem)
  resolver(resultado)
}

// Devolve { portal } (nota lida), { semPermissao }, { cancelado } (a pessoa fechou) ou { falhou: 'motivo' }.
async function conferirNoPortal (chave, aba) {
  if (!await navegador.permissions.contains({ origins: portalNfe.ORIGENS_PORTAL })) return { semPermissao: true }
  if (conferenciaDoPortal) return { falhou: 'Já há uma conferência no Portal da NF-e em andamento.' }
  const nova = await navegador.tabs.create({ url: ehNfse(chave) ? portalNfe.ENDERECO_NFSE + chave : portalNfe.ENDERECO_PORTAL, active: true })
  logPortal('aba do Portal aberta para a chave de', String(chave).length, 'números')
  return new Promise(resolver => {
    conferenciaDoPortal = { chave, idAbaPortal: nova.id, idAbaOrigem: aba ? aba.id : null, resolver, relogio: setTimeout(() => terminarPortal({ falhou: 'O Portal da NF-e não respondeu em 2 minutos.' }), portalNfe.LIMITE_PORTAL_MS) }
  })
}

// Cada vez que a aba do Portal termina de carregar (o formulário e, depois do desafio, o resultado) o leitor entra nela.
navegador.tabs.onUpdated.addListener((idDaAba, mudanca) => {
  if (!conferenciaDoPortal || idDaAba !== conferenciaDoPortal.idAbaPortal || mudanca.status !== 'complete') return
  injetar(idDaAba, [...BASE_PORTAL, ehNfse(conferenciaDoPortal.chave) ? 'sites/portal-nfse/leitura.js' : 'sites/portal-nfe/leitura.js'], { chave: conferenciaDoPortal.chave })
})
navegador.tabs.onRemoved.addListener(idDaAba => {
  if (conferenciaDoPortal && idDaAba === conferenciaDoPortal.idAbaPortal) {
    conferenciaDoPortal.idAbaPortal = null
    terminarPortal({ cancelado: true })
  }
})

// Recados do leitor da aba do Portal: lido, falhou, ou a pessoa fechou o aviso (×).
function receberDoPortal (recado, aba) {
  if (!conferenciaDoPortal || !aba || aba.id !== conferenciaDoPortal.idAbaPortal) return { fim: true }
  if (recado.tipo === 'portalLido') terminarPortal({ portal: recado.portal })
  else if (recado.tipo === 'portalFalhou') terminarPortal({ falhou: recado.motivo || 'O Portal da NF-e não respondeu.' })
  else terminarPortal({ cancelado: true })
  return { ok: true }
}
