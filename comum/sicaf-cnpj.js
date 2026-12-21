// v0.51.0 (spec dividir-sicaf-comum): SICAF e pagamento: início, documentos oferecidos, CNPJ (validar, formatar, achar no texto) e ajudas de texto usadas pelas outras partes. Só mudou de lugar.
(function (raiz) {
  const ajudas = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const { semAcento, soDigitos, semZeros: semZerosIc } = ajudas
  const { UNIDADE_CGOC } = typeof module !== 'undefined' && module.exports ? require('./sei.js') : raiz.ExtensaoIFTO.sei

  function ehCgoc (unidade) {
    return String(unidade || '').trim().toUpperCase() === UNIDADE_CGOC
  }

  // v0.40.0 (spec documentos-do-cnpj, D2–D5): documentos oferecidos ao selecionar um CNPJ no SEI, escolhidos nas
  // configurações em qualquer unidade. Gravado como texto ("sicaf,simples"; "nenhum" = nada; "" = ainda não
  // escolhido). Ainda não escolhido (quem atualizou, D4): os mesmos documentos de antes (CGOC com "Automática":
  // SICAF, Simples e Instrumento de Cobrança se a função estiver ligada). v0.55.0 (spec consulta-habilitacao-licitacao,
  // D2): "Sempre ligada" não existe mais; fora da CGOC a lista só vale se a pessoa a escolheu.
  // Instrumento de Cobrança só com a função dele ligada (D5).
  const DOCUMENTOS_CNPJ = ['sicaf', 'simples', 'tcu', 'ic']
  function documentosDoCnpj (opcoes, unidade) {
    const gravado = String((opcoes && opcoes.documentosCnpj) || '').trim()
    let lista
    if (gravado) lista = gravado.split(',').map(item => item.trim())
    else if (opcoes && opcoes.incluirSicaf === 'automatica' && ehCgoc(unidade)) lista = ['sicaf', 'simples', 'ic']
    else lista = []
    return DOCUMENTOS_CNPJ.filter(item => lista.includes(item) && (item !== 'ic' || Boolean(opcoes.instrumentoCobranca)))
  }
  // v0.55.7: a janela do CNPJ oferece o Instrumento de Cobrança sempre que a função está ligada (desmarcado se não
  // foi escolhido nas configurações), para trocar um documento cancelado.
  function documentosOferecidos (lista, opcoes) {
    return DOCUMENTOS_CNPJ.filter(item => lista.includes(item) || (item === 'ic' && Boolean(opcoes.instrumentoCobranca)))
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
    return semAcento(texto).toUpperCase().replace(/\s+/g, ' ').trim()
  }
  // "063" = "63" = "0.063"; "3.626" = "3626".
  function mesmoNumero (a, b) {
    return semZerosIc(a) !== '' && semZerosIc(a) === semZerosIc(b)
  }

  // Texto de uma página HTML do SEI (documento feito no SEI), com uma linha por parágrafo.
  // v0.43.3 (spec juntar-texto-do-html): comum/ajudas.js (antes, uma cópia aqui).
  const textoEmLinhas = html => ajudas.textoDoHtml(html, { linhas: true })


  const api = { ehCgoc, NOMES_DOCUMENTOS_CNPJ, documentosDoCnpj, documentosOferecidos, documentosEmTexto, textoDoBotaoCnpj, cnpjValido, formatarCnpj, mascaraCnpj, ehDoIfto, cnpjMatriz, acharCnpjs, cnpjDaSelecao, normalizar, soDigitos, CNPJ_CAMPUS_PALMAS, semZerosIc, mesmoNumero, textoEmLinhas }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { regrasSicafCnpj: api })
})(globalThis)
