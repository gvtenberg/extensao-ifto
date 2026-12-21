// v0.40.0 (spec instrumento-cobranca, etapa 2b, D43): Consulta Consolidada do TCU de cada CNPJ, pelos pedidos
// públicos do site (v0.55.3: feitos de dentro de uma aba do TCU). Devolve { cnpj: { razaoSocial, arquivo (base64), nomeDoArquivo, avisos } | { erro } }.
const tcu = globalThis.ExtensaoIFTO.tcu

// v0.42.1 (usuário, 03/12/2026): × na janela "Consultando o TCU" fecha a aba e para a fila.
let abaTcu = null
let tcuCancelado = false
function cancelarTcu () {
  tcuCancelado = true
  if (abaTcu != null) navegador.tabs.remove(abaTcu).catch(() => {})
  logFundo('TCU: consulta cancelada pela pessoa.')
  return { ok: true }
}

// v0.55.3: o firewall do TCU só aceita pedidos com os cookies que o próprio site cria ao abrir. Por isso os dois
// pedidos (dados e PDF) saem de uma aba do TCU. Roda na página: não pode usar nada de fora dela.
async function consultaDentroDaPagina (endereco, cabecalhosPdf) {
  const buscarNoSite = cabecalhos => fetch(endereco, { headers: cabecalhos, credentials: 'same-origin', cache: 'no-store' })
  const resposta = await buscarNoSite({ accept: 'application/json' })
  const texto = await resposta.text()
  let json = null
  try { json = JSON.parse(texto) } catch (erro) {
    return { naoJson: true, tipo: resposta.headers.get('content-type'), comeco: texto.replace(/\s+/g, ' ').slice(0, 300), status: resposta.status }
  }
  if (!resposta.ok) return { json, status: resposta.status }
  const pdf = await buscarNoSite(cabecalhosPdf)
  // FileReader: o Firefox não deixa o script da extensão cortar os bytes do arrayBuffer da página ("Permission denied").
  const conteudo = await pdf.blob()
  const url = await new Promise((resolve, reject) => {
    const leitor = new FileReader()
    leitor.onload = () => resolve(leitor.result)
    leitor.onerror = () => reject(new Error('não consegui ler o PDF'))
    leitor.readAsDataURL(conteudo)
  })
  return { status: resposta.status, json, pdfStatus: pdf.status, pdf: url.slice(url.indexOf(',') + 1) }
}

// Espera a aba terminar de abrir (ou o limite).
function esperarAbaCarregar (idAba, limiteMs) {
  return new Promise(resolver => {
    const fim = () => { navegador.tabs.onUpdated.removeListener(ouvir); clearTimeout(relogio); resolver() }
    const ouvir = (id, mudanca) => { if (id === idAba && mudanca.status === 'complete') conferir() }
    // A aba nova passa antes por about:blank, também "complete": só vale o endereço do TCU.
    const conferir = () => navegador.tabs.get(idAba).then(aba => { if (aba.status === 'complete' && String(aba.url).startsWith(tcu.SITE_TCU)) fim() }, fim)
    const relogio = setTimeout(fim, limiteMs)
    navegador.tabs.onUpdated.addListener(ouvir)
    conferir()
  })
}

// Faz os pedidos na aba. Se a página recarrega no meio, o executeScript nunca volta: a tentativa acaba na hora.
function executarNaAba (cnpj, limiteMs) {
  return new Promise((resolve, reject) => {
    const ouvir = (id, mudanca) => { if (id === abaTcu && mudanca.status === 'loading') fim(reject, new Error('a página do TCU recarregou')) }
    const relogio = setTimeout(() => fim(reject, new Error('passou de 60 segundos')), limiteMs)
    const fim = (terminar, valor) => { navegador.tabs.onUpdated.removeListener(ouvir); clearTimeout(relogio); terminar(valor) }
    navegador.tabs.onUpdated.addListener(ouvir)
    navegador.scripting.executeScript({ target: { tabId: abaTcu }, func: consultaDentroDaPagina, args: [tcu.enderecoCertidao(cnpj), tcu.CABECALHOS_PDF] })
      .then(valor => fim(resolve, valor), erro => fim(reject, erro))
  })
}

// Uma consulta dentro da aba. A página de verificação do TCU se troca pelo site em poucos segundos: repete até 6 vezes.
async function consultarNaAba (cnpj) {
  const inicio = Date.now()
  let ultimo = null
  let motivo = ''
  for (let tentativa = 0; tentativa < 6 && !tcuCancelado && Date.now() - inicio < tcu.LIMITE_TCU_MS; tentativa++) {
    try {
      await esperarAbaCarregar(abaTcu, 30000)
      const [execucao] = await executarNaAba(cnpj, tcu.LIMITE_TCU_MS - (Date.now() - inicio))
      // Firefox: a falha do script da página vem em "error", sem lançar.
      if (execucao.error) throw new Error(execucao.error.message || String(execucao.error))
      ultimo = execucao.result
      if (ultimo && !ultimo.naoJson) return ultimo
    } catch (erro) {
      logFundo('TCU: a tentativa na aba falhou:', erro && erro.message)
      motivo = erro && erro.message
    }
    await globalThis.ExtensaoIFTO.ajudas.esperar(2000)
  }
  if (ultimo) return ultimo
  // Nenhuma tentativa devolveu nada: guarda o motivo e o endereço em que a aba parou, para o console da página.
  const aba = await navegador.tabs.get(abaTcu).catch(() => null)
  return { semResposta: true, motivo: motivo || 'sem motivo informado', endereco: aba && aba.url, estado: aba && aba.status }
}

async function buscarTcu (cnpjs) {
  if (!await navegador.permissions.contains({ origins: tcu.ORIGENS_TCU })) return { semPermissao: true }
  const resultados = {}
  const lista = [...new Set((cnpjs || []).filter(regras.cnpjValido))]
  tcuCancelado = false
  if (!lista.length) return { resultados }
  try {
    await abrirAbaAnotada({ active: false }, tcu.SITE_TCU + '/', idAba => { abaTcu = idAba })
    for (const cnpj of lista) {
      if (tcuCancelado) break
      try {
        const lido = await consultarNaAba(cnpj)
        if (lido.semResposta) throw Object.assign(new Error('O site do TCU não respondeu.'), { detalhe: `a aba do TCU não executou o pedido: ${lido.motivo} · aba em ${lido.endereco} (${lido.estado})` })
        if (lido.naoJson) {
          logFundo('TCU: a resposta não é JSON (' + lido.tipo + ', status ' + lido.status + '). Começo:', lido.comeco)
          throw Object.assign(new Error(tcu.bloqueadoPeloFirewall(lido.comeco) ? 'O site do TCU bloqueou o pedido automático.' : 'O site do TCU devolveu uma resposta que não consegui ler.'), { detalhe: 'tipo ' + lido.tipo + ' · começo: ' + lido.comeco })
        }
        if (lido.status !== 200) throw new Error(`O site do TCU respondeu com erro (${lido.status}).`)
        const resultado = tcu.lerCertidaoTcu(lido.json)
        if (!resultado.valido) throw new Error('Não consegui ler a resposta do site do TCU.')
        if (resultado.cnpj && resultado.cnpj !== cnpj) throw new Error('O site do TCU respondeu com outro CNPJ.')
        if (lido.pdfStatus !== 200 || !atob(lido.pdf.slice(0, 8)).startsWith('%PDF')) throw new Error('O site do TCU não devolveu o PDF.')
        resultados[cnpj] = { razaoSocial: resultado.razaoSocial, avisos: resultado.avisos, arquivo: lido.pdf, nomeDoArquivo: tcu.nomeDoArquivo(cnpj) }
      } catch (erro) {
        resultados[cnpj] = { detalhe: erro.detalhe || '', erro: erro.message || 'O site do TCU não respondeu.' }
      }
    }
  } catch (erro) {
    for (const cnpj of lista) resultados[cnpj] = { erro: 'Não consegui abrir o site do TCU: ' + (erro && erro.message) }
  } finally {
    if (abaTcu != null) navegador.tabs.remove(abaTcu).catch(() => {})
    abaTcu = null
  }
  return { resultados }
}
