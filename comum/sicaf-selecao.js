// v0.51.0 (spec dividir-sicaf-comum): SICAF e pagamento: documentos e notas do CNPJ selecionado no SEI (notas, anexos do IC, trecho já incluído). Só mudou de lugar.
(function (raiz) {
  const ajudas = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const { soDigitos } = ajudas
  const { numeroDaPasta } = typeof module !== 'undefined' && module.exports ? require('./sei.js') : raiz.ExtensaoIFTO.sei
  const { cnpjMatriz, mesmoNumero, semZerosIc } = typeof module !== 'undefined' && module.exports ? require('./sicaf-cnpj.js') : raiz.ExtensaoIFTO.regrasSicafCnpj
  const { nomesParecidos } = typeof module !== 'undefined' && module.exports ? require('./sicaf-ateste.js') : raiz.ExtensaoIFTO.regrasSicafAteste
  const { atesteDeMaterial, tipoNaArvore, ehFolha, ultimaFolha, numeroSei, lerRotuloDaNota, empresaNoNome, numeroDoIc, raizDoCnpj, rotuloDoAnexo, numeroDoAnexo, vazioComNome, anexoSemNumero } = typeof module !== 'undefined' && module.exports ? require('./sicaf-arvore.js') : raiz.ExtensaoIFTO.regrasSicafArvore
  const { nomeDoDocumento } = typeof module !== 'undefined' && module.exports ? require('./sicaf-inclusao.js') : raiz.ExtensaoIFTO.regrasSicafInclusao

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
  // v0.43.2: docDaNota = a nota na árvore (para o Anexo sem número, ver anexoSemNumero); sem ela, a única nota com o número.
  function anexosDaNota (documentos, numeroIc, fornecedor = '', docDaNota = null) {
    const semSei = rotulo => ajudas.semNumeroSei(rotulo).trim()
    const empresasDaArvore = (documentos || []).map(doc => {
      const tipo = tipoNaArvore(doc.rotulo)
      if (tipo === 'sicaf') return semSei(doc.rotulo).replace(/^sicaf\s*/i, '')
      if (tipo === 'consulta' || tipo === 'tcu') return semSei(doc.rotulo).replace(/^consulta\s+(consolidada\s+(tcu\s+)?|simples\s+nacional\s+)?/i, '')
      if (tipo === 'nota') return empresaNoNome(doc.rotulo)
      return ''
    }).filter(nome => nome && !(fornecedor && nomesParecidos(nome, fornecedor)))
    // v0.43.2 (usuário, 05/12/2026, processo 23236.021490/2026-67): o Anexo pode trazer o nome que está na própria nota
    // ("NF nº 4 AGRIC. FAMILIAR DO" e "Nota fiscal No. 4 AGRIC. FAMILIAR DO ENT.") e o ateste outro ("ASSOCIACAO DOS
    // PRODUTORES RURAIS"): o nome da nota também vale.
    const comONumero = numeroIc ? (documentos || []).filter(doc => tipoNaArvore(doc.rotulo) === 'nota' && numeroDoIc(doc.rotulo) === numeroIc) : []
    const notaNaArvore = docDaNota || (comONumero.length === 1 ? comONumero[0] : null)
    const nomeDaNota = notaNaArvore ? lerRotuloDaNota(notaNaArvore.rotulo).fornecedor : ''
    const daMesmaEmpresa = doc => {
      const nome = lerRotuloDaNota(rotuloDoAnexo(doc)).fornecedor.replace(/^[\d\s.\-\/]+/, '').trim()
      if (!nome || !fornecedor || nomesParecidos(nome, fornecedor)) return true
      if (nomeDaNota && !/\d/.test(nomeDaNota) && nomesParecidos(nome, nomeDaNota)) return true
      const pareceEmpresa = !/[a-zà-ÿ]/.test(nome) || empresasDaArvore.some(outra => nomesParecidos(nome, outra))
      return !pareceEmpresa
    }
    const anexos = (documentos || []).filter(doc => tipoNaArvore(doc.rotulo) === 'anexo' && numeroIc &&
      numeroDoAnexo(doc) === numeroIc && daMesmaEmpresa(doc))
    const anexoComPdf = anexos.find(doc => doc.temArquivo) || null
    const anexoFeito = Boolean(anexoComPdf)
    let anexoSemPdf = anexoFeito ? null : anexos.find(vazioComNome) || null
    if (!anexoFeito && !anexoSemPdf && numeroIc) {
      anexoSemPdf = anexoSemNumero(documentos, notaNaArvore)
    }
    return { anexoFeito, anexoComPdf, anexoSemPdf }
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
  // ---------- Nota já levada por uma Folha ----------
  // v0.65.0 (S1): a nota foi enviada quando uma Folha tem o link dela ou, na linha sem link (ou com link para o que não é
  // nota), o mesmo número e a mesma empresa. lidas: { idDaFolha: linhas de lerFolha }.
  const dadosNoNome = doc => ({ id: doc.id, numero: numeroDoIc(doc.rotulo) || lerRotuloDaNota(doc.rotulo).numero, empresa: empresaNoNome(doc.rotulo) })
  function naLinha (documentos, linha, nota) {
    if (linha.idNota === nota.id) return true
    if (linha.idNota && documentos.some(doc => doc.id === linha.idNota && tipoNaArvore(doc.rotulo) === 'nota')) return false
    return mesmoNumero(numeroDoIc(linha.nota), nota.numero) && (!linha.empresa || !nota.empresa || nomesParecidos(linha.empresa, nota.empresa))
  }
  const folhaComANota = (documentos, nota, lidas) => documentos.find(doc => ehFolha(doc) && (lidas[doc.id] || []).some(linha => naLinha(documentos, linha, nota))) || null
  // S1: só vale o que já está aberto: todas as pastas, da pasta da nota até o fim.
  function abertaAteOFim (documentos, posicao) {
    const inicio = numeroDaPasta(documentos[posicao].pasta)
    if (!inicio) return true
    const abertas = new Set(documentos.filter(doc => doc.link).map(doc => numeroDaPasta(doc.pasta)))
    for (let pasta = inicio; pasta <= Math.max(inicio, ...abertas); pasta++) if (!abertas.has(pasta)) return false
    return true
  }
  // "Folha de Encaminhamento 41 (3080355)" → "Folha 41"; sem número no nome, o número SEI.
  const nomeCurtoDaFolha = folha => 'Folha ' + (ajudas.semNumeroNoFim(folha.rotulo).replace(/^\s*folha de encaminhamento\s*(n\.?\s*[º°o]\.?\s*)?/i, '').trim() || numeroSei(folha.rotulo) || '')
  // As notas com PDF antes da última Folha que nenhuma Folha levou: [{ doc, folha: 'Folha 41' (a primeira depois dela) }].
  // Folha depois da nota que não foi lida, ou pasta fechada no meio: vale a posição (enviada). Boleto não conta.
  function notasForaDaFolha (documentos, lidas) {
    const lista = documentos || []
    const ultima = lista.map(ehFolha).lastIndexOf(true)
    return lista.slice(0, ultima + 1).flatMap((doc, posicao) => {
      if (tipoNaArvore(doc.rotulo) !== 'nota' || !doc.temArquivo || /^\s*boleto/i.test(doc.rotulo)) return []
      const depois = lista.slice(posicao + 1).filter(ehFolha)
      if (!abertaAteOFim(lista, posicao) || depois.some(folha => !lidas[folha.id])) return []
      return folhaComANota(lista, dadosNoNome(doc), lidas) ? [] : [{ doc, folha: nomeCurtoDaFolha(depois[0]) }]
    })
  }
  // v0.55.6 (usuário, 16/12/2026, processo 23236.000808/2025-95): o ateste pode repetir uma nota já paga. Nota com uma
  // Folha de Encaminhamento entre ela e o documento selecionado (ou o fim) = já enviada: devolve o nome da Folha.
  // v0.65.0 (S1): com as Folhas lidas (lidas), só a que tem a nota; sem ela em nenhuma, '' (ficou fora).
  function folhaQueLevouANota (documentos, idDaNota, doc, lidas = null) {
    const lista = documentos || []
    const posicao = lista.findIndex(outro => outro.id === idDaNota)
    if (posicao < 0) return ''
    const fim = lista.indexOf(doc)
    const depois = lista.slice(posicao + 1, fim < 0 ? lista.length : fim).filter(ehFolha)
    if (!depois.length) return ''
    const pelaPosicao = ajudas.semNumeroNoFim(depois[0].rotulo)
    if (!lidas) return pelaPosicao
    const comEla = folhaComANota(lista, dadosNoNome(lista[posicao]), lidas)
    if (comEla) return ajudas.semNumeroNoFim(comEla.rotulo)
    return !abertaAteOFim(lista, posicao) || depois.some(folha => !lidas[folha.id]) ? pelaPosicao : ''
  }
  function notasDaSelecao (documentos, doc, cnpj, itensDoAteste = [], folhasLidas = null) {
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
    // v0.55.5 (usuário, 15/12/2026): ateste que não traz o número da nota (processo de contrato com boleto): vale a única nota
    // logo antes dele, em vez de pedir o número SEI.
    if (!notas.length && daEmpresa.length === 1 && !daEmpresa[0].notas.length) {
      const antes = notaLogoAntes(documentos, posicaoDoAteste)
      if (antes) notas.push(notaDaArvore(documentos, antes, daEmpresa[0]))
    }
    return { tipo, doc, nome: (daEmpresa[0] && daEmpresa[0].empresa) || '', notas: notas.map(nota => ({ ...nota, enviadaNaFolha: folhaQueLevouANota(documentos, nota.id, doc, folhasLidas) })) }
  }
  // v0.40.0 (etapa 3, D13): "já tem". O Sicaf e as Consultas vêm depois do ateste: Sicaf, Consulta do Simples ou
  // Consulta Consolidada TCU com o nome parecido com o da empresa, do ateste (ou da nota) selecionado até a próxima
  // Folha de Encaminhamento (ou o fim); sem ateste nem nota, depois da última Folha. Sem nome = nada. Nenhum PDF
  // é aberto. Devolve { sicaf, simples, tcu } com o documento achado (ou null).
  // v0.65.0 (S11): com { maisNovo: true } (Folha), o Sicaf é o mais novo da empresa.
  // v0.53.0 (spec documentos-vazios-ic, R1): com { soComPdf: true } (janela do CNPJ) só conta o documento com o PDF
  // (ícone da árvore) ou feito no SEI; o vazio com o nome da empresa não é "já tem". Sem a opção: como antes (Folha).
  function jaTemNoTrecho (documentos, selecao, { soComPdf = false, maisNovo = false } = {}) {
    const nada = { sicaf: null, simples: null, tcu: null }
    if (!selecao || !selecao.nome) return nada
    const lista = documentos || []
    let inicio = -1
    let fim = lista.length
    if (selecao.doc && (selecao.tipo === 'ateste' || selecao.tipo === 'nota') && lista.includes(selecao.doc)) {
      inicio = lista.indexOf(selecao.doc)
      const proxima = lista.findIndex((doc, posicao) => posicao > inicio && ehFolha(doc))
      if (proxima >= 0) fim = proxima
    } else {
      inicio = ultimaFolha(lista)
    }
    const trecho = lista.slice(inicio + 1, fim).filter(doc => !soComPdf || doc.temArquivo || doc.feitoNoSei)
    const achar = (tipo, lista = trecho) => lista.find(doc => tipoNaArvore(doc.rotulo) === tipo && nomesParecidos(selecao.nome, nomeDoDocumento(doc.rotulo))) || null
    return { sicaf: achar('sicaf', maisNovo ? [...trecho].reverse() : trecho), simples: achar('consulta'), tcu: achar('tcu') }
  }
  // Consulta Consolidada do TCU da empresa (qualquer dos nomes dela) já no trecho. v0.55.3: só conta a que tem PDF; a em
  // branco é preenchida, não impede a consulta.
  const tcuNoTrecho = (documentos, nomes) => nomes.map(nome => jaTemNoTrecho(documentos, { nome }, { soComPdf: true }).tcu).find(Boolean) || null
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

  const api = { documentoDoEndereco, anexosDaNota, notaDaArvore, notasDaSelecao, notaPeloNumeroSei, jaTemNoTrecho, tcuNoTrecho, matrizDaFilial, folhaQueLevouANota, notasForaDaFolha }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { regrasSicafSelecao: api })
})(globalThis)
