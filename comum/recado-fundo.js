// v0.44.0 (spec juntar-pedir-ao-fundo): recados das páginas para o fundo da extensão, todos do mesmo jeito (antes,
// cada arquivo com o seu sendMessage e só o editor tratava a extensão recarregada, T212).
// pedir(recado): espera até 45 s (D4: icPreencher, icEmpenhos, icTrocarEmpenho, saldoEmpenhoLer, tcuBuscar, lerPdf, comprasPreencher, portalConferir e habilitacaoSalvar sem limite); "sem ligação"
// tenta de novo uma vez depois de 1,5 s; falha = { ok: false, erro, recadoFalhou: true } (+ semExtensao quando a
// extensão foi atualizada com a página aberta; "recadoFalhou" e não "semResposta", que já é do andamento do SICAF). pedirOuNada: o mesmo, mas a falha vira null (quem já esperava null).
// avisar(recado): manda sem esperar e nunca dá erro. Toda falha vai para o console (comum/registro.js).
(function (raiz) {
  const registro = typeof module !== 'undefined' && module.exports ? require('./registro.js') : raiz.ExtensaoIFTO.registro
  const log = registro.criar('recado ao fundo')
  const LIMITE_MS = 45000
  const SEM_LIMITE = new Set(['icPreencher', 'tcuBuscar', 'lerPdf', 'comprasPreencher', 'portalConferir', 'icEmpenhos', 'icTrocarEmpenho', 'saldoEmpenhoLer', 'habilitacaoSalvar'])
  const ESPERA_NOVA_TENTATIVA_MS = 1500
  // D3: textos KISS; o editor do SEI passa os dele (fechar e abrir o editor, F5 ali pode perder o texto).
  const TEXTOS = { semExtensao: 'A extensão foi atualizada. Aperte F5.', demorou: 'demorou demais para responder' }

  const navegador = () => raiz.browser || raiz.chrome
  const semConexao = erro => /establish connection|Receiving end|context invalidated/i.test((erro && erro.message) || '')
  // T212: no Chrome, com a extensão recarregada, sendMessage dá erro na hora (não devolve promessa).
  function enviar (recado) {
    try { return Promise.resolve(navegador().runtime.sendMessage(recado)) } catch (erro) { return Promise.reject(erro) }
  }

  // v0.60.16: toda espera mantém o fundo ligado. O Firefox o desliga em 30 s mesmo com a resposta pendente: a do Portal da
  // NF-e se perdia enquanto a pessoa resolvia o desafio, e a segunda tentativa abria outra aba.
  const pedir = (recado, textos) => comAcordado(() => pedirUmaVez(recado, textos))

  async function pedirUmaVez (recado, textos = {}) {
    const { semExtensao, demorou } = { ...TEXTOS, ...textos }
    const falha = (motivo, extra = {}) => ({ ok: false, erro: motivo, recadoFalhou: true, ...extra })
    const tentar = () => enviar(recado).then(resposta => ({ resposta }), erro => ({ erro }))
    const tentativas = (async () => {
      let { resposta, erro } = await tentar()
      // "context invalidated" não melhora esperando; "sem ligação" pode ser o fundo ainda acordando.
      if (erro && semConexao(erro) && !/context invalidated/i.test(erro.message || '')) {
        await new Promise(resolve => setTimeout(resolve, ESPERA_NOVA_TENTATIVA_MS));
        ({ resposta, erro } = await tentar())
      }
      if (!erro) return resposta
      if (semConexao(erro)) {
        log.erro('sem ligação com a extensão (' + recado.tipo + '):', erro.message)
        return falha(semExtensao, { semExtensao: true })
      }
      log.erro(recado.tipo + ':', erro.message)
      return falha(erro.message)
    })()
    if (SEM_LIMITE.has(recado.tipo)) return tentativas
    let relogio = null
    const limite = new Promise(resolve => {
      relogio = setTimeout(() => { log.erro(recado.tipo + ': sem resposta em 45 s'); resolve(falha(demorou)) }, LIMITE_MS)
    })
    return Promise.race([tentativas, limite]).finally(() => clearTimeout(relogio))
  }

  const pedirOuNada = recado => pedir(recado).then(resposta => resposta && resposta.recadoFalhou ? null : resposta)

  // A falha vira erro (quem chama já trata com try/catch).
  const pedirOuErro = recado => pedir(recado).then(resposta => { if (resposta && resposta.recadoFalhou) throw new Error(resposta.erro); return resposta })
  // Consulta de habilitação: a página do site (CGU, Receita, Portal da Transparência) entrega o que leu, ou { erro }.
  const entregarPagina = resultado => pedir({ tipo: 'habilitacaoPaginaPronta', resultado })

  function avisar (recado) {
    enviar(recado).catch(erro => log.erro('não consegui avisar o fundo (' + recado.tipo + '):', erro && erro.message))
  }

  // v0.46.1: o Firefox desliga o fundo após ~30 s sem recados; um a cada 20 s o mantém ligado até a tarefa acabar.
  async function comAcordado (tarefa) {
    const acordar = setInterval(() => avisar({ tipo: 'manterAcordado' }), 20000)
    try { return await tarefa() } finally { clearInterval(acordar) }
  }

  const api = { pedir, pedirOuNada, pedirOuErro, entregarPagina, avisar }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { recadoFundo: api })
})(globalThis)
