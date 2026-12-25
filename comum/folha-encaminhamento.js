// v0.43.0 (spec folha-encaminhamento, etapa 1): regras puras da Folha de Encaminhamento da CGOC. Lê a última Folha
// (texto HTML do editor), monta a nova (linhas da tabela, competência, cabeçalho da consulta, data, empenho) sem
// tocar em página nenhuma. Funciona no navegador e no Node (testes).
(function (raiz) {
  // v0.43.3 (spec juntar-ajudas): ajudas pequenas em comum/ajudas.js.
  const ajudas = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const { comprovanteDaNota, competenciaDoMaterial } = typeof module !== 'undefined' && module.exports ? require('./folha-regras.js') : raiz.ExtensaoIFTO.folhaRegras
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
  const CLASSE = 'IFTO_Tabela_Texto_Centralizado'

  const semAcento = texto => ajudas.semAcento(texto).toLowerCase()
  const { escapar, empenhoCurto, doisDigitos: dois } = ajudas
  const entidades = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" }
  const texto = html => String(html || '').replace(/<br\s*\/?>/gi, ' ').replace(/<\/p>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;|&amp;|&lt;|&gt;|&quot;|&#39;/g, trecho => entidades[trecho]).replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim()
  const umaLinha = html => texto(html).replace(/\s+/g, ' ').trim()

  // D3 (usuário, 03/12/2026): número longo (ano + zeros + número, 13 dígitos: 2026000001800) vira "2026-1800" na
  // Folha; o IC leva só "1800". Qualquer outra forma (NOTA_1238, 5830) fica como está; "2026-1800" já pronto também.
  function numeroNaFolha (numero) {
    const limpo = String(numero || '').trim()
    const longo = /^(20\d{2})(\d{9})$/.exec(limpo)
    // v0.55.2 (pedido do usuário): número só de dígitos com 4 ou mais ganha ponto de milhar (7679 → 7.679, 7947426 → 7.947.426),
    // como na nota fiscal, para conferir de relance.
    if (!longo) return ajudas.numeroComMilhar(limpo)
    const resto = longo[2].replace(/^0+/, '')
    return resto ? `${longo[1]}-${resto}` : limpo
  }

  // Número da nota como vai na Folha. Ordem: chave da NFS-e (posições 24 a 36, forma longa); nome da nota na árvore
  // ("nº 2026-1238", "2026 1238" ou o número longo); por último o número já lido. Nada no formato longo: fica como está.
  function numeroParaFolha ({ chaveNfse = '', rotulo = '', numero = '' } = {}) {
    const treze = String(chaveNfse || '').slice(23, 36)
    if (treze.length === 13 && /^20\d{2}\d{9}$/.test(treze)) return numeroNaFolha(treze)
    const semSei = ajudas.semNumeroSei(rotulo)
    const comAno = /(?<![\d])(20\d{2})\s*[-/ ]\s*0*(\d{1,9})(?![\d])/.exec(semSei)
    if (comAno) return `${comAno[1]}-${comAno[2]}`
    const longo = /(?<!\d)(20\d{2}\d{9})(?!\d)/.exec(semSei)
    if (longo) return numeroNaFolha(longo[1])
    return numeroNaFolha(numero)
  }

  // "Outubro/2026" ou "10/2026" → { mes: 10, ano: 2026 }; senão null.
  function lerCompetencia (valor) {
    const t = semAcento(valor).trim()
    let achado = /^([a-z]+)\s*\/\s*(\d{4})$/.exec(t)
    if (achado) {
      const mes = MESES.findIndex(nome => semAcento(nome) === achado[1]) + 1
      return mes ? { mes, ano: Number(achado[2]) } : null
    }
    achado = /^(\d{1,2})\s*\/\s*(\d{4})$/.exec(t)
    return achado && achado[1] >= 1 && achado[1] <= 12 ? { mes: Number(achado[1]), ano: Number(achado[2]) } : null
  }
  const competenciaEmTexto = c => `${MESES[c.mes - 1]}/${c.ano}`
  const somarMeses = (c, n) => { const indice = c.ano * 12 + (c.mes - 1) + n; return { mes: (indice % 12) + 1, ano: Math.floor(indice / 12) } }

  const semPontuacao = nome => semAcento(nome).replace(/[^a-z0-9 ]/g, ' ').replace(/\b(ltda|me|epp|eireli|s a|sa)\b/g, ' ').replace(/\s+/g, ' ').trim()
  // D4: mesma empresa pelo CNPJ (quando os dois existem) ou pelo nome (igual, ou um dentro do outro).
  function mesmaEmpresa (a, b) {
    if (!a || !b) return false
    const cnpjA = ajudas.soDigitos(a.cnpj)
    const cnpjB = ajudas.soDigitos(b.cnpj)
    if (cnpjA.length === 14 && cnpjB.length === 14) return cnpjA === cnpjB
    const nomeA = semPontuacao(a.nome)
    const nomeB = semPontuacao(b.nome)
    return Boolean(nomeA && nomeB && (nomeA === nomeB || nomeA.includes(nomeB) || nomeB.includes(nomeA)))
  }

  // D4 (usuário, 03/12/2026): mesma empresa da última Folha → mês seguinte ao escrito nela; outra empresa (ou sem
  // Folha) → mês anterior ao da emissão da nota. Devolve "Mês/aaaa", ou '' se nada pôde ser calculado.
  function competenciaNova ({ ultima, empresa, emissao } = {}) {
    const anterior = ultima && lerCompetencia(ultima.competencia)
    if (anterior && mesmaEmpresa({ nome: ultima.empresa }, empresa)) return competenciaEmTexto(somarMeses(anterior, 1))
    const data = ajudas.partesDaData(emissao)
    return data ? competenciaEmTexto(somarMeses(data, -1)) : ''
  }

  // D7: "SIMPLES NACIONAL" ou "CONSULTA TCU", conforme a consulta feita.
  const cabecalhoDaConsulta = tipo => tipo === 'tcu' ? 'CONSULTA TCU' : 'SIMPLES NACIONAL'

  // D8: "Palmas, 05 de novembro de 2026."
  function linhaDaData (data = new Date()) {
    return `Palmas, ${dois(data.getDate())} de ${MESES[data.getMonth()].toLowerCase()} de ${data.getFullYear()}.`
  }

  // Link do SEI no editor (HTML). O texto #{id|número}# do "copiar link" só vira link ao COLAR (plugin do editor,
  // ClipboardPipeline); já <a class="ancora_sei" id="lnkSei…"> vale ao pôr o texto direto, e o SEI completa o
  // endereço (com o hash) ao salvar. Conferido no código do editor do SEI 5.0.4 (03/12/2026).
  const linkSei = ref => ref && ref.id && ref.numero ? `<span contenteditable="false" style="text-indent:0;"><a class="ancora_sei" id="lnkSei${escapar(ref.id)}" style="text-indent:0;">${escapar(ref.numero)}</a></span>` : ''

  // ---------- Ler a última Folha ----------
  function acharTabela (html) {
    const tabelas = [...String(html || '').matchAll(/<table\b[\s\S]*?<\/table>/gi)]
    const achada = tabelas.find(t => /ateste/i.test(semAcento(texto(t[0]))) && /empresa/i.test(semAcento(texto(t[0]))))
    return achada ? { html: achada[0], inicio: achada.index, fim: achada.index + achada[0].length } : null
  }
  const lerCelulas = linha => [...linha.matchAll(/<td\b([^>]*)>([\s\S]*?)<\/td>/gi)].map(c => ({ abre: c[1], html: c[2], texto: texto(c[2]) }))
  const linhasDaTabela = tabela => [...tabela.matchAll(/<tr\b([^>]*)>([\s\S]*?)<\/tr>/gi)].map(l => ({ abre: l[1], html: l[0], celulas: lerCelulas(l[2]) }))

  // v0.58.1: célula mesclada (rowspan) vale também para as linhas de baixo que ela cobre. Devolve cada linha com uma
  // célula por coluna (celulas) e se ela é de uma nota (a da assinatura junta as colunas e não completa a linha).
  const quantas = (abre, atributo) => Number((new RegExp(`\\b${atributo}="?(\\d+)`, 'i').exec(abre) || [])[1]) || 1
  function semMescla (linhas, colunas) {
    const deCima = [] // por coluna: { celula, faltam }
    return linhas.map(linha => {
      const proprias = [...linha.celulas]
      const celulas = []
      for (let i = 0; i < colunas; i++) {
        const cobre = deCima[i]
        if (cobre && cobre.faltam > 0) { cobre.faltam--; celulas.push(cobre.celula); continue }
        const celula = proprias.shift()
        if (!celula) break
        celulas.push(celula)
        deCima[i] = { celula, faltam: quantas(celula.abre, 'rowspan') - 1 }
      }
      return { ...linha, celulas, deNota: celulas.length === colunas && !proprias.length && !celulas.some(c => quantas(c.abre, 'colspan') > 1) }
    })
  }

  // Tipo de cada coluna pelo texto do cabeçalho.
  function tipoDaColuna (cabecalho) {
    const t = semAcento(cabecalho)
    if (/empresa/.test(t)) return 'empresa'
    if (/compet/.test(t)) return 'competencia'
    if (/ateste|liquida/.test(t)) return 'ateste'
    if (/sicaf/.test(t)) return 'sicaf'
    if (/simples|tcu|consulta/.test(t)) return 'consulta'
    if (/empenho/.test(t)) return 'empenho'
    if (/suap|comprovante/.test(t)) return 'suap'
    if (/nota|fatura/.test(t)) return 'nota' // v0.55.2: "Número da Fatura" (Folha do processo 23236.021488/2026-98)
    return 'outra'
  }

  const idDoLink = celulaLida => celulaLida ? (/id="lnkSei(\d+)"/.exec(celulaLida.html) || [])[1] || '' : ''

  // Lê a Folha: colunas, linhas (empresa, nota, competência, empenho), data e posição da tabela. null = sem tabela.
  function lerFolha (html) {
    const tabela = acharTabela(html)
    if (!tabela) return null
    const linhas = linhasDaTabela(tabela.html)
    const cabecalho = linhas[0]
    if (!cabecalho) return null
    const colunas = cabecalho.celulas.map(c => ({ titulo: umaLinha(c.html), tipo: tipoDaColuna(c.html) }))
    const corpo = semMescla(linhas.slice(1), colunas.length)
    const porTipo = (l, tipo) => { const i = colunas.findIndex(c => c.tipo === tipo); return i < 0 ? null : l.celulas[i] }
    const dataEm = celulaLida => celulaLida ? (/(\d{2}\/\d{2}\/\d{4})/.exec(celulaLida.texto) || [])[1] || '' : ''
    // v0.65.0 (E3): a linha "Executado" debaixo de células mescladas (Folha 141) é da nota de cima, não outra nota.
    const linhasDeNota = []
    const executados = new Map()
    for (const l of corpo.filter(l => l.deNota)) {
      const acima = linhasDeNota[linhasDeNota.length - 1]
      const empresa = porTipo(l, 'empresa')
      if (acima && empresa && porTipo(l, 'nota') === porTipo(acima, 'nota') && /^Executado/i.test(empresa.texto)) executados.set(acima, dataEm(empresa))
      else linhasDeNota.push(l)
    }
    const dados = linhasDeNota.map(l => {
      const por = tipo => porTipo(l, tipo)
      const empresa = por('empresa')
      const nota = por('nota')
      const empenho = por('empenho')
      return {
        empresa: empresa ? umaLinha(empresa.html.split(/<p\b[^>]*>(?:\s|&nbsp;|<[^>]*>)*Executado/i)[0]) : '',
        executado: dataEm(empresa) || executados.get(l) || '',
        nota: nota ? (nota.texto.split('\n')[0] || '').trim() : '',
        competencia: por('competencia') ? por('competencia').texto : '',
        // v0.59.0: os documentos ligados na linha ("lnkSei" = id do documento na árvore), '' sem link.
        idNota: idDoLink(nota),
        idAteste: idDoLink(por('ateste')),
        empenho: empenho ? empenhoCurto(empenho.texto) : '',
        empenhoHtml: empenho ? empenho.html : '',
        abreCelulas: l.celulas.map(c => c.abre.replace(/\s*\browspan="?\d+"?/i, '')) // cada nota nova tem a linha dela
      }
    })
    const data = /Palmas,\s*\d{1,2}\s+de\s+[A-Za-zçÇ]+\s+de\s+\d{4}\.?/.exec(texto(String(html).slice(tabela.fim) + String(html).slice(0, tabela.inicio)))
    // Linhas que não são de nota (assinatura) ficam na Folha nova.
    return { colunas, linhas: dados, outrasLinhas: corpo.filter(l => !l.deNota).map(l => l.html), tabela, linhaDaData: data ? data[0] : '', cabecalhoHtml: cabecalho.html }
  }

  // Do "Assunto" até a tabela.
  const assuntoDaFolha = html => (/Assunto([\s\S]*?)(?:<table|$)/i.exec(String(html || '')) || [])[1] || ''

  // ---------- Montar a nova Folha ----------
  const paragrafo = (conteudo, negrito) => `<p class="${CLASSE}">${negrito ? `<strong>${escapar(conteudo)}</strong>` : escapar(conteudo)}</p>`
  const paragrafoLink = ref => `<p class="${CLASSE}">${linkSei(ref) || '&nbsp;'}</p>`
  const vazio = `<p class="${CLASSE}">&nbsp;</p>`
  const CONSUMO_IMEDIATO = `<p class="${CLASSE}"><span style="background-color:rgb(255,255,0);"><strong>Consumo Imediato</strong></span></p>` // como na Folha 281
  const celula = (abre, conteudo) => `<td${abre || ''}>${conteudo}</td>`

  // D9: mesmo empenho da última Folha → mantém o link dela; diferente → usa o documento achado na árvore
  // (empenhoSei); sem ele, só o número e um aviso.
  function celulaDoEmpenho (nota, ultimaLinha, avisos) {
    if (nota.empenhosVarios) return nota.empenhosVarios.map(({ numero, sei }) => paragrafo(numero, true) + (sei ? paragrafoLink(sei) : '')).join('')
    const numero = empenhoCurto(nota.empenho)
    // v0.55.6: empenho de outro processo, informado pela pessoa: vale o que ela digitou (link só com o código interno).
    const digitado = nota.empenhoDigitado
    if (digitado) return (numero ? paragrafo(numero, true) : '') + (digitado.id ? paragrafoLink(digitado) : paragrafo(digitado.numero))
    if (!numero) { avisos.push(`Não encontrei o empenho da nota ${nota.numero || '(sem número)'}: preencha a coluna "Nº Empenho".`); return vazio }
    if (ultimaLinha && ultimaLinha.empenho === numero && ultimaLinha.empenhoHtml) return ultimaLinha.empenhoHtml
    if (nota.empenhoSei) return paragrafo(numero, true) + paragrafoLink(nota.empenhoSei)
    avisos.push(`Não encontrei o documento do empenho ${numero} na árvore do processo: ponha o número do SEI dele na coluna "Nº Empenho".`)
    return paragrafo(numero, true)
  }

  // F1 a F4: nota lida sem a parte do material (só "consumo imediato" do ateste) continua sendo de material por ele.
  const comprovanteDoSuap = nota => comprovanteDaNota({ material: Boolean(nota.consumoImediato), ...nota })
  // F14: a Folha modelo sem a coluna ganha "Comprovante SUAP" entre o ateste e o SICAF (como na Folha 41), com o
  // cabeçalho, uma célula por linha e a assinatura uma coluna mais larga. Devolve as partes novas.
  function comColunaDoSuap ({ colunas, cabecalho, abreCelulas, outrasLinhas }) {
    const posicao = colunas.findIndex(c => c.tipo === 'ateste') + 1 || colunas.findIndex(c => c.tipo === 'sicaf')
    const em = (lista, item) => [...lista.slice(0, posicao), item, ...lista.slice(posicao)]
    const antiga = [...cabecalho.matchAll(/<td\b[^>]*>[\s\S]*?<\/td>/gi)][posicao]
    const titulo = `<td style="width:66px;">${paragrafo('Comprovante SUAP', true)}</td>`
    return {
      colunas: em(colunas, { titulo: 'Comprovante SUAP', tipo: 'suap' }),
      cabecalho: antiga ? cabecalho.slice(0, antiga.index) + titulo + cabecalho.slice(antiga.index) : cabecalho.replace(/<\/tr>\s*$/i, `${titulo}</tr>`),
      abreCelulas: abreCelulas.length ? em(abreCelulas, '') : abreCelulas,
      outrasLinhas: outrasLinhas.map(linha => linha.replace(new RegExp(`(\\bcolspan=")${colunas.length}(")`, 'i'), `$1${colunas.length + 1}$2`))
    }
  }

  // Uma linha da tabela para uma nota, na ordem das colunas da Folha modelo.
  // v0.58.1: a última Folha pode ter várias notas: vale a última linha da mesma empresa (competência) e a do mesmo
  // empenho (link dele).
  function linhaDaNota (nota, colunas, { linhas, abreCelulas = [], avisos }) {
    const deTras = [...linhas].reverse()
    const ultima = deTras.find(l => mesmaEmpresa({ nome: l.empresa }, { nome: nota.empresa, cnpj: nota.cnpj }))
    const doEmpenho = deTras.find(l => l.empenho && l.empenho === empenhoCurto(nota.empenho))
    // v0.65.0 (F10): material pela data da entrada ou do ateste; serviço como antes. S1: a nota que ficou fora de uma
    // Folha leva o mês antes da emissão, nunca o seguinte ao da última.
    const doMaterial = competenciaDoMaterial(nota)
    const competencia = doMaterial !== undefined
      ? (doMaterial ? competenciaEmTexto(doMaterial) : '')
      : competenciaNova({ ultima: nota.ficouFora ? null : ultima, empresa: { nome: nota.empresa, cnpj: nota.cnpj }, emissao: nota.emissao })
    const celulas = colunas.map((coluna, i) => {
      const abre = abreCelulas[i] || ''
      switch (coluna.tipo) {
        case 'empresa': return celula(abre, paragrafo(nota.empresa, true) + vazio + paragrafo('Executado:', true) + paragrafo(nota.emissao) + vazio)
        case 'nota': return celula(abre, paragrafo(numeroNaFolha(nota.numero), true) + paragrafoLink(nota.seiNota))
        case 'competencia':
          if (!competencia) avisos.push(`Nota ${nota.numero || '?'}: preencha a competência.`)
          return celula(abre, paragrafo(competencia, true))
        case 'ateste': return celula(abre, paragrafoLink(nota.ateste))
        case 'sicaf': return celula(abre, paragrafoLink(nota.sicaf))
        case 'consulta': return celula(abre, paragrafoLink(nota.consulta))
        case 'empenho': return celula(abre, celulaDoEmpenho(nota, doEmpenho, avisos))
        case 'suap': { // a falta do comprovante é avisada na janela
          const { ref, consumoImediato } = comprovanteDoSuap(nota)
          return celula(abre, ref ? paragrafoLink(ref) : consumoImediato ? CONSUMO_IMEDIATO : vazio)
        }
        default:
          avisos.push(`A coluna "${coluna.titulo}" não é preenchida pela extensão: preencha-a à mão.`)
          return celula(abre, vazio)
      }
    })
    return `<tr>${celulas.join('')}</tr>`
  }

  // Monta a nova Folha a partir do HTML da última (ou de uma Folha modelo de outro processo). dados.notas: uma por
  // linha da tabela (D5); dados.hoje: Date; dados.tipoConsulta: 'simples' | 'tcu' (D7).
  // dados.htmlDoAssunto: a seção do Assunto, que no editor fica fora da seção da tabela.
  // Devolve { html, avisos } ou { erro } (a Folha modelo não tem a tabela esperada).
  function montarFolha (htmlModelo, { notas = [], hoje = new Date(), tipoConsulta = 'simples', processoNovo = false, htmlDoAssunto = htmlModelo } = {}) {
    const folha = lerFolha(htmlModelo)
    if (!folha) return { erro: 'Não encontrei a tabela da Folha de Encaminhamento no documento modelo.' }
    if (!notas.length) return { erro: 'Nenhuma nota para pôr na Folha.' }
    const avisos = []
    const ultima = folha.linhas[folha.linhas.length - 1] || null
    let colunas = folha.colunas
    let modelo = ultima ? ultima.abreCelulas : []
    let { outrasLinhas } = folha
    // O cabeçalho "SIMPLES NACIONAL" / "CONSULTA TCU" segue a consulta feita (D7).
    const i = colunas.findIndex(c => c.tipo === 'consulta')
    let cabecalho = folha.cabecalhoHtml
    if (i >= 0) {
      const alvo = cabecalhoDaConsulta(tipoConsulta)
      const celulasDoCabecalho = [...cabecalho.matchAll(/<td\b[^>]*>[\s\S]*?<\/td>/gi)]
      const antigo = celulasDoCabecalho[i][0]
      const novo = antigo.replace(/(<strong>)[\s\S]*(<\/strong>)/i, `$1${alvo}$2`) // o título pode ocupar dois parágrafos
      cabecalho = cabecalho.replace(antigo, novo)
    }
    const temMaterial = notas.some(nota => nota.material || comprovanteDoSuap(nota).consumoImediato)
    if (temMaterial && !colunas.some(c => c.tipo === 'suap')) ({ colunas, cabecalho, abreCelulas: modelo, outrasLinhas } = comColunaDoSuap({ colunas, cabecalho, abreCelulas: modelo, outrasLinhas }))
    const novas = notas.map(nota => {
      if (!numeroNaFolha(nota.numero)) avisos.push('Uma das notas está sem número: preencha a coluna "Nº da Nota".')
      return linhaDaNota(nota, colunas, { linhas: folha.linhas, abreCelulas: modelo, avisos })
    })
    // Última linha da tabela (assinatura) e abertura da tabela ficam como no modelo.
    const assinatura = outrasLinhas.join('')
    const abre = (/^<table\b[^>]*>(?:\s*<tbody[^>]*>)?/i.exec(folha.tabela.html) || ['<table><tbody>'])[0]
    const abreComCorpo = /<tbody/i.test(abre) ? abre : abre + '<tbody>'
    const novaTabela = `${abreComCorpo}${cabecalho}${novas.join('')}${assinatura}</tbody></table>`
    let html = String(htmlModelo).slice(0, folha.tabela.inicio) + novaTabela + String(htmlModelo).slice(folha.tabela.fim)
    // D8: a data vira a de hoje; o Assunto fica como copiado.
    const hojeEmTexto = linhaDaData(hoje)
    if (folha.linhaDaData) html = html.replace(/Palmas,\s*\d{1,2}(?:\s|&nbsp;)+de(?:\s|&nbsp;)+[A-Za-zçÇ]+(?:\s|&nbsp;)+de(?:\s|&nbsp;)+\d{4}\.?/, hojeEmTexto)
    // v0.55.2: sem a linha da data não há aviso: o SEI põe a data sozinho (região que o editor não mostra).
    // D8: o empenho da nota difere do da última Folha → o Assunto pode precisar de ajuste.
    const empenhos = [...new Set(notas.flatMap(n => n.empenhosVarios ? n.empenhosVarios.map(e => e.numero) : [empenhoCurto(n.empenho)]).filter(Boolean))]
    if (processoNovo) avisos.push('Folha copiada de outro processo: troque o Assunto (contrato e pedido de empenho) antes de salvar.')
    // v0.60.19: só quando o Assunto cita contrato ou empenho (o de compra de material não cita).
    else if (/contrato|empenho/i.test(assuntoDaFolha(htmlDoAssunto)) && ultima && empenhos.length && empenhos.some(e => !folha.linhas.some(l => l.empenho === e))) avisos.push(`O empenho da nota (${empenhos.join(', ')}) é diferente do da última Folha (${ultima.empenho || 'sem número'}): confira se o Assunto precisa mudar.`)
    return { html, avisos }
  }

  // ---------- Tarefa guardada para o editor (etapa 3) ----------
  // A janela da página principal guarda o que vai ser escrito; o editor que o SEI abre depois de duplicar a Folha
  // pega a tarefa, confere que é a cópia certa e escreve (sem salvar). Vale só alguns minutos (a extensão nunca
  // age sozinha numa página aberta depois pela pessoa).
  const CHAVE_TAREFA = 'folhaPendente'
  const VALIDADE_TAREFA_MS = 10 * 60 * 1000
  // modelo: { nota, competencia } da última Folha do processo (a cópia nova traz os mesmos valores); sem modelo
  // (Folha de outro processo, D6/D10) basta o editor ter a tabela da Folha.
  function criarTarefa ({ idProcesso, modelo = null, notas = [], tipoConsulta = 'simples', processoNovo = false, agora = Date.now() } = {}) {
    if (!idProcesso || !notas.length) return null
    return { quando: agora, idProcesso: String(idProcesso), modelo, dados: { notas, tipoConsulta, processoNovo, hoje: new Date(agora).toISOString() } }
  }
  const tarefaValida = (tarefa, agora = Date.now()) => Boolean(tarefa && tarefa.dados && Array.isArray(tarefa.dados.notas) && tarefa.dados.notas.length && agora - tarefa.quando >= 0 && agora - tarefa.quando < VALIDADE_TAREFA_MS)
  // O texto do editor é a cópia que a tarefa espera? (tem a tabela da Folha e, se há modelo, a mesma 1ª linha)
  function editorCombina (tarefa, htmlDoEditor) {
    const folha = lerFolha(htmlDoEditor)
    if (!folha || !folha.linhas.length) return false
    if (!tarefa.modelo) return true
    const primeira = folha.linhas[0]
    return primeira.nota === tarefa.modelo.nota && primeira.competencia === tarefa.modelo.competencia
  }

  const api = { CHAVE_TAREFA, VALIDADE_TAREFA_MS, criarTarefa, tarefaValida, editorCombina, MESES, numeroNaFolha, numeroParaFolha, mesmaEmpresa, competenciaNova, cabecalhoDaConsulta, linhaDaData, empenhoCurto, linkSei, lerFolha, montarFolha }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { folhaEncaminhamento: api })
})(globalThis)
