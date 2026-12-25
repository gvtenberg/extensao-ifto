// v0.51.0 (spec dividir-sicaf-comum): SICAF e pagamento: árvore do processo no SEI (tipo de cada documento, número do IC) e situação do processo. Só mudou de lugar.
(function (raiz) {
  const ajudas = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const { soDigitos, nossoNumeroDoBoleto } = ajudas
  const { normalizar, mesmoNumero, semZerosIc } = typeof module !== 'undefined' && module.exports ? require('./sicaf-cnpj.js') : raiz.ExtensaoIFTO.regrasSicafCnpj
  const { nomesParecidos } = typeof module !== 'undefined' && module.exports ? require('./sicaf-ateste.js') : raiz.ExtensaoIFTO.regrasSicafAteste

  // ---------- Árvore do processo ----------
  // Tipo pelo nome na árvore: nota fiscal (externa, com arquivo), ateste, folha de encaminhamento, sicaf,
  // consulta ou anexo. Exemplos do processo guardado (13/11/2026): "Nota fiscal nº 063 CHC SOLUÇOES EM
  // SERV. E COM. LTDA (3375105)", "Ateste Fatura Materiais 3375107", "Folha de Encaminhamento 269 (3376800)".
  // v0.37.0 (usuário, 26/11/2026): Fatura também precisa de SICAF e Simples Nacional, igual à nota fiscal.
  // v0.45.0 (F15): "Ateste Fatura Materiais" = nota de material, paga por um contrato do tipo Empenho.
  const atesteDeMaterial = rotulo => /\bmateria/i.test(String(rotulo || ''))
  // v0.43.2 (usuário, 04/12/2026, processo 23236.021489/2026-32): processo do tipo "Gestão de Contrato: Processo de
  // Pagamento" = as notas (também as de material) são de um contrato: o Contratos.gov.br procura pelo CNPJ, não pelo empenho.
  const processoDeContrato = tipoProcesso => /^GESTAO DE CONTRATO\s*:\s*PROCESSO DE PAGAMENTO\b/.test(normalizar(tipoProcesso))
  const ehFolha = doc => tipoNaArvore(doc.rotulo) === 'folha'
  function tipoNaArvore (rotulo) {
    const r = normalizar(rotulo)
    if (/^(NOTA FISCAL|NF-?E?\b|NFS-?E\b|DANFE\b|FATURA\b|BOLETO\b)/.test(r)) return 'nota'
    if (/^ATESTE\b/.test(r)) return 'ateste'
    if (/^FOLHA DE ENCAMINHAMENTO\b/.test(r)) return 'folha'
    if (/^SICAF\b/.test(r)) return 'sicaf'
    // v0.38.0 (usuário, 27/11/2026): "Consulta Consolidada TCU <empresa>" não é a Consulta do Simples Nacional.
    if (/^CONSULTA\s+CONSOLIDADA\b/.test(r)) return 'tcu'
    // v0.65.0 (E4): "Comprovante Simples Nacional - <empresa>" é a Consulta.
    if (/^(CONSULTA\b|COMPROVANTE\s+SIMPLES\s+NACIONAL\b)/.test(r)) return 'consulta'
    if (/^ANEXO\b/.test(r)) return 'anexo'
    return null
  }
  // Número SEI no fim do rótulo: "(3375105)" ou " 3375107".
  function numeroSei (rotulo) {
    const achado = /\(?(\d{6,})\)?\s*$/.exec(String(rotulo || '').trim())
    return achado ? achado[1] : null
  }
  // "Nota fiscal nº 063 CHC SOLUÇOES… (3375105)" → { numero: '63', fornecedor: 'CHC SOLUÇOES…' }
  function lerRotuloDaNota (rotulo) {
    const semSei = ajudas.semNumeroSei(rotulo).trim()
    // v0.55.5 (usuário, 15/12/2026): "Boleto nº 109/69057787-1 - Dez/2026": o número é o do boleto inteiro e o nome não traz empresa.
    const doBoleto = /^\s*boleto/i.test(semSei) ? nossoNumeroDoBoleto(semSei) : ''
    if (doBoleto) return { numero: doBoleto, fornecedor: '' }
    const achado = /^\S+(?:\s+fiscal)?(?:\s+eletr[oô]nica)?(?:\s+de\s+servi[cç]os?)?\s*(?:n\.?\s*[º°o]?\.?:?|n[uú]mero:?)?\s*([\d.]+)\s*(.*)$/i.exec(semSei)
    if (!achado) return { numero: null, fornecedor: '' }
    const numero = ajudas.semZeros(achado[1]) || null
    return { numero, fornecedor: achado[2].replace(/^[-–\s]+/, '').trim() }
  }

  // O nome da empresa no rótulo da nota; com número não é empresa ("Outubro/2026").
  function empresaNoNome (rotulo) {
    const { fornecedor } = lerRotuloDaNota(rotulo)
    return /\d/.test(fornecedor) ? '' : fornecedor
  }

  // v0.40.0 (spec instrumento-cobranca, etapa 2).
  // Número do Instrumento de Cobrança da nota, pelo nome na árvore do SEI. NFS-e de Palmas: "Nota fiscal nº
  // 2026-1238 Outubro/2026" e "Anexo … NF nº 2026 1238" = ano + número; no site vai só o 1238.
  function numeroDoIc (rotulo) {
    const semSei = ajudas.semNumeroSei(rotulo)
    const depois = /(?:\bn[º°o]?\.?|n[uú]mero)\s*[:.]?\s*(\d[\d.\-\/ ]*)/i.exec(semSei) || /(\d[\d.\-\/ ]*)/.exec(semSei)
    if (!depois) return ''
    // v0.55.5: "Boleto nº 109/69057787-1 - Dez/2026" = o número do boleto inteiro; sem ele ("Boleto CIEE dez. 2026"),
    // "2026" é o ano e não vale: o número vem do PDF.
    if (/^\s*boleto/i.test(semSei)) {
      const doBoleto = nossoNumeroDoBoleto(semSei)
      if (doBoleto || !/\bn[º°o]?\.?\s*\d|n[uú]mero/i.test(semSei)) return doBoleto
    }
    // v0.47.1 (fatura 2094, 03/12/2026): "Fatura nº 2094 - 01-30/10/2026" virava 1. Ano só se for crível (2015–2039)
    // e se o número seguinte não começar uma data ("01-30/10").
    const anoENumero = /^(20(?:1[5-9]|[23]\d))[\s\-/]+(\d{1,9})\b(?![\-/]\d)/.exec(depois[1])
    if (anoENumero) return semZerosIc(anoENumero[2])
    return semZerosIc((/^[\d.]+/.exec(depois[1]) || [''])[0])
  }
  // Pendentes (decisão D10): tudo o que vem depois da última Folha de Encaminhamento (ou tudo, sem folha).
  function trechoPendente (documentos) {
    const lista = documentos || []
    return lista.slice(ultimaFolha(lista) + 1)
  }
  // v0.57.2: posição da última Folha de Encaminhamento da lista; -1 sem folha (antes, o mesmo laço em 3 arquivos).
  function ultimaFolha (documentos) {
    let ultima = -1
    ;(documentos || []).forEach((doc, posicao) => { if (ehFolha(doc)) ultima = posicao })
    return ultima
  }
  // v0.63.0 (spec enviar-financeiro): o "último bloco" termina na última Folha e começa depois da Folha de antes dela
  // que não está encostada na última (duas seguidas contam como uma), ou no primeiro documento. null sem Folha.
  // inicio 0 = não há outra Folha nos documentos dados.
  function ultimoBloco (documentos) {
    const lista = documentos || []
    const fim = ultimaFolha(lista)
    if (fim < 0) return null
    let inicio = fim
    while (inicio > 0 && ehFolha(lista[inicio - 1])) inicio--
    while (inicio > 0 && !ehFolha(lista[inicio - 1])) inicio--
    return { inicio, fim }
  }
  // v0.41.0 (correção, usuário 02/12/2026: processo 23236.001586/2022-85 com a Consulta depois da nota e do ateste
  // não achava): Consultas do Simples com PDF para conferir a nota, na ordem de tentar. Primeiro as de depois da
  // nota (achada pelo id ou pelo número SEI; a que veio só do ateste não tem id na árvore), da mais perto para a
  // mais longe; depois as outras da árvore, da mais nova para a mais antiga. Quem usa confirma pelo CNPJ.
  function consultasDaNota (documentos, nota) {
    const lista = documentos || []
    const ehConsulta = doc => tipoNaArvore(doc.rotulo) === 'consulta' && doc.temArquivo
    let posicao = nota ? lista.findIndex(doc => doc.id === nota.id) : -1
    if (posicao < 0 && nota && nota.sei) posicao = lista.findIndex(doc => numeroSei(doc.rotulo) === String(nota.sei))
    const depois = posicao >= 0 ? lista.slice(posicao + 1).filter(ehConsulta) : []
    const outras = lista.filter(doc => ehConsulta(doc) && !depois.includes(doc)).reverse()
    return { depois, outras }
  }

  // Item do ateste que cita a nota: pelo número SEI (quando o ateste traz) ou pelo número da nota; empate: pelo nome.
  // v0.59.0: serve também às notas sem Ordem Bancária (comum/ordens-pendentes.js). null se nenhum cita.
  function itemDoAteste (itens, { sei, numeros, fornecedor }) {
    let candidatos = (itens || []).filter(item => item.seis.includes(sei))
    if (!candidatos.length) candidatos = (itens || []).filter(item => item.notas.some(outro => numeros.some(numero => mesmoNumero(outro, numero))))
    return candidatos.find(item => nomesParecidos(item.empresa, fornecedor)) || candidatos[0] || null
  }

  // ---------- Situação do processo (etapa 1) ----------
  // documentos: lerArvore().documentos; atestes: { idDoDocumento: lerAteste() }; cnpjsDosSicafs:
  // { idDoDocumento: [CNPJs achados no PDF] }. Devolve as notas pendentes e os fornecedores.
  // v0.17.6 (pedido de 13/11/2026, um botão só): a nota também fica pendente sem a Consulta do Simples
  // Nacional (Consulta com arquivo cujo PDF tem o CNPJ; o Simples vale para a empresa toda, então conta a
  // raiz, os 8 primeiros números).
  // v0.18.2: cnpjsDasNotas { idDaNota: [CNPJs lidos no PDF da nota] }: a busca usa o CNPJ da nota (pode ser
  // outro que o do ateste); um Sicaf com qualquer um dos dois (ateste ou emitente da nota) vale.
  // v0.40.0 (etapa 2 do Instrumento de Cobrança, D42): comIc = a nota sem o PDF do Instrumento de Cobrança no Anexo
  // também fica pendente (só com a função ligada nas configurações).
  function situacaoDoProcesso (documentos, { atestes = {}, cnpjsDosSicafs = {}, cnpjsDasConsultas = {}, cnpjsDasNotas = {}, comIc = false } = {}) {
    const trecho = trechoPendente(documentos)
    const itensDeAteste = trecho.filter(doc => tipoNaArvore(doc.rotulo) === 'ateste').flatMap(doc => (atestes[doc.id] || []).map(item => ({ ...item, idAteste: doc.id, material: atesteDeMaterial(doc.rotulo) })))
    const sicafsComArquivo = trecho.filter(doc => tipoNaArvore(doc.rotulo) === 'sicaf' && doc.temArquivo)
    const consultasComArquivo = trecho.filter(doc => tipoNaArvore(doc.rotulo) === 'consulta' && doc.temArquivo)
    const anexosComArquivo = trecho.filter(doc => tipoNaArvore(doc.rotulo) === 'anexo' && doc.temArquivo)
    const anexosSemPdf = trecho.filter(doc => tipoNaArvore(doc.rotulo) === 'anexo' && vazioComNome(doc))
    const notas = trecho.filter(doc => tipoNaArvore(doc.rotulo) === 'nota' && doc.temArquivo).map(doc => {
      const { numero, fornecedor } = lerRotuloDaNota(doc.rotulo)
      const sei = numeroSei(doc.rotulo)
      const ateste = itemDoAteste(itensDeAteste, { sei, numeros: [numero, numeroDoIc(doc.rotulo)], fornecedor })
      // v0.40.0 (etapa 2 do Instrumento de Cobrança): número com o ano ("2026-1238" e "2026 1238" = 1238).
      const numeroIc = numeroDoIc(doc.rotulo)
      const doNumero = anexo => {
        const doAnexo = numeroDoAnexo(anexo)
        return doAnexo && numeroIc ? doAnexo === numeroIc : false
      }
      const anexoFeito = anexosComArquivo.some(doNumero)
      // D42: Anexo com o nome desta nota e sem o PDF (muitos processos têm): recebe o PDF do Instrumento.
      // v0.43.2: sem Anexo com o número, o Anexo vazio sem número do trecho (anexoSemNumero).
      const anexoSemPdf = anexoFeito ? null : anexosSemPdf.find(doNumero) || anexoSemNumero(trecho, doc)
      // v0.41.2 (fatura 5971, 03/12/2026): nome na árvore sem número nem empresa (ex.: "Fatura"): vale o do ateste,
      // quando ele traz uma nota só; antes aparecia "Nota ? – fornecedor".
      const doAteste = ateste && ateste.notas.length === 1 ? semZerosIc(ateste.notas[0]) : ''
      return { id: doc.id, rotulo: doc.rotulo, link: doc.link, pasta: doc.pasta || '', sei, numero: numero || doAteste || numeroIc || null, numeroIc: numeroIc || doAteste, fornecedor: fornecedor || (ateste && ateste.empresa) || '', ateste, cnpj: ateste ? ateste.cnpj : null, anexoFeito, anexoSemPdf }
    })
    const cnpjsComSicaf = new Set(sicafsComArquivo.flatMap(doc => cnpjsDosSicafs[doc.id] || []))
    const raizesComConsulta = new Set(consultasComArquivo.flatMap(doc => (cnpjsDasConsultas[doc.id] || []).map(raizDoCnpj)))
    for (const nota of notas) {
      const cnpjs = [nota.cnpj, (cnpjsDasNotas[nota.id] || [])[0]].filter(Boolean)
      nota.cnpjNota = (cnpjsDasNotas[nota.id] || [])[0] || null
      nota.temSicaf = cnpjs.some(cnpj => cnpjsComSicaf.has(cnpj))
      nota.temConsulta = cnpjs.some(cnpj => raizesComConsulta.has(raizDoCnpj(cnpj)))
    }
    return {
      notas,
      pendentes: notas.filter(nota => !nota.temSicaf || !nota.temConsulta || (comIc && !nota.anexoFeito)),
      atestes: trecho.filter(doc => tipoNaArvore(doc.rotulo) === 'ateste'),
      sicafs: sicafsComArquivo,
      consultas: consultasComArquivo
    }
  }
  const raizDoCnpj = cnpj => soDigitos(cnpj).slice(0, 8)

  // D10: Anexos com o número da nota em toda a árvore (antes ou depois das Folhas). Com o PDF = o Instrumento
  // já está no processo (anexoFeito); sem PDF e com nome = recebe o PDF (anexoSemPdf, D11 pede confirmação).
  // v0.40.0 (revisão): com o nome da empresa nos dois lados, o Anexo também precisa ter o nome parecido (dois
  // fornecedores podem ter a mesma nota número 70). Sem nome no Anexo ou na nota = só pelo número, como antes.
  // v0.41.1 (correção, usuário 02/12/2026, processo 23236.001586/2022-85): o Anexo pode trazer o serviço, não a
  // empresa ("Anexo Instrumento de Cobrança NF nº 9584 Manutenção"). Só fica de fora quando o nome do Anexo
  // parece outra empresa: está todo em maiúsculas (como os nomes de empresa) ou lembra uma empresa da árvore
  // (Sicaf, Consulta ou nota de outro fornecedor). Serviço em letras comuns ("Apoio Adm") vale pelo número.
  // Número da nota no nome do Anexo ("Anexo Instrumento de Cobrança NF nº 63 …" → "63"); v0.43.2: uma regra só.
  const rotuloDoAnexo = doc => String(doc.rotulo || '').replace(/^.*?\b(NF|Fatura|Boleto)\b/i, 'NF')
  const numeroDoAnexo = doc => numeroDoIc(rotuloDoAnexo(doc))
  // v0.55.2 (Folha de Encaminhamento): nota cancelada = há na árvore um documento "Cancelamento" com o número dela
  // ("Anexo Cancelamento NF nº 7938417"). Devolve esse documento ou null. Só avisa: quem decide é a pessoa.
  const cancelamentoDaNota = (documentos, nota) => {
    const numero = nota && (nota.numeroIc || nota.numero)
    if (!numero) return null
    return (documentos || []).find(doc => /cancelamento/i.test(normalizar(doc.rotulo)) && mesmoNumero(numeroDoAnexo(doc), numero)) || null
  }
  // Documento externo sem PDF e com nome (o sem nome, "Anexo (3385629)", é de aproveitarEmBranco); v0.43.2: uma regra só.
  const vazioComNome = doc => !doc.temArquivo && !doc.feitoNoSei && !SEM_NOME.test(String(doc.rotulo || '').trim())
  // v0.43.2 (usuário, 04/12/2026, processo 23236.021489/2026-32): Anexo do Instrumento de Cobrança criado vazio e sem o
  // número da nota ("Anexo Instrumento de Cobrança NF nº ?"). Vale para as notas do mesmo trecho (entre a Folha de
  // Encaminhamento de antes e a próxima) que não têm Anexo com o número delas, na ordem da árvore: cada nota fica com o
  // primeiro desses Anexos que vem depois dela e ainda está livre. A janela mostra o número SEI dele e a pessoa confere.
  const ehAnexoIcSemNumero = doc => tipoNaArvore(doc.rotulo) === 'anexo' && vazioComNome(doc) && /INSTRUMENTO DE COBRANCA|\bNF\b|\bFATURA\b/.test(normalizar(doc.rotulo)) && !numeroDoAnexo(doc)
  function anexoSemNumero (documentos, docDaNota) {
    const lista = documentos || []
    const posicao = docDaNota ? lista.findIndex(doc => doc.id === docDaNota.id) : -1
    if (posicao < 0) return null
    let inicio = posicao
    while (inicio > 0 && !ehFolha(lista[inicio - 1])) inicio--
    let fim = posicao + 1
    while (fim < lista.length && !ehFolha(lista[fim])) fim++
    const comAnexoNumerado = numero => numero && lista.some(doc => tipoNaArvore(doc.rotulo) === 'anexo' && numeroDoAnexo(doc) === numero)
    const esperando = []
    for (let i = inicio; i < fim; i++) {
      const doc = lista[i]
      if (tipoNaArvore(doc.rotulo) === 'nota' && !comAnexoNumerado(numeroDoIc(doc.rotulo))) esperando.push(doc)
      else if (ehAnexoIcSemNumero(doc) && esperando.length) {
        const nota = esperando.shift()
        // semNumero: ao receber o PDF, o Anexo ganha o nome com o número da nota (documentosParaIncluir).
        if (nota.id === docDaNota.id) return { ...doc, semNumero: true }
      }
    }
    return null
  }
  // v0.18.6 (R5, R6): Sicaf e Consulta sem PDF e com nome (criados pela regra acima) em toda a árvore. A
  // empresa vem do CNPJ do vizinho com PDF (Consulta logo depois do Sicaf; Sicaf logo antes da Consulta);
  // o nome é só o reserva (ver doFornecedor). Devolve { tipo, doc, vizinho, nome, antesDaFolha, outraUnidade }.
  const SEM_NOME = /^(Sicaf|Consulta|Anexo)\s*\(?\d+\)?$/i

  const api = { raizDoCnpj, tipoNaArvore, ehFolha, processoDeContrato, numeroSei, ultimaFolha, ultimoBloco, lerRotuloDaNota, empresaNoNome, numeroDoIc, trechoPendente, consultasDaNota, situacaoDoProcesso, itemDoAteste, SEM_NOME, atesteDeMaterial, rotuloDoAnexo, numeroDoAnexo, cancelamentoDaNota, vazioComNome, anexoSemNumero }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { regrasSicafArvore: api })
})(globalThis)
