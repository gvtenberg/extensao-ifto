// v0.50.1 (spec dividir-instrumento-cobranca, etapas 2 e 3): preencher o cadastro do Instrumento de Cobrança (nunca salva): pacote
// guardado pelo SEI, plano do formulário, itens da nota de material e unidade descentralizada. Só mudou de lugar.
(function (raiz) {
  const { formatarProcesso } = typeof module !== 'undefined' && module.exports ? require('./conferir-documento.js') : raiz.ExtensaoIFTO.conferirDocumento
  const icContratos = typeof module !== 'undefined' && module.exports ? require('./ic-contratos.js') : raiz.ExtensaoIFTO.icContratos
  const icNota = typeof module !== 'undefined' && module.exports ? require('./ic-nota.js') : raiz.ExtensaoIFTO.icNota
  const { UG_CAMPUS, VALIDADE_PENDENTE_MS, normalizarEmpenho, processoValido, tipoListaConhecido, simples, centavos, TIPO_LISTA_MATERIAL } = icContratos
  const { MESES, valorNoSite, valorDeCentavos } = icNota

  // ---------- Etapas 4b e 4c (v0.41.0): preencher o cadastro (nunca salva) ----------
  // Os dados saem do SEI (clique da pessoa, nota conferida) e ficam guardados 2 horas, com o PDF da nota (F1).
  const doisTextoBr = texto => /^(\d{2})\/(\d{2})\/(\d{4})$/.test(String(texto || '').trim()) ? String(texto).trim() : ''
  // Pacote guardado pelo SEI. Sem processo, contrato ou nota lida, não serve.
  // v0.47.0 (spec ic-produtos-da-nota, etapa 2): nota de material leva os produtos do DANFE e se o contrato é do tipo Empenho.
  function montarPacote ({ processo, contratoId, nota, optante, empenho = '', citado = null, recebimento = '', tipoLista = '', arquivo = null, material = false, tipoEmpenho = false, produtos = null, subelementosDosPdfs = {}, agora = Date.now() } = {}) {
    if (!processoValido(processo) || !contratoId || !nota || !nota.modelo) return null
    return {
      quando: agora,
      processo: formatarProcesso(processo),
      contratoId: String(contratoId),
      nota: { modelo: nota.modelo, tipoInstrumento: nota.tipoInstrumento, emissao: nota.emissao || '', numero: nota.numero || '', serie: nota.serie || '', chave: nota.chave || '', referencia: nota.referencia || null, valor: nota.valor || '' },
      optante: optante && optante.valor ? optante.valor : 'Não',
      optanteSemFonte: !optante || optante.origem === 'nenhuma',
      empenho: normalizarEmpenho(empenho),
      // v0.59.1: o empenho citado (notaEmpenho.empenhoCitado); sem ele, a tela trata o de cima como citado.
      citado: citado ? { numero: normalizarEmpenho(citado.numero), tambem: (citado.tambem || []).map(normalizarEmpenho), deFora: Boolean(citado.deFora) } : null,
      recebimento: doisTextoBr(recebimento),
      tipoLista: tipoListaConhecido(tipoLista),
      arquivo: arquivo && arquivo.base64 ? { base64: arquivo.base64, nome: String(arquivo.nome || 'nota.pdf') } : null,
      material: Boolean(material),
      tipoEmpenho: Boolean(tipoEmpenho),
      subelementosDosPdfs, // v0.60.15: valor de cada subelemento nas notas de empenho lidas
      produtos: material && Array.isArray(produtos) ? produtos.map(({ quantidade, unitario, desconto, total }) => ({ quantidade, unitario, desconto, total })) : null
    }
  }
  function pacoteValido (pacote, id, agora = Date.now()) {
    return Boolean(pacote && String(pacote.contratoId) === String(id) && pacote.nota && agora - (pacote.quando || 0) <= VALIDADE_PENDENTE_MS)
  }
  // Pacotes guardados (um por contrato): lista sem os vencidos; o do mesmo contrato é trocado pelo novo.
  const listaDePacotes = (guardados, agora) => [].concat(guardados || []).filter(item => item && item.nota && agora - (item.quando || 0) <= VALIDADE_PENDENTE_MS)
  // v0.53.0 (spec documentos-vazios-ic, R6): um pacote só por contrato. Duas notas do mesmo contrato guardadas juntas
  // faziam a aba da nota 798 pegar os dados da 965 (a aba só sabe o contrato); agora o novo pacote troca o do contrato.
  function juntarPacote (guardados, pacote, agora = Date.now()) {
    const outros = listaDePacotes(guardados, agora).filter(item => item.contratoId !== pacote.contratoId)
    return [...outros, pacote]
  }
  // v0.54.6 (revisão): a lista guardada agora, sem o pacote já usado (a lida na abertura da tela ficava velha durante o preenchimento).
  function semPacote (guardados, pacote, agora = Date.now()) {
    return listaDePacotes(guardados, agora).filter(item => !(pacote && item.contratoId === pacote.contratoId && item.quando === pacote.quando))
  }
  // O pacote da tela de cadastro aberta (o mais antigo daquele contrato) e o que sobra para as outras abas.
  function tirarPacote (guardados, id, agora = Date.now()) {
    const lista = listaDePacotes(guardados, agora)
    const pacote = lista.find(item => pacoteValido(item, id, agora)) || null
    return { pacote, resto: lista.filter(item => item !== pacote) }
  }
  // Opções de uma lista do site: [{ valor, texto }].
  function acharOpcao (opcoes, procurado) {
    const alvo = simples(procurado)
    if (!alvo) return null
    const lista = (opcoes || []).filter(opcao => opcao.valor !== '' && opcao.valor != null)
    return lista.find(opcao => simples(opcao.texto) === alvo) || lista.find(opcao => simples(opcao.texto).startsWith(alvo)) || null
  }
  // "Contrato - 00082/2024 - Data Assinatura: 12/12/2024": o termo com a data mais recente (D31).
  function historicoMaisRecente (opcoes) {
    let melhor = null
    let melhorData = ''
    for (const opcao of (opcoes || []).filter(item => item.valor !== '' && item.valor != null)) {
      const achado = /(\d{2})\/(\d{2})\/(\d{4})/.exec(opcao.texto || '')
      const data = achado ? `${achado[3]}${achado[2]}${achado[1]}` : ''
      if (!melhor || data > melhorData) { melhor = opcao; melhorData = data }
    }
    return melhor
  }
  // "Saldo Empenho a Liquidar" na linha do empenho (D32): centavos, ou null quando o site não mostra.
  function saldoDoEmpenho (textoDaOpcao) {
    const achado = /Saldo[^0-9]{0,40}((?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})/i.exec(String(textoDaOpcao || ''))
    return achado ? centavos(achado[1]) : null
  }
  // Mês na lista do site: valor "10", "010" ou nome ("Outubro").
  function opcaoDoMes (opcoes, mes) {
    const nome = Object.keys(MESES).find(chave => MESES[chave] === Number(mes))
    return (opcoes || []).find(opcao => opcao.valor !== '' && (Number(opcao.valor) === Number(mes) || simples(opcao.texto) === nome || Number(opcao.texto) === Number(mes))) || null
  }
  const opcaoDoAno = (opcoes, ano) => (opcoes || []).find(opcao => String(opcao.valor) === String(ano) || String(opcao.texto).trim() === String(ano)) || null
  // v0.41.0 (usuário, 02/12/2026): sem o empenho na nota, procura o do ano ("2026NE…") da UG do campus;
  // devolve os textos que servem (um só = a extensão escolhe).
  // v0.41.2 (usuário, 03/12/2026): só os da UG do campus; empenho de outra unidade nunca serve.
  // Texto do site: "2026NE000001 - (UG 158336) - 25.089.509/0001-83 - 15/01/2026". JAMAIS escolher sozinha outra UG.
  const empenhoDoCampus = (texto, ug = UG_CAMPUS) => new RegExp('U(?:AS)?G\\s*' + ug + '\\b', 'i').test(String(texto || ''))
  function empenhosDoAno (textos, ano, ug = UG_CAMPUS) {
    return (textos || []).filter(texto => String(texto).toUpperCase().replace(/\s+/g, '').includes(String(ano) + 'NE') && empenhoDoCampus(texto, ug))
  }
  // v0.41.2 (usuário, 03/12/2026): quase sempre o empenho é do ano atual; sem ele, restos a pagar do ano anterior e,
  // por último, de dois anos antes. Ordem da procura.
  const anosDoEmpenho = (hoje = new Date()) => [0, 1, 2].map(atras => String(hoje.getFullYear() - atras))
  // A opção "Todos" da lista de itens do site não é um item (v0.41.0, usuário, 02/12/2026).
  const ehOpcaoTodos = texto => /^todos$/i.test(String(texto || '').trim())
  // O que o preenchimento da página precisa (sem o PDF, que vai à parte), em textos já no formato do site.
  function planoDoCadastro (pacote, contrato = {}) {
    const nota = pacote.nota
    const valor = valorNoSite(nota.valor)
    return {
      unidade: UG_CAMPUS,
      processo: pacote.processo,
      // v0.58.0: o contrato do tipo Empenho não é salvo no processo: sem Tipo Lista guardado, a nota de material usa o dela.
      tipoLista: pacote.tipoLista || contrato.tipoLista || (pacote.material ? TIPO_LISTA_MATERIAL : ''),
      tipoInstrumento: nota.tipoInstrumento,
      emissao: nota.emissao,
      numero: nota.numero,
      serie: nota.serie,
      chave: nota.chave,
      valor,
      referencia: nota.referencia ? { mes: nota.referencia.mes, ano: nota.referencia.ano } : null,
      empenho: pacote.empenho || '', // v0.41.2: o empenho escolhido antes não serve para a próxima nota
      citado: pacote.citado || { numero: pacote.empenho || '', tambem: [], deFora: false },
      tipoEmpenho: Boolean(pacote.tipoEmpenho),
      subelementosDosPdfs: pacote.subelementosDosPdfs || {},
      itemSalvo: contrato.itemIc || '',
      optante: pacote.optante,
      recebimento: pacote.recebimento,
      liquidacao: pacote.recebimento,
      // v0.47.0: uma linha do item por produto só na nota de material de contrato comum (D2).
      produtos: pacote.material && !pacote.tipoEmpenho ? pacote.produtos || [] : null,
      // v0.43.0 (usuário, 04/12/2026): material nunca vai com quantidade 1 nem país "Não se aplica"; segue a nota.
      material: Boolean(pacote.material),
      produtosDaNota: pacote.material ? pacote.produtos || [] : []
    }
  }

  // v0.41.2 (spec instrumento-cobranca-preencher, etapa 4e, F18–F21): conferências de unidade, quantidade e valores.
  // Mesmo valor em reais, qualquer máscara do site ("1.234,56", "1234,56", "1.234,5600"): compara em centavos.
  const mesmoValor = (a, b) => { const x = centavos(a); return x != null && x === centavos(b) }
  // Quantidade do item: vazia = o site não preencheu (nada a avisar); senão tem de valer 1 ("1", "1,00", "1,000…").
  function quantidadeEhUm (texto) {
    const limpo = String(texto || '').trim()
    return !limpo || Number(limpo.replace(/\./g, '').replace(',', '.')) === 1
  }
  // Ao clicar em criar: lista o que a pessoa precisa conferir (vazia = tudo certo). grupos: [{ rotulo, valores: [texto] }].
  // Cada grupo soma as suas linhas (uma nota pode ter mais de uma) e tem de dar o valor da nota; grupo sem linha não conta.
  function problemasAoSalvar ({ unidade, valorNota, grupos = [] }) {
    const problemas = []
    if (!new RegExp('\\b' + UG_CAMPUS + '\\b').test(String(unidade || ''))) problemas.push(`Unidade: ${String(unidade || '').trim() || 'em branco'} (deveria ser ${UG_CAMPUS} - IFTO/CAMPUS PALMAS)`)
    const alvo = centavos(valorNota)
    for (const grupo of grupos) {
      const somas = (grupo.valores || []).map(centavos)
      if (!somas.length) continue
      const soma = somas.reduce((total, valor) => total + (valor || 0), 0)
      if (alvo != null && soma !== alvo) problemas.push(`${grupo.rotulo}: R$ ${valorDeCentavos(soma)} (a nota é R$ ${valorDeCentavos(alvo)})`)
    }
    return problemas
  }

  // v0.47.0 (spec ic-produtos-da-nota, D1 e D7): produtos da tabela do DANFE ("DADOS DOS PRODUTOS / SERVIÇOS"), lidos
  // pela posição de cada pedaço do PDF: cabeçalhos QUANTIDADE/QTDE., UNITÁRIO, DESCONTO e TOTAL/LÍQUIDO dão as colunas;
  // cada linha com número nas três colunas é um produto (linha só de descrição não conta). Sem tabela: [].
  const NUMERO_DANFE = /^(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2,4}$/
  // "2.859,00" → 28590000; "285,0000" → 2850000 (décimos de milésimo); sem número: null.
  // v0.55.1: quantidade × unitário (4 casas cada) em centavos, sem perder precisão em valores muito grandes.
  const vezes = (a, b) => { const p = BigInt(a) * BigInt(b); return Number(p / 1000000n) + Number(p % 1000000n) / 1e6 }
  function decimal4 (texto) {
    const limpo = String(texto || '').trim()
    if (!NUMERO_DANFE.test(limpo)) return null
    const [inteiro, fracao] = limpo.replace(/\./g, '').split(',')
    return Number(inteiro) * 10000 + Number(fracao.padEnd(4, '0'))
  }
  // 28590000 → "2.859"; 120500 → "12,05"; 123456 → "12,3456" (o formato do site e dos avisos).
  // milhar = false: sem ponto de milhar (a quantidade do site é lida com parseFloat: "2.859" seria 2,859).
  function textoDecimal4 (valor, minimo = 0, milhar = true) {
    const inteiro = milhar ? String(Math.floor(valor / 10000)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : String(Math.floor(valor / 10000))
    let fracao = String(valor % 10000).padStart(4, '0').replace(/0+$/, '')
    if (fracao.length < minimo) fracao = fracao.padEnd(minimo, '0')
    return fracao ? `${inteiro},${fracao}` : inteiro
  }
  const COLUNAS_DANFE = Object.freeze({
    quantidade: /^(?:QUANTIDADE|QTDE?\.?|QUANT\.?)$/,
    // v0.51.1 (T432): "VLR UNIT." e "VLR TOT" (+ "AL" em outro pedaço) também.
    unitario: /^(?:(?:VALOR|VLR)\.?\s+)?UNIT(?:ARIO)?\.?$/,
    desconto: /^(?:(?:VALOR|VLR)\s+)?(?:DESCONTO|DESC\.?)$/,
    total: /^(?:(?:VALOR|VLR)\s+)?(?:TOTAL|TOT|LIQUIDO)$/
  })
  // v0.64.0 (E1): o pdf.js às vezes entrega quantidade e unitário num pedaço só ("2,0000 3.652,6000"): separa,
  // dividindo a largura pelos caracteres.
  function partirNumeros (item) {
    const texto = String(item.t).trim()
    const partes = texto.split(/\s+/)
    if (partes.length < 2 || !partes.every(parte => NUMERO_DANFE.test(parte))) return [item]
    const porLetra = (item.w || 0) / texto.length
    let inicio = 0
    return partes.map(parte => {
      const posicao = texto.indexOf(parte, inicio)
      inicio = posicao + parte.length
      return { ...item, t: parte, x: item.x + posicao * porLetra, w: parte.length * porLetra }
    })
  }
  const FIM_DA_TABELA = /^(?:DADOS ADICIONAIS|CALCULO DO ISSQN|INFORMACOES COMPLEMENTARES)/
  function produtosDaNota (itens) {
    const lista = (itens || []).filter(item => item && String(item.t || '').trim()).flatMap(partirNumeros)
    const produtos = []
    for (const titulo of lista.filter(item => /^DADOS DOS? PRODUTOS?/.test(simples(item.t)))) {
      const daPagina = lista.filter(item => item.p === titulo.p)
      // Cabeçalhos: até ~25 pontos abaixo do título.
      const faixa = daPagina.filter(item => item.y < titulo.y && titulo.y - item.y <= 25)
      const colunas = {}
      let baseDosRotulos = Infinity
      for (const [nome, padrao] of Object.entries(COLUNAS_DANFE)) {
        const rotulo = faixa.find(item => padrao.test(simples(item.t)))
        if (rotulo) { colunas[nome] = rotulo.x + (rotulo.w || 0) / 2; baseDosRotulos = Math.min(baseDosRotulos, rotulo.y) }
      }
      if (colunas.quantidade == null || colunas.unitario == null || colunas.total == null) continue
      // v0.51.1 (T432): a base é a linha dos rótulos das colunas; a faixa já pode pegar a 1ª linha de produto.
      const baseDoCabecalho = baseDosRotulos
      const fim = daPagina.filter(item => item.y < baseDoCabecalho && FIM_DA_TABELA.test(simples(item.t))).sort((a, b) => b.y - a.y)[0]
      const corpo = daPagina.filter(item => item.y < baseDoCabecalho - 1 && (!fim || item.y > fim.y + 1)).sort((a, b) => b.y - a.y || a.x - b.x)
      const linhas = []
      for (const item of corpo) {
        const linha = linhas.find(outra => Math.abs(outra.y - item.y) <= 1.5)
        if (linha) linha.pedacos.push(item)
        else linhas.push({ y: item.y, pedacos: [item] })
      }
      for (const linha of linhas) {
        const numeros = linha.pedacos.filter(item => NUMERO_DANFE.test(String(item.t).trim()))
        // Número de cada coluna: o que cobre o centro do cabeçalho; senão o mais perto (até 25 pontos).
        const naColuna = centro => {
          const cobre = numeros.find(item => item.x - 2 <= centro && centro <= item.x + (item.w || 0) + 2)
          if (cobre) return String(cobre.t).trim()
          const perto = numeros.map(item => ({ item, distancia: Math.abs(item.x + (item.w || 0) / 2 - centro) })).filter(par => par.distancia <= 25).sort((a, b) => a.distancia - b.distancia)[0]
          return perto ? String(perto.item.t).trim() : ''
        }
        const produto = { quantidade: naColuna(colunas.quantidade), unitario: naColuna(colunas.unitario), desconto: colunas.desconto == null ? '' : naColuna(colunas.desconto), total: naColuna(colunas.total) }
        if (produto.quantidade && produto.unitario && produto.total) produtos.push(produto)
      }
    }
    return produtos
  }

  // v0.49.0 (spec ateste-valores, V2–V4): conta de cada linha da tabela da nota (quantidade × unitário − desconto = total)
  // e soma das linhas contra o valor da nota; diferença acima de 1 centavo por item é erro. Linha com número que não
  // entendi não entra na conta. Devolve { avisos: [texto vermelho], resumo: [linha para o console] }; sem produtos, vazio.
  // v0.64.0 (S4): soma diferente mas explicada pelos encargos impressos na nota não é erro: vem em "explicada" (amarelo).
  const NOMES_DOS_ENCARGOS = { frete: 'frete', seguro: 'seguro', outras: 'outras despesas', ipi: 'IPI', icmsSt: 'ICMS-ST' }
  // A conta que dá o valor da nota, com ou sem o desconto geral (o que já saiu dos itens não conta outra vez); '' = nenhuma.
  function contaDosEncargos (soma, alvo, tolerancia, encargos) {
    const somados = Object.keys(NOMES_DOS_ENCARGOS).filter(nome => encargos[nome])
    const acrescimo = somados.reduce((total, nome) => total + encargos[nome], 0)
    for (const desconto of [encargos.desconto || 0, 0]) {
      if ((!somados.length && !desconto) || Math.abs(soma + acrescimo - desconto - alvo) > tolerancia) continue
      const mais = somados.map(nome => ` + ${NOMES_DOS_ENCARGOS[nome]} R$ ${valorDeCentavos(encargos[nome])}`).join('')
      return `Itens R$ ${valorDeCentavos(soma)}${mais}${desconto ? ' − desconto R$ ' + valorDeCentavos(desconto) : ''} = R$ ${valorDeCentavos(alvo)}.`
    }
    return ''
  }
  function conferirContasDaNota (produtos, notaValor, encargos = null) {
    let explicada = ''
    const avisos = []
    const resumo = []
    const lidas = []
    for (const [posicao, produto] of (produtos || []).entries()) {
      const quantidade = decimal4(produto.quantidade)
      const unitario = decimal4(produto.unitario)
      const total = decimal4(produto.total)
      const desconto = produto.desconto ? decimal4(produto.desconto) : 0
      if ([quantidade, unitario, total, desconto].some(valor => valor == null)) { resumo.push(`item ${posicao + 1}: número que não entendi`); continue }
      const totalCentavos = Math.round(total / 100)
      const contaCentavos = Math.round(vezes(quantidade, unitario) - desconto / 100)
      lidas.push(totalCentavos)
      const errado = Math.abs(contaCentavos - totalCentavos) > 1
      resumo.push(`item ${posicao + 1}: ${produto.quantidade} × ${produto.unitario}${desconto ? ' − ' + produto.desconto : ''} = ${valorDeCentavos(contaCentavos)}; total ${produto.total}${errado ? ' (diferente)' : ''}`)
      if (errado) avisos.push(`Item ${posicao + 1}: ${textoDecimal4(quantidade)} × R$ ${textoDecimal4(unitario, 2)}${desconto ? ' − R$ ' + textoDecimal4(desconto, 2) : ''} = R$ ${valorDeCentavos(contaCentavos)}, mas a nota diz R$ ${valorDeCentavos(totalCentavos)}. Peça à empresa outra nota fiscal.`)
    }
    const alvo = centavos(notaValor)
    if (lidas.length && alvo != null) {
      const soma = lidas.reduce((total, valor) => total + valor, 0)
      resumo.push(`soma dos itens R$ ${valorDeCentavos(soma)}; valor da nota R$ ${valorDeCentavos(alvo)}`)
      const difere = Math.abs(soma - alvo) > lidas.length
      if (difere && encargos) explicada = contaDosEncargos(soma, alvo, lidas.length, encargos)
      if (difere && !explicada) avisos.push(`Os itens somam R$ ${valorDeCentavos(soma)}, mas a nota é R$ ${valorDeCentavos(alvo)}. Peça à empresa outra nota fiscal.`)
    }
    return { avisos, resumo, explicada }
  }

  // v0.47.0 (D3, D5–D7): linhas do item do cadastro, uma por produto da nota, ou o motivo de não preencher o item.
  // unitarioDoContrato: valor unitário do item no site ("20,05", "20,0500"); vazio = sem comparação (aviso amarelo).
  // Devolve { linhas: [{ quantidade, unitario, total }], avisos: [texto amarelo], erro: texto vermelho ('' = preenche),
  // motivo: para o console }.
  function planoDosItens (produtos, notaValor, unitarioDoContrato = '') {
    const naoLeu = motivo => ({ linhas: [], avisos: [], erro: 'não consegui ler os produtos da nota: preencha o item à mão', motivo })
    if (!produtos || !produtos.length) return naoLeu('nenhum produto na tabela do DANFE (PDF escaneado ou modelo desconhecido)')
    const contas = []
    for (const [posicao, produto] of produtos.entries()) {
      const conta = { quantidade: decimal4(produto.quantidade), unitario: decimal4(produto.unitario), total: decimal4(produto.total), desconto: produto.desconto ? decimal4(produto.desconto) : 0 }
      if ([conta.quantidade, conta.unitario, conta.total, conta.desconto].some(valor => valor == null)) return naoLeu(`produto ${posicao + 1}: número que não entendi`)
      if (conta.desconto > 0) return naoLeu(`produto ${posicao + 1}: tem desconto (${produto.desconto})`)
      // D7: quantidade × unitário = total do produto, em centavos.
      const totalCentavos = Math.round(conta.total / 100)
      if (Math.round(vezes(conta.quantidade, conta.unitario)) !== totalCentavos) return { ...naoLeu(`produto ${posicao + 1}: ${produto.quantidade} × ${produto.unitario} não dá ${produto.total}`), erro: 'a conta de um item da nota não fecha: preencha o item à mão' }
      contas.push({ ...conta, totalCentavos })
    }
    const soma = contas.reduce((total, conta) => total + conta.totalCentavos, 0)
    const alvo = centavos(notaValor)
    if (alvo == null || soma !== alvo) {
      return { linhas: [], avisos: [], erro: `os produtos da nota somam R$ ${valorDeCentavos(soma)} e a nota é R$ ${alvo == null ? '?' : valorDeCentavos(alvo)}: preencha o item à mão`, motivo: 'soma dos produtos diferente do valor da nota' }
    }
    const avisos = []
    // O campo escondido do site traz o unitário do contrato como no banco ("944956.83"); o visível, com máscara ("20,0500").
    const textoContrato = String(unitarioDoContrato || '').trim()
    const doContrato = decimal4(/^\d+\.\d+$/.test(textoContrato) ? textoContrato.replace('.', ',').replace(/(,\d{4})\d+$/, '$1') : textoContrato)
    const reais = valor => 'R$ ' + textoDecimal4(valor, 2)
    if (doContrato == null) avisos.push('não li o valor unitário do contrato para comparar: confira se a nota não passa dele')
    else {
      // D3: maior que o do contrato não preenche; menor usa o da nota com aviso (toda vez).
      const maior = contas.find(conta => conta.unitario > doContrato)
      if (maior) return { linhas: [], avisos: [], erro: `valor unitário da nota (${reais(maior.unitario)}) maior que o do contrato (${reais(doContrato)}): preencha o item à mão`, motivo: 'unitário da nota maior que o do contrato' }
      for (const conta of contas.filter(conta => conta.unitario < doContrato)) avisos.push(`valor unitário da nota (${reais(conta.unitario)}) menor que o do contrato (${reais(doContrato)}): usei o da nota`)
    }
    const linhas = contas.map(conta => ({ quantidade: textoDecimal4(conta.quantidade, 0, false), unitario: textoDecimal4(conta.unitario, 2), total: valorDeCentavos(conta.totalCentavos) }))
    return { linhas, avisos, erro: '', motivo: '' }
  }

  // v0.47.0 (D2): contrato do tipo Empenho (empenho substitutivo de contrato): o número do instrumento é um empenho
  // ("2026NE000105") ou veio pelo caminho do contrato do tipo Empenho.
  function contratoTipoEmpenho (contrato) {
    if (!contrato) return false
    return Boolean(contrato.viaEmpenho) || /^\d{4}NE\d+$/i.test(String(contrato.numero || contrato.contrato || '').replace(/\s+/g, ''))
  }

  // ---------- v0.59.1 (spec empenho-mais-antigo-com-saldo, D3 e D4): contratos sem a regra do empenho mais antigo ----------
  // "00063/2024" → "63/2024"; fora do formato número/ano: ''.
  const numeroDeContrato = texto => { const achado = /^\s*0*(\d+)\s*\/\s*(\d{4})\s*$/.exec(String(texto || '')); return achado ? `${achado[1]}/${achado[2]}` : '' }
  // A caixa das configurações, um contrato por linha. Devolve { lista, puladas: [linha fora do formato] }.
  function lerExcecoes (texto) {
    const linhas = String(texto || '').split('\n').map(linha => linha.trim()).filter(Boolean)
    return { lista: [...new Set(linhas.map(numeroDeContrato).filter(Boolean))], puladas: linhas.filter(linha => !numeroDeContrato(linha)) }
  }
  // O contrato da tela está na lista? 'sem-numero' = não li o número dele (tratado como exceção).
  function excecaoDoContrato (numeroNaTela, texto) {
    const numero = numeroDeContrato(numeroNaTela)
    return numero ? lerExcecoes(texto).lista.includes(numero) : 'sem-numero'
  }

  // ---------- v0.43.0 (spec unidade-descentralizada-ic, etapa 1): UASG 158336 como unidade descentralizada ----------
  // Contrato do tipo Empenho muitas vezes não tem a UASG do campus em "Unidades Descentralizadas"; sem ela, a lista
  // "Unidade" do cadastro do Instrumento de Cobrança não oferece a 158336 (F18) e nada pode ser preenchido (D1).
  // Os pedidos saem da própria página (mesma origem e mesma sessão do site, como "Trocar UG/UASG"): contratos.sistema.gov.br
  // e contratos.comprasnet.gov.br são o mesmo site; sem origem, a do Contratos.gov.br.
  const ORIGEM_UNIDADES = 'https://contratos.comprasnet.gov.br'
  const enderecoUnidades = (id, origem = ORIGEM_UNIDADES) => `${origem}/gescon/contrato/${id}/contratounidadedescentralizada`
  const enderecoNovaUnidade = (id, origem = ORIGEM_UNIDADES) => `${enderecoUnidades(id, origem)}/create`
  // D3: a mesma busca que a lista "Unidades" do site faz (select2 → api/unidade?q=…).
  const enderecoBuscaUnidade = (uasg = UG_CAMPUS, origem = ORIGEM_UNIDADES) => `${origem}/api/unidade?q=${encodeURIComponent(uasg)}`
  // D5: a tela de cadastro lida em segundo plano, para ver as opções da lista Unidade.
  const enderecoCadastroDireto = (id, origem = ORIGEM_UNIDADES) => `${origem}/meus-contratos/${id}/instrumento-cobranca/create`
  // D3: resposta { data: [{ id, codigo, nomeresumido }] }; devolve o número interno do site (id) da UASG, ou ''.
  function codigoDaUnidade (resposta, uasg = UG_CAMPUS) {
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : []
    const achada = lista.find(item => item && String(item.codigo || '').trim() === String(uasg))
    return achada && /^\d+$/.test(String(achada.id)) ? String(achada.id) : ''
  }
  // D4: `_token` do formulário (o mesmo campo escondido de todas as páginas do site).
  function tokenDoFormulario (html) {
    const texto = String(html || '')
    const achado = /<input[^>]*name="_token"[^>]*value="([^"]+)"/.exec(texto) || /<input[^>]*value="([^"]+)"[^>]*name="_token"/.exec(texto)
    return achado ? achado[1] : ''
  }
  // D1 e D5: a UASG está entre as opções de `unidade_id` da tela de cadastro? null = a lista não está na página
  // (outra página, como a de login); true/false = tem ou não tem a opção "158336 - …".
  function unidadeNasOpcoes (html, uasg = UG_CAMPUS) {
    const bloco = /<select[^>]*name="unidade_id"[^>]*>([\s\S]*?)<\/select>/.exec(String(html || ''))
    if (!bloco) return null
    return new RegExp('<option[^>]*>\\s*' + uasg + '\\s*-').test(bloco[1])
  }
  // D1 (na página aberta): os textos das opções da lista `unidade_id`.
  const unidadeNosTextos = (textos, uasg = UG_CAMPUS) => (textos || []).some(texto => new RegExp('^\\s*' + uasg + '\\s*-').test(String(texto || '')))
  // D4: os campos do formulário "Adicionar unidades" do site (Salvar e voltar).
  function corpoNovaUnidade ({ token, contratoId, codigo, origem }) {
    const corpo = new URLSearchParams()
    corpo.append('_token', token)
    corpo.append('http_referrer', enderecoUnidades(contratoId, origem))
    corpo.append('contrato_id', String(contratoId))
    corpo.append('unidades[]', String(codigo))
    corpo.append('save_action', 'save_and_back')
    return corpo.toString()
  }
  // Erros que o site mostra no formulário ("Por favor, corrija os seguintes erros: …"), para o aviso e o console.
  function errosDoFormulario (html) {
    const bloco = /callout-danger[\s\S]*?<ul>([\s\S]*?)<\/ul>/.exec(String(html || ''))
    if (!bloco) return []
    return [...bloco[1].matchAll(/<li>([\s\S]*?)<\/li>/g)].map(achado => achado[1].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean)
  }

  // v0.57.2: nomes dos campos da primeira linha de empenho do cadastro (a página e a janela da extensão usam os mesmos).
  const NOME_EMPENHO = 'contratofaturasempenhos[0][empenho]'
  const NOME_SUBELEMENTO = 'contratofaturasempenhos[0][subelemento]'
  // v0.59.1: índices das linhas de empenho do cadastro (sem a linha modelo do site, "[-1]"), na ordem da tela.
  const linhasDeEmpenho = doc => [...doc.querySelectorAll('select[name^="contratofaturasempenhos["][name$="][empenho]"]')].map(el => Number((/\[(-?\d+)\]/.exec(el.name) || [])[1])).filter(indice => indice >= 0)
  const nomeDoCampoDoEmpenho = (indice, campo) => `contratofaturasempenhos[${indice}][${campo}]`

  // v0.57.2: o saldo cobre a nota: lido, acima de zero e não menor que o valor da nota (sem o valor, basta ter saldo).
  const cobreANota = (saldo, valorDaNota) => saldo != null && saldo > 0 && saldo >= (valorDaNota || 0)

  const api = { linhasDeEmpenho, nomeDoCampoDoEmpenho, lerExcecoes, excecaoDoContrato, NOME_EMPENHO, NOME_SUBELEMENTO, cobreANota, semPacote, ORIGEM_UNIDADES, enderecoUnidades, enderecoNovaUnidade, enderecoBuscaUnidade, enderecoCadastroDireto, codigoDaUnidade, tokenDoFormulario, unidadeNasOpcoes, unidadeNosTextos, corpoNovaUnidade, errosDoFormulario, produtosDaNota, conferirContasDaNota, planoDosItens, contratoTipoEmpenho, mesmoValor, quantidadeEhUm, problemasAoSalvar, empenhoDoCampus, empenhosDoAno, anosDoEmpenho, ehOpcaoTodos, juntarPacote, tirarPacote, montarPacote, pacoteValido, acharOpcao, historicoMaisRecente, saldoDoEmpenho, opcaoDoMes, opcaoDoAno, planoDoCadastro }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { icPreencher: api })
})(globalThis)
