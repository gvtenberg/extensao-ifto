// v0.54.0 (spec nota-imagem, etapa 3, D3, D4, D7): conferência da NF-e no Portal da NF-e. A extensão abre o site numa aba
// nova com a chave já escrita; a pessoa resolve o desafio (captcha) e clica em "Continuar"; a extensão lê o resultado e volta
// à aba do SEI. Sem resposta em 2 minutos, ou com o site fora do ar, a conferência falha (D7); fechar a aba ou o aviso para tudo.
const portalNfe = globalThis.ExtensaoIFTO.portalNfe
const logPortal = globalThis.ExtensaoIFTO.registro.criar('Portal da NF-e')
const BASE_PORTAL = ['comum/registro.js', 'comum/recado-fundo.js', 'comum/ajudas.js', 'comum/janela-movel.js', 'comum/quadro.js', 'comum/aviso-do-site.js', 'comum/conferir-documento.js', 'comum/ic-contratos.js', 'comum/chave-nota.js', 'comum/portal-nfe.js', 'sites/portal-nfe/pagina.js']
// v0.54.1 (etapa 4): chave de 50 números = NFS-e Nacional (site e leitor próprios); 44 = NF-e (Portal da NF-e).
const ehNfse = chave => String(chave).length === 50
// v0.54.4 (etapa 4, D3): Portal da NF-e fora do ar ou sem resposta: plano B, o meudanfe (XML da nota).
const SONDA_MEUDANFE_MS = 1500

// Uma conferência por vez: { chave, idAbaPortal, idAbaOrigem, resolver, relogio }.
let conferenciaDoPortal = null

function terminarPortal (resultado) {
  if (!conferenciaDoPortal) return
  const { idAbaPortal, idAbaOrigem, resolver, relogio, sonda } = conferenciaDoPortal
  clearTimeout(relogio)
  clearInterval(sonda)
  conferenciaDoPortal = null
  logPortal('conferência terminada:', resultado.portal ? 'nota lida' : resultado.cancelado ? 'cancelada pela pessoa' : resultado.falhou || 'sem motivo')
  navegador.tabs.remove(idAbaPortal).catch(() => {})
  if (idAbaOrigem != null) trazerAbaParaFrente(idAbaOrigem)
  resolver(resultado)
}

// Uma conferência num site: via 'portal' (Portal da NF-e ou NFS-e Nacional, pela chave) ou 'meudanfe' (plano B da NF-e).
// Devolve { portal } (nota lida), { semPermissao }, { cancelado } (a pessoa fechou) ou { falhou: 'motivo' }.
async function abrirConferencia (chave, aba, via) {
  if (!await navegador.permissions.contains({ origins: portalNfe.ORIGENS_PORTAL })) return { semPermissao: true }
  if (conferenciaDoPortal) return { falhou: 'Já há uma conferência no Portal da NF-e em andamento.' }
  if (!/^[0-9A-Z]{44,50}$/.test(String(chave))) return { falhou: 'A chave de acesso da nota não está completa.' }
  conferenciaDoPortal = { reservada: true } // v0.55.1: dois pedidos juntos não abrem duas conferências
  const endereco = via === 'meudanfe' ? portalNfe.ENDERECO_MEUDANFE : ehNfse(chave) ? portalNfe.ENDERECO_NFSE + chave : portalNfe.ENDERECO_PORTAL
  let nova
  try {
    nova = await navegador.tabs.create({ url: endereco, active: true })
  } catch (erro) {
    conferenciaDoPortal = null
    return { falhou: 'Não consegui abrir o site da nota.' }
  }
  logPortal('aba do', via === 'meudanfe' ? 'meudanfe' : 'Portal', 'aberta para a chave de', String(chave).length, 'números')
  return new Promise(resolver => {
    conferenciaDoPortal = { chave, via, idAbaPortal: nova.id, idAbaOrigem: aba ? aba.id : null, resolver, relogio: setTimeout(() => terminarPortal({ falhou: 'O site da nota não respondeu em 2 minutos.' }), portalNfe.LIMITE_PORTAL_MS) }
    if (via === 'meudanfe') conferenciaDoPortal.sonda = setInterval(() => sondarMeudanfe(conferenciaDoPortal), SONDA_MEUDANFE_MS)
  })
}

async function conferirNoPortalNaAba (chave, aba) {
  const primeiro = await abrirConferencia(chave, aba, 'portal')
  if (!primeiro.falhou || ehNfse(chave)) return primeiro
  logPortal('Portal da NF-e falhou (', primeiro.falhou, '): tento o meudanfe')
  const segundo = await abrirConferencia(chave, aba, 'meudanfe')
  if (segundo.portal || segundo.cancelado) return segundo
  logPortal('meudanfe também falhou:', segundo.falhou || 'sem motivo')
  return primeiro
}

// v0.54.4 (etapa 4, D3): o meudanfe guarda o código da busca (searchId) numa variável da página assim que a pessoa resolve o
// desafio e clica em BUSCAR. Com ele, o XML vem de ws.meudanfe.com.br/v2/fd/get/xml/<código> (evidência: aba Rede, 07/12/2026).
async function baixarPdfMeudanfe (codigo) {
  try {
    const resposta = await fetch(portalNfe.ENDERECO_XML_MEUDANFE.replace('/xml/', '/da/') + codigo)
    if (!resposta.ok) throw new Error('o meudanfe respondeu ' + resposta.status)
    const { data } = await resposta.json()
    if (!/^JVBER/.test(String(data || ''))) throw new Error('a resposta não é um PDF em base64') // "%PDF" em base64 começa com JVBER
    logPortal('meudanfe: PDF da nota baixado')
    return data
  } catch (erro) {
    logPortal.erro('meudanfe: não baixei o PDF:', erro && erro.message)
    return ''
  }
}

async function sondarMeudanfe (conferencia) {
  if (!conferencia || conferencia.sondando || conferenciaDoPortal !== conferencia) return
  conferencia.sondando = true
  try {
    const [execucao] = await navegador.scripting.executeScript({ target: { tabId: conferencia.idAbaPortal }, world: 'MAIN', func: () => { try { return typeof searchId === 'string' ? searchId : '' } catch (erro) { return '' } } })
    const codigo = execucao && execucao.result
    if (!codigo || !/^[0-9a-f-]{20,}$/i.test(codigo)) return
    logPortal('meudanfe: busca feita; baixando o XML')
    const resposta = await fetch(portalNfe.ENDERECO_XML_MEUDANFE + codigo)
    if (!resposta.ok) throw new Error('o meudanfe respondeu ' + resposta.status)
    const { data } = await resposta.json()
    const nota = globalThis.ExtensaoIFTO.xmlNfe.lerXmlNfe(data)
    if (!nota || nota.chave !== conferencia.chave) throw new Error('o XML do meudanfe não é desta nota')
    // v0.54.5 (etapa 4, D4): o PDF do meudanfe (texto) vai junto, para o cadastro usar quando o PDF do SEI for só imagem.
    nota.pdfBase64 = await baixarPdfMeudanfe(codigo)
    terminarPortal({ portal: nota })
  } catch (erro) {
    // a aba ainda carrega (sem a variável) ou a busca não terminou: segue sondando; erro de verdade é anotado
    if (!/Missing host permission|Cannot access|No tab|Frame with ID|error page/i.test(String(erro && erro.message))) logPortal.erro('meudanfe:', erro && erro.message)
  } finally {
    conferencia.sondando = false
  }
}

// Cada vez que a aba do Portal termina de carregar (o formulário e, depois do desafio, o resultado) o leitor entra nela.
navegador.tabs.onUpdated.addListener((idDaAba, mudanca) => {
  if (!conferenciaDoPortal || idDaAba !== conferenciaDoPortal.idAbaPortal || mudanca.status !== 'complete') return
  injetar(idDaAba, [...BASE_PORTAL, conferenciaDoPortal.via === 'meudanfe' ? 'sites/meudanfe/leitura.js' : ehNfse(conferenciaDoPortal.chave) ? 'sites/portal-nfse/leitura.js' : 'sites/portal-nfe/leitura.js'], { chave: conferenciaDoPortal.chave })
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
