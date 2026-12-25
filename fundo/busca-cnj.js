// v0.65.1 (spec consulta-habilitacao-licitacao, etapa 9): a certidão do CNJ de um CPF ou CNPJ. O fundo faz os dois
// pedidos do site, sem abrir aba: primeiro a contagem de registros, depois a certidão (negativa ou positiva) em PDF.
// Devolve { arquivo (base64), registro } ou { erro, foraDoAr }. O endereço tem o CPF: nunca vai para o console (C8).
const cnj = globalThis.ExtensaoIFTO.cnj
const logCnj = globalThis.ExtensaoIFTO.registro.criar('CNJ')

// Começo de uma resposta que não reconheci, para o console, sem número de CPF ou CNPJ.
const comecoSemNumeros = texto => String(texto || '').replace(/\d[\d./-]{9,}\d/g, '***').replace(/\s+/g, ' ').trim().slice(0, 200)

async function buscarCnj (documento, sinal) {
  // O limite vale para o pedido e para a leitura da resposta; fechar a janela encerra na hora (C9), mesmo que o
  // navegador não largue o pedido preso.
  const buscarNoCnj = async (ms, endereco, opcoes, ler) => {
    const signal = AbortSignal.any([sinal, AbortSignal.timeout(ms)])
    const pedido = fetch(endereco, { credentials: 'omit', cache: 'no-store', signal, ...opcoes }).then(async resposta => ({ resposta, conteudo: await ler(resposta) }))
    const lido = await globalThis.ExtensaoIFTO.ajudas.comPrazo(pedido, signal)
    if (!lido) throw signal.reason
    return lido
  }
  try {
    const contagem = await buscarNoCnj(cnj.LIMITE_CONTAGEM_MS, cnj.ENDERECO_CONTAGEM, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: cnj.corpoDaContagem(documento) }, globalThis.ExtensaoIFTO.sei.htmlDaResposta)
    const lido = cnj.lerContagem(contagem.resposta.status, contagem.conteudo)
    if (lido.erro) {
      logCnj.erro('contagem não reconhecida, status', contagem.resposta.status, '; começo da resposta:', comecoSemNumeros(contagem.conteudo))
      return lido
    }
    logCnj('contagem lida: certidão', lido.resultado)
    const certidao = await buscarNoCnj(cnj.LIMITE_CERTIDAO_MS, cnj.enderecoCertidaoCnj(documento, lido.resultado), {}, async resposta => new Uint8Array(await resposta.arrayBuffer()))
    const { status } = certidao.resposta
    const bytes = certidao.conteudo
    if (status !== 200 || !globalThis.ExtensaoIFTO.ajudas.ehPdf(bytes)) {
      logCnj.erro('a certidão não veio em PDF, status', status, '; tipo', certidao.resposta.headers.get('content-type'))
      const foraDoAr = cnj.erroDoServidor(status) || cnj.ehPagina(new TextDecoder().decode(bytes.slice(0, 200)))
      return { erro: 'O site do CNJ não devolveu o PDF.', foraDoAr }
    }
    return { arquivo: regras.paraBase64(bytes), registro: lido.resultado === 'positiva' }
  } catch (erro) {
    logCnj.erro('o pedido falhou:', erro && erro.name, comecoSemNumeros(erro && erro.message))
    return { erro: cnj.SEM_RESPOSTA, foraDoAr: true }
  }
}
