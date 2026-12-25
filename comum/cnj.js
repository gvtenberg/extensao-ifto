// v0.65.1 (spec consulta-habilitacao-licitacao, etapa 9): regras puras da consulta do CNJ (Cadastro Nacional de
// Condenações por Ato de Improbidade e Inelegibilidade). São os pedidos que a própria página faz, sem login nem
// captcha: a contagem de registros e a certidão em PDF (lidos na página salva em ferramentas-de-teste/pagina-gov.br).
(function (raiz) {
  const ehNode = typeof module !== 'undefined' && module.exports
  const { soDigitos } = ehNode ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas

  const SITE_CNJ = 'https://www.cnj.jus.br/improbidade_adm/'
  const PAGINA_CNJ = SITE_CNJ + 'consultar_requerido.php'
  const ENDERECO_CONTAGEM = PAGINA_CNJ + '?validar=form'
  // C1: o site é instável; cada pedido (com a leitura da resposta) tem o seu limite.
  const LIMITE_CONTAGEM_MS = 20000
  const LIMITE_CERTIDAO_MS = 30000
  const SEM_RESPOSTA = 'O site do CNJ não respondeu.'
  const TIPO_DA_CERTIDAO = Object.freeze({ negativa: 'N', positiva: 'P' })

  // "F" (CPF, 11 números) ou "J" (CNPJ, 14). Outro tamanho não é consultado.
  function tipoDePessoa (documento) {
    const tipo = { 11: 'F', 14: 'J' }[soDigitos(documento).length]
    if (!tipo) throw new Error('O CNJ só consulta CPF ou CNPJ.')
    return tipo
  }

  // Os seis argumentos de "verificaRequeridoPossuiCertidao": documento, nome (vazio), tipo e os três fixos da página.
  function corpoDaContagem (documento, agora = Date.now()) {
    const corpo = new URLSearchParams({ rs: 'verificaRequeridoPossuiCertidao', rst: '', rsrnd: String(agora) })
    for (const valor of [soDigitos(documento), '', tipoDePessoa(documento), 'I', 'POSICAO_INICIAL_PAGINACAO_PHP0', 'QUANTIDADE_REGISTROS_PAGINACAO15']) corpo.append('rsargs[]', valor)
    return corpo.toString()
  }

  // C2: certidão negativa só com a resposta exatamente vazia; positiva só com um número maior que zero. Qualquer
  // outra coisa (mensagem de erro, formato novo, zero, corpo vazio, página HTML, status diferente de 200) é erro.
  const SEM_REGISTRO = /^\+:var res = ''; res;$/
  const COM_QUANTIDADE = /^\+:var res = (?:'(\d+)'|(\d+)); res;$/
  // C10: "foraDoAr" (erro do servidor ou página no lugar da resposta) vale para a consulta toda.
  const ehPagina = texto => String(texto ?? '').trim().startsWith('<')
  const erroDoServidor = status => status >= 500
  function lerContagem (status, texto) {
    if (erroDoServidor(status)) return { erro: `O site do CNJ respondeu com erro (${status}).`, foraDoAr: true }
    if (status !== 200) return { erro: `O site do CNJ respondeu com erro (${status}).` }
    if (ehPagina(texto)) return { erro: 'O site do CNJ está fora do ar.', foraDoAr: true }
    const resposta = String(texto ?? '').trim()
    if (SEM_REGISTRO.test(resposta)) return { resultado: 'negativa' }
    const achado = COM_QUANTIDADE.exec(resposta)
    if (achado && Number(achado[1] || achado[2]) > 0) return { resultado: 'positiva' }
    return { erro: 'O site do CNJ deu uma resposta que não reconheci. Consulte no site.' }
  }

  // Só há endereço para o que a contagem disse (C2).
  function enderecoCertidaoCnj (documento, resultado) {
    const tipo = TIPO_DA_CERTIDAO[resultado]
    if (!tipo) throw new Error('Sem saber se há registro, não peço a certidão do CNJ.')
    return `${SITE_CNJ}certidao.php?tipoCertidao=${tipo}&cpfCnpj=${soDigitos(documento)}&tipoPessoa=${tipoDePessoa(documento)}`
  }

  const api = { PAGINA_CNJ, ENDERECO_CONTAGEM, LIMITE_CONTAGEM_MS, LIMITE_CERTIDAO_MS, SEM_RESPOSTA, corpoDaContagem, lerContagem, ehPagina, erroDoServidor, enderecoCertidaoCnj }
  if (ehNode) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { cnj: api })
})(globalThis)
