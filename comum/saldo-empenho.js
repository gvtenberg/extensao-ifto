// v0.57.0 (spec consulta-direta-saldo-empenho): regras puras da consulta direta do saldo de um empenho no
// Contratos.gov.br: endereço, leitura estrita da resposta e ordem da lista. A página (jQuery do site) fica em
// sites/contratos/ic-pagina.js. Só aqui aparece o nome da rota do saldo (testes/padroes.test.js).
(function (raiz) {
  const comoModulo = typeof module !== 'undefined' && module.exports
  const { centavos, empenhoLongo, UG_CAMPUS } = comoModulo ? require('./ic-contratos.js') : raiz.ExtensaoIFTO.icContratos
  const { empenhosDoAno } = comoModulo ? require('./ic-preencher.js') : raiz.ExtensaoIFTO.icPreencher
  const { semRepetir, listaEmTexto, saldoEmTexto, criarAvisos, empenhoCurto } = comoModulo ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas

  // Só com o id que veio da lista do próprio site: id digitado ou inventado também responde "0,00".
  // v0.60.1: com o subelemento, o saldo dele na hora; sem ele (0), só o último total gravado no site: nunca é o saldo.
  const soNumero = valor => /^\d+$/.test(String(valor == null ? '' : valor))
  const enderecoDoSaldo = (id, subelemento = 0) => soNumero(id) && soNumero(subelemento) ? `/consultasaldocontabilempenho/${id}/${subelemento}` : null

  // Resposta inteira (sem espaços nas pontas) no formato do site; qualquer outra coisa (vazio, HTML, negativo,
  // erro) é "não li", nunca zero. Sozinha, centavos() aceitaria um valor dentro de HTML e perderia o sinal de menos.
  const FORMATO_DO_SALDO = /^\d{1,3}(\.\d{3})*,\d{2}$/
  function lerSaldo (resposta) {
    if (typeof resposta !== 'string') return null
    const texto = resposta.trim()
    return FORMATO_DO_SALDO.test(texto) ? centavos(texto) : null
  }

  // Sem repetidos (pelo id) e só os do campus dos anos pedidos.
  function doCampusDosAnos (itens, anos) {
    const comId = (itens || []).filter(item => item && item.id != null)
    return semRepetir(comId, item => String(item.id)).filter(item => anos.some(ano => empenhosDoAno([item.descricao], ano).length > 0))
  }

  // "2026NE13" → [2026, 13]: ano e número comparados como números.
  const anoENumeroDoEmpenho = numero => { const achado = /^(\d{4})NE(\d+)$/.exec(String(numero || '')); return achado ? [Number(achado[1]), Number(achado[2])] : [9999, 0] }
  const maisAntigoPrimeiro = (a, b) => { const [anoA, numA] = anoENumeroDoEmpenho(a.numero); const [anoB, numB] = anoENumeroDoEmpenho(b.numero); return anoA - anoB || numA - numB }
  // Ordem da lista da janela: com saldo (mais antigo primeiro), depois "saldo não lido", depois 0,00.
  // itens: { numero: "2026NE13", saldo: centavos | null }.
  function ordenarEmpenhos (itens) {
    const grupo = item => item.saldo == null ? 1 : item.saldo === 0 ? 2 : 0
    return [...(itens || [])].sort((a, b) => grupo(a) - grupo(b) || maisAntigoPrimeiro(a, b))
  }

  // ---------- v0.59.1 (spec empenho-mais-antigo-com-saldo) ----------
  const somar = valores => valores.reduce((total, valor) => total + valor, 0)

  // Qual empenho (ou quais) vai no cadastro do Instrumento de Cobrança. Valores em centavos.
  // empenhos: os candidatos [{ numero: '2025NE45', saldo }]; saldo null = não li (nunca zero); sem saldo (undefined) = nem
  //   precisei conferir. Lista null = o site não deu a lista.
  // citado: { numero, tambem, deFora } de notaEmpenho.empenhoCitado. excecao: true (contrato da lista) ou 'sem-numero'.
  // Devolve { linhas: [{ numero, valor }], avisos: [{ nivel, texto }], hoje, motivo }; hoje = escolher do jeito antigo.
  function escolherEmpenhos ({ empenhos = null, valor = null, citado = null, excecao = false } = {}) {
    const { numero = '', tambem = [], deFora = false } = citado || {}
    const { avisos, vermelho, amarelo } = criarAvisos()
    const linha = (qual, parte = valor) => ({ numero: qual, valor: parte })
    const fim = (linhas, motivo, hoje = false) => ({ linhas, avisos, hoje, motivo })
    const semSaldo = `O ${numero} está sem saldo`
    const semLista = 'Não li os saldos: pode haver empenho mais antigo.'

    if (excecao) {
      if (excecao === 'sem-numero') amarelo('Não li o número do contrato: confira o empenho.')
      if (!numero) { vermelho('Escolha o empenho na lista.'); return fim([], 'exceção sem empenho citado') }
      if ((empenhos || []).some(item => item.numero === numero && item.saldo === 0)) amarelo(`${semSaldo}: escolha o empenho certo`)
      return fim([linha(numero)], 'exceção: fica o citado')
    }
    if (numero && tambem.length) amarelo(`Você marcou também o ${listaEmTexto(tambem)}: confira a divisão.`)
    if (!empenhos) { amarelo(semLista); return fim(numero ? [linha(numero)] : [], 'lista não lida', true) }
    if (!numero && deFora) {
      if (empenhos.length === 1) return fim([linha(empenhos[0].numero)], 'empenho de fora: um só candidato')
      if (empenhos.length) amarelo('Você indicou um empenho de fora do processo: escolha na lista.')
      return fim([], 'empenho de fora do processo')
    }

    const emOrdem = [...empenhos].sort(maisAntigoPrimeiro)
    const comSaldo = emOrdem.filter(item => item.saldo > 0)
    const naoLidos = emOrdem.filter(item => item.saldo === null)
    const avisarNaoLidos = lista => { if (lista.length) amarelo(`Não consegui ler o saldo do ${listaEmTexto(lista.map(item => item.numero))}: confira.`) }
    const antesDe = (lista, qual) => lista.filter(item => maisAntigoPrimeiro(item, { numero: qual }) < 0)

    if (numero) {
      const doCitado = emOrdem.find(item => item.numero === numero)
      if (!doCitado || doCitado.saldo !== 0) {
        const antigo = antesDe(comSaldo, numero)[0]
        if (antigo) amarelo(`O ${antigo.numero} é mais antigo e tem saldo (${saldoEmTexto(antigo.saldo)}).`)
        return fim([linha(numero)], `fica o citado; mais antigos sem leitura: ${antesDe(naoLidos, numero).map(item => item.numero).join(', ') || 'nenhum'}`)
      }
      if (!comSaldo.length) {
        amarelo(`${semSaldo}: escolha o empenho certo`)
        avisarNaoLidos(naoLidos)
        return fim([linha(numero)], 'citado sem saldo e nenhum outro com saldo lido')
      }
      amarelo(`${semSaldo}: usei o ${comSaldo[0].numero}.`)
    }
    if (!comSaldo.length) {
      if (!emOrdem.length) return fim([], 'nenhum candidato')
      if (naoLidos.length === 1) { avisarNaoLidos(naoLidos); return fim([linha(naoLidos[0].numero)], 'o único que pode ter saldo não foi lido') }
      if (naoLidos.length) { amarelo(semLista); return fim([], 'saldos não lidos', true) }
      vermelho('Nenhum empenho do campus tem saldo: escolha.')
      return fim([], 'todos com 0,00')
    }
    if (valor == null) {
      amarelo('Não li o valor da nota: confira os valores.')
      avisarNaoLidos(antesDe(naoLidos, comSaldo[0].numero))
      return fim([linha(comSaldo[0].numero, null)], 'sem o valor da nota: o mais antigo com saldo')
    }

    // Mais antigo primeiro, cada linha com o saldo inteiro; a última leva o que falta.
    const linhas = []
    let falta = valor
    for (const item of comSaldo) {
      const parte = Math.min(item.saldo, falta)
      linhas.push(linha(item.numero, parte))
      falta -= parte
      if (!falta) break
    }
    const ultima = linhas[linhas.length - 1]
    ultima.valor += falta
    avisos.push(...avisosDaDivisao(linhas, falta))
    avisarNaoLidos(falta ? naoLidos : antesDe(naoLidos, ultima.numero))
    return fim(linhas, 'mais antigo com saldo')
  }

  // Avisos da nota dividida (a tela os refaz com o que de fato entrou nas linhas). Com uma linha só, nenhum: fica o aviso
  // de sempre ("menor que o valor da nota").
  function avisosDaDivisao (linhas, falta = 0) {
    if ((linhas || []).length < 2) return []
    const { avisos, vermelho, amarelo } = criarAvisos()
    amarelo(`Nota dividida: ${listaEmTexto(linhas.map(item => `${item.numero} ${saldoEmTexto(item.valor)}`))}. Confira.`)
    if (falta > 0) vermelho(`Faltam ${saldoEmTexto(falta)} de saldo: deixei no ${linhas[linhas.length - 1].numero}.`)
    return avisos.map(aviso => ({ ...aviso, divisao: true }))
  }

  // Confere os saldos do mais antigo em diante até cobrir a nota; o citado é sempre conferido (soCitado: só ele).
  // confirmar(item) = saldo conferido em centavos, ou null. Os que não precisaram voltam sem saldo (undefined).
  async function conferirCandidatos ({ empenhos, valor = null, citado = '', soCitado = false, confirmar }) {
    const emOrdem = [...empenhos].sort(maisAntigoPrimeiro)
    const lidos = new Map()
    const ler = async item => { if (!lidos.has(item.numero)) lidos.set(item.numero, await confirmar(item)); return lidos.get(item.numero) }
    const doCitado = emOrdem.find(item => item.numero === citado)
    const saldoCitado = doCitado ? await ler(doCitado) : undefined
    let soma = 0
    for (const item of soCitado ? [] : emOrdem) {
      // Com saldo no citado, só os mais antigos que ele interessam.
      if (doCitado && saldoCitado !== 0 && maisAntigoPrimeiro(item, doCitado) >= 0) break
      const saldo = await ler(item)
      soma += saldo || 0
      if (saldo > 0 && (valor == null || soma >= valor)) break
    }
    return emOrdem.map(item => ({ ...item, saldo: lidos.get(item.numero) }))
  }

  // v0.60.1: o saldo do empenho é a soma dos subelementos. O total do site (/<id>/0) é só o último gravado e pode estar
  // velho ou errado. lidos: [{ saldo, antes }]; antes = o total gravado logo antes da leitura (só com dois ou mais).
  // Com o SIAFI fora, o site responde a um subelemento com esse total: igual a ele e com saldo em outro = não li (null).
  function somaDosSubelementos (lidos) {
    if (!(lidos || []).length || lidos.some(item => item.saldo == null)) return null
    const soma = somar(lidos.map(item => item.saldo))
    const repetiuOTotal = item => item.saldo > 0 && item.saldo < soma && (item.antes == null || item.antes === item.saldo)
    return lidos.length > 1 && lidos.some(repetiuOTotal) ? null : soma
  }

  // Todos lidos e sem soma: o site repetiu o total gravado (SIAFI fora do ar), e os valores não servem.
  // lido: o que lerSubelementos devolve.
  const semRespostaDoSiafi = lido => Boolean(lido && lido.subs && lido.saldo == null && lido.subs.every(sub => sub.saldo != null))

  // v0.60.1: lê os saldos dos subelementos um de cada vez, o primeiro da lista por último (o site grava cada resposta no
  // lugar dele, e assim o total gravado termina certo). Usada pela tela do Instrumento de Cobrança e pelo menu do saldo.
  // subs: [{ id, texto }]; lerTotal() = o total gravado (/0); lerSub(sub) = o saldo do subelemento; conferirParado() lança
  // erro se a pessoa fechou. Devolve { subs: [{ …, antes, saldo }], saldo: soma ou null }.
  async function lerSubelementos ({ subs, lerTotal, lerSub, conferirParado = () => {} }) {
    const lidos = []
    for (const sub of [...subs.slice(1), subs[0]]) {
      conferirParado()
      const antes = subs.length > 1 ? await lerTotal() : null
      conferirParado()
      lidos.push({ ...sub, antes, saldo: await lerSub(sub) })
    }
    conferirParado()
    lidos.unshift(lidos.pop())
    return { subs: lidos, saldo: somaDosSubelementos(lidos) }
  }

  // ---------- v0.60.1 (spec consulta-direta-saldo-empenho, etapa 4): menu "Consultar Saldo Empenho" ----------
  // "2026NE123" ou "2026NE000123" → a forma longa, que o site pesquisa; outra coisa = ''.
  // v0.60.3: o campo já vem com o começo ("2026NE"); um número inteiro colado depois dele também vale.
  const numeroDigitado = texto => {
    const achado = /^\s*(?:\d{4}\s*NE\s*)?(\d{4}\s*NE\s*\d{1,6})\s*$/i.exec(String(texto || ''))
    return achado ? empenhoLongo(achado[1]) : ''
  }
  const comecoDoEmpenho = (hoje = new Date()) => `${hoje.getFullYear()}NE`

  // Linhas da busca de minutas (o texto de cada célula): 1 = UG da minuta, 2 = UG emitente, 3 = credor "CNPJ - nome".
  // Só a linha com o número exato, emitente e credor; uma por emitente e credor, a UG do campus primeiro.
  function empenhosDasMinutas (linhas, numero) {
    const achados = (linhas || []).map(celulas => {
      const emitente = /^(\d{6}) - (.+)$/.exec(celulas[2] || '')
      const credor = String(celulas[3] || '')
      if (!emitente || !/ - /.test(credor) || !celulas.includes(numero)) return null
      return { numero, ug: emitente[1], nomeUg: emitente[2], credor, fornecedor: credor.slice(credor.indexOf(' - ') + 3) }
    }).filter(Boolean)
    const doCampus = item => item.ug === UG_CAMPUS ? 0 : 1
    return semRepetir(achados, item => `${item.ug} ${item.credor}`).sort((a, b) => doCampus(a) - doCampus(b) || a.ug.localeCompare(b.ug))
  }

  // Resposta do "autocomplete" do site: o id só quando há um único empenho com o número exato. Sem achar, o site devolve
  // um item com id "<número>empenho_nao_encontrado" ou { erro }.
  function idDoAutocomplete (resposta, numero) {
    const ids = (Array.isArray(resposta) ? resposta : []).filter(item => item && item.numero === numero && soNumero(item.id)).map(item => String(item.id))
    return ids.length === 1 ? ids[0] : ''
  }

  // v0.59.1 (D10 a D12): uma linha por subelemento só quando o valor é igual, no centavo, à soma dos saldos e há dois ou
  // mais com saldo; senão null (a pessoa escolhe). saldos: [{ saldo, … }] de todos os subelementos do empenho.
  function linhasPorSubelemento (saldos, valor) {
    if (valor == null || !(saldos || []).every(item => item.saldo != null)) return null
    const comSaldo = (saldos || []).filter(item => item.saldo > 0)
    if (comSaldo.length < 2 || somar(comSaldo.map(item => item.saldo)) !== valor) return null
    return comSaldo.map(item => ({ ...item, valor: item.saldo }))
  }

  // O subelemento "26 - ENERGIA" → "26" (o que a pessoa conhece).
  const codigoDoSubelemento = sub => (/^\s*(\d+)/.exec(sub.texto) || [])[1] || sub.texto || sub.id

  // v0.60.15: sem resposta do SIAFI, as linhas pelos valores do PDF da nota de empenho: [{ codigo, valor }]. Só quando a
  // soma é, no centavo, o valor da nota e cada código aparece uma vez na lista do site; senão null (a pessoa escolhe).
  function linhasPeloPdf (subs, doPdf, valor) {
    const partes = (doPdf || []).filter(item => item.valor > 0)
    if (!subs || valor == null || partes.length < 2 || somar(partes.map(item => item.valor)) !== valor) return null
    const linhas = partes.map(parte => {
      const iguais = subs.filter(sub => Number(codigoDoSubelemento(sub)) === Number(parte.codigo))
      return iguais.length === 1 ? { id: iguais[0].id, texto: iguais[0].texto, saldo: null, valor: parte.valor } : null
    })
    return linhas.every(Boolean) ? linhas : null
  }

  // v0.60.20: a lista de um campo do site, página por página (até 20). pedirPagina(n) devolve o que o site respondeu: a lista
  // ou { data, last_page }. null = formato inesperado. entrePaginas pode parar a leitura (lançando um erro).
  async function todasAsPaginas (pedirPagina, entrePaginas = () => {}) {
    const achados = []
    for (let pagina = 1; pagina <= 20; pagina++) {
      const resposta = await pedirPagina(pagina)
      const lote = Array.isArray(resposta) ? resposta : resposta && resposta.data
      if (!Array.isArray(lote)) return null
      achados.push(...lote.filter(item => item && item.id != null))
      if (Array.isArray(resposta) || !(resposta.last_page > pagina)) break
      entrePaginas()
    }
    return achados
  }
  // [{ id, texto }] da lista de subelementos do site; null se veio vazia.
  const subelementosDaLista = itens => itens && itens.length ? itens.map(item => ({ id: String(item.id), texto: String(item.descricao_subelemento || '').trim() })) : null

  // v0.64.0 (spec dados-da-nota, D11): o saldo lido no cadastro, guardado por empenho com a data e a hora.
  // usados: { '2026NE000032': centavos } (null = não lido, não apaga o anterior).
  function saldosParaGuardar (guardados, usados, quando = new Date()) {
    const novos = Object.entries(usados || {}).filter(([numero, centavos]) => centavos != null && empenhoCurto(numero))
    return { ...guardados, ...Object.fromEntries(novos.map(([numero, centavos]) => [empenhoCurto(numero), { centavos, quando: quando.toISOString() }])) }
  }

  const api = { saldosParaGuardar, todasAsPaginas, subelementosDaLista, semRespostaDoSiafi, codigoDoSubelemento, linhasPeloPdf, enderecoDoSaldo, lerSaldo, doCampusDosAnos, ordenarEmpenhos, escolherEmpenhos, avisosDaDivisao, conferirCandidatos, somaDosSubelementos, lerSubelementos, numeroDigitado, comecoDoEmpenho, empenhosDasMinutas, idDoAutocomplete, linhasPorSubelemento }
  if (comoModulo) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { saldoEmpenho: api })
})(globalThis)
