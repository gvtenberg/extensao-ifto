// v0.54.0 (spec nota-imagem, etapa 3, D3–D5): lê a página de resultado do Portal da NF-e (texto da página, como vem de
// ajudas.textoDoHtml) e compara com a nota do SEI. Os dados do Portal valem mais que o PDF (D4); só o Portal diz se a nota
// foi cancelada (D5a) ou tem carta de correção (D5b). Só regras, sem página (navegador e Node).
(function (raiz) {
  const noNode = typeof module !== 'undefined' && module.exports
  const { soDigitos, tirarZeros, semRepetir } = noNode ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  // centavos e valorDeCentavos só são precisos na comparação com a nota do SEI: a página do Portal carrega só o resto.
  const valores = () => noNode ? { ...require('./ic-contratos.js'), ...require('./ic-nota.js') } : { ...raiz.ExtensaoIFTO.icContratos, ...raiz.ExtensaoIFTO.icNota }

  const ENDERECO_PORTAL = 'https://www.nfe.fazenda.gov.br/portal/consultaRecaptcha.aspx?tipoConsulta=resumo&tipoConteudo=7PhJ+gAVw2g='
  // v0.54.1 (etapa 4): a consulta pública da NFS-e Nacional usa a mesma permissão opcional do Portal da NF-e.
  const ENDERECO_NFSE = 'https://www.nfse.gov.br/ConsultaPublica?tpc=1&chave='
  // v0.54.4 (etapa 4): o meudanfe (plano B da NF-e) usa a mesma permissão.
  const ENDERECO_MEUDANFE = 'https://meudanfe.com.br/'
  const ENDERECO_XML_MEUDANFE = 'https://ws.meudanfe.com.br/v2/fd/get/xml/'
  const ORIGENS_PORTAL = Object.freeze(['https://www.nfe.fazenda.gov.br/*', 'https://www.nfse.gov.br/*', 'https://meudanfe.com.br/*', 'https://www.meudanfe.com.br/*', 'https://ws.meudanfe.com.br/*'])
  const LIMITE_PORTAL_MS = 120000 // D7: sem resposta em 2 minutos o site falhou
  const CODIGO_CANCELAMENTO = '110111'
  const CODIGO_CARTA = '110110'

  // v0.54.1 (etapa 4): chave de 50 números = NFS-e Nacional (site e leitor próprios); 44 = NF-e (Portal da NF-e).
  const ehNfse = chave => String(chave).length === 50
  // Página da consulta no site oficial da nota.
  const enderecoDaConsulta = chave => ehNfse(chave) ? ENDERECO_NFSE + chave : ENDERECO_PORTAL
  // v0.64.0 (spec dados-da-nota, D13): o que a pessoa lê quando o site abre numa janela da extensão.
  function textosDaConsulta (chave, numero) {
    const site = ehNfse(chave) ? 'site da NFS-e' : 'Receita Federal'
    return {
      titulo: ehNfse(chave) ? 'Consulta da nota no site da NFS-e' : 'Consulta da nota na Receita Federal',
      texto: `Nota ${numero}: ${ehNfse(chave) ? 'o ' + site : 'a Receita'} pede este desafio para mostrar se a nota foi cancelada. Resolva e clique em ${ehNfse(chave) ? 'Consultar' : 'Continuar'}.`
    }
  }

  // O Portal mostra 3 casas ("24.868,020"): vale o valor com 2.
  function valorDoPortal (texto) {
    const achado = /(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})\d?/.exec(String(texto || ''))
    return achado ? `${achado[1]},${achado[2]}` : ''
  }
  // Eventos: { codigo, nome, data } na ordem em que aparecem. A data vem antes do tipo no bloco de cada evento.
  function eventosDoPortal (texto) {
    const achados = []
    const regra = /Data Evento\s*(\d{2}\/\d{2}\/\d{4})(?:(?!Data Evento)[\s\S]){0,200}?Tipo de Evento\s*(\d{6})\s*-\s*(.*?)\s*Sequencial/g
    for (const m of String(texto || '').matchAll(regra)) {
      const depois = String(texto).slice(m.index + m[0].length, m.index + m[0].length + 3000)
      const proximo = depois.search(/Data Evento\s*\d{2}\/\d{2}\/\d{4}/)
      achados.push({ data: m[1], codigo: m[2], nome: m[3].trim(), detalhe: proximo < 0 ? depois : depois.slice(0, proximo) })
    }
    return achados
  }
  // Texto da correção de uma carta (rótulo "Correção" do evento 110110); vazio se o layout for outro.
  // v0.60.15: termina antes da autorização da SEFAZ, que vem colada nele.
  function textoDaCarta (detalhe) {
    const achado = /Corre[çc][ãa]o\s*(.+?)\s*(?:Autoriza[çc][ãa]o pela SEFAZ|Condi[çc][õo]es de Uso)/i.exec(String(detalhe || '').replace(/Descri[çc][ãa]o do Evento\s*Carta de Corre[çc][ãa]o/i, ''))
    return achado ? achado[1].trim() : ''
  }

  // Dados da NF-e do Portal ou null (a página não é um resultado). { chave, modelo, serie, numero, emissao, valor, cnpjEmitente,
  // documentoDestinatario, situacao, cancelada, canceladaEm, cartas: [{ data, texto }] }
  function lerPortal (texto) {
    const t = String(texto || '')
    const geral = /Dados da NF-e:?\s*(\d{44})\s*Modelo\s*(\d+)\s*S[ée]rie\s*(\d+)\s*N[úu]mero\s*(\d+)\s*Data de Emiss[ãa]o\s*(\d{2}\/\d{2}\/\d{4})/i.exec(t)
    if (!geral) return null
    const depois = t.slice(geral.index + geral[0].length)
    const valor = valorDoPortal((/Valor Total da Nota Fiscal\s*([\d.,]+)/i.exec(depois) || [])[1])
    const emitente = /Emitente\s*(?:CNPJ|CPF)\s*([\d./-]{11,18})/i.exec(depois)
    const destinatario = /Destinat[áa]rio\s*(?:CNPJ|CPF)\s*([\d./-]{11,18})/i.exec(depois)
    const situacao = ((/Situa[çc][ãa]o Atual:?\s*([A-ZÇÃÕÉ ]+?)\s*\(/.exec(depois) || [])[1] || '').trim()
    const eventos = eventosDoPortal(depois)
    const cancelamento = eventos.find(e => e.codigo === CODIGO_CANCELAMENTO)
    return {
      chave: geral[1], modelo: geral[2], serie: tirarZeros(geral[3]), numero: tirarZeros(geral[4]), emissao: geral[5],
      valor, cnpjEmitente: emitente ? soDigitos(emitente[1]) : '', documentoDestinatario: destinatario ? soDigitos(destinatario[1]) : '',
      situacao, cancelada: /CANCELAD/.test(situacao) || Boolean(cancelamento), canceladaEm: cancelamento ? cancelamento.data : '',
      // v0.60.15: a página pode trazer o mesmo evento várias vezes.
      cartas: semRepetir(eventos.filter(e => e.codigo === CODIGO_CARTA).map(e => ({ data: e.data, texto: textoDaCarta(e.detalhe) })), carta => `${carta.data} ${carta.texto}`)
    }
  }

  // v0.54.1 (spec nota-imagem, etapa 4, D3, D9): resultado da Consulta Pública da NFS-e Nacional (texto da página), nos mesmos
  // campos de `lerPortal`. O número é o da NFS-e (da chave); o do DPS fica em `numeroDps`. Evidência: nota 9583 salva em 07/12/2026.
  // Só "100 - NFS-e Gerada" é nota válida; qualquer outra situação aparece em `situacao` e conta como cancelada se disser isso.
  function lerNfse (texto) {
    const t = String(texto || '')
    const chave = (/Chave de acesso\s*(\d{50})(?!\d)/i.exec(t) || [])[1]
    if (!chave) return null
    const dps = /Identifica[çc][ãa]o do DPS\s*N[úu]mero\s*(\d+)\s*S[ée]rie\s*(\d+)\s*Data de emiss[ãa]o\s*(\d{2}\/\d{2}\/\d{4})/i.exec(t)
    if (!dps) return null
    const emitente = /Emitente\s*Raz[ãa]o Social[\s\S]{0,200}?(?:CNPJ|CPF)\s*([\d./-]{11,18})/i.exec(t)
    const tomador = /Tomador\s*(?:CNPJ|CPF)\s*([\d./-]{11,18})/i.exec(t)
    const situacao = ((/Situa[çc][ãa]o da NFS-e\s*(.+?)\s*(?:Tomador|$)/i.exec(t) || [])[1] || '').trim()
    const campos = require_chave().camposDaChave(chave)
    return {
      chave, modelo: '', serie: '', numero: campos ? campos.numero : tirarZeros(dps[1]), numeroDps: tirarZeros(dps[1]), emissao: dps[3],
      valor: valorDoPortal((/Valor do Servi[çc]o\s*R\$\s*([\d.,]+)/i.exec(t) || [])[1]), cnpjEmitente: emitente ? soDigitos(emitente[1]) : '',
      documentoDestinatario: tomador ? soDigitos(tomador[1]) : '', situacao, cancelada: /cancelad/i.test(situacao), canceladaEm: '', cartas: [], origem: 'nfse'
    }
  }
  const require_chave = () => noNode ? require('./chave-nota.js') : raiz.ExtensaoIFTO.chaveNota
  // Consulta Pública da NFS-e que não é resultado: o site avisou que não achou a nota ou está fora do ar (D7). Texto das mensagens
  // ainda não visto numa página salva: o limite de 2 minutos cobre o resto.
  function falhaDaNfse (texto) {
    const t = String(texto || '')
    if (/indispon[íi]vel|fora do ar/i.test(t)) return 'O site da NFS-e está fora do ar.'
    if (/NFS-e n[ãa]o (?:encontrada|localizada)|n[ãa]o foi poss[íi]vel (?:localizar|consultar)/i.test(t)) return 'O site da NFS-e não encontrou esta nota.'
    return ''
  }

  // Página do Portal que não é resultado: o site avisou que não está funcionando (D7). Devolve o motivo ou ''.
  function falhaDoPortal (texto) {
    const t = String(texto || '')
    if (/Sistema temporariamente indispon[íi]vel/i.test(t)) return 'O Portal da NF-e está fora do ar.'
    if (/(?:NF-e|Nota Fiscal)[^.]{0,40}n[ãa]o (?:encontrada|localizada)|n[ãa]o foi poss[íi]vel (?:localizar|consultar)/i.test(t)) return 'O Portal da NF-e não encontrou esta nota.'
    return ''
  }

  const formatarData = data => String(data || '')
  // Diferenças entre o Portal e a nota do SEI. sei: { numero, serie, emissao, valor, cnpjs (só números, do texto do PDF) }.
  // Só compara o que a nota do SEI tem. [{ campo, sei, portal, grave }]; grave = CNPJ ou valor (duas confirmações).
  function diferencasDaNota (portal, sei) {
    const lista = []
    const { centavos, valorDeCentavos } = valores()
    const s = sei || {}
    if (s.valor && portal.valor && centavos(s.valor) !== centavos(portal.valor)) lista.push({ campo: 'valor total', sei: 'R$ ' + valorDeCentavos(centavos(s.valor)), portal: 'R$ ' + valorDeCentavos(centavos(portal.valor)), grave: true })
    for (const [campo, doPortal] of [['CNPJ do emitente', portal.cnpjEmitente], ['CNPJ do destinatário', portal.documentoDestinatario]]) {
      if (s.cnpjs && s.cnpjs.length && doPortal && !s.cnpjs.includes(doPortal)) lista.push({ campo, sei: 'não consta na nota', portal: doPortal, grave: true })
    }
    if (s.numero && portal.numero && tirarZeros(s.numero) !== portal.numero) lista.push({ campo: 'número', sei: tirarZeros(s.numero), portal: portal.numero, grave: false })
    if (s.serie && portal.serie && tirarZeros(s.serie) !== portal.serie) lista.push({ campo: 'série', sei: tirarZeros(s.serie), portal: portal.serie, grave: false })
    if (s.emissao && portal.emissao && s.emissao !== portal.emissao) lista.push({ campo: 'data de emissão', sei: formatarData(s.emissao), portal: formatarData(portal.emissao), grave: false })
    return lista
  }

  // Avisos da conferência (D5, D5a, D5b) no formato da janela das notas: { nivel, texto, duplo? }.
  // resultado: { portal } (lido), { falhou: 'motivo' } (com pulado: a pessoa seguiu sem conferir) ou { semPermissao: true }.
  // antesDoIc (v0.64.0, D6): antes do Instrumento de Cobrança, a falta da permissão do site é vermelha.
  function avisosDoPortal (resultado, sei, site = 'Portal da NF-e', antesDoIc = false) {
    const avisos = []
    const liberar = `Não conferi a nota no ${site}: libere o site em Configurações, "Notas fiscais".`
    if (!resultado || resultado.semPermissao) return [antesDoIc ? { nivel: 'vermelho', texto: liberar, desmarca: true } : { nivel: 'amarelo', texto: liberar }]
    if (resultado.pulado) return [{ nivel: 'vermelho', texto: `Nota não conferida ${site === 'Portal da NF-e' ? 'na Receita Federal' : 'no ' + site}.`, desmarca: true }]
    const semResposta = `Não consegui consultar ${site === 'Portal da NF-e' ? 'a Receita Federal' : 'o ' + site}.`
    if (!resultado.portal) return [{ nivel: 'vermelho', texto: semResposta, desmarca: true }]
    const portal = resultado.portal
    // D5a: o XML do meudanfe nunca diz que a nota foi cancelada depois; sem o Portal, a pessoa tem de confirmar.
    if (portal.origem === 'meudanfe') avisos.push({ nivel: 'vermelho', texto: semResposta, duplo: true, desmarca: true })
    if (portal.cancelada) avisos.push({ nivel: 'vermelho', texto: `Nota fiscal cancelada pelo emitente${portal.canceladaEm ? ' em ' + portal.canceladaEm : ''}.`, duplo: true, desmarca: true })
    const diferentes = diferencasDaNota(portal, sei)
    if (diferentes.length) {
      const lado = site === 'Portal da NF-e' ? 'Portal' : 'site'
      const partes = diferentes.map(d => `${d.campo} (nota: ${d.sei}; ${lado}: ${d.portal})`)
      avisos.push({ nivel: 'vermelho', texto: `A nota do processo é diferente da nota no ${site}: ${partes.join('; ')}. Devolva o processo ao fiscal para corrigir.`, duplo: diferentes.some(d => d.grave), ...(diferentes.some(d => d.grave) ? { desmarca: true } : {}) })
    }
    for (const carta of portal.cartas) avisos.push({ nivel: 'amarelo', texto: `Nota com carta de correção em ${carta.data}${carta.texto ? ': ' + carta.texto.replace(/\.$/, '') : ''}.` })
    return avisos
  }

  const api = { ENDERECO_MEUDANFE, ENDERECO_XML_MEUDANFE, ORIGENS_PORTAL, LIMITE_PORTAL_MS, ehNfse, enderecoDaConsulta, textosDaConsulta, lerPortal, lerNfse, falhaDaNfse, falhaDoPortal, diferencasDaNota, avisosDoPortal }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { portalNfe: api })
})(globalThis)
