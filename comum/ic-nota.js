// v0.50.0 (spec dividir-instrumento-cobranca, etapa 1): leitura da nota para o Instrumento de Cobrança (modelo, número, emissão,
// referência, valor, optante pelo Simples e o resumo para a janela do SEI), sem página. Só mudou de lugar.
(function (raiz) {
  const { doisDigitos, nossoNumeroDoBoleto, valorDeCentavos, semAcento, textoDoValorLiquido } = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const { chaveDaNota, numeroDaChaveNfse } = typeof module !== 'undefined' && module.exports ? require('./chave-nota.js') : raiz.ExtensaoIFTO.chaveNota // v0.54.0: mudou para comum/chave-nota.js
  const { simples, semZeros, centavos } = typeof module !== 'undefined' && module.exports ? require('./ic-contratos.js') : raiz.ExtensaoIFTO.icContratos

  // ---------- Etapa 4a (v0.41.0, spec instrumento-cobranca-preencher): dados da nota para preencher o cadastro ----------
  // O texto do PDF vem do pdf.js: rótulos e valores podem aparecer em ordem diferente da página, então cada dado
  // tem uma regra por modelo, com uma saída de reserva. O que não for lido fica de fora (a pessoa preenche, F11).
  const MESES = Object.freeze({ JANEIRO: 1, FEVEREIRO: 2, MARCO: 3, ABRIL: 4, MAIO: 5, JUNHO: 6, JULHO: 7, AGOSTO: 8, SETEMBRO: 9, OUTUBRO: 10, NOVEMBRO: 11, DEZEMBRO: 12 })
  const DATA = '(\\d{2}/\\d{2}/\\d{4})'
  const SEM_DATA = '(?:(?!\\d{2}/\\d{2}/\\d{4})[\\s\\S]){0,250}?'
  const TIPO_DO_INSTRUMENTO = Object.freeze({ nfe: 'Nota Fiscal Eletrônica', nfse: 'Nota Fiscal', fatura: 'Fatura', boleto: 'Boleto Bancário' })

  // Modelo da nota (F5): DANFE/NF-e, NFS-e (nacional, de Palmas ou de outro município) ou Fatura; null = outro.
  function modeloDaNota (texto) {
    if (texto && texto.resumo === true) return texto.nota.modelo || null
    const t = simples(texto).replace(/\s+/g, ' ')
    if (/\bDANFE\b/.test(t)) return 'nfe'
    if (/NFS-?E\b|NOTA FISCAL (?:DE|ELETRONICA DE) SERVICO/.test(t)) return 'nfse'
    if (/\bFATURA\b/.test(t)) return 'fatura'
    // v0.47.0 (usuário, 05/12/2026): o valor do boleto (CIEE) vem de "Valor do Documento".
    // v0.55.5 (usuário, 15/12/2026): o tipo no Instrumento de Cobrança é "Boleto Bancário", não "Fatura".
    if (/VALOR DO DOCUMENTO/.test(t)) return 'boleto'
    return null
  }
  function primeiraDataDepois (texto, rotulo) {
    const achado = new RegExp(rotulo + SEM_DATA + DATA, 'i').exec(String(texto || ''))
    return achado ? achado[achado.length - 1] : ''
  }
  function emissaoDaNota (texto, modelo) {
    // v0.55.5: no boleto, a emissão é a "Data do Documento" (a primeira data do texto é o vencimento).
    if (modelo === 'boleto') {
      const doDocumento = primeiraDataDepois(texto, 'DATA DO DOCUMENTO')
      if (doDocumento) return doDocumento
    }
    const comHora = /(\d{2}\/\d{2}\/\d{4})\s+\d{2}:\d{2}/.exec(String(texto || ''))
    if (modelo === 'nfse' && comHora) return comHora[1]
    const rotulada = primeiraDataDepois(texto, 'EMISS[ÃA]O')
    if (rotulada) return rotulada
    return comHora ? comHora[1] : ''
  }
  // Período da nota (D31): "Período: OUTUBRO/2026", "PERÍODO: 25.08.26 a 25.09.26", "referente 01/10/2026 a 31/10/2026";
  // reserva: competência ("11/2026" ou "03/11/2026"); por último o mês da emissão. { mes, ano, origem }.
  function referenciaDaNota (texto, emissao = '') {
    const t = String(texto || '').replace(/\s+/g, ' ')
    const porNome = /PER[IÍ]ODO\s*(?:DE\s*)?:?\s*([A-ZÇa-zç]+)\s*(?:\/|DE)\s*(\d{4})/i.exec(t)
    const mesDoNome = porNome ? MESES[simples(porNome[1])] : null
    if (mesDoNome) return { mes: mesDoNome, ano: Number(porNome[2]), origem: 'periodo' }
    const faixa = /(?:PER[IÍ]ODO|REFERENTE)\s*(?:DE|A)?\s*:?\s*(\d{2})[/.](\d{2})[/.](\d{2,4})\s*(?:A|À|AO|-|ATE)\s*(\d{2})[/.](\d{2})[/.](\d{2,4})/i.exec(t)
    if (faixa) {
      const ano = Number(faixa[6]) < 100 ? 2000 + Number(faixa[6]) : Number(faixa[6])
      return { mes: Number(faixa[5]), ano, origem: 'periodo', viraMes: faixa[2] !== faixa[5] }
    }
    const competencia = /COMPET[ÊE]NCIA[^0-9]{0,150}?(?:(\d{2})\/(\d{2})\/(\d{4})|(\d{2})\/(\d{4}))/i.exec(t)
    if (competencia) return competencia[1] ? { mes: Number(competencia[2]), ano: Number(competencia[3]), origem: 'competencia' } : { mes: Number(competencia[4]), ano: Number(competencia[5]), origem: 'competencia' }
    const daEmissao = /^\d{2}\/(\d{2})\/(\d{4})$/.exec(emissao)
    return daEmissao ? { mes: Number(daEmissao[1]), ano: Number(daEmissao[2]), origem: 'emissao' } : null
  }
  // Valor total da nota ("42.705,02"): o primeiro valor depois do rótulo de cada modelo.
  const ROTULOS_DO_VALOR = Object.freeze({
    nfe: ['VALOR TOTAL:', 'VALOR TOTAL DA NOTA'],
    nfse: ['VALOR DOS SERVI[ÇC]OS \\(R\\$\\)', 'VALOR DA OPERA[ÇC][ÃA]O ?/ ?SERVI[ÇC]O', 'VALOR TOTAL DA NFS-?E', 'VALOR TOTAL DA NOTA', 'VALOR (?:DO )?SERVI[ÇC]O'],
    fatura: ['TOTAL DA FATURA(?: N[º°o]? ?\\d+)?[^0-9]{0,10}R\\$', 'TOTAL DA FATURA \\d+\\.\\d+', 'TOTAL DA FATURA[^0-9]{0,60}', 'VALOR'],
    boleto: ['VALOR DO DOCUMENTO', 'VALOR COBRADO']
  })
  const emCentavos = valor => centavos(valor) || 0
  function valorNoTexto (texto, modelo) {
    const t = String(texto || '').replace(/\s+/g, ' ')
    if (modelo === 'nfe') {
      // DANFE: os valores vêm em linha, depois de todos os rótulos; o total da nota é o maior do quadro do imposto.
      const NUMEROS = /(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}/g
      const quadro = /C[ÁA]LCULO DO IMPOSTO(.*?)TRANSPORTADOR/i.exec(t)
      let valores = quadro ? [...quadro[1].matchAll(NUMEROS)].map(achado => achado[0]) : []
      // v0.51.1 (T432, NOTA_1-SEI-3400582.pdf): o pdf.js pode pôr os valores do quadro ANTES do título "CÁLCULO DO IMPOSTO".
      if (!valores.length) {
        const antes = /DESTINAT[ÁA]RIO ?\/ ?REMETENTE(.*?)C[ÁA]LCULO DO IMPOSTO/i.exec(t)
        if (antes) valores = [...antes[1].matchAll(NUMEROS)].map(achado => achado[0])
      }
      const maior = valores.sort((a, b) => emCentavos(b) - emCentavos(a))[0]
      if (maior && emCentavos(maior) > 0) return maior
    }
    for (const rotulo of ROTULOS_DO_VALOR[modelo] || []) {
      const achado = new RegExp(rotulo + '[^0-9]{0,160}?((?:\\d{1,3}(?:\\.\\d{3})+|\\d+),\\d{2})', 'i').exec(t)
      if (achado) return achado[1]
    }
    return ''
  }
  // v0.47.0 (usuário, 05/12/2026, spec ic-valor-bruto): o Instrumento de Cobrança leva o valor BRUTO (antes de impostos,
  // retenções e descontos). Lista ordenada: bruto pelo texto → bruto pela posição → rótulos de hoje (valorNoTexto).
  const VALOR_BR = '((?:\\d{1,3}(?:\\.\\d{3})+|\\d+),\\d{2})'
  const ROTULOS_BRUTO_TEXTO = Object.freeze([
    ['Bruto s/imp.', /BRUTO\s*S\s*\/\s*IMP\.?\s*:?\s*(?:R\$\s*)?/],
    ['VL BRUTO', /\bVL\.?\s*BRUTO(?:\s+FATURA)?[\s.:]*(?:R\$\s*)?/],
    // Sem "NFS-e" (faturas de telefone): o fim da frase não pode ser "S" nem "-".
    ['VALOR TOTAL NF', /VALOR TOTAL NF(?![S-])[^0-9]{0,160}?/]
  ])
  const ROTULOS_BRUTO_POSICAO = Object.freeze([['Vl. Total Serviços', [/^VL\.?\s*TOTAL SERVI[ÇC]OS$/i, /^VL\.?\s*TOTAL PAGAR$/i]]])
  const REGUA_TOTAL_DA_TABELA = [/^TOTAL$/i]
  const lerBrutoNoTexto = (texto, boleto) => {
    const t = String(texto || '').replace(/\s+/g, ' ')
    const rotulos = boleto ? [...ROTULOS_BRUTO_TEXTO, ['Valor do Documento', /VALOR DO DOCUMENTO[^0-9]{0,40}?/]] : ROTULOS_BRUTO_TEXTO
    for (const [nome, rotulo] of rotulos) {
      const achado = new RegExp(rotulo.source + VALOR_BR, 'i').exec(t)
      if (achado && (centavos(achado[1]) || 0) > 0) return { valor: achado[1], rotulo: nome }
    }
    return null
  }
  // modelo, itens: a posição vale onde o texto vem fora de ordem (5971) ou onde o rótulo se repete (energia: "Total" da
  // tabela de custos, só em fatura e depois dos outros rótulos de bruto).
  function valorBruto (texto, itens = null, modelo = '') {
    const boleto = modelo === 'boleto'
    const doTexto = lerBrutoNoTexto(texto, boleto)
    if (doTexto) return doTexto
    for (const [nome, rotulos] of ROTULOS_BRUTO_POSICAO) {
      const achado = valorPerto(itens, rotulos, FORMATOS.valor)
      if (achado && (centavos(achado[1]) || 0) > 0) return { valor: achado[1], rotulo: nome + ' (posição)' }
    }
    if (modelo === 'fatura') {
      const achado = valorPerto(itens, REGUA_TOTAL_DA_TABELA, FORMATOS.valor, { soAoLado: true })
      if (achado && (centavos(achado[1]) || 0) > 0) return { valor: achado[1], rotulo: 'Total da tabela (posição)' }
    }
    return null
  }
  // Maior valor em dinheiro do texto ("11.261,99"): só para o aviso; ignora "3,371930", "13078.95", datas e CNPJ.
  function maiorValorDoTexto (texto) {
    const todos = [...String(texto || '').matchAll(/(?<![\d.,])(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}(?![\d,])/g)].map(achado => centavos(achado[0]) || 0)
    const maior = Math.max(0, ...todos)
    return maior > 0 ? valorDeCentavos(maior) : ''
  }
  // Valor líquido (depois de desconto e retenção), para não avisar quando o ateste traz esse valor.
  function valoresLiquidosDaNota (texto, itens, outros = []) {
    const t = String(texto || '').replace(/\s+/g, ' ')
    const lista = [...outros]
    for (const rotulo of [/VL\.?\s*L[IÍ]QUIDO[\s.:]*(?:R\$\s*)?/, /VALOR L[IÍ]QUIDO[^0-9]{0,40}?/, /TOTAL A PAGAR[\s.:]*(?:R\$\s*)?/, /VALOR DO DOCUMENTO[^0-9]{0,40}?/]) {
      const achado = new RegExp(rotulo.source + VALOR_BR, 'i').exec(t)
      if (achado) lista.push(achado[1])
    }
    const daPosicao = valorPerto(itens, [/^(?:\(=\)\s*)?VALOR DO DOCUMENTO$/i, /^TOTAL A PAGAR$/i, /^VALOR L[IÍ]QUIDO$/i], FORMATOS.valor)
    if (daPosicao) lista.push(daPosicao[1])
    const unicos = new Map()
    for (const valor of lista) if ((centavos(valor) || 0) > 0 && !unicos.has(centavos(valor))) unicos.set(centavos(valor), valor)
    return [...unicos.values()]
  }
  // v0.41.0 (correção): leitura pela posição na página. O pdf.js entrega os pedaços de texto fora de ordem em muitas
  // faturas; com as coordenadas de cada pedaço ({ t, x, y, w, h, p }), o valor de um campo é o que está logo abaixo
  // do rótulo (mesma coluna) ou logo à direita dele, na mesma linha.
  const FORMATOS = Object.freeze({
    numero: /^\D{0,3}(\d[\d.]*)\s*$/,
    data: /(\d{2}\/\d{2}\/\d{4})/,
    valor: /((?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})(?!\d)/,
    mesAno: /^\s*(\d{2})\/(\d{4})\s*$/
  })
  function valorPerto (itens, rotulos, formato, { soAoLado = false } = {}) {
    const lista = (itens || []).filter(item => item && String(item.t || '').trim())
    for (const rotulo of rotulos) {
      for (const marca of lista.filter(item => rotulo.test(String(item.t).trim()))) {
        // No mesmo pedaço, depois do rótulo ("Emissão: 16/11/2026").
        const resto = String(marca.t).trim().replace(rotulo, '')
        const noMesmo = formato.exec(resto)
        if (noMesmo && resto.trim()) return noMesmo
        const altura = Math.max(marca.h || 0, 6)
        const abaixo = soAoLado ? [] : lista.filter(item => item.p === marca.p && item !== marca && item.y < marca.y - altura * 0.3 && marca.y - item.y <= altura * 4 &&
          Math.min(item.x + item.w, marca.x + marca.w) - Math.max(item.x, marca.x) > 0 && formato.test(String(item.t).trim()))
          .sort((a, b) => b.y - a.y)
        if (abaixo.length) return formato.exec(String(abaixo[0].t).trim())
        const aoLado = lista.filter(item => item.p === marca.p && item !== marca && Math.abs(item.y - marca.y) <= altura * 0.5 && item.x >= marca.x + marca.w && item.x - (marca.x + marca.w) <= 120 && formato.test(String(item.t).trim()))
          .sort((a, b) => a.x - b.x)
        if (aoLado.length) return formato.exec(String(aoLado[0].t).trim())
      }
    }
    return null
  }
  const ROTULOS_POR_POSICAO = Object.freeze({
    numero: [/^N[º°o]\.?\s*(?:DA\s+)?FATURA$/i, /^N[ÚU]MERO DA NFS-?E$/i, /^N[ÚU]MERO DA NOTA$/i],
    emissao: [/^(?:DATA\s+(?:E\s+HORA\s+)?(?:DA\s+|DE\s+)?)?EMISS[ÃA]O(?:\s+DA\s+NFS-?E)?(?:\s*\(Hor[áa]rio de Bras[íi]lia\))?\s*:?/i],
    valor: [/^TOTAL DA FATURA$/i, /^VALOR TOTAL DA NOTA$/i, /^VALOR DOS SERVI[ÇC]OS(?:\s*\(R\$\))?$/i, /^VALOR TOTAL DA NFS-?E$/i, /^VALOR DA OPERA[ÇC][ÃA]O ?\/ ?SERVI[ÇC]O$/i, /^VALOR$/i],
    referencia: [/^REFER[ÊE]NCIA$/i]
  })
  function lerPelaPosicao (itens, modelo) {
    if (!itens || !itens.length) return {}
    const achado = {}
    const numero = modelo === 'nfe' ? null : valorPerto(itens, ROTULOS_POR_POSICAO.numero, FORMATOS.numero)
    if (numero) achado.numero = semZeros(numero[1])
    const emissao = valorPerto(itens, ROTULOS_POR_POSICAO.emissao, FORMATOS.data)
    if (emissao) achado.emissao = emissao[1]
    // v0.43.2 (NOTA_12.pdf): na NF-e também, mas só vale quando o texto corrido não traz o valor (lerNotaParaIc).
    const valor = valorPerto(itens, ROTULOS_POR_POSICAO.valor, FORMATOS.valor)
    if (valor) achado.valor = valor[1]
    const referencia = valorPerto(itens, ROTULOS_POR_POSICAO.referencia, FORMATOS.mesAno)
    if (referencia) achado.referencia = { mes: Number(referencia[1]), ano: Number(referencia[2]), origem: 'periodo' }
    return achado
  }

  // Lê a nota. Devolve só o que achou; `faltando` lista o que a pessoa terá de preencher.
  // itens (opcional): pedaços do PDF com a posição; quando vêm, valem antes das regras do texto corrido.
  // v0.54.0 (spec nota-imagem, etapa 2, D2): nota só em imagem (sem texto): o que a chave de acesso já diz, sem aviso (o dígito
  // verificador confere): modelo, número, série, mês e ano. O dia da emissão e o valor a chave não traz (etapas 3 a 5).
  function notaDaChave (campos) {
    const nfe = campos.tipo === 'nfe'
    return { modelo: campos.tipo, tipoInstrumento: TIPO_DO_INSTRUMENTO[campos.tipo], emissao: '', numero: campos.numero, serie: nfe ? campos.serie : '', chave: nfe ? campos.chave : '', chaveNfse: nfe ? '' : campos.chave, referencia: { mes: campos.mes, ano: campos.ano, origem: 'chave' }, valor: '', origemDoValor: 'total', rotuloDoValor: '', maiorValor: '', valoresLiquidos: [], cnpjDaChave: campos.cnpj || '', daChave: true, faltando: ['data de emissão', 'valor'] }
  }
  // v0.60.9: data de emissão no texto do OCR. A chave diz o mês e o ano: data de outro mês (vencimento, leitura errada) não
  // serve. Vale a do rótulo "Emissão"; sem ela, a do protocolo ("16/11/2026 às 11:13"); sem ela, a única data do mês.
  function emissaoPelaChave (texto, rotulada, { mes, ano }) {
    const doMes = [...String(texto).matchAll(/(?<!\d)(?:0[1-9]|[12]\d|3[01])\/(\d{2})\/(\d{4})(?!\d)/g)].filter(achado => Number(achado[1]) === mes && Number(achado[2]) === ano).map(achado => achado[0])
    if (doMes.includes(rotulada)) return rotulada
    const protocolo = (/(\d{2}\/\d{2}\/\d{4})\s+[AÀÁ]S\s+\d{2}:\d{2}/i.exec(texto) || [])[1]
    if (doMes.includes(protocolo)) return protocolo
    return new Set(doMes).size === 1 ? doMes[0] : ''
  }
  // daImagem (opcional): campos da chave lida da imagem (chaveNota.camposDaChave), quando o PDF não tem texto. Com o texto do
  // OCR junto (v0.60.9), a chave vale mais: modelo, número, série e chave vêm dela, e a emissão tem de ser do mês dela.
  function lerNotaParaIc (texto, itens = null, daImagem = null) {
    // v0.64.0 (spec dados-da-nota): da nota guardada, o que foi lido na primeira vez (o texto não fica).
    if (texto && texto.resumo === true) return { ...texto.nota }
    if (daImagem && !String(texto || '').trim()) return notaDaChave(daImagem)
    const modelo = daImagem ? daImagem.tipo : modeloDaNota(texto)
    if (!modelo) return { modelo: null, faltando: ['modelo da nota'] }
    const posicao = lerPelaPosicao(itens, modelo)
    const chave = daImagem ? daImagem.chave : chaveDaNota(texto, modelo)
    const rotulada = posicao.emissao || emissaoDaNota(texto, modelo)
    const emissao = daImagem ? emissaoPelaChave(texto, rotulada, daImagem) : rotulada
    let numero = ''
    let serie = ''
    if (modelo === 'nfse') numero = numeroDaChaveNfse(chave)
    if (modelo === 'nfe') {
      numero = semZeros((/N[º°o]\.?\s*([\d.]{1,11})/.exec(String(texto || '')) || [])[1])
      // v0.43.2 (usuário, 05/12/2026, NOTA_12.pdf): o DANFE pode trazer "SÉRIE : 1"; sem a série no texto, vem da
      // chave de acesso (posições 23 a 25 das 44).
      // v0.43.2 (NOTA_12.pdf): o pdf.js pôs o número antes do "Nº"; sem ele no texto, vem da chave (posições 26 a 34).
      if (!numero && /^\d{44}$/.test(chave)) numero = semZeros(chave.slice(25, 34))
      serie = semZeros((/S[ée]rie\s*:?\s*(\d{1,3})\b/i.exec(String(texto || '')) || [])[1]) || (/^\d{44}$/.test(chave) ? semZeros(chave.slice(22, 25)) : '')
    }
    if (modelo === 'fatura') numero = semZeros((/TOTAL DA FATURA\s*N[º°o]?\s*(\d+)/i.exec(String(texto || '')) || /N[º°o]\s*da\s*fatura[^0-9]{0,80}(\d{3,})/i.exec(String(texto || '')) || [])[1])
    // v0.55.5: o número do boleto é o "Nosso Número" (ex.: 109/69057787-1), o mesmo que a pessoa digita no cadastro.
    if (modelo === 'boleto') numero = nossoNumeroDoBoleto(texto)
    if (posicao.numero && modelo !== 'nfse' && modelo !== 'boleto') numero = posicao.numero
    if (!numero && posicao.numero) numero = posicao.numero
    if (daImagem) { numero = daImagem.numero; serie = daImagem.serie || '' }
    const doTexto = referenciaDaNota(texto, emissao)
    // Período escrito na nota vale mais que a coluna "Referência"; esta, mais que competência ou emissão.
    const daNota = doTexto && doTexto.origem === 'periodo' ? doTexto : posicao.referencia || doTexto
    const referencia = daImagem && (!daNota || daNota.origem === 'emissao') ? notaDaChave(daImagem).referencia : daNota
    // Fatura: a posição vale primeiro (cada empresa tem seu modelo); NFS-e e NF-e: as regras do texto, que já conhecem os modelos.
    const naoZero = valor => (centavos(valor) || 0) > 0 ? valor : ''
    // v0.47.0 (spec ic-valor-bruto): vale o bruto (valorBruto) antes dos rótulos de hoje; o líquido fica para conferir o ateste.
    const legado = modelo === 'fatura' ? naoZero(posicao.valor) || valorNoTexto(texto, modelo) : naoZero(valorNoTexto(texto, modelo)) || naoZero(posicao.valor)
    const bruto = valorBruto(texto, itens, modelo)
    const valor = bruto ? bruto.valor : legado
    const nota = { modelo, tipoInstrumento: TIPO_DO_INSTRUMENTO[modelo], emissao, numero, serie, chave: modelo === 'nfe' ? chave : '', chaveNfse: modelo === 'nfse' ? chave : '', referencia, valor, origemDoValor: bruto ? 'bruto' : 'total', rotuloDoValor: bruto ? bruto.rotulo : 'rótulo da nota', maiorValor: maiorValorDoTexto(texto), valoresLiquidos: valoresLiquidosDaNota(texto, itens, [legado]) }
    const operacao = modelo === 'nfe' ? operacaoDaNota(itens) : ''
    if (operacao) nota.operacao = operacao
    const encargos = modelo === 'nfe' ? encargosDaNota(itens) : null
    if (encargos) nota.encargos = encargos
    nota.faltando = [!emissao && 'data de emissão', !numero && 'número', !referencia && 'mês de referência', !valor && 'valor'].filter(Boolean)
    if (modelo === 'nfe' && !nota.chave) nota.faltando.push('chave de acesso')
    return nota
  }
  // v0.64.0 (spec dados-da-nota, S4): o que o quadro "Cálculo do imposto" soma ou tira dos itens, em centavos, pela
  // posição (o valor fica logo abaixo do rótulo). "DESCONTO" só vale na altura do frete: a tabela tem outro. null = nada.
  const ENCARGOS = Object.freeze({
    frete: /^VALOR DO FRETE$/,
    seguro: /^VALOR DO SEGURO$/,
    desconto: /^(?:VALOR )?DESCONTO$/,
    outras: /^OUTRAS DESPESAS(?: ACESSORIAS)?$/,
    ipi: /^VALOR (?:TOTAL )?(?:DO )?IPI$/,
    icmsSt: /^VALOR DO ICMS (?:ST|SUBST\.?|SUBSTITUICAO)$/
  })
  function encargosDaNota (itens) {
    const lista = (itens || []).filter(item => item && String(item.t || '').trim())
    const rotuloDe = padrao => lista.filter(item => padrao.test(semAcento(item.t).toUpperCase().trim()))
    const frete = rotuloDe(ENCARGOS.frete)[0]
    const achados = {}
    for (const [nome, padrao] of Object.entries(ENCARGOS)) {
      const rotulo = rotuloDe(padrao).find(item => nome !== 'desconto' || (frete && item.p === frete.p && Math.abs(item.y - frete.y) <= 3))
      if (!rotulo) continue
      const valor = lista.find(item => item.p === rotulo.p && item.y < rotulo.y && rotulo.y - item.y < 14 && item.x >= rotulo.x - 5 && item.x < rotulo.x + (rotulo.w || 0) + 30 && /^[\d.]+,\d\d$/.test(String(item.t).trim()))
      const emCentavos = valor ? centavos(String(valor.t).trim()) : 0
      if (emCentavos) achados[nome] = emCentavos
    }
    return Object.keys(achados).length ? achados : null
  }

  // v0.64.0: nota de devolução, remessa ou entrada (DANFE tipo 0), pela "Natureza da operação" escrita e pelo tipo.
  function operacaoDaNota (itens) {
    const lista = (itens || []).filter(item => item && String(item.t || '').trim())
    const escrito = item => semAcento(item.t).toUpperCase().trim()
    const rotulo = lista.find(item => /^NATUREZA DA OPERACAO$/.test(escrito(item)))
    const natureza = rotulo ? lista.filter(item => item.p === rotulo.p && item.y < rotulo.y && rotulo.y - item.y < 16 && item.x < rotulo.x + 200).map(escrito).join(' ') : ''
    if (/DEVOLU/.test(natureza)) return 'devolução'
    if (/REMESSA/.test(natureza)) return 'remessa'
    const entrada = lista.find(item => /^0 - ENTRADA/.test(escrito(item)))
    const tipo = entrada ? lista.find(item => item.p === entrada.p && /^[01]$/.test(escrito(item)) && item.x > entrada.x && item.x - entrada.x < 100 && Math.abs(item.y - entrada.y) < 12) : null
    return tipo && escrito(tipo) === '0' ? 'entrada' : ''
  }

  // v0.41.0 (correção): quando o texto da nota não pôde ser lido, o que se sabe pelo SEI: o nome dela na árvore
  // ("Fatura nº 28942859 …", "Nota fiscal nº 1238 …") e o número; o valor vem do ateste (resumoDaNota).
  function notaPeloSei (nota) {
    const rotulo = String((nota && nota.rotulo) || '')
    // v0.43.0 (usuário, 04/12/2026): ateste de material = NF-e (DANFE), mesmo com o nome "Nota fiscal nº" no SEI.
    const material = Boolean(nota && nota.ateste && nota.ateste.material)
    const modelo = /^\s*boleto/i.test(rotulo) ? 'boleto' : /^\s*fatura/i.test(rotulo) ? 'fatura' : material || /\b(DANFE|NF-?e)\b/i.test(rotulo) ? 'nfe' : 'nfse'
    const numero = String((nota && (nota.numeroIc || nota.numero)) || '')
    return { modelo, tipoInstrumento: TIPO_DO_INSTRUMENTO[modelo], emissao: '', numero, serie: '', chave: '', referencia: null, valor: '', faltando: ['data de emissão', 'mês de referência', 'valor', ...(numero ? [] : ['número'])] }
  }
  const referenciaEmTexto = referencia => referencia ? `${doisDigitos(referencia.mes)}/${referencia.ano}` : ''

  // Optante pelo Simples (F10): primeiro o PDF "Consulta Simples Nacional" do processo; sem ele, o texto da nota.
  // Devolve 'Sim', 'Não' ou null (não deu para saber).
  // v0.41.0 (correção, 02/12/2026): o PDF pode quebrar a frase em linhas ou espaços duplos.
  function optanteDaConsulta (texto) {
    const achado = /Situa[cç][aã]o\s+no\s+Simples\s+Nacional\s*:?\s*(N[ÃA]O\s+)?optante/i.exec(String(texto || ''))
    if (!achado) return null
    return achado[1] ? 'Não' : 'Sim'
  }
  function optanteDaNota (texto) {
    if (texto && texto.resumo === true) return texto.optante
    const t = String(texto || '').replace(/\s+/g, ' ')
    if (/N[ÃA]O\s+optante\s+(?:do|pelo)\s+simples/i.test(t)) return 'Não'
    // v0.54.6 (revisão): campo "Optante pelo Simples Nacional: Não" (ou "( ) Sim (X) Não") não é "Sim".
    const campo = /optante\s+(?:do|pelo)\s+simples(?:\s+nacional)?\s*:\s*(sim|n[ãa]o)(?![a-zà-ú])/i.exec(t)
    if (campo) return /^n/i.test(campo[1]) ? 'Não' : 'Sim'
    if (/optante\s+(?:do|pelo)\s+simples(?:\s+nacional)?\s*:\s*[(\[]/i.test(t)) return null
    if (/optante\s+(?:do|pelo)\s+simples/i.test(t)) return 'Sim'
    const nacional = /Simples Nacional na Data de Compet[êe]ncia\s*:?\s*(N[ãa]o\s+Optante|Optante)/i.exec(t)
    if (nacional) return /^N/i.test(nacional[1]) ? 'Não' : 'Sim'
    return null
  }
  // { valor: 'Sim'|'Não', origem: 'consulta'|'nota'|'nenhuma' }; "nenhuma" = Não com aviso amarelo.
  function optanteDoPagamento (textoConsulta, textoNota) {
    const daConsulta = optanteDaConsulta(textoConsulta)
    if (daConsulta) return { valor: daConsulta, origem: 'consulta' }
    const daNota = optanteDaNota(textoNota)
    if (daNota) return { valor: daNota, origem: 'nota' }
    return { valor: 'Não', origem: 'nenhuma' }
  }

  // Resumo para a janela do SEI: linhas "o que li" + avisos (amarelo = confira; nada é escrito no site nesta etapa).
  // dados = lerNotaParaIc; optante = optanteDoPagamento; extras: número da árvore do SEI e valores do ateste.
  function resumoDaNota (dados, optante, { numeroDaArvore = '', valoresDoAteste = [] } = {}) {
    const nota = { ...(dados || {}) }
    const avisos = []
    const amarelo = texto => avisos.push({ nivel: 'amarelo', texto })
    if (!nota.modelo) return { linhas: [], avisos: [{ nivel: 'amarelo', texto: 'Não reconheci o modelo da nota (esperado: NFS-e, NF-e/DANFE, Fatura ou Boleto): o cadastro terá de ser preenchido à mão.' }], nota, optante }
    if (!nota.numero && numeroDaArvore) { nota.numero = numeroDaArvore; nota.faltando = (nota.faltando || []).filter(item => item !== 'número') }
    else if (nota.numero && numeroDaArvore && nota.numero !== numeroDaArvore) amarelo(`O número lido da nota (${nota.numero}) é diferente do nome dela no SEI (${numeroDaArvore}). Confira.`)
    const doAteste = [...new Set(valoresDoAteste || [])]
    if (!nota.valor && doAteste.length === 1) { nota.valor = doAteste[0]; nota.faltando = (nota.faltando || []).filter(item => item !== 'valor') }
    else if (nota.valor && doAteste.length && !doAteste.some(valor => centavos(valor) === centavos(nota.valor))) {
      // v0.47.0 (spec ic-valor-bruto): o ateste pode trazer o valor líquido (depois de desconto ou retenção): não é diferença.
      const liquidos = (nota.valoresLiquidos || []).map(centavos)
      // v0.64.0 (S9): o líquido passa a avisar: o ateste deve ter o bruto.
      const liquido = doAteste.find(valor => liquidos.includes(centavos(valor)))
      if (liquido) amarelo(textoDoValorLiquido(liquido, valorNoSite(nota.valor)))
      else amarelo(`O valor lido da nota (R$ ${valorNoSite(nota.valor)}) é diferente do ateste (R$ ${doAteste.join(', R$ ')}). Confira.`)
    }
    // v0.47.0 (usuário, 05/12/2026, "o aviso de valor maior é sério"): a nota tem um valor maior que o lido? Só avisa; a pessoa decide.
    if (nota.valor && nota.maiorValor && (centavos(nota.maiorValor) || 0) > (centavos(nota.valor) || 0)) amarelo(`Confira o valor: a nota tem R$ ${nota.maiorValor}.`)
    if (nota.doOcr) amarelo('Lido da imagem: pode estar errado. Confira.')
    const referencia = nota.referencia
    if (referencia && referencia.origem === 'competencia') amarelo('A nota não diz o período: usei a competência dela como mês de referência. Confira.')
    if (referencia && referencia.origem === 'emissao') amarelo('A nota não diz o período nem a competência: usei o mês da emissão como mês de referência. Confira.')
    if (referencia && referencia.viraMes) amarelo('O período da nota passa de um mês para o outro: usei o mês em que ele termina. Confira.')
    if (optante && optante.origem === 'nenhuma') amarelo('Não encontrei se a empresa é optante pelo Simples Nacional (nem na Consulta, nem na nota): vai como "Não". Confira.')
    for (const item of nota.faltando || []) amarelo(`Não consegui ler ${item === 'valor' || item === 'número' ? 'o' : item === 'mês de referência' ? 'o' : 'a'} ${item}: vai ficar em branco no cadastro.`)
    const linhas = [
      ['Tipo', nota.tipoInstrumento], ['Emissão', nota.emissao], ['Número', nota.numero], ['Série', nota.serie], ['Chave', nota.chave],
      ['Mês de referência', referenciaEmTexto(referencia)], ['Valor', nota.valor && 'R$ ' + valorNoSite(nota.valor)],
      ['Optante pelo Simples', optante && optante.valor + (optante.origem === 'consulta' ? ' (Consulta do processo)' : optante.origem === 'nota' ? ' (texto da nota)' : '')]
    ].filter(([, valor]) => valor)
    return { linhas, avisos, nota, optante }
  }

  // "29430,00" → "29.430,00" (o formato do site); sem valor: ''.
  const valorNoSite = texto => valorDeCentavos(centavos(texto))

  const api = { operacaoDaNota, encargosDaNota, MESES, modeloDaNota, numeroDaChaveNfse, referenciaDaNota, lerPelaPosicao, lerNotaParaIc, notaPeloSei, referenciaEmTexto, optanteDaConsulta, optanteDaNota, optanteDoPagamento, resumoDaNota, valorNoSite, valorDeCentavos }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { icNota: api })
})(globalThis)
