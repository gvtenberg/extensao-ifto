// v0.59.0 (spec ordens-bancarias-pendentes): notas atestadas sem documento "Ordem Bancária" no processo. Regras
// puras: número da nota, pareamento nota × OB (só pelo nome na árvore), ateste de cada nota, o que vem marcado e o
// nome do documento. A leitura do SEI chega por funções (sites/sei/ordens-pendentes.js).
(function (raiz) {
  const noNode = typeof module !== 'undefined' && module.exports
  const ajudas = noNode ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const sicaf = noNode
    ? Object.assign({}, require('./sicaf-arvore.js'), require('./sicaf-ateste.js'))
    : Object.assign({}, raiz.ExtensaoIFTO.regrasSicafArvore, raiz.ExtensaoIFTO.regrasSicafAteste)
  const ordem = noNode ? require('./ordem-bancaria.js') : raiz.ExtensaoIFTO.ordemBancaria
  const sei = noNode ? require('./sei.js') : raiz.ExtensaoIFTO.sei

  const ehNotaComPdf = doc => sicaf.tipoNaArvore(doc.rotulo) === 'nota' && doc.temArquivo
  const ehBoleto = doc => /^\s*boleto/i.test(doc.rotulo)

  // Números da nota pelo nome. numeroDoIc pega um ano ou um dia quando não há número: só vale depois de "NF", "nº" ou
  // "n."; o do começo do nome (lerRotuloDaNota) só logo depois do tipo do documento.
  function numerosDaNota (rotulo) {
    const semSei = ajudas.semNumeroSei(rotulo)
    const marcado = /(?:\bNF|\bn[º°]|\bn\.|n[uú]mero)\s*[:.]?\s*\d/i.test(semSei) || ehBoleto({ rotulo })
    const doIc = marcado ? sicaf.numeroDoIc(rotulo) : ''
    let doComeco = sicaf.lerRotuloDaNota(rotulo).numero || ''
    // "nº 2026-1238": o "2026" do começo é o ano.
    if (doIc && doIc !== doComeco && /^20\d\d$/.test(doComeco)) doComeco = ''
    // "Fatura 01/06/2024": é uma data.
    if (doComeco && new RegExp(`\\b0*${doComeco}/\\d{1,2}/\\d`).test(semSei)) doComeco = ''
    return ajudas.semRepetir([doIc, doComeco].filter(Boolean), numero => numero).map(ordem.numeroDaNf)
  }

  const lerNota = (doc, documentos) => {
    const numeros = numerosDaNota(doc.rotulo)
    const cancelada = /CANCELAD[AO]/i.test(doc.rotulo) ||
      numeros.some(numero => sicaf.cancelamentoDaNota(documentos, { numero: numero.curto }))
    return { doc, sei: sicaf.numeroSei(doc.rotulo) || '', numeros, empresa: sicaf.lerRotuloDaNota(doc.rotulo).fornecedor, cancelada }
  }
  const lerOrdem = doc => ({ doc, numeros: ordem.numerosDaOb(doc.rotulo), empresa: ordem.empresaDaOb(doc.rotulo) })

  // A OB é desta nota? Algum número igual, ou o número do SEI da nota no nome da OB.
  const casa = (ob, nota) => ob.numeros.some(numero => numero.inteiro === nota.sei || nota.numeros.some(outro => ordem.mesmoNumeroDeNf(numero, outro)))

  // v0.60.20: os dois nomes existem e são de empresas diferentes.
  const outraEmpresa = (a, b) => Boolean(a && b) && !sicaf.nomesParecidos(a, b)

  // Cada OB vale para uma nota só. Notas com o mesmo número: primeiro a de nome parecido; sem o nome decidir, as duas
  // ficam em dúvida. v0.60.20: OB com o nome de outra empresa não paga a nota: fica em dúvida. Devolve { pagas: Set de notas, usadas: Set de OBs, duvidas: Map nota → documento da OB }.
  function emparelhar (notas, obs) {
    const pagas = new Set()
    const usadas = new Set()
    const duvidas = new Map()
    const candidatas = ob => {
      const todas = notas.filter(nota => !pagas.has(nota) && casa(ob, nota))
      const validas = todas.filter(nota => !nota.cancelada)
      return validas.length ? validas : todas
    }
    const usar = (ob, nota) => { pagas.add(nota); usadas.add(ob) }
    const livres = () => obs.filter(ob => !usadas.has(ob))
    for (const ob of livres()) {
      const parecidas = candidatas(ob).filter(nota => sicaf.nomesParecidos(ob.empresa, nota.empresa))
      if (parecidas.length === 1) usar(ob, parecidas[0])
    }
    // v0.60.20: OB que sobrou de uma nota já paga da mesma empresa (pagamento em partes) não diz nada das outras notas.
    for (const ob of livres()) {
      const daMesma = [...pagas].some(nota => casa(ob, nota) && sicaf.nomesParecidos(ob.empresa, nota.empresa))
      if (daMesma && candidatas(ob).every(nota => outraEmpresa(ob.empresa, nota.empresa))) usadas.add(ob)
    }
    for (const ob of livres()) {
      const daOb = candidatas(ob)
      if (daOb.length === 1 && !outraEmpresa(ob.empresa, daOb[0].empresa)) usar(ob, daOb[0])
    }
    for (const ob of livres()) {
      const daOb = candidatas(ob)
      if (!daOb.length) continue
      const mesmas = livres().filter(outra => candidatas(outra).some(nota => daOb.includes(nota)))
      const semDuvida = mesmas.every(outra => daOb.every(nota => !outraEmpresa(outra.empresa, nota.empresa)))
      if (mesmas.length >= daOb.length && semDuvida) daOb.forEach((nota, i) => usar(mesmas[i], nota))
      else for (const nota of daOb) duvidas.set(nota, ob.doc)
    }
    return { pagas, usadas, duvidas }
  }

  // D4: atestada nos últimos 12 meses do calendário, o limite incluído.
  const dosUltimos12Meses = (data, hoje) => ajudas.diaDoCalendario(data) >= Date.UTC(hoje.getFullYear() - 1, hoje.getMonth(), hoje.getDate()) / 86400000

  // Número que o ateste dá para a nota: o da mesma posição do número SEI dela; sem ele, quando traz um só.
  function numeroNoAteste (item, sei) {
    const posicao = item.seis.length === item.notas.length ? item.seis.indexOf(sei) : -1
    const numero = posicao >= 0 ? item.notas[posicao] : item.notas.length === 1 ? item.notas[0] : ''
    return numero ? [ordem.numeroDaNf(numero)] : []
  }

  // Nome do documento vazio: "EMPRESA - NF 2150" (a mesma regra dos PDFs das OBs); sem número: "EMPRESA - NF " para a
  // pessoa completar.
  function nomeDoVazio (empresa, numero) {
    if (!empresa) return `NF ${numero}`
    const nome = ordem.nomeDaOrdemNaArvore({ favorecido: empresa, nf: numero || '0' })
    return numero ? nome : nome.replace(/0$/, '')
  }
  const temNumeroNoNome = nome => ordem.numerosDaOb(nome).length > 0

  // documentos: os da árvore, na ordem. lerAteste(doc): itens do ateste. alvos: ids das notas a listar (null = todas).
  // preferidos: Map id da nota → ateste a ler primeiro (Folha). desdePasta: só atestes desta pasta em diante.
  // Devolve { itens, naoLidos: [atestes] } ou null (parado).
  async function acharPendentes (documentos, { lerAteste, alvos = null, preferidos = new Map(), desdePasta = 0, hoje = new Date(), continua = () => true, aoLer = () => {} }) {
    const notas = documentos.filter(ehNotaComPdf).map(doc => lerNota(doc, documentos))
    const obs = documentos.filter(ordem.ehOrdem).map(lerOrdem)
    const primeiro = emparelhar(notas, obs)
    const restantes = notas.filter(nota => !primeiro.pagas.has(nota))
    const quer = nota => !alvos || alvos.has(nota.doc.id)
    // v0.60.20: o item do ateste é de outra nota da árvore (pelo número SEI ou pela empresa)? Só o número igual não basta.
    const cita = (item, nota) => Boolean(sicaf.itemDoAteste([item], { sei: nota.sei, numeros: nota.numeros.map(n => n.curto), fornecedor: nota.empresa }))
    const citaOSei = (item, nota) => cita(item, { ...nota, numeros: [] })
    const deOutraNota = (item, nota) => !citaOSei(item, nota) && outraEmpresa(item.empresa, nota.empresa) &&
      notas.some(outra => outra !== nota && (citaOSei(item, outra) || (cita(item, outra) && sicaf.nomesParecidos(item.empresa, outra.empresa))))
    const posicao = new Map(documentos.map((doc, i) => [doc.id, i]))
    const depoisDe = nota => documentos.slice(posicao.get(nota.doc.id) + 1).filter(doc => sicaf.tipoNaArvore(doc.rotulo) === 'ateste')

    const lidos = new Map()
    const naoLidos = new Set()
    const total = new Set(restantes.filter(quer).flatMap(depoisDe)).size
    // Cada ateste é lido uma vez; o que não abriu ou não tem nota reconhecida fica para o aviso.
    const ler = async doc => {
      if (!lidos.has(doc.id)) {
        aoLer(lidos.size + 1, Math.max(total, lidos.size + 1))
        const itens = doc.temArquivo ? [] : await lerAteste(doc).catch(() => [])
        if (!itens.length) naoLidos.add(doc)
        lidos.set(doc.id, itens)
      }
      return lidos.get(doc.id)
    }

    const atestes = new Map() // nota → { item, doc }
    const semCitacao = []
    for (const nota of restantes.filter(quer)) {
      const depois = depoisDe(nota)
      const preferido = preferidos.get(nota.doc.id)
      let citada = false
      for (const doc of preferido ? [preferido, ...depois.filter(doc => doc.id !== preferido.id)] : depois) {
        const itens = await ler(doc)
        if (!continua()) return null
        const item = sicaf.itemDoAteste(itens.filter(item => !deOutraNota(item, nota)), { sei: nota.sei, numeros: nota.numeros.flatMap(n => [n.inteiro, n.curto]), fornecedor: nota.empresa })
        if (!item) continue
        citada = true
        if (!item.data) continue // ateste não assinado: vale um assinado mais adiante
        atestes.set(nota, { item, doc })
        break
      }
      // D9: o boleto só entra quando um ateste cita o número dele.
      if (!citada && !nota.numeros.length && !ehBoleto(nota.doc)) semCitacao.push({ nota, depois })
    }
    // Nota sem número: o ateste mais perto depois dela que tem uma nota só e não é de outra.
    for (const { nota, depois } of semCitacao) {
      for (const doc of depois) {
        const itens = await ler(doc)
        if (!continua()) return null
        const item = itens.length === 1 && itens[0].notas.length <= 1 && itens[0].seis.length <= 1 ? itens[0] : null
        if (!item || !item.data || [...atestes.values()].some(outro => outro.doc.id === doc.id)) continue
        const deOutra = notas.some(outra => outra !== nota && cita(item, outra))
        if (deOutra) continue
        atestes.set(nota, { item, doc })
        break
      }
    }

    // Com o número e a empresa do ateste, compara de novo com as OBs que sobraram.
    for (const [nota, { item }] of atestes) {
      nota.numeros = ajudas.semRepetir([...nota.numeros, ...numeroNoAteste(item, nota.sei)], numero => numero.inteiro)
      nota.empresa = item.empresa || nota.empresa
    }
    const segundo = emparelhar(restantes, obs.filter(ob => !primeiro.usadas.has(ob)))

    const itens = [...atestes].filter(([nota, { doc }]) => !segundo.pagas.has(nota) && sei.numeroDaPasta(doc.pasta) >= desdePasta).map(([nota, { item, doc }]) => {
      const numero = nota.numeros.length ? nota.numeros[0].curto : ''
      const duvida = segundo.duvidas.get(nota)
      const motivo = [
        nota.cancelada && 'nota cancelada',
        !numero && 'sem número: escreva no nome para marcar',
        duvida && `confira a Ordem Bancária ${ordem.numeroSeiDoDoc(duvida)}`,
        !dosUltimos12Meses(item.data, hoje) && 'ateste há mais de 12 meses'
      ].find(Boolean) || ''
      return {
        id: nota.doc.id,
        doc: nota.doc,
        sei: nota.sei,
        numero,
        empresa: ordem.nomeDoFavorecido(nota.empresa),
        data: item.data,
        ateste: doc,
        motivo,
        semNumero: !numero,
        marcada: !motivo,
        nome: nomeDoVazio(nota.empresa, numero)
      }
    })
    itens.sort((a, b) => ajudas.diaDoCalendario(b.data) - ajudas.diaDoCalendario(a.data))
    return { itens, naoLidos: [...naoLidos] }
  }

  // Das notas marcadas, as que ganharam uma OB nesse meio tempo (lida de novo antes de criar).
  function comOrdemNaArvore (documentos, itens) {
    const obs = documentos.filter(ordem.ehOrdem).map(lerOrdem)
    const notas = documentos.filter(ehNotaComPdf).map(doc => lerNota(doc, documentos))
    for (const nota of notas) {
      const item = itens.find(outro => outro.id === nota.doc.id)
      if (!item) continue
      nota.numeros = ajudas.semRepetir([...nota.numeros, ...ordem.numerosDaOb(item.nome)], numero => numero.inteiro)
      nota.empresa = item.empresa || nota.empresa
    }
    const { pagas } = emparelhar(notas, obs)
    return itens.filter(item => [...pagas].some(nota => nota.doc.id === item.id))
  }

  const api = { numerosDaNota, temNumeroNoNome, acharPendentes, comOrdemNaArvore }
  if (noNode) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { ordensPendentesRegras: api })
})(globalThis)
