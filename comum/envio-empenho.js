// v0.62.0 (spec enviar-empenhos-fornecedores): regras de "Enviar empenhos" (empenhos de material para as empresas
// pelo e-mail do SEI), sem depender da página. Lê o texto dos documentos e decide o que vem marcado; a pessoa muda tudo.
(function (raiz) {
  const nodejs = typeof module !== 'undefined' && module.exports
  const ajudas = nodejs ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const sicaf = nodejs ? require('./sicaf.js') : raiz.ExtensaoIFTO.sicaf
  const enviarEmail = nodejs ? require('./enviar-email.js') : raiz.ExtensaoIFTO.enviarEmail
  const certidoes = nodejs ? require('./sicaf-certidoes.js') : raiz.ExtensaoIFTO.sicafCertidoes
  const { semAcento, semRepetir, listaEmTexto, empenhoCurto, semZeros, ultimaData, diaDoCalendario: emDias } = ajudas

  const emUmaLinha = texto => String(texto || '').replace(/\s+/g, ' ')

  // ---------- Documentos da árvore ----------
  // 'empenho' | 'ata' | 'edital' | 'termo' | 'pedido' | 'solicitacao' | 'proposta' | 'aviso' | 'email' | ''. O empenho é
  // confirmado pelo PDF.
  function tipoNoEnvio (doc) {
    if (doc.email) return 'email'
    const nome = certidoes.nomeSimples(doc.rotulo)
    const tipo = Object.keys(certidoes.NOMES_NA_ARVORE).find(chave => certidoes.NOMES_NA_ARVORE[chave].test(nome))
    if (tipo) return tipo
    return !doc.feitoNoSei && !doc.semConteudo && /empenho|\d{4}\s?ne\s?\d/.test(nome) ? 'empenho' : ''
  }
  // Número e ano escritos no nome ("Ata Registro de Preços nº 12/2026") → "12/2026"; '' sem número.
  function numeroDaAtaNoNome (rotulo) {
    const achado = /\b(\d{1,4}) ?\/ ?(20\d{2})\b/.exec(certidoes.nomeSimples(rotulo))
    return achado ? `${semZeros(achado[1])}/${achado[2]}` : ''
  }

  // ---------- Textos dos PDFs ----------
  // "124/2026" do número escrito depois do nome da compra; '' sem ele no texto.
  function numeroDaCompra (texto, nome) {
    const achado = new RegExp(`(?:${nome.source}) N[^\\dA-Z]{0,3}(\\d{1,6}) ?\\/ ?(20\\d{2})`, 'i').exec(emUmaLinha(semAcento(texto)))
    return achado ? `${semZeros(achado[1])}/${achado[2]}` : ''
  }
  const pregaoDoTexto = texto => numeroDaCompra(texto, /PREGAO ELETRONICO(?: SRP)?/)
  // v0.65.2 (etapa 10): na descrição do empenho ou no título do Aviso.
  const numeroDaDispensa = texto => numeroDaCompra(texto, /AVISO DE (?:CONTRATACAO DIRETA|DISPENSA(?: ELETRONICA)?)|DISPENSA ELETRONICA/)

  // O que a nota de empenho (lerNotaEmpenho) não dá: itens com preço unitário, Pedido, atas citadas, pregão e, v0.65.2,
  // se é de dispensa (o "Amparo Legal") e o número dela.
  function lerItensDoEmpenho (texto) {
    const itens = new Map()
    let atual = ''
    for (const achado of String(texto || '').matchAll(/Item compra: ?0*(\d+)|\b(?:Inclus[ãa]o|Refor[çc]o)\s+[\d.]+,\d{5}\s+([\d.]+,\d{4})\s+[\d.]+,\d{2}/g)) {
      if (achado[1]) {
        atual = achado[1]
        // O item que continua na página seguinte aparece de novo: conta uma vez.
        if (!itens.has(atual)) itens.set(atual, '')
      } else if (atual) itens.set(atual, achado[2])
    }
    const corrido = emUmaLinha(semAcento(texto))
    const pedidoSei = (/PEDIDO DE AQUISICAO.{0,200}?\(SEI N\D{0,3}(\d{6,})\)/i.exec(corrido) || [])[1] || ''
    const citadas = /ATAS? DE REGISTRO DE PRECOS? N\D{0,3}((?:\d{1,4}(?: ?, ?| E )?)+) ?\/ ?(20\d{2})/i.exec(corrido)
    const atas = citadas ? citadas[1].match(/\d+/g).map(numero => `${semZeros(numero)}/${citadas[2]}`) : []
    const dispensa = /AMPARO LEGAL.{0,80}?DISPENSA DE LICITACAO/i.test(corrido)
    return { itens: [...itens].map(([item, preco]) => ({ item, preco })), pedidoSei, atas, pregao: pregaoDoTexto(texto), dispensa, numeroDaDispensa: dispensa ? numeroDaDispensa(texto) : '' }
  }

  // Ata de registro de preços: número, empresa (o primeiro CNPJ que não é do IFTO), itens da cláusula 1.1, datas das
  // assinaturas e o texto (para procurar os preços).
  function lerAtaDeRegistro (texto) {
    const corrido = emUmaLinha(texto)
    const numero = /ATA DE REGISTRO DE PRE[ÇC]OS? N\D{0,3}(\d{1,4}) ?\/ ?(20\d{2})/i.exec(corrido)
    const objeto = /item\(ns\)(.{0,600}?)do Termo de Refer[êe]ncia/i.exec(corrido)
    // "1, 2 e 3 - Grupo 1, e no(s) item(ns) 6 e 7 - Grupo 2": o número do grupo não é item.
    const trecho = objeto ? objeto[1].replace(/Grupo\s*\d+/gi, ' ').replace(/item\(ns\)/gi, ' ') : ''
    return {
      numero: numero ? `${semZeros(numero[1])}/${numero[2]}` : '',
      cnpj: sicaf.cnpjsDaNota(texto)[0] || '',
      itens: semRepetir((trecho.match(/\d+/g) || []).map(semZeros)),
      pregao: pregaoDoTexto(texto),
      datas: sicaf.datasDasAssinaturas(texto),
      texto: String(texto || '')
    }
  }

  // ---------- Prazo de entrega (Termo de Referência) ----------
  const CABECALHO_DE_PAGINA = /\/ pg\. \d+|^Anexo \d{6,}/
  // Os itens numerados do texto: [{ item: '5.1', texto }].
  function itensNumerados (texto) {
    const itens = []
    let atual = null
    for (const linha of String(texto || '').split('\n')) {
      const achado = /^\s*(\d{1,2}(?:\.\d{1,3})+)\.?\s+(.*)$/.exec(linha)
      if (achado) {
        atual = { item: achado[1], texto: achado[2] }
        itens.push(atual)
      } else if (atual && !CABECALHO_DE_PAGINA.test(linha.trim())) atual.texto += ' ' + linha
    }
    return itens.map(item => ({ item: item.item, texto: emUmaLinha(item.texto).trim() }))
  }
  const DIAS = /\d{1,3} ?(?:\([^)]{2,40}\) ?)?dias(?: [úu]teis| corridos)?/i
  const NAO_E_A_ENTREGA = /amostra|substitu|garantia|assist[êe]ncia|reparo|refazimento|prorroga/i
  // { texto, aviso } para o campo "prazo de entrega" do e-mail; null se o Termo não diz.
  function lerPrazo (texto) {
    const candidatos = itensNumerados(texto).filter(item => /prazo (?:de|para(?: a)?) entrega/i.test(item.texto) && DIAS.test(item.texto) && !NAO_E_A_ENTREGA.test(item.texto))
    const escolhido = candidatos.find(item => /prazo de entrega d[oa]s? (bens|materia|produto|objeto)/i.test(item.texto)) || candidatos[0]
    if (!escolhido) return null
    const dias = DIAS.exec(escolhido.texto)
    const depois = escolhido.texto.slice(dias.index + dias[0].length)
    const contados = ((/contados? [^.;]*/i.exec(depois) || [])[0] || '').replace(/,? ?em (remessa|parcela) [úu]nica.*$/i, '').trim()
    const normal = !contados || /recebimento d[ae] nota de empenho/i.test(contados)
    const partes = [dias[0].trim(), normal ? 'contados do recebimento deste e-mail' : contados]
    if (/remessa [úu]nica|parcela [úu]nica/i.test(escolhido.texto)) partes.push('em remessa única')
    partes.push(`conforme o item ${escolhido.item} do Termo de Referência`)
    const outros = semRepetir(candidatos.map(item => DIAS.exec(item.texto)[0].match(/\d+/)[0]))
    return { texto: partes.join(', '), item: escolhido.item, aviso: normal && outros.length === 1 ? '' : 'Confira o prazo de entrega.' }
  }

  // ---------- Pedido de Aquisição ----------
  // { area, itens: [{ cnpj, ata: '12/2026', ataSei, item, preco: '370,14' }] } do texto em linhas da página.
  function lerPedido (texto) {
    const linhas = String(texto || '').split('\n').map(linha => linha.trim()).filter(Boolean)
    const area = ((/(?:^|\n)\s*Solicitante\s*:\s*([^\n]+)/i.exec(String(texto || '')) || [])[1] || '')
      .replace(/,? d[oa] (Campus|IFTO|Instituto).*$/i, '').replace(/[.;,\s]+$/, '').trim()
    const itens = []
    let cnpj = ''
    let ata = null
    let item = ''
    let preco = ''
    let esperandoItem = false
    for (const linha of linhas) {
      if (/^Fornecedor\s*:/i.test(linha)) {
        cnpj = sicaf.cnpjsDaNota(linha)[0] || ''
        ata = null
        esperandoItem = false
        continue
      }
      const daAta = /^Ata n\D{0,3}(\d{1,4}) ?\/ ?(20\d{2}) ?(?:\( ?(\d{6,}) ?\))?/i.exec(linha)
      if (daAta) {
        ata = { numero: `${semZeros(daAta[1])}/${daAta[2]}`, sei: daAta[3] || '' }
        continue
      }
      const reais = /^R\$ ?([\d.]+,\d{2})$/.exec(linha)
      if (/^Valor total$/i.test(linha)) {
        esperandoItem = true
        item = preco = ''
      } else if (esperandoItem && /^\d{1,4}$/.test(linha)) {
        item = semZeros(linha)
        esperandoItem = false
      } else if (reais && item && !preco) {
        preco = reais[1]
        itens.push({ cnpj, ata: ata ? ata.numero : '', ataSei: ata ? ata.sei : '', item, preco })
      } else if (reais && preco) {
        // O segundo valor da linha é o total: o que vem depois é o próximo item.
        esperandoItem = true
        item = preco = ''
      }
    }
    return { area, itens }
  }
  const chaveDaArea = area => semAcento(area).toLowerCase().replace(/\s+/g, ' ').trim()

  // ---------- Empenhos ----------
  const anulado = nota => nota.valorCentavos === 0 && nota.valor === '0,00'
  // De vários PDFs do mesmo empenho vale a versão mais recente. maisRecente: notaEmpenho.maisRecente.
  function versoesDosEmpenhos (notas, maisRecente) {
    const porNumero = new Map()
    for (const nota of notas) porNumero.set(nota.numero, [...(porNumero.get(nota.numero) || []), nota])
    const atuais = [...porNumero.values()].map(maisRecente)
    return { empenhos: atuais.filter(nota => !anulado(nota)), anulados: atuais.filter(anulado).map(nota => nota.numero) }
  }
  // O valor mais citado nos empenhos de material; '' sem nenhum.
  function maisCitado (empenhos, campo) {
    const votos = new Map()
    for (const empenho of empenhos) if (empenho.tipo === 'material' && empenho[campo]) votos.set(empenho[campo], (votos.get(empenho[campo]) || 0) + 1)
    return [...votos].sort((a, b) => b[1] - a[1]).map(([valor]) => valor)[0] || ''
  }
  // O pregão do processo (um só): o do Edital; sem ele, o da maioria dos empenhos.
  const pregaoDoProcesso = (doEdital, empenhos) => doEdital || maisCitado(empenhos, 'pregao')
  // v0.65.2: o processo tem uma compra só. Dispensa quando a maioria dos empenhos de material é dela.
  function ehDispensa (empenhos) {
    const deMaterial = empenhos.filter(nota => nota.tipo === 'material')
    return deMaterial.filter(nota => nota.dispensa).length * 2 > deMaterial.length
  }
  const dispensaDoProcesso = (empenhos, doAviso) => maisCitado(empenhos, 'numeroDaDispensa') || doAviso || ''
  const mesmaRaizDeCnpj = (a, b) => Boolean(a && b) && sicaf.raizDoCnpj(a) === sicaf.raizDoCnpj(b)
  const doPregao = (documento, pregao) => !documento.pregao || !pregao || documento.pregao === pregao

  // Um bloco por CNPJ. empenhos: notas atuais com itens, pregao e enviadoEm; atas: as lidas. Cada empenho vem com
  // marcado e motivo. Empresa que já recebeu tudo vai para o fim.
  function empresasDosEmpenhos (empenhos, { atas = [], pregao = '', dispensa = false } = {}) {
    const porCnpj = new Map()
    for (const nota of empenhos) {
      if (!porCnpj.has(nota.cnpj)) porCnpj.set(nota.cnpj, { cnpj: nota.cnpj, nome: nota.empresa, empenhos: [] })
      const temAta = atas.some(ata => mesmaRaizDeCnpj(ata.cnpj, nota.cnpj) && doPregao(ata, pregao))
      let motivo = ''
      if (nota.tipo !== 'material') motivo = 'empenho de serviço'
      else if (nota.enviadoEm) motivo = `Enviado em ${nota.enviadoEm}`
      else if (dispensa) motivo = nota.dispensa ? '' : 'não é da dispensa'
      else if (nota.dispensa) motivo = 'de dispensa'
      else if (!doPregao(nota, pregao)) motivo = 'de outro pregão'
      else if (!temAta) motivo = 'sem ata de registro de preços'
      porCnpj.get(nota.cnpj).empenhos.push({ ...nota, marcado: !motivo, motivo })
    }
    const lista = [...porCnpj.values()]
    for (const empresa of lista) empresa.empenhos.sort((a, b) => a.numero.localeCompare(b.numero, 'pt', { numeric: true }))
    return lista.sort((a, b) => Boolean(semEnvio(a)) - Boolean(semEnvio(b)))
  }
  // Por que a empresa não tem o que enviar: 'Enviado' (todos os de material já foram) ou só empenhos de serviço; '' = tem.
  function semEnvio ({ empenhos }) {
    const deMaterial = empenhos.filter(nota => nota.tipo === 'material')
    if (!deMaterial.length) return 'Só empenho de serviço'
    return deMaterial.every(nota => nota.enviadoEm) ? 'Enviado' : ''
  }

  // ---------- Já enviado, endereços e área ----------
  const foraDoIfto = email => !certidoes.doIfto(email)
  // emails: [{ numeros (empenhos dos anexos), para, data }]. Conta como enviado o e-mail com o empenho anexado e ao menos
  // um destinatário de fora do IFTO. Devolve os empenhos, com enviadoEm (o último) e envios (todos) nos que já foram.
  function marcarEnviados (empenhos, emails) {
    return empenhos.map(empenho => {
      const envios = emails.filter(email => email.numeros.includes(empenho.numero) && ajudas.extrairEmails(email.para).some(foraDoIfto))
      return envios.length ? { ...empenho, envios, enviadoEm: ultimaData(envios.map(email => email.data).filter(Boolean)) || 'data não lida' } : empenho
    })
  }
  // Os endereços do fornecedor de cada empresa nos documentos ([{ origem, texto }]). O endereço que é com certeza de
  // outra empresa da lista não se repete aqui; os do IFTO são cópias, não são do fornecedor.
  function enderecosDosFornecedores (empresas, documentos) {
    const porEmpresa = empresas.map(empresa => certidoes.juntarEnderecos(documentos.map(({ origem, texto }) => ({ origem, enderecos: certidoes.enderecosDoDocumento(texto, empresa) })))
      .filter(endereco => foraDoIfto(endereco.email)))
    const certos = porEmpresa.map(lista => new Set(lista.filter(endereco => endereco.marcado).map(endereco => endereco.email.toLowerCase())))
    return new Map(empresas.map((empresa, i) => [empresa.cnpj, porEmpresa[i].filter(endereco => endereco.marcado || !certos.some((dela, outra) => outra !== i && dela.has(endereco.email.toLowerCase())))]))
  }
  // As áreas requisitantes dos empenhos marcados: a do Pedido citado no empenho; sem ele, a dos Pedidos com o CNPJ.
  // v0.65.2: na dispensa, sem nenhum dos dois, a do único Pedido do processo. '' = não deu para ler.
  function areasDaEmpresa (empresa, marcados, pedidos) {
    const areas = marcados.flatMap(empenho => {
      const citado = pedidos.filter(pedido => pedido.sei && pedido.sei === empenho.pedidoSei)
      let lista = citado.length ? citado : pedidos.filter(pedido => pedido.itens.some(item => item.cnpj === empresa.cnpj))
      if (!lista.length && empenho.dispensa && pedidos.length === 1) lista = pedidos
      return lista.length ? lista.map(pedido => pedido.area || '') : ['']
    })
    return semRepetir(areas, chaveDaArea)
  }

  // ---------- Dispensa (v0.65.2, etapa 10) ----------
  // As propostas do bloco de uma empresa (propostas: { cnpjs, ordem }): a última incluída vem marcada. De outra empresa
  // não aparece; sem CNPJ lido aparece desmarcada. Devolve [{ proposta, marcado, motivo }].
  function propostasDaEmpresa (empresa, propostas) {
    const delas = propostas.filter(proposta => proposta.cnpjs.some(cnpj => mesmaRaizDeCnpj(cnpj, empresa.cnpj)))
    const ultima = Math.max(...delas.map(proposta => proposta.ordem))
    return propostas.filter(proposta => delas.includes(proposta) || !proposta.cnpjs.length).map(proposta => {
      const marcado = proposta.ordem === ultima && delas.includes(proposta)
      return { proposta, marcado, motivo: marcado ? '' : delas.includes(proposta) ? 'há uma mais nova' : 'não li o CNPJ' }
    })
  }
  // Por que um Edital, Termo de Referência ou Aviso vem desmarcado; '' = vem marcado. lista: os do mesmo tipo.
  function motivoDoDocumento (tipo, documento, lista, { pregao = '', dispensa = false } = {}) {
    if (tipo === 'aviso') return 'marque para anexar'
    if (dispensa) {
      if (tipo === 'edital') return 'a compra é por dispensa'
      return lista.some(outro => outro.ordem > documento.ordem) ? 'há um mais novo' : ''
    }
    if (documento.pregao && pregao && documento.pregao !== pregao) return 'de outro pregão'
    return lista.length > 1 ? 'há mais de um: escolha' : ''
  }

  // ---------- Atas ----------
  const TOLERANCIA_DIAS = 15
  // 'valida' | 'talvez' (até 15 dias além de 1 ano: o registro no Comprasnet é depois) | 'vencida' | 'semData'.
  function situacaoDaAta (datas, emissaoDoEmpenho) {
    const assinatura = ultimaData(datas)
    if (!assinatura) return 'semData'
    if (!emissaoDoEmpenho) return 'valida'
    const passou = emDias(emissaoDoEmpenho) - emDias(assinatura, 1)
    if (passou <= 0) return 'valida'
    return passou <= TOLERANCIA_DIAS ? 'talvez' : 'vencida'
  }
  const vencimentoDaAta = datas => {
    const assinatura = ultimaData(datas)
    return assinatura ? assinatura.replace(/\d{4}$/, ano => Number(ano) + 1) : ''
  }
  // A mesma ata (número, ano e raiz do CNPJ) mais de uma vez: vale a última incluída (ordem = posição na árvore).
  function substituidas (atas) {
    return new Set(atas.filter(ata => ata.numero && atas.some(outra => outra !== ata && outra.numero === ata.numero && mesmaRaizDeCnpj(outra.cnpj, ata.cnpj) && outra.ordem > ata.ordem)))
  }
  const itensEmComum = (ata, empenho) => (empenho.itens || []).map(i => i.item).filter(item => ata.itens.includes(item))
  // Os empenhos (dos marcados) que têm item nesta ata; sem itens lidos, todos.
  const empenhosDaAta = (ata, empenhos) => empenhos.filter(empenho => !ata.itens.length || !(empenho.itens || []).length || itensEmComum(ata, empenho).length)
  const ultimaEmissao = empenhos => ultimaData(empenhos.map(empenho => empenho.emissao).filter(Boolean))

  // As atas do bloco de uma empresa, conforme os empenhos marcados: [{ ata, marcado, motivo, aviso, cor }].
  function atasDaEmpresa (empresa, atas, marcados, { pregao = '' } = {}) {
    const daEmpresa = atas.filter(ata => mesmaRaizDeCnpj(ata.cnpj, empresa.cnpj))
    const antigas = substituidas(daEmpresa)
    const semItens = marcados.some(empenho => !(empenho.itens || []).length)
    return daEmpresa.map(ata => {
      const linha = { ata, marcado: true, motivo: '', aviso: '', cor: 'amarelo' }
      const nome = `ata ${ata.numero || 'sem número'}`
      const desmarcar = motivo => Object.assign(linha, { marcado: false, motivo })
      if (antigas.has(ata)) return desmarcar('substituída por uma ata mais nova')
      if (!doPregao(ata, pregao)) return desmarcar('de outro pregão')
      const usados = empenhosDaAta(ata, marcados)
      if (!usados.length) return desmarcar('sem itens destes empenhos')
      const situacao = situacaoDaAta(ata.datas, ultimaEmissao(usados))
      if (situacao === 'vencida') {
        desmarcar('vencida')
        linha.cor = 'vermelho'
        linha.aviso = `Ata ${ata.numero} vencida em ${vencimentoDaAta(ata.datas)}. Inclua no processo a ata prorrogada.`
      } else if (situacao === 'talvez') linha.aviso = `Confira se a ${nome} foi prorrogada.`
      else if (situacao === 'semData') linha.aviso = `Não consegui ler a data da ${nome}.`
      else if (!ata.itens.length || semItens) linha.aviso = `Não consegui ler os itens: confira a ${nome}.`
      else if (ata.cnpj !== empresa.cnpj) linha.aviso = `Ata ${ata.numero} com outro CNPJ da empresa.`
      return linha
    })
  }
  // Procura uma versão mais nova desta ata nas pastas seguintes: vencida, ou sem data e com preço que não bate.
  function precisaProcurarNova (ata, empenhos) {
    const usados = empenhosDaAta(ata, empenhos.filter(empenho => mesmaRaizDeCnpj(ata.cnpj, empenho.cnpj)))
    if (!usados.length) return false
    const situacao = situacaoDaAta(ata.datas, ultimaEmissao(usados))
    if (situacao === 'vencida' || situacao === 'talvez') return true
    return situacao === 'semData' && usados.some(empenho => (empenho.itens || []).some(({ item, preco }) => ata.itens.includes(item) && preco && !temValor(ata.texto, preco)))
  }

  // ---------- Preços ----------
  // "1.469,6900" → "1.469,69"; '' quando há mais de duas casas que não são zero.
  const comDuasCasas = preco => {
    const achado = /^([\d.]+,\d{2})0*$/.exec(String(preco || ''))
    return achado ? achado[1] : ''
  }
  // O valor inteiro aparece no texto ("469,69" não está em "1.469,69").
  function temValor (texto, preco) {
    const valor = comDuasCasas(preco)
    return Boolean(valor) && new RegExp(`(?<![\\d.,])${valor.replace(/\./g, '\\.')}(?![\\d])`).test(String(texto || ''))
  }

  // O preço unitário está em algum dos textos? null = não dá para conferir (sem texto, ou preço com mais de 2 casas).
  function precoNosTextos (preco, textos) {
    if (!textos.length || !comDuasCasas(preco) || textos.some(texto => !texto)) return null
    return textos.some(texto => temValor(texto, preco))
  }
  const SEM_CONFERIR = { texto: 'Não consegui conferir os valores.', cor: 'amarelo' }
  const precoForaDe = (empenho, item, preco, onde) => ({ texto: `${empenho.numero}, item ${item}: R$ ${comDuasCasas(preco)} no empenho; não encontrei este valor ${onde}.`, cor: 'vermelho' })

  // v0.65.2: na dispensa, o preço está na proposta (textos das marcadas), sem número de item.
  function conferirPrecosDaProposta (marcados, textos) {
    const vermelhos = []
    let semConferir = false
    for (const empenho of marcados) {
      if (!(empenho.itens || []).length) semConferir = true
      for (const { item, preco } of empenho.itens || []) {
        const achou = precoNosTextos(preco, textos)
        if (achou === null) semConferir = true
        else if (!achou) vermelhos.push(precoForaDe(empenho, item, preco, 'na proposta'))
      }
    }
    return [...vermelhos, ...(semConferir ? [SEM_CONFERIR] : [])]
  }

  // O preço unitário de cada item dos empenhos marcados está na ata dele? linhas: as de atasDaEmpresa. Devolve os
  // avisos [{ texto, cor }]; nunca impede o e-mail.
  function conferirPrecos (empresa, marcados, linhas, pedidos = []) {
    const vigentes = linhas.filter(linha => linha.motivo !== 'substituída por uma ata mais nova' && linha.motivo !== 'de outro pregão')
    const vermelhos = []
    let semConferir = false
    let semProrrogada = false
    for (const empenho of marcados) {
      if (!(empenho.itens || []).length) semConferir = true
      for (const { item, preco } of empenho.itens || []) {
        const doItem = vigentes.filter(linha => linha.ata.itens.includes(item))
        const validas = doItem.filter(linha => linha.motivo !== 'vencida')
        if (doItem.length && !validas.length) { semProrrogada = true; continue }
        const achou = precoNosTextos(preco, validas.map(linha => linha.ata.texto))
        if (achou === null) semConferir = true
        else if (!achou) {
          const noPedido = [...pedidos].sort((a, b) => (b.sei === empenho.pedidoSei) - (a.sei === empenho.pedidoSei))
            .flatMap(pedido => pedido.itens).find(linha => linha.cnpj === empresa.cnpj && linha.item === item)
          const pedido = noPedido && noPedido.preco !== comDuasCasas(preco) ? ` No Pedido de Aquisição: R$ ${noPedido.preco}.` : ''
          const atas = validas.map(linha => linha.ata.numero || 'sem número')
          const aviso = precoForaDe(empenho, item, preco, `na ata ${listaEmTexto(atas)}`)
          vermelhos.push({ ...aviso, texto: aviso.texto + pedido })
        }
      }
    }
    return [
      ...vermelhos,
      ...(semProrrogada ? [{ texto: 'Não conferi os valores: falta a ata prorrogada.', cor: 'amarelo' }] : []),
      ...(semConferir ? [SEM_CONFERIR] : [])
    ]
  }

  // ---------- Modelo do e-mail ----------
  const MODELO_DO_EMPENHO = `IFTO - Campus Palmas - {empenhos} - {empresa}

Prezado fornecedor,

Encaminhamos em anexo {osEmpenhos} para o fornecimento do {material} {contratacao}. Processo SEI nº {processo}.

ATENÇÃO À DESCRIÇÃO DO MATERIAL
- Desconsidere a descrição dos itens {naNota}.
- Forneça o material conforme a descrição, a marca e o modelo {descricaoValida}.

Pedimos que confirme o recebimento respondendo para {resposta}.

PRAZO
- Entrega em {prazo}.
- O atraso sem justificativa sujeita a empresa às sanções do Termo de Referência e da Lei nº 14.133/2021.

ENTREGA
- Local: Instituto Federal do Tocantins (IFTO), Campus Palmas - Almoxarifado
- Endereço: Quadra 310 Sul, Av. LO 05, s/n, esquina com a Av. NS 10, Plano Diretor Sul, Palmas/TO, CEP 77.021-090
- Portão de carga e descarga: Av. LO 07, https://maps.app.goo.gl/jNR1FB4KTUyYkeAt6
- Horário: dias úteis, das 8h às 12h, ou à tarde com agendamento prévio
- Contato do almoxarifado: {contato}

NOTA FISCAL
- Emitir para: IFTO - Campus Palmas, CNPJ 10.742.006/0003-50
- Se possível, informe na nota fiscal: {empenhos}, processo SEI nº {processo}

DÚVIDAS SOBRE O MATERIAL
{areas}

As demais condições de fornecimento estão {condicoes}.

Anexos: {anexos}.

Atenciosamente,
{assinatura}`
  const CAMPOS_DO_EMPENHO = ['empenhos', 'osEmpenhos', 'naNota', 'empresa', 'processo', 'material', 'contratacao', 'descricaoValida', 'pregao', 'prazo', 'resposta', 'contato', 'areas', 'condicoes', 'anexos', 'assinatura']
  // v0.65.2: o que um modelo já mudado pela pessoa escreve por extenso sobre o pregão vira o da dispensa.
  const FRASE_DO_PREGAO = 'do Pregão Eletrônico SRP nº {pregao}'
  const DESCRICAO_DA_ATA = 'da Ata de Registro de Preços e a proposta aceita na fase de julgamento'
  const modeloDe = (modelo, dispensa) => {
    const usado = String(modelo || '').trim() || MODELO_DO_EMPENHO
    return dispensa ? usado.split(FRASE_DO_PREGAO).join('{contratacao}').split(DESCRICAO_DA_ATA).join('{descricaoValida}') : usado
  }
  // Na dispensa: o texto do modelo ainda fala em pregão (fora dos {campos}).
  const modeloCitaPregao = modelo => /preg[ãa]o/i.test(modeloDe(modelo, true).replace(/\{\w+\}/g, ''))
  const camposErradosDoEmpenho = modelo => enviarEmail.camposForaDaLista(modelo, CAMPOS_DO_EMPENHO)
  // Campos que podem ficar vazios: a linha sai e o bloco que ficar só com o título também.
  const SOMEM = ['resposta', 'contato', 'areas']
  const ehTitulo = linha => /^[A-ZÀ-Ú][A-ZÀ-Ú ]+$/.test(linha.trim())
  function tirarLinhasVazias (modelo, valores) {
    const vazios = SOMEM.filter(campo => !valores[campo])
    return String(modelo).split(/\n\s*\n/).map(bloco => {
      const linhas = bloco.split('\n').filter(linha => !vazios.some(campo => linha.includes(`{${campo}}`)))
      return linhas.length === 1 && ehTitulo(linhas[0]) && bloco.split('\n').length > 1 ? '' : linhas.join('\n')
    }).filter(Boolean).join('\n\n')
  }
  const comNumeros = (lista, um, varios) => lista.length > 1 ? `${varios} ${listaEmTexto(lista)}` : `${um} ${lista[0]}`
  // "Nota de Empenho nº X" ou "Notas de Empenho nº X e Y".
  const notasEmTexto = numeros => comNumeros(numeros.map(empenhoCurto), 'Nota de Empenho nº', 'Notas de Empenho nº')
  // Para onde a empresa responde: o almoxarifado e a unidade que envia, cada endereço uma vez.
  const respostasDoSetor = (almoxarifado, emailDaUnidade) => ajudas.semRepetirEmails([almoxarifado, emailDaUnidade].filter(Boolean))

  const NO_DA_DISPENSA = { aviso: 'no Aviso de Dispensa', termo: 'no Termo de Referência' }
  function condicoesDo (dados, marcados) {
    if (!dados.dispensa) {
      const lista = [marcados('edital') && 'no Edital', marcados('termo') && 'no Termo de Referência'].filter(Boolean)
      return lista.length ? `${lista.join(' e ')}, em anexo` : 'no Edital e no Termo de Referência da licitação'
    }
    const lista = Object.keys(NO_DA_DISPENSA).filter(marcados).map(tipo => NO_DA_DISPENSA[tipo])
    return lista.length ? `${lista.join(' e ')}, em anexo` : Object.values(NO_DA_DISPENSA).join(' e ')
  }

  // dados: { empresa, processo, dispensa (true: pregao é o número dela), pregao, prazo, empenhos: ['2026NE231'], atas: ['13/2026'] (as dos empenhos, anexadas
  // ou não), almoxarifado, emailDaUnidade, contato, areas: [{ area, emails: [] }], anexos: [{ tipo, numero, sei }],
  // assinatura, unidade }. Devolve { assunto, texto }.
  function montarEmailDoEmpenho (modelo, dados) {
    const empenhos = dados.empenhos.map(empenhoCurto)
    const nota = notasEmTexto(empenhos)
    const respostas = respostasDoSetor(dados.almoxarifado, dados.emailDaUnidade)
    const marcados = tipo => dados.anexos.some(anexo => anexo.tipo === tipo)
    const NOMES = { empenho: 'Nota de Empenho nº', ata: 'Ata de Registro de Preços nº', edital: 'Edital', termo: 'Termo de Referência', proposta: 'Proposta', aviso: 'Aviso de Dispensa' }
    const valores = {
      empenhos: nota,
      osEmpenhos: (empenhos.length > 1 ? 'as ' : 'a ') + nota,
      naNota: empenhos.length > 1 ? 'nas Notas de Empenho' : 'na Nota de Empenho',
      empresa: dados.empresa,
      processo: dados.processo,
      material: dados.atas.length
        ? 'material registrado ' + comNumeros(dados.atas, 'na Ata de Registro de Preços nº', 'nas Atas de Registro de Preços nº')
        : 'material',
      contratacao: `${dados.dispensa ? 'da Dispensa Eletrônica' : 'do Pregão Eletrônico SRP'} nº ${dados.pregao}`,
      descricaoValida: dados.dispensa ? 'do Termo de Referência e da proposta aceita' : DESCRICAO_DA_ATA,
      pregao: dados.pregao,
      prazo: String(dados.prazo || '').trim().replace(/\.$/, ''),
      resposta: respostas.length ? listaEmTexto(respostas) : '',
      contato: String(dados.contato || '').trim(),
      areas: dados.areas.filter(area => area.emails.length).map(({ area, emails }) => `- ${area || 'Área requisitante'}: ${emails.join(', ')}`).join('\n'),
      condicoes: condicoesDo(dados, marcados),
      anexos: listaEmTexto(dados.anexos.map(({ tipo, numero, sei }) => `${NOMES[tipo]}${numero ? ' ' + numero : ''}${sei ? ` (SEI ${sei})` : ''}`)),
      assinatura: String(dados.assinatura || '').trim() || dados.unidade || ''
    }
    const texto = tirarLinhasVazias(modeloDe(modelo, dados.dispensa), valores)
    const montado = enviarEmail.preencherCortando(texto, valores, 'empresa')
    return { assunto: montado.assunto, texto: montado.texto }
  }

  const api = {
    semEnvio,
    numeroDaDispensa, ehDispensa, dispensaDoProcesso, propostasDaEmpresa, motivoDoDocumento, conferirPrecosDaProposta, modeloCitaPregao,
    tipoNoEnvio, numeroDaAtaNoNome, pregaoDoTexto, lerItensDoEmpenho, lerAtaDeRegistro, lerPrazo, lerPedido, chaveDaArea,
    versoesDosEmpenhos, marcarEnviados, enderecosDosFornecedores, areasDaEmpresa, pregaoDoProcesso, mesmaRaizDeCnpj, empresasDosEmpenhos, situacaoDaAta, atasDaEmpresa, precisaProcurarNova,
    comDuasCasas, temValor, conferirPrecos, MODELO_DO_EMPENHO, camposErradosDoEmpenho, montarEmailDoEmpenho, notasEmTexto, respostasDoSetor
  }
  if (nodejs) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { envioEmpenho: api })
})(globalThis)
