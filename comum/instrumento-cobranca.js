// v0.40.0 (spec instrumento-cobranca, etapa 1): regras do Instrumento de Cobrança no Contratos.gov.br, sem página.
// Cada contrato salvo liga o processo de pagamento do SEI ao ID do contrato no site (D23, D40).
(function (raiz) {
  const { formatarProcesso } = typeof module !== 'undefined' && module.exports ? require('./conferir-documento.js') : raiz.ExtensaoIFTO.conferirDocumento

  // Acesso opcional, pedido só a quem liga a função nas configurações.
  const ORIGENS_CONTRATOS = Object.freeze(['*://contratos.sistema.gov.br/*'])
  const SITE = 'https://contratos.sistema.gov.br/'
  // Textos do campo "Tipo Lista" do site (D35), na ordem do site.
  const TIPOS_LISTA = Object.freeze(['FORNECIMENTO DE BENS', 'LOCAÇÕES', 'PEQUENOS CREDORES', 'PRESTAÇÃO DE SERVIÇOS', 'REALIZAÇÃO DE OBRAS', 'VINCULAÇÕES ESPECÍFICAS'])
  // Número do processo do SEI vindo do clique vale por 2 horas (depois, a pessoa digita no quadro).
  const VALIDADE_PENDENTE_MS = 2 * 60 * 60 * 1000

  const soDigitos = texto => String(texto || '').replace(/\D/g, '')
  const processoValido = texto => soDigitos(texto).length === 17
  const mesmoProcesso = (a, b) => processoValido(a) && soDigitos(a) === soDigitos(b)

  const enderecoCadastro = id => `${SITE}meus-contratos/${id}/instrumento-cobranca/create`
  // ID do contrato na tela "Cadastrar instrumento de cobrança" (`/meus-contratos/<id>/instrumento-cobranca/create`).
  function idDaTelaDeCadastro (endereco) {
    const achado = /\/meus-contratos\/(\d+)\/instrumento-cobranca\/create(?:[/?#]|$)/.exec(String(endereco || ''))
    return achado ? achado[1] : null
  }

  // Cabeçalho da tela de cadastro: "Unidade" = "158131 - IF DO TOCANTINS", "Contrato" = "00011/2022",
  // "Fornecedor" = "13.019.295/0002-70 - RG SEGURANCA E VIGILANCIA LTDA".
  function lerCabecalho ({ unidade, contrato, fornecedor }) {
    const forn = /^\s*(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})\s*-\s*(.*)$/.exec(fornecedor || '')
    return {
      uasg: (/^\s*(\d{6})/.exec(unidade || '') || [])[1] || '',
      contrato: String(contrato || '').trim(),
      cnpj: forn ? forn[1] : '',
      fornecedor: (forn ? forn[2] : String(fornecedor || '')).trim()
    }
  }

  // "PRESTAÇÃO DE SERVIÇOS" e "Prestação de serviços" são o mesmo tipo; aceita o começo ("Pequenos credores").
  const simples = texto => String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim()
  function tipoListaConhecido (texto) {
    const procurado = simples(texto)
    if (!procurado) return ''
    return TIPOS_LISTA.find(tipo => simples(tipo) === procurado || procurado.startsWith(simples(tipo))) || ''
  }

  function contratosDoProcesso (lista, processo) {
    return (lista || []).filter(item => mesmoProcesso(item.processo, processo))
  }

  // Salva (ou troca) o contrato daquele processo; devolve a lista nova, sem mexer na antiga.
  function guardarContrato (lista, novo) {
    const limpo = { ...novo, processo: formatarProcesso(novo.processo), id: String(novo.id) }
    const outros = (lista || []).filter(item => !(mesmoProcesso(item.processo, limpo.processo) && String(item.id) === limpo.id))
    return [...outros, limpo]
  }

  // Precisa perguntar na tela de cadastro? Sim quando o processo que veio do SEI ainda não tem este contrato, ou
  // quando o contrato não está salvo em processo nenhum. Devolve o processo sugerido ('' = a pessoa digita).
  function perguntaNaTela (lista, id, pendente, agora = Date.now()) {
    const processoDoSei = pendenteValido(pendente, agora) ? pendente.processo : ''
    const doId = (lista || []).filter(item => String(item.id) === String(id))
    if (processoDoSei) return doId.some(item => mesmoProcesso(item.processo, processoDoSei)) ? null : { processo: processoDoSei }
    return doId.length ? null : { processo: '' }
  }
  function pendenteValido (pendente, agora = Date.now()) {
    return Boolean(pendente && processoValido(pendente.processo) && agora - (pendente.quando || 0) <= VALIDADE_PENDENTE_MS)
  }

  // Configurações: um contrato por linha, "processo = ID = Tipo Lista"; o resto (contrato, empresa, CNPJ, UASG)
  // vem da tela do site e é mantido quando a linha continua a mesma.
  function contratosEmTexto (lista) {
    return (lista || []).map(item => {
      const descricao = [item.contrato && 'Contrato ' + item.contrato, item.fornecedor, item.cnpj, item.uasg && 'UASG ' + item.uasg].filter(Boolean).join(' – ')
      return [item.processo, item.id, item.tipoLista || '', descricao].join(' = ').replace(/( = )+$/, '')
    }).join('\n')
  }
  function lerContratos (texto, anteriores = []) {
    let lista = []
    for (const linha of String(texto || '').split('\n')) {
      const [processo, id, tipo] = linha.split('=').map(parte => parte.trim())
      if (!processoValido(processo) || !/^\d+$/.test(id || '')) continue
      const antigo = (anteriores || []).find(item => mesmoProcesso(item.processo, processo) && String(item.id) === id) || {}
      lista = guardarContrato(lista, { ...antigo, processo, id, tipoLista: tipoListaConhecido(tipo) })
    }
    return lista
  }

  const api = { ORIGENS_CONTRATOS, SITE, TIPOS_LISTA, VALIDADE_PENDENTE_MS, processoValido, mesmoProcesso, enderecoCadastro, idDaTelaDeCadastro, lerCabecalho, tipoListaConhecido, contratosDoProcesso, guardarContrato, perguntaNaTela, pendenteValido, contratosEmTexto, lerContratos }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { instrumentoCobranca: api })
})(globalThis)
