// v0.49.0 (spec ateste-nao-confiavel, etapa 1): a nota de empenho (PDF do SIAFI, "Impressão Completa") é a verdade.
// Regras puras: ler o texto do PDF (como o pdf.js entrega, ou pdftotext), escolher a versão mais recente e
// comparar com a nota fiscal e com o ateste (D6, D7, D8), devolvendo avisos curtos. Nada aparece na tela aqui.
(function (raiz) {
  const noNode = typeof module !== 'undefined' && module.exports
  const sicaf = noNode ? require('./sicaf.js') : raiz.ExtensaoIFTO.sicaf
  const ajudas = noNode ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const folha = noNode ? require('./folha-encaminhamento.js') : raiz.ExtensaoIFTO.folhaEncaminhamento
  const { soDigitos, posicaoNoAteste, empenhoDaNota, cnpjValido, ehDoIfto, formatarCnpj, cnpjsDaNota, notaSemTexto, nomesParecidos, nomeNoTexto, empenhosDoTexto, numeroSei, valorTotalDoTexto, criarAvisos } = sicaf

  // D8: material = 339030 e 449052; qualquer outra natureza é serviço.
  const NATUREZAS_DE_MATERIAL = ['339030', '449052']
  const VALOR = '(?:\\d{1,3}(?:\\.\\d{3})+|\\d+),\\d{2}'

  // "1.234,56" → 123456 (centavos).
  const emCentavos = ajudas.centavos // v0.57.2: comum/ajudas.js

  // v0.60.15: o valor de cada subelemento, pelos itens da lista ("001   141,96 Item compra…"). O cabeçalho do subelemento
  // se repete em cada página, e o item cortado entre duas páginas também (vale uma vez). Só vale se a soma for o total do empenho; senão null.
  function lerSubelementosDoPdf (texto, total) {
    const itens = []
    let atual = ''
    for (const achado of texto.matchAll(new RegExp(`Subelemento (\\d{1,3}) - |^ ?(\\d{3}) (${VALOR})(?!\\d)`, 'gm'))) {
      if (achado[1]) atual = achado[1]
      else if (atual) itens.push({ codigo: atual, item: achado[2], valor: emCentavos(achado[3]) })
    }
    const valores = new Map()
    for (const { codigo, valor } of ajudas.semRepetir(itens, item => `${item.codigo} ${item.item}`)) valores.set(codigo, (valores.get(codigo) || 0) + valor)
    const lista = [...valores].map(([codigo, valor]) => ({ codigo, valor }))
    return lista.length && lista.reduce((soma, sub) => soma + sub.valor, 0) === total ? lista : null
  }

  // Lê o texto de um PDF de nota de empenho. Sem ser uma nota de empenho (ou sem o número): null.
  function lerNotaEmpenho (texto) {
    const t = String(texto || '').replace(/[ \t ]+/g, ' ')
    if (!/Nota de Empenho/i.test(t)) return null
    // Cabeçalho "Ano Tipo Número": "2026 NE 103" (a descrição do empenho escreve "2026NE103" junto).
    const numeroNoPdf = /\b(20\d{2}) NE (\d{1,6})\b/.exec(t)
    if (!numeroNoPdf) return null
    const numero = `${numeroNoPdf[1]}NE${Number(numeroNoPdf[2])}`

    // "Data de Emissão / Tipo / Processo / Taxa de Câmbio / Valor": a primeira linha com o tipo do empenho.
    const cabecalho = new RegExp(`(\\d{2}/\\d{2}/\\d{4}) (Ordin[áa]rio|Estimativo|Global) (?:(\\S+) )?\\d+,\\d{4} (${VALOR})(?!\\d)`).exec(t)
    let cnpj = ''
    let empresa = ''
    for (const achado of t.matchAll(/(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}) ([A-ZÀ-Ú0-9][^\n]*)/g)) {
      const digitos = ajudas.soDigitos(achado[1])
      if (cnpjValido(digitos) && !ehDoIfto(digitos)) { cnpj = digitos; empresa = achado[2].trim(); break }
    }
    const natureza = (/\b\d \d{5,6} \d{10} (\d{6})\b/.exec(t) || /\b(\d{6}) - [A-ZÀ-Ú]/.exec(t) || [])[1] || ''

    // Versão e data/hora da operação ("Versão Data/Hora Operação"): a única data com segundos.
    const quando = /\b(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})\b/.exec(t)
    const versao = (/\b(\d{3}) \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}\b/.exec(t) || /\bde \d+ (\d{3})\b/.exec(t) || [])[1] || ''

    // Total da lista de itens de cada natureza (repetido em cada página: vale a primeira vez de cada uma).
    const totais = new Map()
    for (const achado of t.matchAll(new RegExp(`\\b(\\d{6}) - [^\\d\\n]*?(${VALOR})(?!\\d)`, 'g'))) if (!totais.has(achado[1])) totais.set(achado[1], emCentavos(achado[2]))
    const totalDaLista = [...totais.values()].reduce((soma, valor) => soma + valor, 0)

    const valor = cabecalho ? cabecalho[4] : ''
    return {
      numero,
      cnpj,
      empresa,
      valor,
      valorCentavos: valor ? emCentavos(valor) : 0,
      subelementos: valor ? lerSubelementosDoPdf(t, emCentavos(valor)) : null,
      natureza,
      tipo: NATUREZAS_DE_MATERIAL.includes(natureza) ? 'material' : 'servico',
      versao,
      dataHora: quando ? `${quando[1]}/${quando[2]}/${quando[3]} ${quando[4]}:${quando[5]}:${quando[6]}` : '',
      // Para ordenar: ano, mês, dia, hora, minuto, segundo.
      quando: quando ? Number(quando[3] + quando[2] + quando[1] + quando[4] + quando[5] + quando[6]) : 0,
      emissao: cabecalho ? cabecalho[1] : '',
      // v0.64.0 (D14): Ordinário, Estimativo ou Global ("tipo" já diz material ou serviço).
      modalidade: cabecalho ? cabecalho[2].replace('Ordinario', 'Ordinário') : '',
      processo: cabecalho && cabecalho[3] && /^\d{5}\./.test(cabecalho[3]) ? cabecalho[3] : '',
      // v0.64.0: os itens (quantidade, unitário e total, em centavos), para comparar o valor unitário.
      itens: [...t.matchAll(new RegExp(`Inclus[ãa]o (\\d+,\\d+) (\\d[\\d.]*,\\d{2,4}) (${VALOR})(?!\\d)`, 'g'))].map(achado => ({ quantidade: ajudas.numeroBr(achado[1]), unitario: Math.round(ajudas.numeroBr(achado[2]) * 100), total: emCentavos(achado[3]) })),
      // D5: o "Valor" do cabeçalho deve ser o atual; confere com o "Total da Lista" (null = não deu para conferir).
      valorConfere: totalDaLista && valor ? totalDaLista === emCentavos(valor) : null
    }
  }

  // D5: de várias notas do mesmo empenho (versões, reforços), a mais recente (maior versão; empate: data/hora).
  function maisRecente (notas) {
    const lista = (notas || []).filter(Boolean)
    return lista.reduce((melhor, nota) => {
      if (!melhor) return nota
      const a = Number(nota.versao) || 0
      const b = Number(melhor.versao) || 0
      return a > b || (a === b && nota.quando > melhor.quando) ? nota : melhor
    }, null)
  }

  // D3: os empenhos a procurar na árvore, no formato "2026NE18": o da nota fiscal (vale mais, D2) e o do ateste, sem repetir.
  // Dois números diferentes (D3b): os dois PDFs são lidos.
  function numerosParaProcurar (texto, ateste, nota = {}) {
    const lista = [...(notaSemTexto(texto) ? [] : empenhosDoTexto(texto)), empenhoDaNota(ateste, nota)]
    return [...new Set(lista.map(numero => folha.empenhoCurto(numero)).filter(Boolean))]
  }

  // v0.59.1 (spec empenho-mais-antigo-com-saldo): o empenho que o ateste liga a esta nota; sem ligação certa, só o único
  // que ele cita. Vários diferentes e nenhum ligado à nota: ''.
  function empenhoLigadoNoAteste (ateste, nota) {
    if (!ateste) return ''
    const posicao = posicaoNoAteste(ateste, nota)
    const ligado = posicao >= 0 && !(ateste.empenhoDuvidoso || []).includes(posicao) ? (ateste.empenhoDasNotas || [])[posicao] : ''
    const citados = [...new Set(ateste.empenhos || [])]
    return ligado || (citados.length === 1 ? citados[0] : '')
  }

  // v0.59.1: o empenho citado para a nota: escolhido pela pessoa na janela do SEI, ligado no ateste ou escrito na nota.
  // O PDF que veio marcado sozinho só vale se o número dele for citado (o achado pelo nome na árvore não cita).
  // dados: nota.empenhoDados (janela do SEI). Devolve { numero, tambem: [os outros marcados], deFora }.
  function empenhoCitado ({ texto = '', ateste = null, nota = {}, dados = null } = {}) {
    if (dados && dados.foraDoProcesso && !dados.foraDoProcesso.doAteste) return { numero: '', tambem: [], deFora: true }
    const escolhido = dados && dados.escolhido
    const doPdf = escolhido ? (escolhido.numeros || [escolhido.numero]).map(folha.empenhoCurto) : []
    if (dados && dados.daPessoa && doPdf.length) return { numero: doPdf[0], tambem: doPdf.slice(1), deFora: false }
    const daNota = notaSemTexto(texto) ? [] : [...new Set(empenhosDoTexto(texto))]
    const citados = [empenhoLigadoNoAteste(ateste, nota), daNota.length === 1 ? daNota[0] : ''].map(folha.empenhoCurto).filter(Boolean)
    return { numero: citados.includes(doPdf[0]) ? doPdf[0] : citados[0] || '', tambem: [], deFora: false }
  }

  // v0.55.2 (processo 23236.021488/2026-98): nem a nota nem o ateste citavam o empenho, mas a árvore tinha
  // "Empenho 2026NE000211 Contrato 45_2026". Números de empenho dos nomes dos documentos, sem repetir.
  // v0.55.7: do mais novo para o mais antigo (2026NE11 esgotado antes do 2026NE116): no empate vale o mais novo.
  const empenhosDaArvore = documentos => [...new Set([...(documentos || [])].reverse().filter(doc => /empenho/i.test(doc.rotulo)).map(doc => folha.empenhoCurto(doc.rotulo)).filter(Boolean))]

  // D3: os documentos da árvore cujo nome tem o número do empenho (todos: versões e reforços, D5).
  const documentosDoEmpenho = (documentos, numero) => (documentos || []).filter(doc => folha.empenhoCurto(doc.rotulo) === folha.empenhoCurto(numero))

  // v0.55.6: o que a pessoa digitou no campo do empenho: o número SEI ("3426736") ou o link copiado do SEI
  // ("#{3706982|3426736}#" = código interno e número). Com o código, a Folha recebe o link; sem ele, só o número.
  function refDoSeiDigitado (texto) {
    const link = /#\{\s*(\d+)\s*\|\s*(\d+)[^}]*\}#/.exec(String(texto || ''))
    return link ? { id: link[1], numero: link[2] } : { id: '', numero: soDigitos(texto) }
  }

  // D4: o documento da árvore com o número SEI digitado (null = não está no processo).
  function documentoPeloNumeroSei (documentos, texto) {
    const sei = soDigitos(texto)
    return sei.length < 6 ? null : (documentos || []).find(doc => numeroSei(doc.rotulo) === sei) || null
  }

  // D3b: de vários empenhos lidos, o que mais confere com a nota fiscal e o ateste: CNPJ igual (2 pontos) e valor da nota
  // dentro do valor do empenho (1 ponto). Devolve do que mais confere ao que menos, com os motivos.
  function ordenarPorConferencia (empenhos, { texto = '', ateste = null } = {}) {
    const cnpjs = [...(notaSemTexto(texto) ? [] : cnpjsDaNota(texto)), ...(ateste && ateste.cnpj ? [ateste.cnpj] : [])]
    const total = notaSemTexto(texto) ? '' : valorTotalDoTexto(texto)
    const valor = total ? emCentavos(total) : 0
    return (empenhos || []).map((empenho, posicao) => {
      const cnpjCerto = Boolean(empenho.cnpj) && cnpjs.includes(empenho.cnpj)
      const valorCerto = Boolean(valor) && valor <= empenho.valorCentavos
      return { empenho, cnpjCerto, valorCerto, pontos: (cnpjCerto ? 2 : 0) + (valorCerto ? 1 : 0), posicao }
    }).sort((a, b) => b.pontos - a.pontos || a.posicao - b.posicao)
  }

  // Compara o empenho com a nota fiscal (texto do PDF) e o ateste (item de lerAteste ou null).
  // Devolve { avisos, cnpjConferido }; avisos como os de conferirNota: { nivel: 'vermelho' | 'amarelo', texto, duplo? }.
  // v0.60.10: nota só em imagem: o CNPJ vem da chave e o valor, da nota lida no site oficial (portal).
  function conferirComEmpenho (empenho, { texto = '', ateste = null, numeroNota = '', chave = null, portal = null } = {}) {
    if (!empenho) return { avisos: [], cnpjConferido: false }
    const { avisos, vermelho, amarelo } = criarAvisos()
    const comTexto = !notaSemTexto(texto)
    let cnpjConferido = false

    // D6: CNPJ (igual) e empresa (parecida: o PDF pode cortar o nome, "…ESPORTIVOS LTD").
    const daNota = comTexto ? cnpjsDaNota(texto)[0] || '' : (chave && chave.cnpj) || ''
    if (daNota && empenho.cnpj) {
      if (daNota !== empenho.cnpj) vermelho(`CNPJ diferente da nota de empenho: nota ${formatarCnpj(daNota)}, empenho ${formatarCnpj(empenho.cnpj)}.`, true, true)
      else cnpjConferido = true
    }
    if (comTexto) {
      if ((!daNota || daNota === empenho.cnpj) && empenho.empresa && !nomeNoTexto(empenho.empresa, texto)) amarelo('Empresa diferente da nota de empenho.')
      const daNotaEmpenhos = empenhosDoTexto(texto)
      if (daNotaEmpenhos.length && !daNotaEmpenhos.includes(empenho.numero)) vermelho(`Empenho diferente: nota ${daNotaEmpenhos[0]}, nota de empenho ${empenho.numero}.`)
    }
    if (ateste) {
      if (ateste.cnpj && empenho.cnpj && ateste.cnpj !== empenho.cnpj) {
        vermelho(`CNPJ diferente da nota de empenho: ateste ${formatarCnpj(ateste.cnpj)}, empenho ${formatarCnpj(empenho.cnpj)}.`, true, true)
        cnpjConferido = false
      } else if (ateste.empresa && empenho.empresa && !nomesParecidos(ateste.empresa, empenho.empresa)) amarelo('Empresa do ateste diferente da nota de empenho.')
      const doAteste = ateste.empenhos || []
      if (doAteste.length && !doAteste.includes(empenho.numero)) vermelho(`Empenho diferente: ateste ${doAteste.join(', ')}, nota de empenho ${empenho.numero}.`)
    }

    // D7: o valor da nota maior que o do empenho. Menor está certo (entrega parcial, várias notas por empenho).
    // Sem o total da nota (imagem, rótulo desconhecido), vale o valor do ateste.
    const totalDaNota = comTexto ? valorTotalDoTexto(texto) : (portal && portal.valor) || ''
    const valores = totalDaNota ? [totalDaNota] : ((ateste && ateste.valores) || [])
    const dela = numeroNota ? `Nota ${numeroNota}` : 'Nota'
    // v0.64.0 (E2): valor 0,00 é empenho anulado; sem o valor ("") é que não foi lido.
    if (empenho.valor && !empenho.valorCentavos) {
      vermelho(`Empenho ${empenho.numero} anulado.`, false, true)
    } else {
      const acima = empenho.valorCentavos ? valores.find(valor => emCentavos(valor) > empenho.valorCentavos) : ''
      if (acima) {
        const texto = `${dela} (R$ ${acima}) acima do empenho ${empenho.numero} (R$ ${empenho.valor})`
        // v0.64.0 (D14): material em empenho Ordinário ou Global não tem reforço.
        if (empenho.tipo === 'material' && empenho.modalidade !== 'Estimativo') {
          vermelho(texto + '.', false, true)
        } else amarelo(texto + ': precisa de reforço.')
      }
    }
    return { avisos, cnpjConferido }
  }

  // Etapa 3: a conferência da nota fiscal com o ateste (sicaf.conferirNota) e com a nota de empenho (D2: o PDF do empenho
  // vale mais). empenho = lerNotaEmpenho ou null. Devolve o mesmo que conferirNota, mais cnpjDoEmpenho e cnpjConferido.
  // CNPJ: o do empenho vem escolhido; se a nota ou o ateste trazem outro, a pessoa escolhe (escolher).
  // D10: nota sem texto (imagem) usa os dados do empenho; sem empenho, o do ateste, com aviso vermelho.
  function conferirNotaComEmpenho (texto, ateste, empenho, { naoLeu = false, numeroNota = '', chave = null, portal = null, nota = null, lida = null } = {}) {
    const resultado = sicaf.conferirNota(texto, ateste, { naoLeu, chave, portal, nota, lida })
    const semTexto = notaSemTexto(texto)
    resultado.cnpjDoEmpenho = empenho && empenho.cnpj ? empenho.cnpj : ''
    resultado.cnpjConferido = false
    if (!empenho) {
      if (semTexto && !naoLeu) resultado.avisos = resultado.avisos.map(aviso => /imagem/.test(aviso.texto) ? { nivel: 'vermelho', texto: 'Nota em imagem e sem nota de empenho: CNPJ só do ateste.' } : aviso)
      return resultado
    }
    if ((semTexto && !chave) || naoLeu) {
      // D10: o aviso amarelo da imagem (ou do PDF que não abriu) dá lugar ao CNPJ da nota de empenho.
      resultado.avisos = resultado.avisos.filter(aviso => !/imagem|Não consegui ler a nota/.test(aviso.texto))
      resultado.avisos.unshift({ nivel: 'amarelo', texto: semTexto ? 'Nota em imagem: usei o CNPJ da nota de empenho.' : 'Não consegui ler a nota: usei o CNPJ da nota de empenho.' })
    }
    const { avisos, cnpjConferido } = conferirComEmpenho(empenho, { texto: naoLeu ? '' : texto, ateste, numeroNota, chave, portal })
    // v0.64.0 (D12): o CNPJ do ateste diferente sai uma vez (nota e empenho iguais dizem a mesma coisa).
    const jaAvisado = resultado.avisos.some(aviso => /^CNPJ diferente: nota /.test(aviso.texto)) && resultado.cnpj === empenho.cnpj
    resultado.avisos.push(...(jaAvisado ? avisos.filter(aviso => !/^CNPJ diferente da nota de empenho: ateste /.test(aviso.texto)) : avisos))
    resultado.cnpjConferido = cnpjConferido
    if (empenho.cnpj) {
      resultado.opcoes = [...new Set([empenho.cnpj, ...resultado.opcoes])]
      resultado.escolher = resultado.opcoes.length > 1
      resultado.cnpj = empenho.cnpj
    }
    return resultado
  }

  // D9 (Folha de Encaminhamento): o que o PDF do empenho e o ateste dizem diferente. empresa e numero do ateste (ou da nota);
  // o nome é comparado como no Sicaf (erro de digitação, nome cortado no PDF). { empresa: bool, numero: bool }.
  function diferencasComEmpenho (empenho, { empresa = '', numero = '' } = {}) {
    if (!empenho) return { empresa: false, numero: false }
    return {
      empresa: Boolean(empresa && empenho.empresa && !nomesParecidos(empresa, empenho.empresa)),
      numero: Boolean(numero && !(empenho.numeros || [empenho.numero]).includes(folha.empenhoCurto(numero)))
    }
  }

  // v0.55.2 (pedido do usuário, contrato 48/2026 com 3 empenhos): a pessoa marca mais de um empenho da empresa. Vira um
  // empenho só para a conferência: valor = soma, número = "A e B"; CNPJ, empresa e documento são do primeiro.
  // v0.64.0 (D14): com um Estimativo entre eles, o conjunto é tratado como Estimativo.
  // numeros = cada número; partes = os empenhos lidos (para marcar de novo na janela). Um só: devolve ele mesmo.
  function juntarEmpenhos (lista) {
    const partes = (lista || []).filter(Boolean)
    if (partes.length < 2) return partes[0] || null
    const numeros = partes.map(parte => parte.numero)
    const centavos = partes.reduce((soma, parte) => soma + (parte.valorCentavos || 0), 0)
    const reais = ajudas.numeroComMilhar(Math.floor(centavos / 100))
    const numero = ajudas.listaEmTexto(numeros)
    return { ...partes[0], ...(partes.some(parte => parte.modalidade === 'Estimativo') ? { modalidade: 'Estimativo' } : {}), numero, numeros, partes, valorCentavos: centavos, valor: `${reais},${String(centavos % 100).padStart(2, '0')}` }
  }

  // v0.60.15: { '2026NE172': [{ codigo, valor }] } dos PDFs lidos para a nota (dados = o que notaEmpenhoArvore.procurar
  // devolve). A tela do Instrumento de Cobrança usa quando o SIAFI não dá os saldos.
  function subelementosDosPdfs (dados) {
    const { achados = [], escolhido = null } = dados || {}
    const lidos = [...achados.map(achado => achado.empenho), ...(escolhido ? escolhido.partes || [escolhido] : [])]
    return Object.fromEntries(lidos.filter(empenho => empenho && empenho.subelementos).map(empenho => [empenho.numero, empenho.subelementos]))
  }

  const api = { subelementosDosPdfs, empenhoCitado, juntarEmpenhos, lerNotaEmpenho, maisRecente, conferirComEmpenho, conferirNotaComEmpenho, diferencasComEmpenho, numerosParaProcurar, empenhosDaArvore, documentosDoEmpenho, documentoPeloNumeroSei, refDoSeiDigitado, ordenarPorConferencia }
  if (noNode) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { notaEmpenho: api })
})(globalThis)
