// v0.54.0 (spec nota-imagem, etapa 3, D3, D4, D7): conferência da NF-e no Portal da NF-e. A extensão abre o site numa aba
// nova com a chave já escrita; a pessoa resolve o desafio (captcha) e clica em "Continuar"; a extensão lê o resultado e volta
// à aba do SEI. Site que não abre o formulário em 2 minutos, ou fora do ar: a conferência falha (D7). Com o desafio na tela
// não há limite (v0.66.2: fechava com a pessoa no meio dele); ela segue ou para pelos botões; fechar a aba ou o aviso para tudo.
const portalNfe = globalThis.ExtensaoIFTO.portalNfe
const logPortal = globalThis.ExtensaoIFTO.registro.criar('Portal da NF-e')
const BASE_PORTAL = ['comum/registro.js', 'comum/recado-fundo.js', 'comum/ajudas.js', 'comum/janela-movel.js', 'comum/quadro.js', 'comum/aviso-do-site.js', 'comum/conferir-documento.js', 'comum/ic-contratos.js', 'comum/chave-nota.js', 'comum/portal-nfe.js', 'sites/portal-nfe/pagina.js']
// v0.54.4 (etapa 4, D3): Portal da NF-e fora do ar ou sem resposta: plano B, o meudanfe (XML da nota).
const SONDA_MEUDANFE_MS = 1500

// v0.64.0 (spec dados-da-nota, D13): a janela pequena do site oficial.
const TAMANHO_DA_JANELA_DO_SITE = { width: 900, height: 700 }

// Uma conferência por vez: { chave, idAbaPortal, idAbaOrigem, resolver, relogio }. `noQuadro`: o site está num quadro dentro
// da aba do SEI (idAbaPortal é a própria aba do SEI, que nunca se fecha).
let conferenciaDoPortal = null

function terminarPortal (resultado) {
  if (!conferenciaDoPortal) return
  const { idAbaPortal, idAbaOrigem, resolver, relogio, sonda, noQuadro } = conferenciaDoPortal
  clearTimeout(relogio)
  clearInterval(sonda)
  conferenciaDoPortal = null
  logPortal('conferência terminada:', resultado.portal ? 'nota lida' : resultado.cancelado ? 'cancelada pela pessoa' : resultado.pulado ? 'pulada pela pessoa' : resultado.falhou || 'sem motivo')
  if (!noQuadro) {
    fecharAba(idAbaPortal)
    if (idAbaOrigem != null) trazerAbaParaFrente(idAbaOrigem)
  }
  resolver(resultado)
}

// Uma conferência num site: via 'portal' (Portal da NF-e ou NFS-e Nacional, pela chave) ou 'meudanfe' (plano B da NF-e).
// Devolve { portal } (nota lida), { semPermissao }, { cancelado } (a pessoa fechou) ou { falhou: 'motivo' }.
async function abrirConferencia (chave, aba, via, pedidoOnde) {
  // O meudanfe (plano B) não vai num quadro: a leitura dele é feita na própria aba.
  const onde = pedidoOnde === 'embutida' && via === 'meudanfe' ? 'janela' : pedidoOnde
  const noQuadro = onde === 'embutida' && Boolean(aba)
  if (conferenciaDoPortal) return { falhou: 'Já há uma conferência no Portal da NF-e em andamento.' }
  if (!/^[0-9A-Z]{44,50}$/.test(String(chave))) return { falhou: 'A chave de acesso da nota não está completa.' }
  // v0.55.1: dois pedidos juntos não abrem duas conferências. v0.66.6: "clique" = a pessoa seguiu ou parou antes de o site abrir.
  const reserva = conferenciaDoPortal = { reservada: true, idAbaOrigem: aba ? aba.id : null, clique: null }
  if (!await navegador.permissions.contains({ origins: portalNfe.ORIGENS_PORTAL })) { conferenciaDoPortal = null; return { semPermissao: true } }
  const endereco = via === 'meudanfe' ? portalNfe.ENDERECO_MEUDANFE : portalNfe.enderecoDaConsulta(chave)
  let idDaAba = noQuadro ? aba.id : null
  try {
    // Sem o quadro, a janela pequena ou a aba (como antes; é o padrão).
    if (!noQuadro && onde === 'janela') idDaAba = (await navegador.windows.create({ url: endereco, type: 'popup', ...TAMANHO_DA_JANELA_DO_SITE })).tabs[0].id
    else if (!noQuadro) idDaAba = (await navegador.tabs.create({ url: endereco, active: true })).id
  } catch (erro) {
    conferenciaDoPortal = null
    logPortal.erro('não abri o site da nota:', erro && erro.message)
    // v0.66.7: a pessoa já tinha parado ou seguido: não tenta o outro site.
    if (reserva.clique && reserva.clique.tipo === 'portalCancelar') return { cancelado: true }
    return { falhou: 'Não consegui abrir o site da nota.', pulado: Boolean(reserva.clique) }
  }
  logPortal(noQuadro ? 'quadro dentro do SEI' : onde === 'janela' ? 'janela pequena' : 'aba', 'do', via === 'meudanfe' ? 'meudanfe' : 'Portal', 'aberta para a chave de', String(chave).length, 'números')
  return new Promise(resolver => {
    const textos = onde === 'janela' && via !== 'meudanfe' ? portalNfe.textosDaConsulta(chave, globalThis.ExtensaoIFTO.chaveNota.camposDaChave(chave)?.numero || '') : null
    conferenciaDoPortal = { chave, via, idAbaPortal: idDaAba, noQuadro, textos, idAbaOrigem: aba ? aba.id : null, resolver, relogio: setTimeout(() => terminarPortal({ falhou: 'O site da nota não respondeu em 2 minutos.' }), portalNfe.LIMITE_PORTAL_MS) }
    if (via === 'meudanfe') conferenciaDoPortal.sonda = setInterval(() => sondarMeudanfe(conferenciaDoPortal), SONDA_MEUDANFE_MS)
    if (reserva.clique) receberDoPortal(reserva.clique, aba)
    else if (noQuadro) porLeitorNoQuadro(aba) // o quadro pode já ter carregado
  })
}

async function conferirNoPortalNaAba (chave, aba, onde) {
  const primeiro = await abrirConferencia(chave, aba, 'portal', onde)
  if (!primeiro.falhou || primeiro.pulado || portalNfe.ehNfse(chave)) return primeiro
  logPortal('Portal da NF-e falhou (', primeiro.falhou, '): tento o meudanfe')
  const segundo = await abrirConferencia(chave, aba, 'meudanfe', onde)
  if (segundo.portal || segundo.cancelado || segundo.pulado) return segundo
  logPortal('meudanfe também falhou:', segundo.falhou || 'sem motivo')
  return primeiro
}

// v0.54.4 (etapa 4, D3): o meudanfe guarda o código da busca (searchId) numa variável da página assim que a pessoa resolve o
// desafio e clica em BUSCAR. Com ele, o XML vem de ws.meudanfe.com.br/v2/fd/get/xml/<código> (evidência: aba Rede, 07/12/2026).
async function baixarPdfMeudanfe (codigo) {
  try {
    // v0.66.2: o PDF que não chega não segura a nota já lida.
    const { data } = await globalThis.ExtensaoIFTO.ajudas.noLimite('O meudanfe', async signal => {
      const resposta = await fetch(portalNfe.ENDERECO_XML_MEUDANFE.replace('/xml/', '/da/') + codigo, { signal })
      if (!resposta.ok) throw new Error('o meudanfe respondeu ' + resposta.status)
      return resposta.json()
    }, 20000)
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

const arquivosDoLeitor = conferencia => [...BASE_PORTAL, conferencia.via === 'meudanfe' ? 'sites/meudanfe/leitura.js' : portalNfe.ehNfse(conferencia.chave) ? 'sites/portal-nfse/leitura.js' : 'sites/portal-nfe/leitura.js']

// Site num quadro dentro da aba do SEI: o leitor entra só no quadro do site, uma vez por página carregada. Sem a permissão
// webNavigation não há lista de quadros: cada quadro responde se é o do site.
async function porLeitorNoQuadro (aba) {
  const conferencia = conferenciaDoPortal
  if (!conferencia || !conferencia.noQuadro || !aba || aba.id !== conferencia.idAbaPortal) return { fim: true }
  try {
    const quadros = await navegador.scripting.executeScript({
      target: { tabId: aba.id, allFrames: true },
      func: site => {
        if (location.hostname !== site || globalThis.extensaoIftoComLeitor) return false
        globalThis.extensaoIftoComLeitor = true
        return true
      },
      args: [new URL(portalNfe.enderecoDaConsulta(conferencia.chave)).hostname]
    })
    for (const quadro of quadros) {
      if (!quadro.result) continue
      logPortal('leitor posto no quadro do site')
      await injetar(aba.id, arquivosDoLeitor(conferencia), { chave: conferencia.chave, semAviso: true }, quadro.frameId)
    }
  } catch (erro) {
    logPortal.erro('não entrei no quadro do site:', erro && erro.message)
  }
  return { ok: true }
}

// Cada vez que a aba do Portal termina de carregar (o formulário e, depois do desafio, o resultado) o leitor entra nela.
navegador.tabs.onUpdated.addListener((idDaAba, mudanca) => {
  if (!conferenciaDoPortal || conferenciaDoPortal.noQuadro || idDaAba !== conferenciaDoPortal.idAbaPortal || mudanca.status !== 'complete') return
  injetar(idDaAba, arquivosDoLeitor(conferenciaDoPortal), { chave: conferenciaDoPortal.chave, janela: conferenciaDoPortal.textos })
})
navegador.tabs.onRemoved.addListener(idDaAba => {
  if (conferenciaDoPortal && idDaAba === conferenciaDoPortal.idAbaOrigem && !conferenciaDoPortal.noQuadro) return receberDoPortal({ tipo: 'portalCancelar' }, { id: idDaAba }) // v0.66.2: sem o SEI ninguém recebe a nota
  if (conferenciaDoPortal && idDaAba === conferenciaDoPortal.idAbaPortal) {
    conferenciaDoPortal.idAbaPortal = null
    terminarPortal({ cancelado: true })
  }
})

// Recados do leitor da aba do Portal: lido, falhou, ou a pessoa fechou o aviso (×) ou clicou em "Seguir sem conferir".
// v0.66.2: fechar e seguir valem também da janela do SEI que pediu a conferência (o site pode nem ter aberto).
function receberDoPortal (recado, aba) {
  const daPessoa = recado.tipo === 'portalCancelar' || recado.tipo === 'portalPular'
  if (!conferenciaDoPortal || !aba || !(aba.id === conferenciaDoPortal.idAbaPortal || (daPessoa && aba.id === conferenciaDoPortal.idAbaOrigem))) return { fim: true }
  if (conferenciaDoPortal.reservada) {
    conferenciaDoPortal.clique = recado
    logPortal('a pessoa clicou com o site ainda abrindo; atendo quando ele abrir')
    return { ok: true }
  }
  if (recado.tipo === 'portalEsperando') {
    clearTimeout(conferenciaDoPortal.relogio)
    logPortal('desafio na tela: sem limite de tempo')
    return { ok: true }
  }
  if (recado.tipo === 'portalLido') terminarPortal({ portal: recado.portal })
  else if (recado.tipo === 'portalFalhou') terminarPortal({ falhou: recado.motivo || 'O Portal da NF-e não respondeu.' })
  else if (recado.tipo === 'portalPular') terminarPortal({ falhou: 'a pessoa seguiu sem conferir', pulado: true })
  else terminarPortal({ cancelado: true })
  return { ok: true }
}
