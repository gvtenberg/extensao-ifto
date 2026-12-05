// v0.10.0: SICAF automático (spec sicaf-automatico): regras sem depender da página (testáveis no computador).
(function (raiz) {
  // v0.17.0: nomeNaArvore passou para comum/sei.js (vale para todo documento externo do SEI).
  const { ligadaNaUnidade, nomeNaArvore } = typeof module !== 'undefined' && module.exports ? require('./sei.js') : raiz.ExtensaoIFTO.sei
  const UNIDADE_CGOC = 'CGOC/GAC/DAP/PAL/REI/IFTO'

  // "automatica": notas sem SICAF só na CGOC; "sempre": botão "Incluir SICAF" em qualquer unidade; "desligada".
  function funcaoLigada (opcao, unidade) {
    return ligadaNaUnidade(opcao, unidade, UNIDADE_CGOC)
  }
  function ehCgoc (unidade) {
    return String(unidade || '').trim().toUpperCase() === UNIDADE_CGOC
  }

  // v0.40.0 (spec documentos-do-cnpj, D2–D5): documentos oferecidos ao selecionar um CNPJ no SEI, escolhidos nas
  // configurações em qualquer unidade. Gravado como texto ("sicaf,simples"; "nenhum" = nada; "" = ainda não
  // escolhido). Ainda não escolhido (quem atualizou, D4): os mesmos documentos de antes (CGOC com "Automática":
  // SICAF, Simples e Instrumento de Cobrança se a função estiver ligada; "Sempre ligada": só o SICAF).
  // Instrumento de Cobrança só com a função dele ligada (D5).
  const DOCUMENTOS_CNPJ = ['sicaf', 'simples', 'tcu', 'ic']
  function documentosDoCnpj (opcoes, unidade) {
    const gravado = String((opcoes && opcoes.documentosCnpj) || '').trim()
    let lista
    if (gravado) lista = gravado.split(',').map(item => item.trim())
    else if (opcoes && opcoes.incluirSicaf === 'automatica' && ehCgoc(unidade)) lista = ['sicaf', 'simples', 'ic']
    else if (opcoes && opcoes.incluirSicaf === 'sempre') lista = ['sicaf']
    else lista = []
    return DOCUMENTOS_CNPJ.filter(item => lista.includes(item) && (item !== 'ic' || Boolean(opcoes.instrumentoCobranca)))
  }
  function documentosEmTexto (lista) {
    const escolhidos = DOCUMENTOS_CNPJ.filter(item => (lista || []).includes(item))
    return escolhidos.length ? escolhidos.join(',') : 'nenhum'
  }
  const NOMES_DOCUMENTOS_CNPJ = { sicaf: 'SICAF', simples: 'Simples Nacional', tcu: 'Consulta TCU', ic: 'Instrumento de Cobrança' }
  // D1: um documento só = o botão vai direto ("Incluir SICAF"); mais de um = "Incluir documentos" (janela).
  function textoDoBotaoCnpj (lista) {
    if (!lista || !lista.length) return ''
    return lista.length === 1 ? 'Incluir ' + NOMES_DOCUMENTOS_CNPJ[lista[0]] : 'Incluir documentos'
  }

  // ---------- CNPJ ----------
  const RAIZ_IFTO = '10742006'
  const CNPJ_CAMPUS_PALMAS = '10742006000350'
  const soDigitos = texto => String(texto == null ? '' : texto).replace(/\D/g, '')

  // Dígitos verificadores (módulo 11). Sequências iguais (00000000000000…) não valem.
  function cnpjValido (cnpj) {
    const n = soDigitos(cnpj)
    if (n.length !== 14 || /^(\d)\1{13}$/.test(n)) return false
    const digito = tamanho => {
      let soma = 0
      let peso = tamanho - 7
      for (let i = 0; i < tamanho; i++) {
        soma += Number(n[i]) * peso--
        if (peso < 2) peso = 9
      }
      const resto = soma % 11
      return resto < 2 ? 0 : 11 - resto
    }
    return digito(12) === Number(n[12]) && digito(13) === Number(n[13])
  }
  function formatarCnpj (cnpj) {
    const n = soDigitos(cnpj)
    if (n.length !== 14) return String(cnpj || '')
    return `${n.slice(0, 2)}.${n.slice(2, 5)}.${n.slice(5, 8)}/${n.slice(8, 12)}-${n.slice(12)}`
  }
  // v0.37.0 (T271): máscara enquanto a pessoa digita: "0778373400" → "07.783.734/00". Fica fácil comparar os
  // grupos de números com os da nota. Texto que não é só número e sinais (ex.: "CNPJ: …" colado) fica como está.
  function mascaraCnpj (texto) {
    const bruto = String(texto || '')
    if (!/^[\d\s./-]*$/.test(bruto)) return bruto
    const n = soDigitos(bruto).slice(0, 14)
    return [[0, 2, ''], [2, 5, '.'], [5, 8, '.'], [8, 12, '/'], [12, 14, '-']]
      .filter(([inicio]) => n.length > inicio).map(([inicio, fim, sinal]) => sinal + n.slice(inicio, fim)).join('')
  }
  const ehDoIfto = cnpj => soDigitos(cnpj).startsWith(RAIZ_IFTO)
  // v0.17.0 (consulta-simples D7): CNPJ da matriz de uma filial: 8 primeiros números + 0001 + dígitos refeitos.
  function cnpjMatriz (cnpj) {
    const n = soDigitos(cnpj)
    if (n.length !== 14) return null
    const base = n.slice(0, 8) + '0001'
    const digito = parcial => {
      let soma = 0
      let peso = parcial.length - 7
      for (const c of parcial) {
        soma += Number(c) * peso--
        if (peso < 2) peso = 9
      }
      const resto = soma % 11
      return String(resto < 2 ? 0 : 11 - resto)
    }
    const com12 = base + digito(base)
    return com12 + digito(com12)
  }

  // CNPJs formatados (00.000.000/0000-00) e válidos, na ordem do texto, sem repetir.
  // v0.41.2 (nota 5971, 03/12/2026): semPontos = aceita também os 14 algarismos juntos ("18843645000151"),
  // como algumas faturas trazem; só para notas, porque nos outros documentos um número solto pode não ser CNPJ.
  function acharCnpjs (texto, { semPontos = false } = {}) {
    const achados = []
    const padrao = semPontos
      ? /(?<![\d./-])(?:(\d{2})\s?\.\s?(\d{3})\s?\.\s?(\d{3})\s?\/\s?(\d{4})\s?-\s?(\d{2})|(\d{14}))(?![\d])/g
      : /(?<![\d./-])(\d{2})\s?\.\s?(\d{3})\s?\.\s?(\d{3})\s?\/\s?(\d{4})\s?-\s?(\d{2})(?![\d])/g
    let achado
    while ((achado = padrao.exec(String(texto || '')))) {
      const n = achado.slice(1).filter(Boolean).join('')
      if (cnpjValido(n) && !achados.includes(n)) achados.push(n)
    }
    return achados
  }

  // v0.11.0: CNPJ selecionado ou colado: só o CNPJ (com ou sem pontos), talvez com "CNPJ:" antes.
  // Devolve { cnpj, valido } ou null quando o texto não tem a forma de um CNPJ.
  function cnpjDaSelecao (texto) {
    const limpo = String(texto || '').replace(/^\s*CNPJ\s*(\/\s*CPF)?\s*:?\s*/i, '').replace(/\s+/g, '').replace(/[.,;:)]+$/, '').replace(/^\(/, '')
    if (!/^\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}$/.test(limpo)) return null
    const cnpj = soDigitos(limpo)
    return { cnpj, valido: cnpjValido(cnpj) }
  }

  // ---------- Textos ----------
  // Sem acento, maiúsculas, um espaço só.
  function normalizar (texto) {
    return String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim()
  }
  // "063" = "63" = "0.063"; "3.626" = "3626".
  function mesmoNumero (a, b) {
    const limpo = valor => soDigitos(valor).replace(/^0+(?=\d)/, '')
    return limpo(a) !== '' && limpo(a) === limpo(b)
  }

  // Texto de uma página HTML do SEI (documento feito no SEI), com uma linha por parágrafo.
  const ENTIDADES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", ordm: 'º', ordf: 'ª', deg: '°', ndash: '–', mdash: '—', sect: '§' }
  const MARCAS = { acute: '́', grave: '̀', circ: '̂', tilde: '̃', uml: '̈', cedil: '̧' }
  function textoDoHtml (html) {
    return String(html || '')
      .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<br\s*\/?>|<\/(p|div|tr|td|th|li|h\d)>/gi, '\n')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
      .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
      .replace(/&([a-zA-Z])(acute|grave|circ|tilde|uml|cedil);/g, (_, letra, marca) => (letra + MARCAS[marca]).normalize('NFC'))
      .replace(/&([a-z]+);/gi, (inteiro, nome) => ENTIDADES[nome.toLowerCase()] !== undefined ? ENTIDADES[nome.toLowerCase()] : inteiro)
      .replace(/​/g, '')
      .split('\n').map(linha => linha.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n')
  }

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
  function tipoNaArvore (rotulo) {
    const r = normalizar(rotulo)
    if (/^(NOTA FISCAL|NF-?E?\b|NFS-?E\b|DANFE\b|FATURA\b)/.test(r)) return 'nota'
    if (/^ATESTE\b/.test(r)) return 'ateste'
    if (/^FOLHA DE ENCAMINHAMENTO\b/.test(r)) return 'folha'
    if (/^SICAF\b/.test(r)) return 'sicaf'
    // v0.38.0 (usuário, 27/11/2026): "Consulta Consolidada TCU <empresa>" não é a Consulta do Simples Nacional.
    if (/^CONSULTA\s+CONSOLIDADA\b/.test(r)) return 'tcu'
    if (/^CONSULTA\b/.test(r)) return 'consulta'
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
    const semSei = String(rotulo || '').replace(/\s*\(?\d{6,}\)?\s*$/, '').trim()
    const achado = /^\S+(?:\s+fiscal)?(?:\s+eletr[oô]nica)?(?:\s+de\s+servi[cç]os?)?\s*(?:n\.?\s*[º°o]?\.?:?|n[uú]mero:?)?\s*([\d.]+)\s*(.*)$/i.exec(semSei)
    if (!achado) return { numero: null, fornecedor: '' }
    const numero = soDigitos(achado[1]).replace(/^0+(?=\d)/, '') || null
    return { numero, fornecedor: achado[2].replace(/^[-–\s]+/, '').trim() }
  }

  const semZerosIc = texto => soDigitos(texto).replace(/^0+(?=\d)/, '')
  // v0.40.0 (spec instrumento-cobranca, etapa 2).
  // Número do Instrumento de Cobrança da nota, pelo nome na árvore do SEI. NFS-e de Palmas: "Nota fiscal nº
  // 2026-1238 Outubro/2026" e "Anexo … NF nº 2026 1238" = ano + número; no site vai só o 1238.
  function numeroDoIc (rotulo) {
    const semSei = String(rotulo || '').replace(/\s*\(?\d{6,}\)?\s*$/, '')
    const depois = /(?:\bn[º°o]?\.?|n[uú]mero)\s*[:.]?\s*(\d[\d.\-\/ ]*)/i.exec(semSei) || /(\d[\d.\-\/ ]*)/.exec(semSei)
    if (!depois) return ''
    // v0.47.1 (fatura 2094, 03/12/2026): "Fatura nº 2094 - 01-30/10/2026" virava 1. Ano só se for crível (2015–2039)
    // e se o número seguinte não começar uma data ("01-30/10").
    const anoENumero = /^(20(?:1[5-9]|[23]\d))[\s\-/]+(\d{1,9})\b(?![\-/]\d)/.exec(depois[1])
    if (anoENumero) return semZerosIc(anoENumero[2])
    return semZerosIc((/^[\d.]+/.exec(depois[1]) || [''])[0])
  }
  // Pendentes (decisão D10): tudo o que vem depois da última Folha de Encaminhamento (ou tudo, sem folha).
  function trechoPendente (documentos) {
    const lista = documentos || []
    let ultima = -1
    lista.forEach((doc, posicao) => { if (tipoNaArvore(doc.rotulo) === 'folha') ultima = posicao })
    return lista.slice(ultima + 1)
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

  // ---------- Ateste ----------
  // Linhas "Empresa:", "CNPJ:", "Número da nota fiscal: 3.626 ( 3384844 )", "Nota de Empenho:" /
  // "Número do empenho:", "Valor da nota fiscal: R$ 914,60 (…)". Um ateste pode ter várias empresas
  // (um bloco por "Empresa:") e várias notas da mesma empresa.
  function lerAteste (texto) {
    const linhas = String(texto || '').split('\n')
    const itens = []
    let atual = null
    const valorDepois = linha => linha.slice(linha.indexOf(':') + 1).trim()
    for (const linha of linhas) {
      const n = normalizar(linha)
      if (/^(EMPRESA|FORNECEDOR|CONTRATADA|RAZAO SOCIAL)\s*:/.test(n)) {
        atual = { empresa: valorDepois(linha), cnpj: null, notas: [], comAno: [], seis: [], empenhos: [], valores: [], empenhoDasNotas: [], semEmpenho: 0 }
        itens.push(atual)
        continue
      }
      if (!atual) continue
      if (/^CNPJ\b/.test(n) && !atual.cnpj) {
        atual.cnpj = acharCnpjs(linha)[0] || (soDigitos(valorDepois(linha)).length === 14 ? soDigitos(valorDepois(linha)) : null)
      } else if (/^(N[UO]MERO|NO?\.?)\s*(D[AO]S?\s*)?(NOTAS?|NF|FATURAS?)/.test(n)) {
        const resto = valorDepois(linha)
        for (const sei of resto.matchAll(/\(\s*(\d{6,})\s*\)/g)) atual.seis.push(sei[1])
        let semSei = resto.replace(/\(\s*\d+\s*\)/g, ' ')
        // v0.41.1 (correção, 02/12/2026, processo 23236.021969/2024-31): NFS-e com o ano ("2026-1800") é uma nota
        // só, a 1800 (antes virava duas: 2026 e 1800). O número não aparece no PDF: comAno pula a conferência.
        semSei = semSei.replace(/\b(20\d{2})\s*[-\/]\s*(\d+)\b/g, (tudo, ano, numero) => {
          const limpo = semZerosIc(numero)
          atual.notas.push(limpo)
          atual.comAno.push(limpo)
          return ' '
        })
        for (const numero of semSei.matchAll(/\d[\d.]*/g)) atual.notas.push(soDigitos(numero[0]).replace(/^0+(?=\d)/, ''))
      } else if (/EMPENHO/.test(n)) {
        const daLinha = [...n.matchAll(/\b(\d{4})\s*NE\s*0*(\d+)\b/g)].map(empenho => `${empenho[1]}NE${empenho[2]}`)
        atual.empenhos.push(...daLinha)
        // v0.43.0 (usuário, 03/12/2026, ateste 3388446: nota 2195 = 2026NE167, nota 2190 = 2026NE171): o empenho escrito
        // depois de uma nota é o dela (todas as notas ainda sem empenho recebem o primeiro desta linha).
        if (daLinha.length) for (; atual.semEmpenho < atual.notas.length; atual.semEmpenho++) atual.empenhoDasNotas[atual.semEmpenho] = daLinha[0]
      } else if (/^VALOR/.test(n)) {
        // v0.43.0 (correção, 04/12/2026, processo 23236.021491/2026-10): "4391,80" sem ponto de milhar virava "391,80".
        for (const valor of linha.matchAll(/(?<![\d.,])(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}(?!\d)/g)) atual.valores.push(valor[0])
      }
    }
    // v0.41.0: dia em que o ateste foi assinado no SEI (Dt. Recebimento e Dt. Liquidação do Instrumento de Cobrança).
    const data = dataDoAteste(texto)
    return itens.filter(item => item.empresa || item.cnpj).map(({ comAno, semEmpenho, empenhoDasNotas, ...item }) => ({ ...item, ...(comAno.length ? { comAno } : {}), ...(empenhoDasNotas.length ? { empenhoDasNotas } : {}), data }))
  }
  // v0.43.0: o empenho de uma nota do ateste (pelo número SEI ou pelo número da nota); sem ligação, o primeiro.
  function empenhoDaNota (ateste, nota = {}) {
    if (!ateste) return ''
    let posicao = nota.sei && (ateste.seis || []).length === (ateste.notas || []).length ? ateste.seis.indexOf(String(nota.sei)) : -1
    const numero = soDigitos(nota.numero || '').replace(/^0+(?=\d)/, '')
    if (posicao < 0 && numero) posicao = (ateste.notas || []).indexOf(numero)
    return (posicao >= 0 && (ateste.empenhoDasNotas || [])[posicao]) || (ateste.empenhos || [])[0] || ''
  }
  // v0.43.0 (usuário, 04/12/2026: um ateste anterior trazia o empenho digitado errado): empenho da nota de material,
  // de onde veio e se a nota fiscal confirma o do ateste. doAteste: '2026NE104'; daNota: empenhos lidos na nota fiscal.
  function conferirEmpenho (doAteste, daNota = []) {
    const curto = empenho => String(empenho || '').toUpperCase().replace(/\s/g, '').replace(/NE0*(?=\d)/, 'NE')
    const naNota = [...new Set((daNota || []).map(curto).filter(Boolean))]
    if (!doAteste) return { empenho: naNota[0] || '', origem: naNota.length ? 'nota' : '', conferido: false, naNota }
    const empenho = curto(doAteste)
    return { empenho, origem: 'ateste', conferido: naNota.includes(empenho), outro: naNota.length > 0 && !naNota.includes(empenho), naNota }
  }
  // v0.43.0 (usuário, 04/12/2026, ateste 3388446 com 2 notas): o valor de uma nota do ateste, como o empenho; com mais
  // de um valor e sem ligação com a nota, '' (antes a nota sem texto ficava sem valor no Instrumento de Cobrança).
  function valorDaNota (ateste, nota = {}) {
    const valores = (ateste && ateste.valores) || []
    if (valores.length === 1) return valores[0]
    if (valores.length !== ((ateste && ateste.notas) || []).length) return ''
    let posicao = nota.sei && (ateste.seis || []).length === ateste.notas.length ? ateste.seis.indexOf(String(nota.sei)) : -1
    const numero = soDigitos(nota.numero || '').replace(/^0+(?=\d)/, '')
    if (posicao < 0 && numero) posicao = ateste.notas.indexOf(numero)
    return posicao >= 0 ? valores[posicao] : ''
  }
  function dataDoAteste (texto) {
    const achado = /assinado eletronicamente[\s\S]{0,300}?\bem\s+(\d{2}\/\d{2}\/\d{4})/i.exec(String(texto || ''))
    return achado ? achado[1] : ''
  }

  // Nomes parecidos: palavras principais na mesma ordem, abreviações aceitas ("SERV." = "SERVIÇOS").
  const PALAVRAS_FRACAS = new Set(['LTDA', 'ME', 'EPP', 'EIRELI', 'SA', 'S', 'A', 'DE', 'DA', 'DO', 'DAS', 'DOS', 'E', 'EM', 'MEI', 'CIA'])
  function palavras (nome) {
    return normalizar(nome).replace(/[^A-Z0-9 ]/g, ' ').split(' ').filter(p => p && !PALAVRAS_FRACAS.has(p))
  }
  function nomesParecidos (a, b) {
    return parecidosPalavraAPalavra(a, b) || comIniciais(a, b) || comIniciais(b, a)
  }
  // v0.43.0 (usuário, 04/12/2026, processo 23236.021489/2026-32): o ateste escreveu "ASSOCIAO" e o Sicaf "ASSOCIACAO".
  // Palavras iguais no começo (uma começa com a outra) ou, com erro de digitação, as 6 primeiras letras iguais.
  function palavraParecida (a, b) {
    if (a.startsWith(b) || b.startsWith(a)) return true
    // v0.43.0 (revisão): só com letras esquecidas na digitação ("COMERCIAL" e "COMERCIO" são empresas diferentes).
    return a.length >= 6 && b.length >= 6 && a.slice(0, 6) === b.slice(0, 6) && umaLetraDeDiferenca(a, b)
  }
  // A palavra mais curta tem de ser a mais longa com até 2 letras esquecidas ("ASSOCIAO" em "ASSOCIACAO"); letra trocada não vale.
  function umaLetraDeDiferenca (a, b) {
    const [curta, longa] = a.length <= b.length ? [a, b] : [b, a]
    if (longa.length - curta.length > 2) return false
    let i = 0
    for (const letra of longa) if (letra === curta[i]) i++
    return i === curta.length
  }
  function parecidosPalavraAPalavra (a, b) {
    let curto = palavras(a)
    let longo = palavras(b)
    if (!curto.length || !longo.length) return false
    if (curto.length > longo.length) [curto, longo] = [longo, curto]
    if (!palavraParecida(longo[0], curto[0])) return false
    let posicao = 0
    let iguais = 0
    for (const palavra of curto) {
      const achou = longo.findIndex((outra, i) => i >= posicao && palavraParecida(outra, palavra))
      if (achou >= 0) { iguais++; posicao = achou + 1 }
    }
    return iguais / curto.length >= 0.6
  }
  // v0.43.0 (usuário, 03/12/2026, processo 23236.023830/2025-11): o Sicaf e a Consulta levam a razão social com
  // iniciais ("A A ROCHA LTDA") e a nota o nome inteiro ("ARNOU ARAUJO ROCHA"). Vale quando cada letra sozinha é a
  // inicial da palavra da vez no outro nome e cada palavra inteira também está nele, na mesma ordem.
  function comIniciais (comLetras, inteiro) {
    const pedacos = normalizar(comLetras).replace(/[^A-Z0-9 ]/g, ' ').split(' ').filter(p => p && (p.length === 1 || !PALAVRAS_FRACAS.has(p)))
    while (pedacos.length && pedacos[pedacos.length - 1] === 'S') pedacos.pop() // "S A" / "S.A." no fim
    const outras = normalizar(inteiro).replace(/[^A-Z0-9 ]/g, ' ').split(' ').filter(p => p.length > 1 && !PALAVRAS_FRACAS.has(p))
    if (!pedacos.some(p => p.length === 1) || !pedacos.some(p => p.length > 1)) return false
    let posicao = 0
    for (const pedaco of pedacos) {
      const achou = outras.findIndex((outra, i) => i >= posicao && (pedaco.length === 1 ? outra[0] === pedaco : outra.startsWith(pedaco) || pedaco.startsWith(outra)))
      if (achou < 0) return false
      posicao = achou + 1
    }
    return true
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
      // Ateste da nota: pelo número SEI (quando o ateste traz) ou pelo número da nota; empate: pelo nome.
      let candidatos = itensDeAteste.filter(item => item.seis.includes(sei))
      if (!candidatos.length) candidatos = itensDeAteste.filter(item => item.notas.some(outro => mesmoNumero(outro, numero) || mesmoNumero(outro, numeroDoIc(doc.rotulo))))
      const ateste = candidatos.find(item => nomesParecidos(item.empresa, fornecedor)) || candidatos[0] || null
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

  // ---------- Documentos do CNPJ selecionado (v0.40.0, spec documentos-do-cnpj) ----------
  // Documento da árvore onde o CNPJ foi selecionado, pelo endereço do quadro: id_documento (documento feito no
  // SEI, = id na árvore) ou id_anexo (PDF, no endereço de baixar). Nada achado = null.
  function documentoDoEndereco (documentos, endereco) {
    const ids = texto => {
      const achados = {}
      for (const achado of String(texto || '').matchAll(/[?&](id_documento|id_anexo)=(\d+)/g)) achados[achado[1]] = achado[2]
      return achados
    }
    const alvo = ids(endereco)
    if (alvo.id_documento) {
      const doc = (documentos || []).find(outro => String(outro.id) === alvo.id_documento)
      if (doc) return doc
    }
    if (alvo.id_anexo) return (documentos || []).find(doc => ids(doc.link).id_anexo === alvo.id_anexo) || null
    return null
  }
  // D10: Anexos com o número da nota em toda a árvore (antes ou depois das Folhas). Com o PDF = o Instrumento
  // já está no processo (anexoFeito); sem PDF e com nome = recebe o PDF (anexoSemPdf, D11 pede confirmação).
  // v0.40.0 (revisão): com o nome da empresa nos dois lados, o Anexo também precisa ter o nome parecido (dois
  // fornecedores podem ter a mesma nota número 70). Sem nome no Anexo ou na nota = só pelo número, como antes.
  // v0.41.1 (correção, usuário 02/12/2026, processo 23236.001586/2022-85): o Anexo pode trazer o serviço, não a
  // empresa ("Anexo Instrumento de Cobrança NF nº 9584 Manutenção"). Só fica de fora quando o nome do Anexo
  // parece outra empresa: está todo em maiúsculas (como os nomes de empresa) ou lembra uma empresa da árvore
  // (Sicaf, Consulta ou nota de outro fornecedor). Serviço em letras comuns ("Apoio Adm") vale pelo número.
  // Número da nota no nome do Anexo ("Anexo Instrumento de Cobrança NF nº 63 …" → "63"); v0.43.2: uma regra só.
  const rotuloDoAnexo = doc => String(doc.rotulo || '').replace(/^.*?\b(NF|Fatura)\b/i, 'NF')
  const numeroDoAnexo = doc => numeroDoIc(rotuloDoAnexo(doc))
  // Documento externo sem PDF e com nome (o sem nome, "Anexo (3385629)", é de aproveitarEmBranco); v0.43.2: uma regra só.
  const vazioComNome = doc => !doc.temArquivo && !doc.feitoNoSei && !SEM_NOME.test(String(doc.rotulo || '').trim())
  // v0.43.2: docDaNota = a nota na árvore (para o Anexo sem número, ver anexoSemNumero); sem ela, a única nota com o número.
  function anexosDaNota (documentos, numeroIc, fornecedor = '', docDaNota = null) {
    const semSei = rotulo => String(rotulo || '').replace(/\s*\(?\d{6,}\)?\s*$/, '').trim()
    const empresasDaArvore = (documentos || []).map(doc => {
      const tipo = tipoNaArvore(doc.rotulo)
      if (tipo === 'sicaf') return semSei(doc.rotulo).replace(/^sicaf\s*/i, '')
      if (tipo === 'consulta' || tipo === 'tcu') return semSei(doc.rotulo).replace(/^consulta\s+(consolidada\s+(tcu\s+)?|simples\s+nacional\s+)?/i, '')
      if (tipo === 'nota') { const nome = lerRotuloDaNota(doc.rotulo).fornecedor; return /\d/.test(nome) ? '' : nome }
      return ''
    }).filter(nome => nome && !(fornecedor && nomesParecidos(nome, fornecedor)))
    // v0.43.2 (usuário, 05/12/2026, processo 23236.021490/2026-67): o Anexo pode trazer o nome que está na própria nota
    // ("NF nº 4 AGRIC. FAMILIAR DO" e "Nota fiscal No. 4 AGRIC. FAMILIAR DO ENT.") e o ateste outro ("ASSOCIACAO DOS
    // PRODUTORES RURAIS"): o nome da nota também vale.
    const comONumero = numeroIc ? (documentos || []).filter(doc => tipoNaArvore(doc.rotulo) === 'nota' && numeroDoIc(doc.rotulo) === numeroIc) : []
    const notaNaArvore = docDaNota || (comONumero.length === 1 ? comONumero[0] : null)
    const nomeDaNota = notaNaArvore ? lerRotuloDaNota(notaNaArvore.rotulo).fornecedor : ''
    const mesmaEmpresa = doc => {
      const nome = lerRotuloDaNota(rotuloDoAnexo(doc)).fornecedor.replace(/^[\d\s.\-\/]+/, '').trim()
      if (!nome || !fornecedor || nomesParecidos(nome, fornecedor)) return true
      if (nomeDaNota && !/\d/.test(nomeDaNota) && nomesParecidos(nome, nomeDaNota)) return true
      const pareceEmpresa = !/[a-zà-ÿ]/.test(nome) || empresasDaArvore.some(outra => nomesParecidos(nome, outra))
      return !pareceEmpresa
    }
    const anexos = (documentos || []).filter(doc => tipoNaArvore(doc.rotulo) === 'anexo' && numeroIc &&
      numeroDoAnexo(doc) === numeroIc && mesmaEmpresa(doc))
    const anexoFeito = anexos.some(doc => doc.temArquivo)
    let anexoSemPdf = anexoFeito ? null : anexos.find(vazioComNome) || null
    if (!anexoFeito && !anexoSemPdf && numeroIc) {
      anexoSemPdf = anexoSemNumero(documentos, notaNaArvore)
    }
    return { anexoFeito, anexoSemPdf }
  }
  // v0.43.2 (usuário, 04/12/2026, processo 23236.021489/2026-32): Anexo do Instrumento de Cobrança criado vazio e sem o
  // número da nota ("Anexo Instrumento de Cobrança NF nº ?"). Vale para as notas do mesmo trecho (entre a Folha de
  // Encaminhamento de antes e a próxima) que não têm Anexo com o número delas, na ordem da árvore: cada nota fica com o
  // primeiro desses Anexos que vem depois dela e ainda está livre. A janela mostra o número SEI dele e a pessoa confere.
  const ehAnexoIcSemNumero = doc => tipoNaArvore(doc.rotulo) === 'anexo' && vazioComNome(doc) && /INSTRUMENTO DE COBRANCA|\bNF\b|\bFATURA\b/.test(normalizar(doc.rotulo)) && !numeroDoAnexo(doc)
  function anexoSemNumero (documentos, docDaNota) {
    const lista = documentos || []
    const posicao = docDaNota ? lista.findIndex(doc => doc.id === docDaNota.id) : -1
    if (posicao < 0) return null
    const ehFolha = doc => tipoNaArvore(doc.rotulo) === 'folha'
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
  // Nota no formato da janela das notas (buscarIcs e documentosParaIncluir usam os mesmos campos).
  function notaDaArvore (documentos, doc, ateste = null) {
    const { numero, fornecedor } = lerRotuloDaNota(doc.rotulo)
    const numeroIc = numeroDoIc(doc.rotulo)
    // v0.40.0 (revisão): empresa para comparar com o Anexo: a do ateste; senão o nome da nota, só se parecer empresa
    // (NFS-e: "Outubro/2026" é mês, não empresa; com número = ignora e vale só o número da nota).
    const empresa = (ateste && ateste.empresa) || (/\d/.test(fornecedor) ? '' : fornecedor)
    // v0.43.2 (processo 23236.021489/2026-32): "Nota Fiscal AGROINDUSTRIAIS n.000.007.600" (empresa antes do número)
    // não dava o número nem a empresa, e o Anexo novo saía "NF nº ?": vale o número do Instrumento e a empresa do ateste.
    const doAteste = ateste && (ateste.notas || []).length === 1 ? semZerosIc(ateste.notas[0]) : ''
    return { id: doc.id, rotulo: doc.rotulo, link: doc.link, sei: numeroSei(doc.rotulo), numero: numero || doAteste || numeroIc || null, numeroIc, fornecedor: fornecedor || (ateste && ateste.empresa) || '', ateste, cnpj: ateste ? ateste.cnpj : null, daSelecao: true, ...anexosDaNota(documentos, numeroIc, empresa, doc) }
  }
  // D8, D12: onde o CNPJ foi selecionado. Ateste: as notas dessa empresa no ateste ("Número da nota fiscal:
  // 3.626 (3384844)": número e número SEI) e o nome da empresa; nota: ela mesma e o nome dela na árvore; outro
  // documento (ou sem documento) = { tipo: 'outro', notas: [] }. itensDoAteste: lerAteste do documento.
  // A única nota entre o ateste (posição) e o ateste ou a Folha anterior; nenhuma ou mais de uma = null.
  function notaLogoAntes (documentos, posicao) {
    const lista = documentos || []
    const doTrecho = []
    for (let i = posicao - 1; i >= 0; i--) {
      const tipo = tipoNaArvore(lista[i].rotulo)
      if (tipo === 'ateste' || tipo === 'folha') break
      if (tipo === 'nota') doTrecho.push(lista[i])
    }
    return doTrecho.length === 1 ? doTrecho[0] : null
  }
  function notasDaSelecao (documentos, doc, cnpj, itensDoAteste = []) {
    // v0.41.1: sem o documento na árvore lida (ateste numa pasta fechada), vale o texto do ateste selecionado.
    const tipo = doc ? tipoNaArvore(doc.rotulo) : (itensDoAteste || []).length ? 'ateste' : null
    if (tipo === 'nota') {
      const nota = notaDaArvore(documentos, doc)
      return { tipo, doc, nome: nota.fornecedor, notas: [nota] }
    }
    if (tipo !== 'ateste') return { tipo: 'outro', doc: doc || null, nome: '', notas: [] }
    // v0.42.1 (correção, usuário 03/12/2026, processo 23236.023830/2025-11): CNPJ selecionado no "Ateste Fatura
    // Materiais" também marca a nota como de material, para o Contratos.gov.br procurar pelo empenho, não pelo CNPJ.
    const material = Boolean(doc && atesteDeMaterial(doc.rotulo))
    const itens = (itensDoAteste || []).map(item => ({ ...item, material }))
    let daEmpresa = itens.filter(item => item.cnpj && raizDoCnpj(item.cnpj) === raizDoCnpj(cnpj))
    // v0.40.0 (revisão): o único item só vale quando não tem CNPJ; com outro CNPJ é de outra empresa.
    if (!daEmpresa.length && itens.length === 1 && !itens[0].cnpj) daEmpresa = itens
    const notasNaArvore = (documentos || []).filter(outro => tipoNaArvore(outro.rotulo) === 'nota')
    const posicaoDoAteste = (documentos || []).indexOf(doc)
    const notas = []
    for (const item of daEmpresa) {
      item.notas.forEach((numero, posicao) => {
        const sei = item.seis[posicao] || null
        // A nota na árvore: pelo número SEI; sem ele, pelo número (a mais perto antes do ateste).
        let naArvore = sei ? notasNaArvore.find(outro => numeroSei(outro.rotulo) === sei) : null
        if (!naArvore) {
          const doNumero = notasNaArvore.filter(outro => mesmoNumero(lerRotuloDaNota(outro.rotulo).numero, numero) || mesmoNumero(numeroDoIc(outro.rotulo), numero))
          naArvore = doNumero.filter(outro => documentos.indexOf(outro) < posicaoDoAteste).pop() || doNumero[0] || null
        }
        if (naArvore) {
          if (!notas.some(outra => outra.id === naArvore.id)) notas.push(notaDaArvore(documentos, naArvore, item))
          return
        }
        // v0.43.0 (correção, usuário 04/12/2026, processo 23236.021491/2026-10): nome da nota no SEI com o número errado
        // ("Nota fiscal Nº: 007.921.42", o ateste e o PDF dizem 7.921.421) e o ateste sem o número SEI dela. Só quando o
        // ateste tem uma nota só: vale a única nota logo antes do ateste (depois do ateste ou da Folha anterior), com o
        // número do ateste e o aviso para corrigir o nome no SEI.
        const antes = notaLogoAntes(documentos, posicaoDoAteste)
        // v0.43.0 (revisão): se a nota logo antes traz o nome de outra empresa no SEI, não vale (misturaria os dados).
        const nomeAntes = antes ? lerRotuloDaNota(antes.rotulo).fornecedor : ''
        const outraEmpresa = Boolean(nomeAntes && !/\d/.test(nomeAntes) && item.empresa && !nomesParecidos(nomeAntes, item.empresa))
        if (daEmpresa.length === 1 && item.notas.length === 1 && antes && !outraEmpresa && !notas.some(outra => outra.id === antes.id)) {
          const numeroIc = semZerosIc(numero)
          notas.push({ ...notaDaArvore(documentos, antes, item), numero: numeroIc, numeroIc, nomeComOutroNumero: antes.rotulo, ...anexosDaNota(documentos, numeroIc, item.empresa, antes) })
          return
        }
        // Nota que não está na árvore: o Anexo novo usa o número e o nome da empresa do ateste.
        const numeroIc = semZerosIc(numero)
        notas.push({ id: 'ateste-' + (sei || numero), rotulo: '', link: '', sei, numero: semZerosIc(numero), numeroIc, fornecedor: item.empresa, ateste: item, cnpj: item.cnpj, daSelecao: true, ...anexosDaNota(documentos, numeroIc, item.empresa) })
      })
    }
    return { tipo, doc, nome: (daEmpresa[0] && daEmpresa[0].empresa) || '', notas }
  }
  // v0.40.0 (etapa 3, D13): "já tem". O Sicaf e as Consultas vêm depois do ateste: Sicaf, Consulta do Simples ou
  // Consulta Consolidada TCU com o nome parecido com o da empresa, do ateste (ou da nota) selecionado até a próxima
  // Folha de Encaminhamento (ou o fim); sem ateste nem nota, depois da última Folha. Sem nome = nada. Nenhum PDF
  // é aberto. Devolve { sicaf, simples, tcu } com o documento achado (ou null).
  function jaTemNoTrecho (documentos, selecao) {
    const nada = { sicaf: null, simples: null, tcu: null }
    if (!selecao || !selecao.nome) return nada
    const lista = documentos || []
    const ehFolha = doc => tipoNaArvore(doc.rotulo) === 'folha'
    let inicio = -1
    let fim = lista.length
    if (selecao.doc && (selecao.tipo === 'ateste' || selecao.tipo === 'nota') && lista.includes(selecao.doc)) {
      inicio = lista.indexOf(selecao.doc)
      const proxima = lista.findIndex((doc, posicao) => posicao > inicio && ehFolha(doc))
      if (proxima >= 0) fim = proxima
    } else {
      lista.forEach((doc, posicao) => { if (ehFolha(doc)) inicio = posicao })
    }
    const trecho = lista.slice(inicio + 1, fim)
    const achar = tipo => trecho.find(doc => tipoNaArvore(doc.rotulo) === tipo && nomesParecidos(selecao.nome, nomeDoDocumento(doc.rotulo))) || null
    return { sicaf: achar('sicaf'), simples: achar('consulta'), tcu: achar('tcu') }
  }
  // v0.40.0 (etapa 3, D15): filial (fim diferente de 0001-xx) sem SICAF: o CNPJ da matriz; matriz ou CNPJ inválido = null.
  function matrizDaFilial (cnpj) {
    const numeros = soDigitos(cnpj)
    if (numeros.length !== 14 || numeros.slice(8, 12) === '0001') return null
    return cnpjMatriz(numeros)
  }
  // D8: número SEI digitado (bar button, menu do PDF, outro documento): a nota com esse número na árvore.
  function notaPeloNumeroSei (documentos, texto) {
    const sei = soDigitos(texto)
    if (sei.length < 6) return null
    const doc = (documentos || []).find(outro => numeroSei(outro.rotulo) === sei)
    if (!doc || tipoNaArvore(doc.rotulo) !== 'nota') return doc ? { naoENota: true, doc } : null
    return notaDaArvore(documentos, doc)
  }


  // ---------- Nota fiscal × ateste (etapa 3; decisões D8 e D9) ----------
  // v0.12.0: a nota é a referência (ateste e Folha são digitados à mão). Emitente: o primeiro CNPJ válido
  // que não é do IFTO (o emitente vem antes; transportadora pode vir depois).
  function cnpjsDaNota (texto) {
    return acharCnpjs(texto, { semPontos: true }).filter(cnpj => !ehDoIfto(cnpj))
  }
  // Nota escaneada (imagem): quase nenhuma letra no texto.
  const notaSemTexto = texto => (String(texto || '').match(/[A-Za-zÀ-ÿ]/g) || []).length < 30

  // Números da nota com e sem pontos/zeros à esquerda: "000.000.063" e "063" contam como 63.
  function numerosDoTexto (texto) {
    const numeros = new Set()
    for (const achado of String(texto || '').matchAll(/\d[\d.]*/g)) numeros.add(soDigitos(achado[0]).replace(/^0+(?=\d)/, ''))
    return numeros
  }
  // Valores "914,60" e "3.589,00" (sem os pontos de milhar).
  const valorLimpo = valor => String(valor || '').replace(/\./g, '').trim()
  function valoresDoTexto (texto) {
    return new Set([...String(texto || '').matchAll(/\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2}/g)].map(achado => valorLimpo(achado[0])))
  }
  // v0.41.1 (usuário, 02/12/2026, nota 965 do 23236.010366/2024-12): valor total da nota, para o aviso mostrar os
  // dois valores lado a lado. O primeiro valor depois do rótulo do total, na ordem; sem rótulo conhecido: ''.
  const ROTULOS_DO_TOTAL = ['TOTAL A PAGAR', 'VALOR TOTAL D[AO] (?:NOTA|NFS-?E|NF|FATURA|DOCUMENTO)', 'VALOR TOTAL NF', 'VALOR L[IÍ]QUIDO(?: D[AO] (?:NOTA|NFS-?E|NF))?', 'VALOR D[OA]S? SERVI[ÇC]OS?', 'TOTAL DA FATURA', 'VALOR TOTAL']
  function valorTotalDoTexto (texto) {
    const t = String(texto || '').replace(/\s+/g, ' ')
    for (const rotulo of ROTULOS_DO_TOTAL) {
      const achado = new RegExp(rotulo + '[^0-9]{0,40}?((?:\\d{1,3}(?:\\.\\d{3})+|\\d+),\\d{2})(?!\\d)', 'i').exec(t)
      if (achado && Number(valorLimpo(achado[1]).replace(',', '')) > 0) return achado[1]
    }
    return ''
  }
  // "1.234,56" a partir de centavos (123456).
  const reaisDeCentavos = total => {
    const [inteiro, centavo] = (Math.abs(total) / 100).toFixed(2).split('.')
    return inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + centavo
  }
  // Empenhos "2026NE174", "2026 NE 000174" → "2026NE174".
  function empenhosDoTexto (texto) {
    return [...normalizar(texto).matchAll(/\b(\d{4})\s*NE\s*0*(\d+)\b/g)].map(achado => `${achado[1]}NE${achado[2]}`)
  }
  // Nome do ateste no texto da nota: as palavras principais (abreviações aceitas).
  function nomeNoTexto (nome, texto) {
    const procuradas = palavras(nome)
    if (!procuradas.length) return true
    const doTexto = new Set(normalizar(texto).replace(/[^A-Z0-9 ]/g, ' ').split(' ').filter(Boolean))
    const achadas = procuradas.filter(palavra => [...doTexto].some(outra => outra === palavra || (palavra.length >= 3 && outra.startsWith(palavra)) || (outra.length >= 3 && palavra.startsWith(outra))))
    return achadas.length / procuradas.length >= 0.6
  }

  // Confere uma nota. ateste: item de lerAteste (ou null). Devolve o CNPJ do fornecedor pela nota, as
  // opções para escolher e os avisos: vermelho (precisa de "Continuar mesmo assim") ou amarelo (só aviso).
  // v0.17.3: naoLeu = o PDF da nota não abriu (erro ao baixar ou ler); antes isso aparecia como "imagem".
  // v0.29.3 (T160): avisos curtos; o botão "Ver a nota" já fica na linha da nota.
  function conferirNota (texto, ateste, { naoLeu = false } = {}) {
    const avisos = []
    // v0.40.0 (spec instrumento-cobranca, D14, D15): CNPJ ou valor diferente pede duas confirmações ("duplo").
    const vermelho = (mensagem, duplo = false) => avisos.push(duplo ? { nivel: 'vermelho', texto: mensagem, duplo: true } : { nivel: 'vermelho', texto: mensagem })
    const amarelo = mensagem => avisos.push({ nivel: 'amarelo', texto: mensagem })
    const semTexto = notaSemTexto(texto)
    const daNota = semTexto ? [] : cnpjsDaNota(texto)
    const cnpj = daNota[0] || null
    const opcoes = [...new Set([cnpj, ateste && ateste.cnpj].filter(Boolean))]
    if (naoLeu) {
      amarelo('Não consegui ler a nota: confira o CNPJ.')
      return { cnpj: ateste && ateste.cnpj ? ateste.cnpj : null, escolher: true, opcoes, avisos }
    }
    if (semTexto) {
      amarelo('A nota é uma imagem: confira o CNPJ.')
      return { cnpj: ateste && ateste.cnpj ? ateste.cnpj : null, escolher: true, opcoes, avisos }
    }
    // Tomador: Campus Palmas.
    const doIfto = acharCnpjs(texto, { semPontos: true }).filter(ehDoIfto)
    if (!doIfto.includes(CNPJ_CAMPUS_PALMAS)) {
      if (doIfto.length) vermelho(`A nota é para outra unidade do IFTO (CNPJ ${formatarCnpj(doIfto[0])}), não para o Campus Palmas.`)
      else vermelho('A nota não tem o CNPJ do Campus Palmas (10.742.006/0003-50) como tomador.')
    }
    if (!cnpj) vermelho('Não encontrei o CNPJ do fornecedor na nota.')
    if (!ateste) {
      amarelo('Não encontrei o ateste desta nota (depois da última Folha de Encaminhamento).')
      return { cnpj, escolher: !cnpj, opcoes, avisos }
    }
    let escolher = !cnpj
    if (ateste.cnpj && cnpj && ateste.cnpj !== cnpj) {
      vermelho(`CNPJ diferente: nota ${formatarCnpj(cnpj)}, ateste ${formatarCnpj(ateste.cnpj)}.`, true)
      escolher = true
    }
    if (!ateste.cnpj) amarelo('O ateste não tem o CNPJ da empresa.')
    const numeros = numerosDoTexto(texto)
    const faltaNumero = ateste.notas.filter(numero => !numeros.has(numero) && !(ateste.comAno || []).includes(numero))
    if (faltaNumero.length && ateste.notas.length === 1) vermelho(`Número da nota do ateste (${ateste.notas[0]}) não aparece na nota.`)
    if (ateste.notas.length > 1 && faltaNumero.length === ateste.notas.length) vermelho(`Nenhum número de nota do ateste (${ateste.notas.join(', ')}) aparece na nota.`)
    const valores = valoresDoTexto(texto)
    // v0.41.1 (usuário, 02/12/2026): o aviso mostra o valor do ateste e o da nota lado a lado, com a diferença.
    if (ateste.valores.length && !ateste.valores.some(valor => valores.has(valorLimpo(valor)))) {
      const daNota = valorTotalDoTexto(texto)
      const emCentavos = valor => Number(valorLimpo(valor).replace(',', ''))
      const diferenca = daNota && ateste.valores.length === 1 ? ` (diferença de R$ ${reaisDeCentavos(emCentavos(daNota) - emCentavos(ateste.valores[0]))})` : ''
      vermelho(`Valor diferente – no ateste: R$ ${ateste.valores.join(', R$ ')}; na nota: ${daNota ? 'R$ ' + daNota : 'não encontrei o valor total'}${diferenca}.`, true)
    }
    const empenhosDaNota = empenhosDoTexto(texto)
    if (empenhosDaNota.length && ateste.empenhos.length && !ateste.empenhos.some(empenho => empenhosDaNota.includes(empenho))) {
      vermelho(`Empenho diferente: nota ${empenhosDaNota[0]}, ateste ${ateste.empenhos.join(', ')}.`)
    }
    if (ateste.empresa && !nomeNoTexto(ateste.empresa, texto)) amarelo(`Nome da empresa do ateste ("${ateste.empresa}") não aparece igual na nota.`)
    return { cnpj, escolher, opcoes, avisos }
  }

  // v0.40.0 (D43, D44): caixas da janela das notas. Cada uma começa marcada só quando falta o documento em alguma
  // nota (TCU: nenhuma Consulta Consolidada no trecho); com caixas guardadas para o processo, só as guardadas.
  // salvas: { sicaf, simples, tcu, anexo } ou null; sem guardadas, o TCU começa desmarcado.
  function caixasIniciais (notas, { salvas = null, temTcu = false, comIc = false } = {}) {
    const lista = notas || []
    const falta = {
      sicaf: lista.some(nota => !nota.temSicaf),
      simples: lista.some(nota => !nota.temConsulta),
      tcu: !temTcu,
      anexo: comIc ? lista.some(nota => !nota.anexoFeito) : true
    }
    if (!salvas) return { ...falta, tcu: false }
    return { sicaf: Boolean(salvas.sicaf) && falta.sicaf, simples: Boolean(salvas.simples) && falta.simples, tcu: Boolean(salvas.tcu) && falta.tcu, anexo: Boolean(salvas.anexo) && falta.anexo }
  }
  // Caixas guardadas por processo: [{ processo, sicaf, simples, tcu, anexo }]. escolhas null = esquece o processo.
  const mesmoProcessoSei = (a, b) => soDigitos(a).length === 17 && soDigitos(a) === soDigitos(b)
  const caixasDoProcesso = (lista, processo) => (lista || []).find(item => mesmoProcessoSei(item.processo, processo)) || null
  function guardarCaixas (lista, processo, escolhas) {
    const outros = (lista || []).filter(item => !mesmoProcessoSei(item.processo, processo))
    if (!escolhas || soDigitos(processo).length !== 17) return outros
    return [...outros, { processo, sicaf: Boolean(escolhas.sicaf), simples: Boolean(escolhas.simples), tcu: Boolean(escolhas.tcu), anexo: Boolean(escolhas.anexo) }]
  }

  // v0.40.0 (usuário, 01/12/2026): a escolha do processo é guardada sozinha ao buscar. Guarda a intenção: o botão
  // que a pessoa não tocou fica como estava guardado (ou o padrão: SICAF, Simples e Instrumento sim; TCU não), para
  // um botão que veio desmarcado só porque o documento já estava no processo não ficar desligado de vez.
  // Devolve null quando a escolha é igual ao padrão (nada a guardar; esquece o processo).
  const CAIXAS_PADRAO = { sicaf: true, simples: true, tcu: false, anexo: true }
  function caixasParaGuardar (escolhas, tocadas, salvas) {
    const base = salvas || CAIXAS_PADRAO
    const intencao = {}
    for (const chave of Object.keys(CAIXAS_PADRAO)) intencao[chave] = (tocadas || []).includes(chave) ? Boolean(escolhas[chave]) : Boolean(base[chave])
    return Object.keys(CAIXAS_PADRAO).every(chave => intencao[chave] === CAIXAS_PADRAO[chave]) ? null : intencao
  }

  // v0.40.0 (D14, D15): quantas confirmações os avisos pedem antes de seguir: vermelho de CNPJ ou valor = 2 (o
  // aviso aparece duas vezes); outro vermelho = 1; sem vermelho = 0.
  function confirmacoesNecessarias (avisos) {
    const vermelhos = (avisos || []).filter(aviso => aviso && aviso.nivel === 'vermelho')
    if (vermelhos.some(aviso => aviso.duplo)) return 2
    return vermelhos.length ? 1 : 0
  }

  // Um conjunto por fornecedor (CNPJ), na ordem das notas.
  function agruparPorFornecedor (notas) {
    const grupos = new Map()
    for (const nota of notas) {
      if (!nota.cnpj) continue
      if (!grupos.has(nota.cnpj)) grupos.set(nota.cnpj, { cnpj: nota.cnpj, nome: (nota.ateste && nota.ateste.empresa) || nota.fornecedor || '', notas: [] })
      grupos.get(nota.cnpj).notas.push(nota)
    }
    return [...grupos.values()]
  }

  // ---------- SICAF no Compras.gov.br (etapa 4) ----------
  // v0.13.0: endereços do SICAF e do Compras (acesso pedido só quando a opção é usada: permissão opcional).
  const URL_CONSULTA_SICAF = 'https://www3.comprasnet.gov.br/sicaf-web/private/geral/consultarSituacaoFornecedor.jsf'
  // v0.21.6 (pedido do usuário em 18/11/2026): início do SICAF, aberto direto da Área de Trabalho na mesma aba.
  const URL_INICIO_SICAF = 'https://www3.comprasnet.gov.br/sicaf-web/private/index.jsf'
  const URL_LOGIN_COMPRAS = 'https://comprasnet.gov.br/seguro/loginPortalUASG.asp'
  // v0.17.3: o SICAF só aceita quem chega pela Área de Trabalho (menu do usuário › SICAF); ir direto ao
  // endereço do SICAF logo depois do login dá "Sessão expirada".
  const URL_AREA_DE_TRABALHO = 'https://cnetmobile.estaleiro.serpro.gov.br/comprasnet-area-trabalho-web/seguro/governo/area-trabalho'
  const ORIGENS_COMPRAS = Object.freeze(['*://www3.comprasnet.gov.br/*', '*://comprasnet.gov.br/*', '*://www.comprasnet.gov.br/*', '*://cnetmobile.estaleiro.serpro.gov.br/*'])
  // v0.21.3: página de entrada do Gov.br (clique em SerproID), pedida à parte e só por quem liga a opção
  // "entrarComSerproId" (desligada por padrão: acesso a uma página de login pode assustar quem usa).
  const ORIGENS_GOVBR = Object.freeze(['https://sso.acesso.gov.br/*'])

  // Que página do Compras/SICAF está aberta (pelo endereço).
  function paginaDoCompras (endereco) {
    let url
    try { url = new URL(endereco) } catch (erro) { return null }
    const caminho = url.pathname.toLowerCase()
    if (url.hostname === 'www3.comprasnet.gov.br' && caminho.startsWith('/sicaf-web/')) {
      if (/acessonegado/.test(caminho)) return 'acessoNegado'
      if (/consultarsituacaofornecedor/.test(caminho)) return 'consulta'
      if (caminho.startsWith('/sicaf-web/private/')) return 'sicaf'
      return 'sicafPublico'
    }
    if (/(^|\.)comprasnet\.gov\.br$/.test(url.hostname) && /loginportaluasg/.test(caminho)) return 'login'
    if (url.hostname === 'cnetmobile.estaleiro.serpro.gov.br' && /area-trabalho/.test(caminho)) return 'areaDeTrabalho'
    if (url.hostname === 'sso.acesso.gov.br' && caminho === '/login') return 'loginGovBr'
    return null
  }

  // Nome do PDF como o SICAF dá (decisão D5): consultarSituacaoFornecedor_<CNPJ>_<aaaa-mm-dd>.pdf
  function nomeDoArquivo (cnpj, agora = new Date()) {
    const dois = n => String(n).padStart(2, '0')
    return `consultarSituacaoFornecedor_${soDigitos(cnpj)}_${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}.pdf`
  }

  // Linha do resultado da pesquisa: "14.159.957/0006-02 - HM COMERCIO … LTDA." → { cnpj, nome }
  function lerLinhaDoResultado (texto) {
    const achado = /(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})\s*-\s*(.+)/.exec(String(texto || '').replace(/\s+/g, ' ').trim())
    if (!achado) return null
    // v0.17.5: segurança se vier a linha inteira: o nome para antes da coluna "Relatórios".
    return { cnpj: soDigitos(achado[1]), nome: achado[2].split(/\s*Relatórios\b/)[0].trim() }
  }
  // PDF "Situação do Fornecedor": CNPJ e razão social.
  function lerPdfDoSicaf (texto) {
    const cnpj = (/CNPJ:\s*(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/.exec(texto || '') || [])[1]
    const razao = (/Raz[aã]o Social:\s*(.+?)\s*(?:\n|Nome Fantasia|$)/.exec(texto || '') || [])[1]
    return { cnpj: cnpj ? soDigitos(cnpj) : null, razaoSocial: razao ? razao.trim() : '' }
  }

  // Arquivo entre a página do SICAF, a extensão e o SEI: em texto (base64).
  function paraBase64 (bytes) {
    const lista = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
    let binario = ''
    for (let i = 0; i < lista.length; i += 0x8000) binario += String.fromCharCode.apply(null, lista.subarray(i, i + 0x8000))
    return btoa(binario)
  }
  function deBase64 (texto) {
    const binario = atob(texto || '')
    const lista = new Uint8Array(binario.length)
    for (let i = 0; i < binario.length; i++) lista[i] = binario.charCodeAt(i)
    return lista
  }

  // ---------- Inclusão no SEI (etapa 5) ----------
  // Decisão D3: "Sicaf <razão social do SICAF>" (sem o ponto final de "LTDA.").
  const nomeDoSicaf = nome => nomeNaArvore(String(nome || '').replace(/\.\s*$/, ''))
  // Decisão D7: "Anexo Instrumento de Cobrança NF nº 63 CHC SOLUÇOES EM SERV. E COM. LTDA".
  // v0.37.0: Fatura (rótulo da nota começa com "Fatura") → "Instrumento de Cobrança Fatura nº …".
  const nomeDoAnexo = (numero, fornecedor, rotulo) => nomeNaArvore(`Instrumento de Cobrança ${/^FATURA\b/.test(normalizar(rotulo)) ? 'Fatura' : 'NF'} nº ${numero || '?'} ${fornecedor || ''}`)

  // v0.38.0 (usuário, 27/11/2026): "Consulta Consolidada TCU <razão social>" (tipo Consulta do SEI).
  const nomeDoTcu = nome => nomeNaArvore('Consolidada TCU ' + String(nome || '').replace(/\.\s*$/, ''))

  // Documentos a incluir, na ordem: por fornecedor Sicaf (com o PDF) e Consulta; por nota um Anexo.
  // Só o Sicaf quando "soSicaf" (outras unidades, etapa 6). Notas com Anexo já feito ficam de fora.
  // v0.17.6 (pedido de 13/11/2026, um botão só): o que incluir depende do pedido. CGOC (notas): Sicaf com o
  // PDF, Consulta com o PDF do Simples Nacional ("Consulta Simples Nacional <nome>", fornecedor.nomeConsulta)
  // e um Anexo em branco por nota. Fora da CGOC: só o Sicaf ou só a Consulta, conforme o botão.
  // v0.18.6 (pedido de 18/11/2026, spec sicaf-em-branco): a ordem padrão da CGOC é Sicaf → Consulta → Anexo
  // e o SEI 5.0.4 não reordena. Na CGOC ("ordem": os três pedidos), site pulado ou com erro vira documento
  // sem PDF, com o nome completo, só quando um documento depois dele entra no mesmo clique (R1, R3). Sem
  // Sicaf e sem Consulta (nem no processo) não entra nada da empresa, nem o Anexo (R2). Já existente (com ou
  // sem PDF) ocupa o lugar: não cria outro. Empresa com Sicaf/Consulta sem PDF de outra unidade: nada (R8).
  // Campos do fornecedor: temPdf/temSimples (PDF obtido agora), jaTemSicaf/jaTemConsulta (com PDF no
  // processo), sicafSemPdf/consultaSemPdf (sem PDF no processo), outraUnidade.
  // v0.38.0 (usuário, 27/11/2026): janela das notas com 4 caixas (SICAF, Simples, Consulta consolidada do
  // TCU, Instrumento de Cobrança); "ordem" liga a regra acima para o que foi marcado. A Consulta do TCU ainda
  // não é buscada: entra sempre em branco (semPdf), uma por empresa, depois da do Simples (fornecedor.jaTemTcu:
  // já no processo). A regra R2 vale só quando SICAF ou Simples foi marcado.
  function documentosParaIncluir (fornecedores, { sicaf = true, simples = true, tcu = false, anexo = true, ordem = sicaf && simples && anexo } = {}) {
    const itens = []
    for (const fornecedor of fornecedores || []) {
      const nomeSicaf = nomeDoSicaf(fornecedor.nomeNoSicaf || fornecedor.nomeNoSimples || fornecedor.nome)
      if (fornecedor.outraUnidade) continue
      // v0.40.0 (D42): Anexo da nota já no processo, com nome e sem PDF, ocupa o lugar (não cria outro); só recebe
      // o PDF do Instrumento de Cobrança (nota.ic), mantendo o nome que tem.
      const anexosDe = () => (fornecedor.notas || []).filter(nota => !nota.anexoFeito && (!nota.anexoSemPdf || (nota.ic && nota.anexoSemPdf.linkAlterar))).map(nota => nota.anexoSemPdf
        ? { tipo: 'Anexo', nomeArvore: nota.anexoSemPdf.semNumero && nota.numero ? nomeDoAnexo(nota.numero, nota.fornecedor, nota.rotulo) : '', cnpj: fornecedor.cnpj, nota: nota.numero, notaId: nota.id, anexoDoProcesso: nota.anexoSemPdf }
        : { tipo: 'Anexo', nomeArvore: nomeDoAnexo(nota.numero, nota.fornecedor, nota.rotulo), cnpj: fornecedor.cnpj, nota: nota.numero, notaId: nota.id })
      // v0.40.0 (etapa 2b do Instrumento de Cobrança, D43): com o PDF do TCU (temTcu), entra com ele.
      const tcuDe = () => ({ tipo: 'Consulta', tcu: true, nomeArvore: nomeDoTcu(fornecedor.nomeNoTcu || fornecedor.nomeNoSicaf || fornecedor.nomeNoSimples || fornecedor.nome), cnpj: fornecedor.cnpj, semPdf: !fornecedor.temTcu })
      if (!ordem) {
        if (sicaf && fornecedor.temPdf) itens.push({ tipo: 'Sicaf', nomeArvore: nomeSicaf, cnpj: fornecedor.cnpj })
        if (simples && fornecedor.temSimples) itens.push({ tipo: 'Consulta', nomeArvore: fornecedor.nomeConsulta || '', cnpj: fornecedor.cnpj })
        if (tcu && !fornecedor.jaTemTcu) itens.push(tcuDe())
        if (anexo) itens.push(...anexosDe())
        continue
      }
      const temSicaf = fornecedor.temPdf || fornecedor.jaTemSicaf || fornecedor.sicafSemPdf
      const temConsulta = fornecedor.temSimples || fornecedor.jaTemConsulta || fornecedor.consultaSemPdf
      const base = (!sicaf && !simples) || fornecedor.jaTemSicaf || fornecedor.temPdf || fornecedor.jaTemConsulta || fornecedor.temSimples
      const anexos = anexo && base ? anexosDe() : []
      const tcuItem = tcu && base && !fornecedor.jaTemTcu ? tcuDe() : null
      const depois = Boolean(tcuItem || anexos.length)
      let consulta = null
      if (simples && fornecedor.temSimples) consulta = { tipo: 'Consulta', nomeArvore: fornecedor.nomeConsulta || '', cnpj: fornecedor.cnpj }
      else if (simples && !temConsulta && depois) consulta = { tipo: 'Consulta', nomeArvore: fornecedor.nomeConsulta || '', cnpj: fornecedor.cnpj, semPdf: true }
      let sicafItem = null
      if (sicaf && fornecedor.temPdf) sicafItem = { tipo: 'Sicaf', nomeArvore: nomeSicaf, cnpj: fornecedor.cnpj }
      else if (sicaf && !temSicaf && (consulta || depois)) sicafItem = { tipo: 'Sicaf', nomeArvore: nomeSicaf, cnpj: fornecedor.cnpj, semPdf: true }
      itens.push(...[sicafItem, consulta, tcuItem].filter(Boolean), ...anexos)
    }
    return itens
  }

  // v0.18.6 (R5, R6): Sicaf e Consulta sem PDF e com nome (criados pela regra acima) em toda a árvore. A
  // empresa vem do CNPJ do vizinho com PDF (Consulta logo depois do Sicaf; Sicaf logo antes da Consulta);
  // o nome é só o reserva (ver doFornecedor). Devolve { tipo, doc, vizinho, nome, antesDaFolha, outraUnidade }.
  const SEM_NOME = /^(Sicaf|Consulta|Anexo)\s*\(?\d+\)?$/i
  function semPdfNomeados (documentos) {
    const lista = documentos || []
    let ultimaFolha = -1
    lista.forEach((doc, posicao) => { if (tipoNaArvore(doc.rotulo) === 'folha') ultimaFolha = posicao })
    const achados = []
    lista.forEach((doc, posicao) => {
      const tipo = tipoNaArvore(doc.rotulo)
      if ((tipo !== 'sicaf' && tipo !== 'consulta') || doc.temArquivo || doc.feitoNoSei || SEM_NOME.test(String(doc.rotulo || '').trim())) return
      const outro = tipo === 'sicaf' ? lista[posicao + 1] : lista[posicao - 1]
      const vizinho = outro && outro.temArquivo && tipoNaArvore(outro.rotulo) === (tipo === 'sicaf' ? 'consulta' : 'sicaf') ? outro : null
      const nome = nomeDoDocumento(doc.rotulo)
      achados.push({ tipo, doc, vizinho, nome, antesDaFolha: posicao < ultimaFolha, outraUnidade: !doc.linkAlterar })
    })
    return achados
  }
  // Nome da empresa no rótulo da árvore: "Sicaf RG SEGURANCA LTDA (3400098)" → "RG SEGURANCA LTDA".
  const nomeDoDocumento = rotulo => String(rotulo || '').replace(/\s*\(?\d{6,}\)?\s*$/, '').replace(/^(Sicaf|Consulta)\s+(Simples Nacional\s+|Consolidada TCU\s+)?/i, '').trim()
  // v0.37.0 (decidido em 26/11/2026): Sicaf ou Consulta com PDF que não abriu conta pelo nome na árvore.
  // Vale a nota do trecho cujo rótulo, ateste ou texto do PDF tem esse nome (o rótulo da nota muitas vezes
  // não traz a empresa: "Nota fiscal nº 2026-1238 Outubro/2026"). Devolve os CNPJs dessas notas (ateste e
  // emitente); sem nome ou sem nota: []. notas: situacaoDoProcesso().notas (com atestes).
  function cnpjsPeloNome (doc, notas, { cnpjsDasNotas = {}, textosDasNotas = {} } = {}) {
    const nome = nomeDoDocumento(doc && doc.rotulo)
    if (!palavras(nome).length || SEM_NOME.test(String(doc.rotulo || '').trim())) return []
    const parecidas = (notas || []).filter(nota => (nota.fornecedor && nomesParecidos(nota.fornecedor, nome)) ||
      (nota.ateste && nota.ateste.empresa && nomesParecidos(nota.ateste.empresa, nome)) ||
      (textosDasNotas[nota.id] && nomeNoTexto(nome, textosDasNotas[nota.id])))
    return [...new Set(parecidas.flatMap(nota => [nota.cnpj, (cnpjsDasNotas[nota.id] || [])[0]]).filter(Boolean))]
  }
  // O Sicaf ou a Consulta sem PDF de um fornecedor: pelo CNPJ do vizinho (raiz, a Consulta vale para a
  // empresa toda) ou, sem ele, pelo nome. cnpjsDosVizinhos: { idDoVizinho: [CNPJs do PDF] }.
  function doFornecedor (nomeados, tipo, fornecedor, cnpjsDosVizinhos = {}) {
    const raiz = raizDoCnpj(fornecedor.cnpj)
    const nomes = [fornecedor.nomeNoSicaf, fornecedor.nomeNoSimples, fornecedor.nome, ...(fornecedor.notas || []).map(nota => nota.fornecedor)].filter(Boolean)
    const doTipo = (nomeados || []).filter(achado => achado.tipo === tipo)
    return doTipo.find(achado => achado.vizinho && (cnpjsDosVizinhos[achado.vizinho.id] || []).some(cnpj => raizDoCnpj(cnpj) === raiz)) ||
      doTipo.find(achado => !(achado.vizinho && (cnpjsDosVizinhos[achado.vizinho.id] || []).length) && nomes.some(nome => nomesParecidos(nome, achado.nome))) || null
  }

  // v0.16.0 (decidido em 13/11/2026): Sicaf, Consulta e Anexo em branco depois da última Folha (criados pelo
  // botão "Incluir Sicaf, Consulta e Anexo") são aproveitados, na ordem da árvore, em vez de criar outros.
  // Só os que ainda não têm nome ("Sicaf (3385629)"): um em branco já nomeado é de outra nota.
  // v0.18.6: item com "semPdfDoProcesso" (Sicaf/Consulta sem PDF e com nome, do mesmo fornecedor) recebe o
  // PDF e o nome oficial nesse mesmo documento (R5).
  function aproveitarEmBranco (itens, documentos) {
    const livres = trechoPendente(documentos).filter(doc => !doc.temArquivo && !doc.feitoNoSei && doc.linkAlterar && SEM_NOME.test(String(doc.rotulo || '').trim()))
    return itens.map(item => {
      if (item.anexoDoProcesso) return { ...item, emBranco: { id: item.anexoDoProcesso.id, sei: numeroSei(item.anexoDoProcesso.rotulo), linkAlterar: item.anexoDoProcesso.linkAlterar } }
      const nomeado = item.semPdfDoProcesso
      if (nomeado && !item.semPdf) return { ...item, emBranco: { id: nomeado.doc.id, sei: numeroSei(nomeado.doc.rotulo), linkAlterar: nomeado.doc.linkAlterar } }
      const posicao = livres.findIndex(doc => tipoNaArvore(doc.rotulo) === item.tipo.toLowerCase())
      if (posicao < 0) return item
      const [doc] = livres.splice(posicao, 1)
      return { ...item, emBranco: { id: doc.id, sei: numeroSei(doc.rotulo), linkAlterar: doc.linkAlterar } }
    })
  }

  // Nome de cada documento na janela de inclusão (sicaf e instrumento-cobranca usam o mesmo; v0.43.2: veio de lá).
  // Anexo que já está no processo: o nome dele na árvore; com nome novo (Anexo vazio sem número), o nome novo.
  const nomeDoItem = item => item.anexoDoProcesso && !item.nomeArvore ? String(item.anexoDoProcesso.rotulo || 'Anexo').replace(/\s*\(\d+\)\s*$/, '') : item.tipo + (item.nomeArvore ? ' ' + item.nomeArvore : '')

  // v0.43.2 (usuário, 04/12/2026): na janela do CNPJ, antes da busca, para onde vai o PDF de cada documento marcado:
  // documento vazio que já está no processo ou documento externo novo. Mesmas regras da inclusão (documentosParaIncluir,
  // doFornecedor e aproveitarEmBranco), supondo que cada site devolve o PDF; sem abrir PDFs, o Sicaf e a Consulta vazios
  // da empresa são achados pelo nome. selecao: { cnpj, nome, notas }. Devolve { sicaf, simples, tcu, ic } com
  // { vazio: 'número SEI' } ou { novo: true }; ic: { [id da nota]: { vazio } | { novo } | { jaTem } }.
  function destinosNoProcesso (documentos, selecao, marcados = ['sicaf', 'simples', 'tcu', 'ic']) {
    const lista = documentos || []
    const notas = (selecao.notas || []).map(nota => ({ ...nota, ic: true }))
    const fornecedor = { cnpj: selecao.cnpj, nome: selecao.nome || '', notas: notas.filter(nota => !nota.anexoFeito), temPdf: true, temSimples: true, temTcu: true }
    const nomeados = semPdfNomeados(lista)
    fornecedor.sicafSemPdf = doFornecedor(nomeados, 'sicaf', fornecedor)
    fornecedor.consultaSemPdf = doFornecedor(nomeados, 'consulta', fornecedor)
    const oQue = { sicaf: marcados.includes('sicaf'), simples: marcados.includes('simples'), tcu: marcados.includes('tcu'), anexo: marcados.includes('ic'), ordem: true }
    const itens = documentosParaIncluir([fornecedor], oQue).map(item => ({
      ...item,
      semPdfDoProcesso: item.tipo === 'Sicaf' ? fornecedor.sicafSemPdf : item.tipo === 'Consulta' && !item.tcu ? fornecedor.consultaSemPdf : null
    }))
    const destino = item => item && item.emBranco ? { vazio: item.emBranco.sei || '' } : { novo: true }
    const comDestino = aproveitarEmBranco(itens, lista)
    const ic = {}
    for (const nota of notas) ic[nota.id] = nota.anexoFeito ? { jaTem: true } : destino(comDestino.find(item => item.tipo === 'Anexo' && item.notaId === nota.id))
    return {
      sicaf: destino(comDestino.find(item => item.tipo === 'Sicaf')),
      simples: destino(comDestino.find(item => item.tipo === 'Consulta' && !item.tcu)),
      tcu: destino(comDestino.find(item => item.tipo === 'Consulta' && item.tcu)),
      ic
    }
  }

  // Envio do arquivo ao SEI ("Anexar Arquivo..."): o SEI responde "nome_upload#nome#tipo#tamanho#data_hora#"
  // (InfraUpload.js do SEI 5.0.4) ou "ERRO#mensagem".
  function lerRespostaDoUpload (texto) {
    const limpo = textoDoHtml(texto).replace(/\n/g, ' ').trim()
    const partes = limpo.split('#')
    if (partes[0] === 'ERRO') return { erro: partes[1] || 'O SEI não aceitou o arquivo.' }
    if (partes.length < 5) return { erro: 'O SEI não aceitou o arquivo.' }
    return { nomeUpload: partes[0], nome: partes[1], tipo: partes[2], tamanho: partes[3], dataHora: partes[4] }
  }
  // v0.17.3: endereço do "Anexar Arquivo..." do SEI. O formulário frmAnexos só ganha o endereço quando o
  // script do SEI roda (new infraUpload('frmAnexos','…')); lido sem abrir a tela, ele vem vazio (erro 404).
  function enderecoDoUpload (html) {
    const achado = /new\s+infraUpload\(\s*['"]frmAnexos['"]\s*,\s*['"]([^'"]+)['"]/.exec(html || '')
    if (achado) return achado[1].replace(/&amp;/g, '&')
    const formulario = /<form[^>]*id=["']frmAnexos["'][^>]*>/i.exec(html || '')
    const acao = formulario && /\saction=["']([^"']+)["']/i.exec(formulario[0])
    return acao ? acao[1].replace(/&amp;/g, '&') : null
  }
  // Usuário e unidade que a página do documento externo põe na tabela de anexos (funcaoConclusao do SEI).
  function lerUsuarioDoUpload (html) {
    const achado = /infraFormatarTamanhoBytes\(arr\['tamanho'\]\)\s*,\s*'([^']*)'\s*,\s*'([^']*)'/.exec(html || '')
    return achado ? { idUsuario: achado[1], sigla: achado[2] } : { idUsuario: '', sigla: '' }
  }
  // Tamanho como o SEI mostra na tabela (só aparece na tela; o SEI usa o nome_upload).
  function formatarTamanho (bytes) {
    const n = Number(bytes) || 0
    if (n < 1024) return n + ' bytes'
    if (n < 1048576) return Math.round(n / 1024) + ' Kb'
    return (n / 1048576).toFixed(2).replace('.', ',') + ' Mb'
  }
  // Linha do campo escondido hdnAnexos (infraTabelaDinamica: colunas separadas por "±").
  function linhaDoAnexo (upload, { idUsuario, sigla }) {
    const escapar = valor => String(valor).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    return [upload.nomeUpload, upload.nome, upload.dataHora, upload.tamanho, formatarTamanho(upload.tamanho), idUsuario, sigla].map(escapar).join('±')
  }

  // v0.18.5 (pedido de 18/11/2026): o SICAF ou o Simples Nacional podem estar fora do ar. Sem nenhum passo
  // da busca por este tempo, a janela do SEI avisa e oferece pular o site ou cancelar (nunca cancela sozinha).
  const SEM_RESPOSTA_MS = 45000
  // Situação da busca para a janela do SEI: site da vez, CNPJ da vez e se está sem resposta.
  function andamentoDaBusca (tarefa, agora = Date.now()) {
    if (!tarefa) return { ativa: false }
    const noSicaf = tarefa.fase === 'sicaf'
    const lista = (noSicaf ? tarefa.faltam : tarefa.simplesFaltam) || []
    const posicao = (noSicaf ? tarefa.posicao : tarefa.simplesPosicao) || 0
    return {
      ativa: true,
      fase: noSicaf ? 'sicaf' : 'simples',
      cnpj: lista[posicao] || null,
      posicao: Math.min(posicao, lista.length),
      total: lista.length,
      semResposta: agora - (tarefa.ultimoPasso || agora) >= SEM_RESPOSTA_MS
    }
  }
  // Pula o resto do site da vez: cada CNPJ que faltava fica com o motivo (o documento não é incluído e a nota
  // continua pendente). Devolve 'simples' (ainda há Simples Nacional a consultar) ou 'fim'.
  function pularFase (tarefa, motivo) {
    if (tarefa.fase === 'sicaf') {
      for (const cnpj of tarefa.faltam.slice(tarefa.posicao)) tarefa.erros[cnpj] = motivo
      tarefa.posicao = tarefa.faltam.length
      tarefa.pesquisado = false
      return (tarefa.simplesFaltam || []).length ? 'simples' : 'fim'
    }
    for (const cnpj of (tarefa.simplesFaltam || []).slice(tarefa.simplesPosicao)) tarefa.simplesErros[cnpj] = motivo
    tarefa.simplesPosicao = (tarefa.simplesFaltam || []).length
    tarefa.simplesPesquisado = false
    tarefa.simplesMatriz = false
    return 'fim'
  }
  // v0.36.2 (pedido do usuário, 25/11/2026): antes de abrir as abas, a extensão confere se os sites respondem.
  // Qualquer resposta vale (até pedir login ou recusar a visita); erro do próprio site (500 a 599), não.
  const LIMITE_DA_RESPOSTA_MS = 10000
  function siteRespondeu (resposta) {
    return Boolean(resposta) && (resposta.type === 'opaqueredirect' || resposta.status < 500)
  }
  // Site que não respondeu e a pessoa escolheu pular antes da busca: nem abre, e cada CNPJ fica com o motivo.
  function pularAntes (tarefa, sites) {
    const motivo = nome => `Não consultado: o ${nome} não estava respondendo e você pulou.`
    if (sites.includes('sicaf')) {
      for (const cnpj of tarefa.faltam) tarefa.erros[cnpj] = motivo('SICAF')
      tarefa.faltam = []
      tarefa.fase = 'simples'
    }
    if (sites.includes('simples')) {
      for (const cnpj of tarefa.simplesFaltam) tarefa.simplesErros[cnpj] = motivo('Simples Nacional')
      tarefa.simplesFaltam = []
    }
    return tarefa
  }
  // Houve CNPJ sem PDF (site fora do ar, pulado, não encontrado): a aba aberta pela extensão é fechada.
  function buscaComErro (tarefa) {
    return Object.keys(tarefa.erros || {}).length + Object.keys(tarefa.simplesErros || {}).length > 0
  }

  // "1 nota sem SICAF" / "2 notas sem SICAF"
  // v0.37.0 (usuário, 26/11/2026, 2º pedido): botão da janela das notas: SICAF e Simples são por empresa (CNPJ),
  // o Instrumento de Cobrança é por nota. "Buscar SICAF e Simples de 1 empresa (2 notas)".
  // v0.38.0 (27/11/2026): com as caixas da janela, o texto diz o que foi marcado ("oQue"); sem SICAF nem
  // Simples marcados, não há busca: "Incluir TCU e Instrumento de Cobrança de 1 empresa (2 notas)".
  // v0.40.0 (etapa 2 do Instrumento de Cobrança): icNoSite = o Instrumento de Cobrança também é buscado no site.
  function textoDaBusca (marcadas, oQue = { sicaf: true, simples: true }) {
    const lista = marcadas || []
    const empresas = new Set(lista.map(nota => soDigitos(nota.cnpjEscolhido || nota.cnpj || '') || normalizar(nota.fornecedor) || nota.id)).size
    const deEmpresas = empresas === 1 ? 'de 1 empresa' : `de ${empresas} empresas`
    const notas = lista.length === 1 ? '1 nota' : `${lista.length} notas`
    const juntar = nomes => nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] : nomes[0]
    // v0.40.0 (D43): o TCU agora é buscado no site.
    const sites = [oQue.sicaf && 'SICAF', oQue.simples && 'Simples', oQue.tcu && 'TCU', oQue.icNoSite && oQue.anexo && 'Instrumento de Cobrança'].filter(Boolean)
    const outros = [!oQue.icNoSite && oQue.anexo && 'Instrumento de Cobrança'].filter(Boolean)
    if (!sites.length && !outros.length) return 'Marque o que incluir'
    return `${sites.length ? 'Buscar ' + juntar(sites) : 'Incluir ' + juntar(outros)} ${deEmpresas} (${notas})`
  }
  // v0.37.0 (usuário, 26/11/2026): a busca é uma por empresa; com a lista de notas, o texto conta as empresas
  // (CNPJ do ateste ou da nota; sem CNPJ, o nome) e diz quantas notas, quando são mais que as empresas.
  // v0.40.0 (D42): com a função do Instrumento de Cobrança ligada, conta também a nota sem ele ("anexoFeito"
  // falso): "2 notas sem Instrumento de Cobrança" ou "1 empresa sem SICAF, Simples ou Instrumento de Cobrança".
  function textoDoAviso (notas, { comIc = false } = {}) {
    // v0.17.6: o botão busca SICAF e Simples Nacional juntos.
    if (typeof notas === 'number') return notas === 1 ? '1 nota sem SICAF ou Simples' : `${notas} notas sem SICAF ou Simples`
    const lista = notas || []
    const faltaSite = nota => !(nota.temSicaf && nota.temConsulta)
    const faltaIc = nota => comIc && nota.anexoFeito === false
    if (lista.length && comIc && !lista.some(faltaSite)) return lista.length === 1 ? '1 nota sem Instrumento de Cobrança' : `${lista.length} notas sem Instrumento de Cobrança`
    const sem = lista.some(faltaIc) ? 'sem SICAF, Simples ou Instrumento de Cobrança' : 'sem SICAF ou Simples'
    const empresas = new Set(lista.map(nota => nota.cnpj || nota.cnpjNota || normalizar(nota.fornecedor) || nota.id)).size
    const textoEmpresas = empresas === 1 ? '1 empresa ' + sem : `${empresas} empresas ${sem}`
    return lista.length > empresas ? `${textoEmpresas} (${lista.length} notas)` : textoEmpresas
  }

  const api = {
    nomeDoTcu,
    LIMITE_DA_RESPOSTA_MS, siteRespondeu, pularAntes,
    UNIDADE_CGOC, CNPJ_CAMPUS_PALMAS, funcaoLigada, ehCgoc, DOCUMENTOS_CNPJ, NOMES_DOCUMENTOS_CNPJ, documentosDoCnpj, documentosEmTexto, textoDoBotaoCnpj,
    soDigitos, raizDoCnpj, cnpjValido, formatarCnpj, mascaraCnpj, ehDoIfto, cnpjMatriz, acharCnpjs, cnpjDaSelecao,
    normalizar, mesmoNumero, textoDoHtml, nomesParecidos,
    documentoDoEndereco, anexosDaNota, notaDaArvore, notasDaSelecao, notaPeloNumeroSei, jaTemNoTrecho, matrizDaFilial,
    tipoNaArvore, processoDeContrato, numeroSei, lerRotuloDaNota, numeroDoIc, trechoPendente, consultasDaNota, lerAteste, empenhoDaNota, conferirEmpenho, valorDaNota, dataDoAteste, situacaoDoProcesso, textoDoAviso, textoDaBusca,
    cnpjsDaNota, notaSemTexto, empenhosDoTexto, valorTotalDoTexto, nomeNoTexto, conferirNota, confirmacoesNecessarias, caixasIniciais, caixasDoProcesso, guardarCaixas, caixasParaGuardar, agruparPorFornecedor,
    URL_CONSULTA_SICAF, URL_INICIO_SICAF, URL_LOGIN_COMPRAS, URL_AREA_DE_TRABALHO, ORIGENS_COMPRAS, ORIGENS_GOVBR, paginaDoCompras, nomeDoArquivo, lerLinhaDoResultado, lerPdfDoSicaf, paraBase64, deBase64,
    nomeNaArvore, nomeDoSicaf, nomeDoAnexo, documentosParaIncluir, semPdfNomeados, nomeDoDocumento, cnpjsPeloNome, doFornecedor, aproveitarEmBranco, destinosNoProcesso, nomeDoItem, lerRespostaDoUpload, enderecoDoUpload, lerUsuarioDoUpload, formatarTamanho, linhaDoAnexo,
    SEM_RESPOSTA_MS, andamentoDaBusca, pularFase, buscaComErro
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { sicaf: api })
})(globalThis)
