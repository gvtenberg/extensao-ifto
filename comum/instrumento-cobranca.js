// v0.40.0 (spec instrumento-cobranca, etapa 1): regras do Instrumento de Cobrança no Contratos.gov.br, sem página.
// Cada contrato salvo liga o processo de pagamento do SEI ao ID do contrato no site (D23, D40).
(function (raiz) {
  const { formatarProcesso } = typeof module !== 'undefined' && module.exports ? require('./conferir-documento.js') : raiz.ExtensaoIFTO.conferirDocumento

  // Acesso opcional, pedido só a quem liga a função nas configurações.
  // v0.40.0 (etapa 2): também contratos.comprasnet.gov.br, onde fica a entrada (login) do site.
  const ORIGENS_CONTRATOS = Object.freeze(['*://contratos.sistema.gov.br/*', '*://contratos.comprasnet.gov.br/*'])
  const SITE = 'https://contratos.sistema.gov.br/'
  // Textos do campo "Tipo Lista" do site (D35), na ordem do site.
  const TIPOS_LISTA = Object.freeze(['FORNECIMENTO DE BENS', 'LOCAÇÕES', 'PEQUENOS CREDORES', 'PRESTAÇÃO DE SERVIÇOS', 'REALIZAÇÃO DE OBRAS', 'VINCULAÇÕES ESPECÍFICAS'])
  // Número do processo do SEI vindo do clique vale por 2 horas (depois, a pessoa digita no quadro).
  const VALIDADE_PENDENTE_MS = 2 * 60 * 60 * 1000

  const soDigitos = texto => String(texto || '').replace(/\D/g, '')
  const processoValido = texto => soDigitos(texto).length === 17
  const mesmoProcesso = (a, b) => processoValido(a) && soDigitos(a) === soDigitos(b)

  // v0.40.0 (D45): lista de contratos do site (onde a extensão procura o CNPJ quando o processo ainda não tem contrato).
  const ENDERECO_LISTA_CONTRATOS = 'https://contratos.comprasnet.gov.br/gescon/contrato'
  // v0.40.0 (D45, T351): pelo endereço de entrada automática do site, que faz o login sozinho; o endereço direto
  // (contratos.sistema.gov.br/meus-contratos/<id>/instrumento-cobranca/create) cai na tela de login.
  const enderecoCadastro = id => `https://contratos.comprasnet.gov.br/autenticarautomatica-v2?destino=meus-contratos/${id}/instrumento-cobranca/create`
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
  // CNPJ (só números) que o clique do SEI deixou para a lista de contratos procurar; '' = não procurar.
  function cnpjPendente (pendente, agora = Date.now()) {
    const cnpj = soDigitos(pendente && pendente.cnpj)
    return pendenteValido(pendente, agora) && cnpj.length === 14 ? cnpj : ''
  }
  // Linhas da lista de contratos do site (cada uma: { href, numero, fornecedor }) que são do CNPJ. A coluna do
  // fornecedor é "13.019.295/0002-70 - NOME"; o ID vem do link "Visualizar" (…/gescon/contrato/<id>).
  function contratosDoCnpjNaLista (linhas, cnpj) {
    const procurado = soDigitos(cnpj)
    const achados = []
    for (const linha of linhas || []) {
      const forn = /^\s*(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})\s*-\s*(.*)$/.exec(linha.fornecedor || '')
      const id = (/\/gescon\/contrato\/(\d+)(?:[/?#]|$)/.exec(String(linha.href || '')) || [])[1]
      if (!procurado || !forn || !id || soDigitos(forn[1]) !== procurado) continue
      if (achados.some(item => item.id === id)) continue
      achados.push({ id, contrato: String(linha.numero || '').trim(), cnpj: forn[1], fornecedor: forn[2].trim() })
    }
    return achados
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

  // ---------- Etapa 2 (v0.40.0): PDF do Instrumento de Cobrança que já existe no site (D26, D27, D42) ----------
  const enderecoLista = id => `${SITE}meus-contratos/${id}/instrumento-cobranca`
  // Lista de um contrato ("…/instrumento-cobranca", com ou sem filtros); a tela de cadastro e a de ver não contam.
  function idDaLista (endereco) {
    const achado = /\/meus-contratos\/(\d+)\/instrumento-cobranca\/?(?:[?#]|$)/.exec(String(endereco || ''))
    return achado ? achado[1] : null
  }
  const semZeros = texto => soDigitos(texto).replace(/^0+(?=\d)/, '')

  // Números da coluna "Número - Série" da lista, escritos de vários jeitos ("704", "00001202", "576.1",
  // "202400000000896" = ano + 11 números). Devolve as formas possíveis, sem zeros à esquerda.
  function numerosDaLista (texto) {
    const limpo = String(texto || '').trim()
    const formas = new Set()
    const todo = semZeros(limpo)
    if (todo) formas.add(todo)
    const comAno = /^(20\d{2})(\d{11})$/.exec(soDigitos(limpo))
    if (comAno) formas.add(semZeros(comAno[2]))
    const antes = /^\s*(\d+)/.exec(limpo)
    if (antes) formas.add(semZeros(antes[1]))
    return [...formas].filter(Boolean)
  }
  // "R$ 42.705,02" → 4270502 (centavos); sem valor: null.
  function centavos (texto) {
    const achado = /(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})/.exec(String(texto || ''))
    return achado ? Number(achado[1].replace(/\./g, '') + achado[2]) : null
  }

  // Uma linha da lista: textos das colunas (cabeçalhos da tabela decidem a ordem; sem eles, a ordem de hoje:
  // Contrato, UG, Fornecedor, Tipo Lista, Tipo de Instrumento, Número - Série, Dt. Limite, Valor, Situação).
  function lerLinhaDaLista (celulas, cabecalhos = [], ver = '') {
    const nomes = (cabecalhos || []).map(simples)
    const coluna = (procurado, padrao) => {
      const posicao = nomes.findIndex(nome => nome.startsWith(procurado))
      return String((celulas || [])[posicao >= 0 ? posicao : padrao] || '').replace(/\s+/g, ' ').trim()
    }
    return {
      contrato: coluna('CONTRATO', 0),
      fornecedor: coluna('FORNECEDOR', 2),
      tipo: coluna('TIPO DE INSTRUMENTO', 4),
      numero: coluna('NUMERO', 5),
      valor: coluna('VALOR', 7),
      situacao: coluna('SITUACAO', 8),
      ver: String(ver || '')
    }
  }
  // O Instrumento de Cobrança da nota: pelo número; empate, pelo valor da nota (quando se sabe).
  // Devolve { ic } (um só), { nenhum: true } ou { varios: [...] }.
  function acharIc (linhas, { numero, valor } = {}) {
    if (!numero) return { nenhum: true }
    const doNumero = (linhas || []).filter(linha => numerosDaLista(linha.numero).includes(String(numero)))
    let achados = doNumero
    const alvo = centavos(valor)
    if (achados.length > 1 && alvo != null) {
      const doValor = achados.filter(linha => centavos(linha.valor) === alvo)
      if (doValor.length) achados = doValor
    }
    if (!achados.length) return { nenhum: true }
    return achados.length === 1 ? { ic: achados[0] } : { varios: achados }
  }

  // Página "Visualizar" (…/<ic>/show): pares "Campo: valor" na ordem da página (valores com tabela vêm em várias
  // linhas). Vira o PDF com texto de verdade (D10), sem janela de impressão.
  const CAMPOS_FORA_DO_PDF = ['ACOES']
  function paragrafosDoIc (pares, { endereco = '', agora = new Date() } = {}) {
    const lista = (pares || []).filter(par => par && par.campo && !CAMPOS_FORA_DO_PDF.includes(simples(par.campo).replace(/:$/, '')))
    const valorDe = nome => { const par = lista.find(item => simples(item.campo).replace(/:$/, '') === nome); return par ? [].concat(par.valor).join(' ').trim() : '' }
    const numero = valorDe('NUMERO')
    const contrato = valorDe('CONTRATO')
    const paragrafos = [{ estilo: 'titulo', texto: 'Instrumento de Cobrança' + (numero ? ' nº ' + numero : '') + (contrato ? ' – Contrato ' + contrato : '') }]
    for (const par of lista) {
      const linhas = [].concat(par.valor).map(linha => String(linha || '').replace(/\s+/g, ' ').trim()).filter(Boolean)
      const campo = String(par.campo).replace(/\s*:?\s*$/, ':')
      if (linhas.length <= 1) { paragrafos.push({ estilo: 'texto', partes: [{ texto: campo + ' ', negrito: true }, { texto: linhas[0] || '–' }] }); continue }
      paragrafos.push({ estilo: 'texto', partes: [{ texto: campo, negrito: true }] })
      for (const linha of linhas) paragrafos.push({ estilo: 'texto', partes: [{ texto: '   ' + linha }] })
    }
    const dois = n => String(n).padStart(2, '0')
    const quando = `${dois(agora.getDate())}/${dois(agora.getMonth() + 1)}/${agora.getFullYear()} ${dois(agora.getHours())}:${dois(agora.getMinutes())}`
    paragrafos.push({ estilo: 'fonte', texto: `Página "Visualizar" do Contratos.gov.br, lida em ${quando}${endereco ? ' (' + endereco + ')' : ''}.` })
    return paragrafos
  }
  const nomeDoArquivoIc = (numero, agora = new Date()) => `InstrumentoCobranca_${semZeros(numero) || 'nota'}_${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}.pdf`

  // Contratos onde procurar o Instrumento de Cobrança da nota: os salvos para o processo; com mais de um, só os
  // do CNPJ da nota (quando o contrato salvo tem CNPJ).
  function contratosDaNota (lista, processo, cnpj) {
    const doProcesso = contratosDoProcesso(lista, processo)
    if (doProcesso.length <= 1 || !cnpj) return doProcesso
    const doCnpj = doProcesso.filter(item => item.cnpj && soDigitos(item.cnpj) === soDigitos(cnpj))
    return doCnpj.length ? doCnpj : doProcesso
  }

  // ---------- Etapa 3 (v0.40.0): conferências antes do cadastro, sem escrever nada (D14) ----------
  // CNPJ da nota × CNPJ do contrato salvo: diferente = o pagamento iria para o contrato de outra empresa;
  // vermelho com duas confirmações. Contrato sem CNPJ salvo (digitado nas configurações): amarelo.
  function conferirContrato (contrato, cnpj) {
    if (!contrato) return []
    const nome = [contrato.contrato && 'contrato ' + contrato.contrato, contrato.fornecedor].filter(Boolean).join(', ') || 'contrato ID ' + contrato.id
    if (!contrato.cnpj) return [{ nivel: 'amarelo', texto: `O ${nome} foi salvo sem o CNPJ: confira se é da empresa da nota. Para guardar o CNPJ, abra a tela de cadastro do contrato no site e salve de novo.` }]
    if (!cnpj) return [{ nivel: 'amarelo', texto: `Não achei o CNPJ da nota para conferir com o do ${nome} (${contrato.cnpj}).` }]
    if (soDigitos(cnpj) === soDigitos(contrato.cnpj)) return []
    const formatar = valor => soDigitos(valor).replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
    return [{ nivel: 'vermelho', duplo: true, texto: `CNPJ da nota diferente do contrato: nota ${formatar(cnpj)}, ${nome} ${formatar(contrato.cnpj)}. O pagamento ficaria registrado no contrato de outra empresa.` }]
  }

  const api = { enderecoLista, idDaLista, numerosDaLista, centavos, lerLinhaDaLista, acharIc, paragrafosDoIc, nomeDoArquivoIc, contratosDaNota, conferirContrato, ORIGENS_CONTRATOS, SITE, TIPOS_LISTA, VALIDADE_PENDENTE_MS, processoValido, mesmoProcesso, enderecoCadastro, idDaTelaDeCadastro, lerCabecalho, tipoListaConhecido, contratosDoProcesso, guardarContrato, ENDERECO_LISTA_CONTRATOS, cnpjPendente, contratosDoCnpjNaLista, perguntaNaTela, pendenteValido, contratosEmTexto, lerContratos }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { instrumentoCobranca: api })
})(globalThis)
