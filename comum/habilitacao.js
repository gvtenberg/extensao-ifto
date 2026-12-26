// v0.55.0 (spec consulta-habilitacao-licitacao): regras puras da consulta de habilitação de uma empresa: lista de
// verificações, pasta e nomes dos arquivos, CPFs do responsável legal, resultado do CGU, resumo para a janela.
// Nada aqui mexe em página ou em navegador; as telas e o fundo só usam estas regras.
(function (raiz) {
  const ehNode = typeof module !== 'undefined' && module.exports
  const { soDigitos, semAcento, limparNome } = ehNode ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const { cnpjValido } = ehNode ? require('./sicaf-cnpj.js') : raiz.ExtensaoIFTO.regrasSicafCnpj

  const PASTA_PADRAO = 'Habilitação'
  // Sites novos desta consulta (os do SICAF, Simples e TCU já têm as suas origens). Pedidos de uma vez, no cartão "Licitação (CCL)".
  const ORIGENS_HABILITACAO = Object.freeze([
    'https://certidoes.cgu.gov.br/*',
    'https://portaltransparencia.gov.br/*',
    'https://www.portaltransparencia.gov.br/*',
    'https://solucoes.receita.fazenda.gov.br/*',
    'https://www.cnj.jus.br/*'
  ])

  // D4: uma linha por documento. "marcada": já vem marcada; "site": quem faz; "porCpf": uma consulta por CPF.
  const VERIFICACOES = Object.freeze([
    { id: 'sicaf-situacao', rotulo: 'SICAF – Situação do Fornecedor', arquivo: 'SICAF - Situação do Fornecedor.pdf', site: 'sicaf', marcada: true },
    { id: 'sicaf-ativas', rotulo: 'SICAF – Ocorrências Ativas', arquivo: 'SICAF - Ocorrências Ativas.pdf', site: 'sicaf', marcada: true },
    { id: 'sicaf-impeditivas', rotulo: 'SICAF – Ocorrências Impeditivas Vigentes', arquivo: 'SICAF - Ocorrências Impeditivas Vigentes.pdf', site: 'sicaf', marcada: true },
    { id: 'sicaf-indiretos', rotulo: 'SICAF – Prováveis Impedimentos Indiretos', arquivo: 'SICAF - Prováveis Impedimentos Indiretos.pdf', site: 'sicaf', marcada: true },
    { id: 'tcu', rotulo: 'TCU (CNPJ)', arquivo: 'TCU - CNPJ.pdf', site: 'tcu', marcada: true },
    { id: 'cgu-cnpj', rotulo: 'CGU (CNPJ)', arquivo: 'CGU - CNPJ.pdf', site: 'cgu', marcada: true },
    { id: 'cgu-cpf', rotulo: 'CGU (CPF do responsável legal)', arquivo: 'CGU - CPF {cpf}.pdf', site: 'cgu', marcada: true, porCpf: true },
    { id: 'cnj-cpf', rotulo: 'CNJ (CPF do responsável legal)', arquivo: 'CNJ - CPF {cpf}.pdf', site: 'cnj', marcada: true, porCpf: true },
    { id: 'receita', rotulo: 'Comprovante de Inscrição e de Situação Cadastral (Receita)', arquivo: 'Receita - Comprovante de Inscrição.pdf', site: 'receita', marcada: true },
    { id: 'simples', rotulo: 'Consulta do Simples Nacional', arquivo: 'Simples Nacional.pdf', site: 'simples', marcada: false }
  ])
  const NOMES_FIXOS = Object.freeze({ nivel1: 'SICAF - Nível I.pdf', portalCnpj: 'Portal - Sanções CNPJ.pdf', portalCpf: 'Portal - Sanções CPF {cpf}.pdf', cnjCnpj: 'CNJ - CNPJ.pdf' })
  const porId = id => VERIFICACOES.find(item => item.id === id) || null
  const idsMarcadosAoAbrir = () => VERIFICACOES.filter(item => item.marcada).map(item => item.id)
  // Só os ids que existem, na ordem da lista (a ordem de execução).
  const emOrdem = ids => VERIFICACOES.filter(item => (ids || []).includes(item.id)).map(item => item.id)
  const precisaDeCpf = ids => (ids || []).some(id => (porId(id) || {}).porCpf)

  // ---------- CPF ----------
  function cpfValido (texto) {
    const n = soDigitos(texto)
    if (n.length !== 11 || /^(\d)\1{10}$/.test(n)) return false
    const digito = tamanho => {
      let soma = 0
      for (let i = 0; i < tamanho; i++) soma += Number(n[i]) * (tamanho + 1 - i)
      const resto = (soma * 10) % 11
      return resto === 10 ? 0 : resto
    }
    return digito(9) === Number(n[9]) && digito(10) === Number(n[10])
  }
  function formatarCpf (texto) {
    const n = soDigitos(texto)
    return n.length === 11 ? `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6, 9)}-${n.slice(9)}` : String(texto || '')
  }
  // D15: o CPF inteiro nunca vai para o console: "123.***.***-45".
  const cpfParaConsole = texto => { const n = soDigitos(texto); return n.length === 11 ? `${n.slice(0, 3)}.***.***-${n.slice(9)}` : '(CPF inválido)' }

  // D9: CPF de cada "Responsável Legal" da página do Nível I (não o "Responsável pelo Cadastro"). Texto da página inteira.
  function cpfsDoNivel1 (texto) {
    const corrido = String(texto || '').replace(/\s+/g, ' ')
    const achados = []
    const trecho = /Respons[aá]vel Legal(.*?)(?=Respons[aá]vel pelo Cadastro|Linhas de Fornecimento|$)/gi
    let parte
    while ((parte = trecho.exec(corrido))) {
      for (const cpf of parte[1].match(/\d{3}\.\d{3}\.\d{3}-\d{2}/g) || []) {
        if (cpfValido(cpf) && !achados.includes(cpf)) achados.push(cpf)
      }
    }
    return achados
  }

  // ---------- Pasta e nomes (D6, D7) ----------
  // Tira o que o sistema de arquivos não aceita e os pontos e espaços do fim ("EMPRESA LTDA." → "EMPRESA LTDA").
  const raizFormatada = cnpj => { const n = soDigitos(cnpj); return `${n.slice(0, 2)}.${n.slice(2, 5)}.${n.slice(5, 8)}` }
  // "Habilitação/10.742.006 EMPRESA LTDA"; sem nome da empresa, só o CNPJ (14 números, sem barra: ela separaria pastas) (D6).
  function pastaDaEmpresa (base, cnpj, nome) {
    const pasta = limparNome(base) || PASTA_PADRAO
    // v0.66.3: sem acento e em maiúsculas; cada site escreve o nome de um jeito, e a empresa ficava com duas pastas.
    const empresa = limparNome(semAcento(nome).toUpperCase())
    const final = empresa ? `${raizFormatada(cnpj)} ${empresa}` : soDigitos(cnpj)
    return `${pasta}/${final}`
  }
  const nomeComCpf = (modelo, cpf) => modelo.replace('{cpf}', formatarCpf(cpf))
  function nomeDoArquivoDaConsulta (id, cpf) {
    const modelo = NOMES_FIXOS[id] || (porId(id) || {}).arquivo
    return modelo ? nomeComCpf(modelo, cpf) : ''
  }
  // Nome da empresa: a primeira verificação que traz (D6: SICAF, depois Receita, depois CGU; decidido na programação: depois o TCU).
  function nomeDaEmpresa (nomes) {
    for (const origem of ['sicaf', 'receita', 'cgu', 'tcu']) if (nomes && nomes[origem]) return String(nomes[origem]).trim()
    return ''
  }

  // v0.66.4 (spec salvar-habilitacao, R2): o navegador pôs um número no nome porque já havia um arquivo igual na pasta:
  // "nome(1).pdf" no Firefox, "nome (1).pdf" no Chrome. Só o nome do arquivo conta, não a pasta.
  // Devolve o nome mudado, ou "" se é o pedido.
  function nomeMudado (pedido, gravado) {
    const fimDoCaminho = caminho => String(caminho || '').split(/[\\/]/).pop()
    const partes = caminho => /^(.*?)(\.[^.]*)?$/.exec(semAcento(fimDoCaminho(caminho)).toLowerCase())
    const [, nome, final = ''] = partes(pedido)
    const [, novo, novoFinal = ''] = partes(gravado)
    const mudou = final === novoFinal && novo.startsWith(nome) && /^ ?\(\d+\)$/.test(novo.slice(nome.length))
    return mudou ? fimDoCaminho(gravado) : ''
  }

  // ---------- CGU (D12) ----------
  // Links da coluna "Situação" que levam à sanção (CEIS ou CNEP), na forma do Portal da Transparência.
  function portalDaSancao (links) {
    for (const link of links || []) {
      const achado = /portaltransparencia\.gov\.br\/sancoes\/consulta\?cpfCnpj=(\d+)/.exec(String(link || ''))
      if (achado) return { endereco: 'https://portaltransparencia.gov.br/sancoes/consulta?cpfCnpj=' + achado[1], documento: achado[1] }
    }
    return null
  }
  const enderecoDoPortal = documento => 'https://portaltransparencia.gov.br/sancoes/consulta?cpfCnpj=' + soDigitos(documento)
  // Nome do arquivo do Portal: por CNPJ (14 números) ou por CPF.
  const nomeDoPortal = documento => soDigitos(documento).length === 11 ? nomeDoArquivoDaConsulta('portalCpf', documento) : nomeDoArquivoDaConsulta('portalCnpj')

  // ---------- Receita (D16) ----------
  // Seções lidas da página ({ titulo, linhas }): empresa e porte (a pessoa confere o porte no arquivo).
  function dadosDoComprovante (secoes) {
    const valor = parte => {
      const achada = (secoes || []).find(secao => semAcento(secao.titulo).toUpperCase().includes(parte))
      return achada && achada.linhas.length ? achada.linhas[0] : ''
    }
    return { nome: valor('NOME EMPRESARIAL'), porte: valor('PORTE'), cnpj: soDigitos(valor('NUMERO DE INSCRICAO')) }
  }

  // ---------- Incluir no processo (D5) e página do Compras (D14) ----------
  // Tipo do documento externo no SEI: o SICAF tem o seu ("Sicaf"); as outras consultas entram como "Consulta".
  const tipoNoSei = nomeDoArquivo => /^SICAF\b/i.test(nomeDoArquivo) ? 'Sicaf' : 'Consulta'
  // Nome na árvore do SEI: o nome do arquivo sem ".pdf" e sem número de CPF, e a empresa (o SEI corta em 50 letras).
  const nomeParaArvore = (nomeDoArquivo, empresa) => `${nomeDoArquivo.replace(/\.pdf$/i, '').replace(/\s+CPF\s+[\d.-]+$/i, ' CPF')} ${empresa || ''}`.trim()
  // Página do pregão em andamento no Compras.gov.br, onde a seleção de um CNPJ mostra "Consultar habilitação".
  const ehPaginaDeSelecao = endereco => /^https:\/\/cnetmobile\.estaleiro\.serpro\.gov\.br\/comprasnet-web\/seguro\/governo\/selecao-fornecedores\//.test(String(endereco || ''))

  // ---------- Situação de cada linha (D18) ----------
  // estado: 'espera' | 'andando' | 'salvo' | 'erro'. A janela mostra o texto de cada um.
  const TEXTO_DO_ESTADO = Object.freeze({ espera: 'Esperando', andando: 'Consultando…', salvo: 'Pronto', erro: 'Não feito' })
  const linhaNova = (id, rotulo) => ({ id, rotulo, estado: 'espera', motivo: '', arquivos: [] })
  // v0.55.1: "Exibindo 1 a 10 de 25 registros" com 10 linhas lidas = há mais páginas.
  const sancoesIncompletas = (info, linhas) => Math.max(0, ...(String(info || '').replace(/\./g, '').match(/\d+/g) || []).map(Number)) > linhas
  // v0.66.4 (saiu da janela): "Salvo" com tudo na pasta; "Não salvo" com algum arquivo deixado de fora em "Cancelar" (D10).
  function situacaoDaLinha (linha, arquivos) {
    if (linha.estado !== 'salvo') return TEXTO_DO_ESTADO[linha.estado] || ''
    const daLinha = linha.arquivos.map(nome => (arquivos || []).find(achado => achado.nome === nome) || {})
    if (daLinha.some(arquivo => arquivo.deixado)) return 'Não salvo'
    return daLinha.length && daLinha.every(arquivo => arquivo.salvo) ? 'Salvo' : TEXTO_DO_ESTADO.salvo
  }
  const PULOU = 'Você pulou esta consulta.'
  // v0.66.7: o que a pessoa faz agora, conforme o site que está esperando por ela ('sicaf' ou a linha).
  function avisoDaVez (naVez) {
    if (naVez === 'sicaf') return 'Na aba do SICAF, entre com o Gov.br, se o site pedir.'
    if (naVez === 'receita') return 'Na aba da Receita, resolva o desafio (captcha) e clique em "Consultar".'
    if (naVez === 'simples') return 'Na aba do Simples Nacional, se aparecer um desafio (captcha), resolva-o e clique em "Consultar".'
    if (/^cgu/.test(naVez)) return 'Na aba da CGU, se aparecer um desafio (captcha), resolva-o.'
    return 'Veja a aba que abriu: o site pode estar esperando por você.'
  }
  function resumoDaConsulta (linhas) {
    const conta = estado => (linhas || []).filter(linha => linha.estado === estado).length
    return { prontas: conta('salvo'), falhas: conta('erro'), total: (linhas || []).length }
  }
  const idsComFalha = linhas => (linhas || []).filter(linha => linha.estado === 'erro').map(linha => linha.id)

  const validar = cnpj => ({ cnpj: soDigitos(cnpj), valido: cnpjValido(cnpj) })

  const api = {
    ORIGENS_HABILITACAO, VERIFICACOES,
    porId, idsMarcadosAoAbrir, emOrdem, precisaDeCpf, cpfValido, formatarCpf, cpfParaConsole, cpfsDoNivel1,
    pastaDaEmpresa, nomeDoArquivoDaConsulta, nomeDaEmpresa, nomeMudado, situacaoDaLinha, avisoDaVez, PULOU,
    tipoNoSei, nomeParaArvore, ehPaginaDeSelecao, portalDaSancao, enderecoDoPortal, nomeDoPortal, dadosDoComprovante, linhaNova, resumoDaConsulta, sancoesIncompletas, idsComFalha, validar
  }
  if (ehNode) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { habilitacao: api })
})(globalThis)
