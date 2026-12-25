// v0.40.0 (spec instrumento-cobranca, etapa 2b, D43): Consulta Consolidada de Pessoa Jurídica do TCU (Certidões
// APF). A extensão faz, por trás e sem abrir o site, os mesmos pedidos públicos dos botões "Consultar" e "Baixar
// PDF" da página (decidido com o usuário em 01/12/2026; lidos no programa da página salva em
// ferramentas-de-teste/simples-nacional/Certidões Administração Pública Federal*.html). Sem login.
(function (raiz) {
  const SITE_TCU = 'https://certidoes-apf.apps.tcu.gov.br'
  // Acesso opcional, pedido no mesmo botão do Compras.gov.br e do Simples Nacional nas configurações.
  const ORIGENS_TCU = Object.freeze([SITE_TCU + '/*'])
  // v0.43.2 (refactor): soDigitos vem do conferir-documento.js (carregado antes no fundo).
  const { soDigitos } = typeof module !== 'undefined' && module.exports ? require('./conferir-documento.js') : raiz.ExtensaoIFTO.conferirDocumento
  // Resultado (JSON) e PDF vêm do mesmo endereço; o PDF pede "application/pdf" e "X-Slow-Request" (como a página).
  const enderecoCertidao = cnpj => `${SITE_TCU}/api/rest/publico/certidoes/${soDigitos(cnpj)}`
  const CABECALHOS_PDF = Object.freeze({ accept: 'application/pdf,application/json', 'X-Slow-Request': 'true' })
  // A consulta demora de 3 a 10 segundos (usuário, 01/12/2026); limite de cada pedido.
  const LIMITE_TCU_MS = 60000

  // Situações que a página mostra em vermelho (cada cadastro: TCU, CNJ, CEIS, CNEP).
  const TEXTOS = {
    ERRO: 'erro de processamento',
    SISTEMA_INDISPONIVEL: 'sistema indisponível',
    ALFANUMERICO_NAO_SUPORTADO: 'CNPJ com letras ainda não aceito',
    CNPJ_NAO_ENCONTRADO_NO_TCU: 'CNPJ não encontrado no TCU'
  }
  // v0.65.1 (spec consulta-habilitacao-licitacao, C6): o cadastro do CNJ fora do ar é marcado no aviso ("cnj"), para a
  // consulta de habilitação tirar a certidão no site do CNJ. O órgão é "CNJ" e o cadastro "CNIA".
  const SITUACOES_SEM_CONSULTA = ['ERRO', 'SISTEMA_INDISPONIVEL']
  const doCnj = certidao => /^(CNJ|CNIA)$/i.test(certidao.tipo || '') || /^https:\/\/(www\.)?cnj\.jus\.br\//i.test(certidao.linkConsultaManual || '')
  // { cnpj, razaoSocial, certidoes: [{ tipo, situacao, observacao, linkConsultaManual }] } → razão social e avisos.
  // Decidido em 01/12/2026: cadastro fora do ar não impede o PDF; vira aviso amarelo com o link para consultar à mão.
  function lerCertidaoTcu (json) {
    if (!json || typeof json !== 'object' || !Array.isArray(json.certidoes)) return { valido: false, avisos: [] }
    const avisos = []
    for (const certidao of json.certidoes) {
      const motivo = TEXTOS[certidao && certidao.situacao]
      if (!motivo) continue
      avisos.push({ ...(SITUACOES_SEM_CONSULTA.includes(certidao.situacao) && doCnj(certidao) ? { cnj: true } : {}), nivel: 'amarelo', texto: `Consulta do TCU: ${certidao.tipo || 'um dos cadastros'} com ${motivo}. Confira no PDF${certidao.linkConsultaManual ? ' ou consulte à mão' : ''}.`, link: /^https:\/\//i.test(certidao.linkConsultaManual || '') ? certidao.linkConsultaManual : '' })
    }
    return { valido: true, cnpj: soDigitos(json.cnpj), razaoSocial: String(json.razaoSocial || '').trim(), avisos }
  }

  // Mesmo nome que o site dá ao arquivo baixado: ConsultaConsolidada_<CNPJ>_<d-m-aaaa>.pdf
  const nomeDoArquivo = (cnpj, agora = new Date()) => `ConsultaConsolidada_${soDigitos(cnpj)}_${agora.getDate()}-${agora.getMonth() + 1}-${agora.getFullYear()}.pdf`

  // v0.55.3: página de bloqueio do firewall do TCU ("Requisição rejeitada"), devolvida com status 200.
  const bloqueadoPeloFirewall = texto => /firewall|Requisi(?:ç|c|&ccedil;)(?:ã|a|&atilde;)o rejeitada/i.test(String(texto || ''))

  const api = { bloqueadoPeloFirewall, SITE_TCU, ORIGENS_TCU, enderecoCertidao, CABECALHOS_PDF, LIMITE_TCU_MS, lerCertidaoTcu, nomeDoArquivo }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { tcu: api })
})(globalThis)
