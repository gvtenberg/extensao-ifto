// v0.64.0 (spec dados-da-nota): as conferências que cruzam a nota com o empenho, o ateste e o comprovante do SUAP.
// Regras puras. Cada aviso: { nivel, texto, desmarca } (desmarca: a nota começa desmarcada na Folha).
// nota = { id, numero, cnpj, emissao, valor: "1.000,00", produtos: [{ quantidade, unitario, total }] }.
(function (raiz) {
  const nodejs = typeof module !== 'undefined' && module.exports
  const ajudas = nodejs ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const sicaf = nodejs ? require('./sicaf.js') : raiz.ExtensaoIFTO.sicaf

  const reais = centavos => 'R$ ' + ajudas.valorDeCentavos(centavos)

  function lista () {
    const avisos = []
    const anotar = nivel => (texto, desmarca = false) => avisos.push({ nivel, texto, desmarca })
    return { avisos, vermelho: anotar('vermelho'), amarelo: anotar('amarelo') }
  }

  // D4: a natureza do empenho decide: 'consumo' (339030), 'permanente' (449052) ou 'servico'; sem natureza, nada.
  const naturezaDe = empenho => !empenho || !empenho.natureza ? '' : empenho.natureza === '449052' ? 'permanente' : empenho.natureza === '339030' ? 'consumo' : 'servico'
  const naturezas = empenhos => ajudas.semRepetir((empenhos || []).map(naturezaDe).filter(Boolean), natureza => natureza)
  // Sem empenho lido, vale o nome do ateste.
  function ehDeMaterial (empenhos, ateste) {
    const lidas = naturezas(empenhos)
    return lidas.length ? lidas.some(natureza => natureza !== 'servico') : Boolean(ateste && ateste.material)
  }

  // S13: todo tipo de processo que começa com "Gestão de Contrato" é contrato.
  const ehContrato = tipoProcesso => /^\s*GESTAO DE CONTRATO/.test(ajudas.semAcento(tipoProcesso).toUpperCase())
  // S13: os empenhos citados para a nota no ateste. Uma nota só: todos; várias: o ligado a ela, se não houver dúvida.
  function empenhosDaNotaNoAteste (ateste, nota) {
    if (!ateste) return []
    if ((ateste.notas || []).length < 2) return ajudas.semRepetir(ateste.empenhos || [], numero => numero)
    const posicao = sicaf.posicaoNoAteste(ateste, nota)
    const ligado = posicao >= 0 && !(ateste.empenhoDuvidoso || []).includes(posicao) ? (ateste.empenhoDasNotas || [])[posicao] : ''
    return ligado ? [ligado] : []
  }
  // S7: a nota é de consumo imediato? Com a frase citando só algumas notas, só essas.
  const ehConsumoImediato = (ateste, numero) => Boolean(ateste && ateste.consumoImediato && (!ateste.consumoImediatoSo || ateste.consumoImediatoSo.some(outro => sicaf.mesmoNumero(outro, numero))))

  // F1, F4, S7: o que a nota é, pela natureza do empenho e pelo ateste.
  function classificar (empenhos, ateste, numero) {
    const material = ehDeMaterial(empenhos, ateste)
    return { material, permanente: material && naturezas(empenhos).includes('permanente'), consumoImediato: material && ehConsumoImediato(ateste, numero) }
  }

  // D9: item a item (quantidade e unitário), sem olhar a ordem nem a descrição; só com o mesmo número de linhas.
  // semUnitario (S4): a diferença da nota é explicada e o total bate: o SUAP lança item a item.
  function compararItens (produtos, itens, prefixo, amarelo, semUnitario) {
    if (!produtos || !itens.length || produtos.length !== itens.length) return
    const sobras = [...itens]
    const semPar = produtos.map(produto => ({ quantidade: ajudas.numeroBr(produto.quantidade), unitario: Math.round(ajudas.numeroBr(produto.unitario) * 100) })).filter(item => {
      const achado = sobras.findIndex(outro => outro.quantidade === item.quantidade && outro.unitario === item.unitario)
      if (achado >= 0) sobras.splice(achado, 1)
      return achado < 0
    })
    for (const item of semPar) {
      const mesmoUnitario = sobras.findIndex(outro => outro.unitario === item.unitario)
      const mesmaQuantidade = sobras.findIndex(outro => outro.quantidade === item.quantidade)
      const outro = sobras.splice(mesmoUnitario >= 0 ? mesmoUnitario : Math.max(mesmaQuantidade, 0), 1)[0]
      if (mesmoUnitario >= 0 || (semUnitario && outro.quantidade !== item.quantidade)) amarelo(`${prefixo}: item com quantidade ${item.quantidade} na nota, ${outro.quantidade} no SUAP.`)
      else if (!semUnitario) amarelo(`${prefixo}: item de ${reais(item.unitario)} na nota, ${reais(outro.unitario)} no SUAP.`)
    }
  }

  function compararSuap (nota, suap, empenhos, prefixo, { vermelho, amarelo }) {
    if (!suap.numero) vermelho(`${prefixo}: o comprovante do SUAP não traz o número da nota. Peça a correção ao almoxarifado.`, true)
    else if (nota.numero && !sicaf.mesmoNumero(suap.numero, nota.numero)) vermelho(`${prefixo}: o comprovante do SUAP é da nota ${suap.numero}. Peça a correção ao almoxarifado.`, true)
    if (suap.cnpj && nota.cnpj && suap.cnpj !== nota.cnpj) vermelho(`${prefixo}: CNPJ no SUAP ${sicaf.formatarCnpj(suap.cnpj)}, na nota ${sicaf.formatarCnpj(nota.cnpj)}.`, true)
    const total = ajudas.centavos(nota.valor)
    if (suap.total != null && total != null && suap.total !== total) vermelho(`${prefixo}: total no SUAP ${reais(suap.total)}, na nota ${reais(total)}.`, true)
    const numeros = (empenhos || []).flatMap(empenho => empenho.numeros || [empenho.numero])
    if (suap.empenho && numeros.length && !numeros.includes(suap.empenho)) vermelho(`${prefixo}: empenho no SUAP ${suap.empenho}, no empenho ${numeros.join(', ')}.`)
    if (suap.data && nota.emissao && suap.data !== nota.emissao) vermelho(`${prefixo}: data no SUAP ${suap.data}, na nota ${nota.emissao}.`)
    if (suap.campus && !/PALMAS/.test(ajudas.semAcento(suap.campus).toUpperCase())) vermelho(`${prefixo}: campus no SUAP ${suap.campus}, e a nota é do Campus Palmas.`)
    const preencher = nodejs ? require('./ic-preencher.js') : raiz.ExtensaoIFTO.instrumentoCobranca
    const explicada = Boolean(preencher.conferirContasDaNota(nota.produtos, nota.valor, nota.encargos).explicada) && suap.total === total
    compararItens(nota.produtos, suap.itens, prefixo, amarelo, explicada)
  }

  // A nota de material (D7: com ou sem consumo imediato). empenhos: os lidos para ela; suap: lerComprovanteSuap ou null;
  // tipoProcesso: o do SEI ('' = não lido).
  function conferirMaterial (nota, { ateste = null, empenhos = [], suap = null, tipoProcesso = '', doisSuap = false } = {}) {
    const saida = lista()
    const { avisos, vermelho, amarelo } = saida
    const prefixo = `Nota ${nota.numero}`
    const lidas = naturezas(empenhos)
    const { material, permanente, consumoImediato } = classificar(empenhos, ateste, nota.numero)
    if (lidas.length && ateste && typeof ateste.material === 'boolean' && ateste.material !== material) {
      amarelo(`${prefixo}: o ateste é de ${ateste.material ? 'material' : 'serviço'}, mas o empenho é de ${material ? 'material' : 'serviço'}.`)
    }
    if (!material) return avisos
    // D17: material sem o PDF do empenho fica desmarcado.
    if (!empenhos.length) vermelho(`${prefixo}: não encontrei o PDF do empenho no processo.`, true)
    // S6: a natureza dos empenhos diz se a nota é mista; S13: dois empenhos só em contrato (mista: só o S6).
    const partes = empenhos.flatMap(empenho => empenho.partes || [empenho])
    if (lidas.length > 1) vermelho(`${prefixo}: ${lidas.includes('servico') ? 'material e serviço' : 'consumo e permanente'} na mesma nota não é permitido.`, true)
    else if (ajudas.semRepetir(partes.map(empenho => empenho.numero), numero => numero).length > 1 && !ehContrato(tipoProcesso)) {
      const texto = `${prefixo}: dois empenhos na mesma nota só é permitido em contrato.`
      if (tipoProcesso) vermelho(texto, true)
      else amarelo(texto)
    }
    if (permanente && consumoImediato) vermelho(`${prefixo}: material permanente não pode ser de consumo imediato.`, true)
    // S8: consumo imediato não entra no estoque (permanente já tem o aviso dele).
    if (suap && consumoImediato && !permanente) vermelho(`${prefixo}: o ateste diz "consumo imediato", mas há comprovante do SUAP. Corrija o ateste ou a entrada no SUAP.`, true)
    if (doisSuap) amarelo(`${prefixo}: há dois comprovantes do SUAP. Usei o mais novo.`)
    // v0.65.0: só em imagem (ou não abriu): vale o número no nome do documento.
    if (suap && suap.semLeitura) amarelo(`${prefixo}: não consegui ler o comprovante.`)
    else if (suap) compararSuap(nota, suap, partes, prefixo, saida)
    else if (permanente || !consumoImediato) vermelho(`${prefixo}: falta o comprovante do SUAP.`, true)
    return avisos
  }

  // Notas trocadas no ateste: o valor de uma é o que o ateste dá à outra, e vice-versa.
  function trocadas (a, b) {
    // Na Folha cada nota tem a sua cópia do item do ateste; a lista de notas dele é a mesma.
    const mesmoItem = a.ateste && b.ateste && (a.ateste === b.ateste || (a.ateste.notas && a.ateste.notas === b.ateste.notas))
    if (!mesmoItem) return false
    const [deA, deB] = [a, b].map(nota => ajudas.centavos(sicaf.valorDaNota(nota.ateste, nota)))
    const [valorA, valorB] = [ajudas.centavos(a.valor), ajudas.centavos(b.valor)]
    return deA != null && deB != null && valorA !== valorB && deA === valorB && deB === valorA
  }

  // S7: só parte das notas do ateste é de consumo imediato: a frase cita algumas, ou só algumas têm comprovante.
  function parteNoConsumoImediato (doAteste) {
    const ateste = doAteste[0].ateste
    if (!ateste || !ateste.consumoImediato) return false
    if (ateste.consumoImediatoSo) return true
    return doAteste.some(nota => nota.suapDoc) && doAteste.some(nota => !nota.suapDoc)
  }
  // D12: com o S7, o S8 da mesma nota não aparece.
  const juntar = (daNota, doLote) => [...(doLote.some(aviso => aviso.parte) ? daNota.filter(aviso => !/diz "consumo imediato"/.test(aviso.texto)) : daNota), ...doLote]

  const dia = data => ajudas.diaDoCalendario(data)
  // Soma, em centavos, dos valores das notas (todas com valor lido).
  const somaDosValores = notas => notas.reduce((total, nota) => total + ajudas.centavos(nota.valor), 0)
  // O empenho foi anulado em parte e o PDF da anulação ("Empenho (-) …" na árvore) não foi lido? lidos: ids dos documentos.
  function anulacaoNaoLida (documentos, numero, lidos) {
    const notaEmpenho = nodejs ? require('./nota-empenho.js') : raiz.ExtensaoIFTO.notaEmpenho
    return notaEmpenho.documentosDoEmpenho(documentos, numero).some(doc => /\(\s*-\s*\)/.test(doc.rotulo) && !(lidos || []).includes(doc.id))
  }

  // S9 e as datas, a chave, o valor unitário e o Instrumento de Cobrança: valem para material e serviço. O valor do
  // ateste contra o da nota é conferido em sicaf.conferirNota.
  function conferirAteste (nota, ateste, atesteSei, { vermelho, amarelo }) {
    const prefixo = `Nota ${nota.numero}`
    if (!ateste) return vermelho(`${prefixo}: não encontrei o ateste.`, true)
    if (!ateste.data) return vermelho(`${prefixo}: o ateste não está assinado.`, true)
    const [assinatura, escrita, emissao] = [dia(ateste.data), dia(ateste.dataEscrita), dia(nota.emissao)]
    if (escrita != null && Math.abs(assinatura - escrita) > 31) amarelo(`${atesteSei ? `Ateste ${atesteSei}:` : `${prefixo}: ateste com`} data ${ateste.dataEscrita} no texto, assinado em ${ateste.data}.`)
    if (emissao != null && assinatura < emissao) vermelho(`${prefixo}: atestada antes da emissão.`)
  }

  // A chave traz o número, o CNPJ e o mês da emissão: têm de ser os impressos.
  function conferirChave (nota, prefixo, vermelho) {
    const chaveNota = nodejs ? require('./chave-nota.js') : raiz.ExtensaoIFTO.chaveNota
    const campos = chaveNota.camposDaChave(nota.chave)
    if (!campos) return
    // O número impresso na nota; o do nome no SEI pode estar errado. Sem ele (imagem), não há com o que comparar.
    const impresso = nota.numeroImpresso === undefined ? nota.numero : nota.numeroImpresso
    if (impresso && !sicaf.mesmoNumero(campos.numero, impresso)) vermelho(`${prefixo}: a chave de acesso é da nota ${campos.numero}.`)
    else if (nota.cnpj && campos.cnpj && campos.cnpj !== nota.cnpj) vermelho(`${prefixo}: a chave de acesso é do CNPJ ${sicaf.formatarCnpj(campos.cnpj)}.`)
    else if (nota.emissao && nota.emissao.slice(3) !== `${ajudas.doisDigitos(campos.mes)}/${campos.ano}`) vermelho(`${prefixo}: a chave de acesso é do mês ${ajudas.doisDigitos(campos.mes)}/${campos.ano}.`)
  }

  // Só avisa quando um único item do empenho comporta a quantidade e o total do item da nota.
  function conferirUnitarios (produtos, empenhos, prefixo, amarelo) {
    const doEmpenho = empenhos.flatMap(empenho => empenho.itens || [])
    for (const produto of produtos || []) {
      const [quantidade, unitario, total] = [produto.quantidade, produto.unitario, produto.total].map(ajudas.numeroBr)
      const cabem = doEmpenho.filter(item => item.quantidade >= quantidade && item.total >= Math.round(total * 100))
      if (cabem.length === 1 && Math.round(unitario * 100) > cabem[0].unitario) amarelo(`${prefixo}: item de ${reais(Math.round(unitario * 100))} na nota, ${reais(cabem[0].unitario)} no empenho.`)
    }
  }

  function conferirIc (nota, ic, empenhos, prefixo, vermelho) {
    const onde = 'no Instrumento de Cobrança'
    if (ic.numero && nota.numero && !sicaf.mesmoNumero(ic.numero, nota.numero)) vermelho(`${prefixo}: número ${onde} ${ic.numero}, na nota ${nota.numero}.`)
    if (ic.emissao && nota.emissao && ic.emissao !== nota.emissao) vermelho(`${prefixo}: data ${onde} ${ic.emissao}, na nota ${nota.emissao}.`)
    const [doIc, daNota] = [ajudas.centavos(ic.valor || ''), ajudas.centavos(nota.valor || '')]
    if (doIc != null && daNota != null && doIc !== daNota) vermelho(`${prefixo}: valor ${onde} ${reais(doIc)}, na nota ${reais(daNota)}.`)
    const numeros = empenhos.flatMap(empenho => empenho.numeros || [empenho.numero])
    if ((ic.empenhos || []).length && numeros.length && !ic.empenhos.some(numero => numeros.includes(numero))) vermelho(`${prefixo}: empenho ${onde} ${ic.empenhos.join(', ')}, no empenho ${numeros.join(', ')}.`)
  }

  // ateste: item de lerAteste (ou null); ic: lerPdfDoIc ou null; folha: o nome da Folha que já levou a nota;
  // temOrdem: já tem Ordem Bancária; anulacaoSemLer: números com anulação não lida (anulacaoNaoLida).
  function conferirGerais (nota, { ateste = null, atesteSei = '', doisAtestes = false, empenhos = [], ic = null, folha = '', temOrdem = false, anulacaoSemLer = [] } = {}) {
    const saida = lista()
    const { avisos, vermelho, amarelo } = saida
    const prefixo = `Nota ${nota.numero}`
    if (folha) vermelho(`${prefixo}: já enviada na ${folha}.`, true)
    if (temOrdem) vermelho(`${prefixo}: já tem Ordem Bancária.`, true)
    conferirAteste(nota, ateste, atesteSei, saida)
    if (doisAtestes) amarelo(`${prefixo}: há dois atestes. Usei o mais novo.`)
    const emissao = dia(nota.emissao)
    if (emissao != null && empenhos.some(empenho => dia(empenho.emissao) > emissao)) vermelho(`${prefixo}: emitida antes do empenho.`)
    conferirChave(nota, prefixo, vermelho)
    if (nota.operacao) amarelo(`${prefixo}: confira a natureza da operação (${nota.operacao}).`)
    conferirUnitarios(nota.produtos, empenhos, prefixo, amarelo)
    if (ic) conferirIc(nota, ic, empenhos, prefixo, vermelho)
    for (const numero of anulacaoSemLer) amarelo(`Empenho ${numero}: não consegui ler a anulação. Confira o valor.`)
    return avisos
  }

  // O que só se vê olhando as notas juntas. notas: as de cima com { ateste, suapDoc, empenhos: ['2026NE32'] };
  // empenhos: os lidos; atesteSei: o número do ateste; saldos (D11): { '2026NE32': { centavos, quando: "23/12/2026 10:15" } }. Devolve { idDaNota: avisos }.
  function conferirLote (notas, { empenhos = [], saldos = {} } = {}) {
    const porNota = Object.fromEntries(notas.map(nota => [nota.id, []]))
    const marcar = (quais, nivel, texto, desmarca) => quais.forEach(nota => porNota[nota.id].push({ nivel, texto, desmarca }))
    const nomes = quais => `${quais.length > 1 ? 'Notas' : 'Nota'} ${ajudas.listaEmTexto(quais.map(nota => nota.numero))}`
    for (const [posicao, nota] of notas.entries()) {
      for (const outra of notas.slice(posicao + 1)) {
        if (nota.suapDoc && nota.suapDoc === outra.suapDoc) marcar([nota, outra], 'vermelho', `${nomes([nota, outra])}: usam o mesmo comprovante do SUAP.`, true)
        // Repetida: a mesma chave, ou número, CNPJ e tipo (S3: NF-e e NFS-e com o mesmo número não são). Só a segunda.
        const mesmaChave = nota.chave && nota.chave === outra.chave
        if (mesmaChave || (nota.numero && sicaf.mesmoNumero(nota.numero, outra.numero) && nota.cnpj && nota.cnpj === outra.cnpj && nota.material === outra.material && !(nota.chave && outra.chave))) {
          if (!porNota[outra.id].some(aviso => /repetida no processo/.test(aviso.texto))) marcar([outra], 'vermelho', `${nomes([outra])}: repetida no processo.`, true)
        }
        if (trocadas(nota, outra)) marcar([nota, outra], 'vermelho', `${nomes([nota, outra])}: valores trocados no ateste.`, true)
      }
    }
    for (const atesteSei of ajudas.semRepetir(notas.map(nota => nota.atesteSei).filter(Boolean), sei => sei)) {
      const doAteste = notas.filter(nota => nota.atesteSei === atesteSei)
      if (!parteNoConsumoImediato(doAteste)) continue
      marcar(doAteste, 'vermelho', `Ateste ${atesteSei}: só parte das notas é de consumo imediato. Peça um ateste para cada caso.`, true)
      for (const nota of doAteste) porNota[nota.id][porNota[nota.id].length - 1].parte = true
    }
    // D11: a soma por empenho (nunca por empresa); nota sem empenho conhecido ou com dois fica sozinha.
    for (const empenho of empenhos) {
      const quais = notas.filter(nota => (nota.empenhos || []).length === 1 && nota.empenhos[0] === empenho.numero && ajudas.centavos(nota.valor) != null)
      const soma = somaDosValores(quais)
      const saldo = saldos[empenho.numero]
      const limite = saldo ? saldo.centavos : empenho.valorCentavos
      if (!quais.length || !empenho.valorCentavos || soma <= limite) continue
      // Uma nota sozinha acima do valor já tem o aviso dela (nota-empenho.js).
      if (!saldo && quais.some(nota => ajudas.centavos(nota.valor) > empenho.valorCentavos)) continue
      const reforco = !ehDeMaterial([empenho]) || empenho.modalidade === 'Estimativo'
      const onde = saldo ? `do saldo do empenho ${empenho.numero} (${reais(limite)} em ${saldo.quando})` : `do empenho ${empenho.numero} (${reais(limite)})`
      marcar(quais, reforco ? 'amarelo' : 'vermelho', `${nomes(quais)} (${reais(soma)}) acima ${onde}${reforco ? ': precisa de reforço.' : '.'}`, !reforco)
    }
    return porNota
  }

  // D12: um aviso por problema, entre os de hoje e os das conferências novas. blocoDoEmpenho: a janela já mostra o
  // quadro "não encontrei a nota de empenho", com o campo do número SEI.
  function umPorProblema (deHoje, novos, { blocoDoEmpenho = false } = {}) {
    const tem = (lista, padrao) => lista.some(aviso => padrao.test(aviso.texto))
    const entram = (novos || []).filter(aviso => !(blocoDoEmpenho && /PDF do empenho/.test(aviso.texto)) && !(/não encontrei o ateste/i.test(aviso.texto) && tem(deHoje, /não encontrei o ateste/i)) && !deHoje.some(outro => outro.texto === aviso.texto))
    const ficam = deHoje.filter(aviso => !(tem(entram, /valores trocados/) && /Confira com quem atestou|Valor diferente|valor líquido/.test(aviso.texto)) && !(tem(entram, /PDF do empenho/) && /Não encontrei a nota de empenho/.test(aviso.texto)))
    return [...ficam, ...entram]
  }

  const api = { umPorProblema, anulacaoNaoLida, conferirGerais, ehDeMaterial, classificar, empenhosDaNotaNoAteste, conferirMaterial, conferirLote, juntar }
  if (nodejs) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { conferenciaNota: api })
})(globalThis)
