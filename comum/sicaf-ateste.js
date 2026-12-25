// v0.51.0 (spec dividir-sicaf-comum): SICAF e pagamento: leitura do ateste, conferência de empenho e valor, nomes parecidos e nota fiscal × ateste. Só mudou de lugar.
(function (raiz) {
  const ajudas = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const { soDigitos, criarAvisos } = ajudas
  const { CNPJ_CAMPUS_PALMAS, formatarCnpj, ehDoIfto, acharCnpjs, normalizar, semZerosIc } = typeof module !== 'undefined' && module.exports ? require('./sicaf-cnpj.js') : raiz.ExtensaoIFTO.regrasSicafCnpj

  // ---------- Ateste ----------
  // Linhas "Empresa:", "CNPJ:", "Número da nota fiscal: 3.626 ( 3384844 )", "Nota de Empenho:" /
  // "Número do empenho:", "Valor da nota fiscal: R$ 914,60 (…)". Um ateste pode ter várias empresas
  // (um bloco por "Empresa:") e várias notas da mesma empresa.
  // v0.60.19: links do SEI num documento feito nele: { número SEI: código interno }.
  const linksDoSei = html => Object.fromEntries([...String(html || '').matchAll(/id="lnkSei(\d+)"[^>]*>\s*(\d{6,})\s*</g)].map(achado => [achado[2], achado[1]]))
  // links: linksDoSei da página do ateste (para empenhosSei, v0.60.19).
  const MESES = ['JANEIRO', 'FEVEREIRO', 'MARCO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO']
  function lerAteste (texto, links = {}) {
    const linhas = String(texto || '').split('\n')
    const itens = []
    let atual = null
    const valorDepois = linha => linha.slice(linha.indexOf(':') + 1).trim()
    for (const linha of linhas) {
      const n = normalizar(linha)
      if (/^(EMPRESA|FORNECEDOR|CONTRATADA|RAZAO SOCIAL)\s*:/.test(n)) {
        atual = { empresa: valorDepois(linha), cnpj: null, notas: [], comAno: [], seis: [], empenhos: [], valores: [], empenhoDasNotas: [], empenhoDuvidoso: [], semEmpenho: 0 }
        itens.push(atual)
        continue
      }
      if (!atual) continue
      if (/^CNPJ\b/.test(n) && !atual.cnpj) {
        atual.cnpj = acharCnpjs(linha)[0] || (soDigitos(valorDepois(linha)).length === 14 ? soDigitos(valorDepois(linha)) : null)
      } else if (/^(N[UO]MERO|NO?\.?)\s*(D[AO]S?\s*)?(NOTAS?|NF|FATURAS?)/.test(n)) {
        const resto = valorDepois(linha)
        for (const sei of resto.matchAll(/\(\s*(\d{6,})\s*\)/g)) atual.seis.push(sei[1])
        let semSei = resto.replace(/\(\s*\d+\s*\)/g, ' ')
        // v0.41.1 (correção, 02/12/2026, processo 23236.021969/2024-31): NFS-e com o ano ("2026-1800") é uma nota
        // só, a 1800 (antes virava duas: 2026 e 1800). O número não aparece no PDF: comAno pula a conferência.
        semSei = semSei.replace(/\b(20\d{2})\s*[-\/]\s*(\d+)\b/g, (tudo, ano, numero) => {
          const limpo = semZerosIc(numero)
          atual.notas.push(limpo)
          atual.comAno.push(limpo)
          return ' '
        })
        for (const numero of semSei.matchAll(/\d[\d.]*/g)) atual.notas.push(ajudas.semZeros(numero[0]))
      } else if (/EMPENHO/.test(n)) {
        const daLinha = empenhosDoTexto(n)
        atual.empenhos.push(...daLinha)
        // v0.60.19: "2026NE166 ( 3333075 )": o documento do empenho, que pode estar numa pasta antiga do processo.
        for (const [, empenho, numero] of linha.matchAll(/(\d{4}\s*NE\s*\d+)\s*\(\s*(\d{6,})\s*\)/gi)) {
          atual.empenhosSei = { ...atual.empenhosSei, [empenhosDoTexto(empenho)[0]]: { id: links[numero] || '', numero } }
        }
        // v0.43.0 (usuário, 03/12/2026, ateste 3388446: nota 2195 = 2026NE167, nota 2190 = 2026NE171): o empenho escrito
        // depois de uma nota é o dela (todas as notas ainda sem empenho recebem o primeiro desta linha).
        // v0.59.1: linha com empenhos diferentes: não se sabe qual é o de cada nota (a ligação fica marcada como duvidosa).
        if (daLinha.length) {
          for (; atual.semEmpenho < atual.notas.length; atual.semEmpenho++) {
            atual.empenhoDasNotas[atual.semEmpenho] = daLinha[0]
            if (new Set(daLinha).size > 1) atual.empenhoDuvidoso.push(atual.semEmpenho)
          }
        }
      } else if (/^VALOR/.test(n)) {
        // v0.43.0 (correção, 04/12/2026, processo 23236.021491/2026-10): "4391,80" sem ponto de milhar virava "391,80".
        for (const valor of linha.matchAll(/(?<![\d.,])(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}(?!\d)/g)) atual.valores.push(valor[0])
      }
    }
    // v0.41.0: dia em que o ateste foi assinado no SEI (Dt. Recebimento e Dt. Liquidação do Instrumento de Cobrança).
    const data = dataDoAteste(texto)
    // v0.60.19: "destinado ao consumo imediato" (o resto da frase varia): a Folha diz "Consumo Imediato" em "Comprovante SUAP".
    const corrido = normalizar(texto).replace(/\s+/g, ' ')
    // v0.64.0: a data escrita no fim do ateste ("Palmas, 19 de fevereiro de 2025."), para comparar com a assinatura.
    const porExtenso = String(texto || '').split('\n').map(linha => /^\s*PALMAS\b[^,]{0,6},\s*(\d{1,2}) DE ([A-Z]+) DE (\d{4})/.exec(normalizar(linha))).find(Boolean)
    const mes = porExtenso ? MESES.indexOf(porExtenso[2]) + 1 : 0
    const dataEscrita = mes ? `${ajudas.doisDigitos(porExtenso[1])}/${ajudas.doisDigitos(mes)}/${porExtenso[3]}` : ''
    const consumoImediato = /CONSUMO IMEDIATO/.test(corrido) && !/\bNAO (?:\S+ ){0,4}CONSUMO IMEDIATO/.test(corrido)
    // v0.64.0 (S7): a frase do consumo imediato que cita só algumas das notas do ateste.
    const frases = consumoImediato ? String(texto || '').split('\n').map(normalizar).filter(linha => linha.includes('CONSUMO IMEDIATO')).join(' ').replace(/\d{2}\/\d{2}\/\d{4}/g, ' ') : ''
    const citados = new Set([...frases.matchAll(/\d[\d.]*/g)].map(achado => ajudas.semZeros(achado[0].replace(/\.+$/, ''))))
    for (const item of itens) {
      const so = item.notas.filter(numero => citados.has(numero))
      if (so.length && so.length < item.notas.length) item.consumoImediatoSo = so
    }
    return itens.filter(item => item.empresa || item.cnpj).map(({ comAno, semEmpenho, empenhoDasNotas, empenhoDuvidoso, ...item }) => ({ ...item, ...(consumoImediato ? { consumoImediato } : {}), ...(comAno.length ? { comAno } : {}), ...(empenhoDasNotas.length ? { empenhoDasNotas } : {}), ...(empenhoDuvidoso.length ? { empenhoDuvidoso } : {}), ...(dataEscrita ? { dataEscrita } : {}), data }))
  }
  // Posição de uma nota nas listas do ateste (pelo número SEI ou pelo número da nota); -1 = o ateste não a cita.
  function posicaoNoAteste (ateste, nota = {}) {
    let posicao = nota.sei && (ateste.seis || []).length === (ateste.notas || []).length ? ateste.seis.indexOf(String(nota.sei)) : -1
    const numero = ajudas.semZeros(nota.numero)
    if (posicao < 0 && numero) posicao = (ateste.notas || []).indexOf(numero)
    return posicao
  }
  // v0.43.0: o empenho de uma nota do ateste; sem ligação, o primeiro.
  function empenhoDaNota (ateste, nota = {}) {
    if (!ateste) return ''
    const posicao = posicaoNoAteste(ateste, nota)
    return (posicao >= 0 && (ateste.empenhoDasNotas || [])[posicao]) || (ateste.empenhos || [])[0] || ''
  }
  // v0.43.0 (usuário, 04/12/2026: um ateste anterior trazia o empenho digitado errado): empenho da nota de material,
  // de onde veio e se a nota fiscal confirma o do ateste. doAteste: '2026NE104'; daNota: empenhos lidos na nota fiscal.
  function conferirEmpenho (doAteste, daNota = []) {
    const curto = empenho => String(empenho || '').toUpperCase().replace(/\s/g, '').replace(/NE0*(?=\d)/, 'NE')
    const naNota = [...new Set((daNota || []).map(curto).filter(Boolean))]
    if (!doAteste) return { empenho: naNota[0] || '', origem: naNota.length ? 'nota' : '', conferido: false, naNota }
    const empenho = curto(doAteste)
    return { empenho, origem: 'ateste', conferido: naNota.includes(empenho), outro: naNota.length > 0 && !naNota.includes(empenho), naNota }
  }
  // v0.43.0 (usuário, 04/12/2026, ateste 3388446 com 2 notas): o valor de uma nota do ateste, como o empenho; com mais
  // de um valor e sem ligação com a nota, '' (antes a nota sem texto ficava sem valor no Instrumento de Cobrança).
  function valorDaNota (ateste, nota = {}) {
    const valores = (ateste && ateste.valores) || []
    // v0.49.0 (spec ateste-valores, V1): duas notas e um valor só: não se sabe o valor de cada nota.
    if (valores.length === 1) return ((ateste && ateste.notas) || []).length > 1 ? '' : valores[0]
    if (valores.length !== ((ateste && ateste.notas) || []).length) return ''
    const posicao = posicaoNoAteste(ateste, nota)
    return posicao >= 0 ? valores[posicao] : ''
  }
  // v0.62.0: todas as datas "assinado eletronicamente … em dd/mm/aaaa" (o pdf.js põe vários espaços entre as palavras).
  const datasDasAssinaturas = texto => [...String(texto || '').matchAll(/assinado\s+eletronicamente[\s\S]{0,300}?\bem\s+(\d{2}\/\d{2}\/\d{4})/gi)].map(achado => achado[1])
  const dataDoAteste = texto => datasDasAssinaturas(texto)[0] || ''

  // Nomes parecidos: palavras principais na mesma ordem, abreviações aceitas ("SERV." = "SERVIÇOS").
  const { PALAVRAS_FRACAS, palavrasDoNome: palavras } = ajudas // v0.58.0: comum/ajudas.js
  function nomesParecidos (a, b) {
    return parecidosPalavraAPalavra(a, b) || comIniciais(a, b) || comIniciais(b, a)
  }
  // v0.43.0 (usuário, 04/12/2026, processo 23236.021489/2026-32): o ateste escreveu "ASSOCIAO" e o Sicaf "ASSOCIACAO".
  // Palavras iguais no começo (uma começa com a outra) ou, com erro de digitação, as 6 primeiras letras iguais.
  function palavraParecida (a, b) {
    if (a.startsWith(b) || b.startsWith(a)) return true
    // v0.43.0 (revisão): só com letras esquecidas na digitação ("COMERCIAL" e "COMERCIO" são empresas diferentes).
    return a.length >= 6 && b.length >= 6 && a.slice(0, 6) === b.slice(0, 6) && umaLetraDeDiferenca(a, b)
  }
  // A palavra mais curta tem de ser a mais longa com até 2 letras esquecidas ("ASSOCIAO" em "ASSOCIACAO"); letra trocada não vale.
  function umaLetraDeDiferenca (a, b) {
    const [curta, longa] = a.length <= b.length ? [a, b] : [b, a]
    if (longa.length - curta.length > 2) return false
    let i = 0
    for (const letra of longa) if (letra === curta[i]) i++
    return i === curta.length
  }
  function parecidosPalavraAPalavra (a, b) {
    let curto = palavras(a)
    let longo = palavras(b)
    if (!curto.length || !longo.length) return false
    if (curto.length > longo.length) [curto, longo] = [longo, curto]
    if (!palavraParecida(longo[0], curto[0])) return false
    let posicao = 0
    let iguais = 0
    for (const palavra of curto) {
      const achou = longo.findIndex((outra, i) => i >= posicao && palavraParecida(outra, palavra))
      if (achou >= 0) { iguais++; posicao = achou + 1 }
    }
    return iguais / curto.length >= 0.6
  }
  // v0.43.0 (usuário, 03/12/2026, processo 23236.023830/2025-11): o Sicaf e a Consulta levam a razão social com
  // iniciais ("A A ROCHA LTDA") e a nota o nome inteiro ("ARNOU ARAUJO ROCHA"). Vale quando cada letra sozinha é a
  // inicial da palavra da vez no outro nome e cada palavra inteira também está nele, na mesma ordem.
  function comIniciais (comLetras, inteiro) {
    const pedacos = normalizar(comLetras).replace(/[^A-Z0-9 ]/g, ' ').split(' ').filter(p => p && (p.length === 1 || !PALAVRAS_FRACAS.has(p)))
    while (pedacos.length && pedacos[pedacos.length - 1] === 'S') pedacos.pop() // "S A" / "S.A." no fim
    const outras = normalizar(inteiro).replace(/[^A-Z0-9 ]/g, ' ').split(' ').filter(p => p.length > 1 && !PALAVRAS_FRACAS.has(p))
    if (!pedacos.some(p => p.length === 1) || !pedacos.some(p => p.length > 1)) return false
    let posicao = 0
    for (const pedaco of pedacos) {
      const achou = outras.findIndex((outra, i) => i >= posicao && (pedaco.length === 1 ? outra[0] === pedaco : outra.startsWith(pedaco) || pedaco.startsWith(outra)))
      if (achou < 0) return false
      posicao = achou + 1
    }
    return true
  }

  // ---------- Nota fiscal × ateste (etapa 3; decisões D8 e D9) ----------
  // v0.64.0 (spec dados-da-nota, D1): o texto da nota não é guardado; o que fica é o resumo dele (comum/leituras.js).
  // As funções abaixo aceitam o texto ou o resumo e dão o mesmo resultado.
  const ehResumo = nota => Boolean(nota && nota.resumo === true)
  const todosOsCnpjs = texto => ehResumo(texto) ? texto.cnpjs : acharCnpjs(texto, { semPontos: true })
  // v0.12.0: a nota é a referência (ateste e Folha são digitados à mão). Emitente: o primeiro CNPJ válido
  // que não é do IFTO (o emitente vem antes; transportadora pode vir depois).
  function cnpjsDaNota (texto) {
    return todosOsCnpjs(texto).filter(cnpj => !ehDoIfto(cnpj))
  }
  // Nota escaneada (imagem): quase nenhuma letra no texto.
  const notaSemTexto = texto => ehResumo(texto) ? texto.semTexto : (String(texto || '').match(/[A-Za-zÀ-ÿ]/g) || []).length < 30

  // Números da nota com e sem pontos/zeros à esquerda: "000.000.063" e "063" contam como 63.
  function numerosDoTexto (texto) {
    if (ehResumo(texto)) return new Set(texto.numeros)
    const numeros = new Set()
    for (const achado of String(texto || '').matchAll(/\d[\d.]*/g)) numeros.add(ajudas.semZeros(achado[0]))
    return numeros
  }
  // Valores "914,60" e "3.589,00" (sem os pontos de milhar).
  const valorLimpo = valor => String(valor || '').replace(/\./g, '').trim()
  function valoresDoTexto (texto) {
    if (ehResumo(texto)) return new Set(texto.valores)
    return new Set([...String(texto || '').matchAll(/(?<![\d.,])(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}(?!\d)/g)].map(achado => valorLimpo(achado[0])))
  }
  // v0.41.1 (usuário, 02/12/2026, nota 965 do 23236.010366/2024-12): valor total da nota, para o aviso mostrar os
  // dois valores lado a lado. O primeiro valor depois do rótulo do total, na ordem; sem rótulo conhecido: ''.
  const ROTULOS_DO_TOTAL = ['TOTAL A PAGAR', 'VALOR TOTAL D[AO] (?:NOTA|NFS-?E|NF|FATURA|DOCUMENTO)', 'VALOR TOTAL NF', 'VALOR L[IÍ]QUIDO(?: D[AO] (?:NOTA|NFS-?E|NF))?', 'VALOR D[OA]S? SERVI[ÇC]OS?', 'TOTAL DA FATURA', 'VALOR TOTAL']
  function valorTotalDoTexto (texto) {
    if (ehResumo(texto)) return texto.valorTotal
    const t = String(texto || '').replace(/\s+/g, ' ')
    for (const rotulo of ROTULOS_DO_TOTAL) {
      const achado = new RegExp(rotulo + '[^0-9]{0,40}?((?:\\d{1,3}(?:\\.\\d{3})+|\\d+),\\d{2})(?!\\d)', 'i').exec(t)
      if (achado && Number(valorLimpo(achado[1]).replace(',', '')) > 0) return achado[1]
    }
    return ''
  }
  // Empenhos "2026NE174", "2026 NE 000174" → "2026NE174".
  // v0.55.6: aceita a forma longa do SIAFI, com a UG (e a gestão) na frente: "1583362026NE000020".
  function empenhosDoTexto (texto) {
    if (ehResumo(texto)) return texto.empenhos
    return [...normalizar(texto).matchAll(/\b(?:\d{6}(?:\d{5})?)?(\d{4})\s*NE\s*0*(\d+)\b/g)].map(achado => `${achado[1]}NE${achado[2]}`)
  }
  // Nome do ateste no texto da nota: as palavras principais (abreviações aceitas).
  function nomeNoTexto (nome, texto) {
    // Do resumo só se sabe o que já foi conferido (quem usa lê a nota de novo quando falta um nome).
    if (ehResumo(texto)) return texto.nomes[nome] !== false
    const procuradas = palavras(nome)
    if (!procuradas.length) return true
    const doTexto = new Set(normalizar(texto).replace(/[^A-Z0-9 ]/g, ' ').split(' ').filter(Boolean))
    // v0.49.0 (spec ateste-nao-confiavel): palavraParecida também aceita letra esquecida na digitação ("ASSOCIAO").
    const achadas = procuradas.filter(palavra => [...doTexto].some(outra => outra === palavra || (palavra.length >= 3 && outra.length >= 3 && palavraParecida(outra, palavra))))
    return achadas.length / procuradas.length >= 0.6
  }

  // Confere uma nota. ateste: item de lerAteste (ou null). Devolve o CNPJ do fornecedor pela nota, as
  // opções para escolher e os avisos: vermelho (precisa de "Continuar mesmo assim") ou amarelo (só aviso).
  // v0.17.3: naoLeu = o PDF da nota não abriu (erro ao baixar ou ler); antes isso aparecia como "imagem".
  // v0.29.3 (T160): avisos curtos; o botão "Ver a nota" já fica na linha da nota.
  // v0.54.0 (spec nota-imagem, etapa 2, D2): nota só em imagem com chave de acesso lida (dígito verificador conferido): o CNPJ do
  // fornecedor e o número vêm da chave e são conferidos com o ateste, sem o aviso de "imagem". Valor e tomador a chave não traz.
  // v0.60.10: com a nota lida no site oficial (portal), o valor dela também é conferido com o do ateste.
  function conferirPelaChave (chave, ateste, portal) {
    const { avisos, vermelho, amarelo } = criarAvisos()
    const doAteste = ateste && ateste.cnpj ? ateste.cnpj : ''
    const daChave = chave.cnpj || ''
    const opcoes = [...new Set([daChave, doAteste].filter(Boolean))]
    let escolher = opcoes.length !== 1
    if (!ateste) {
      amarelo('Não encontrei o ateste desta nota (depois da última Folha de Encaminhamento).')
      return { cnpj: daChave || null, escolher, opcoes, avisos }
    }
    if (daChave && doAteste && daChave !== doAteste) {
      vermelho(`CNPJ diferente: nota ${formatarCnpj(daChave)}, ateste ${formatarCnpj(doAteste)}.`, true, true)
      escolher = true
    }
    if (!doAteste) amarelo('O ateste não tem o CNPJ da empresa.')
    const bate = numero => ajudas.tirarZeros(numero) === chave.numero
    const naoBateu = ateste.notas.filter(numero => !bate(numero) && !(ateste.comAno || []).includes(numero))
    if (naoBateu.length && ateste.notas.length === 1) vermelho(`Número da nota do ateste (${ateste.notas[0]}) não é o da nota (${chave.numero}).`)
    if (ateste.notas.length > 1 && naoBateu.length === ateste.notas.length) vermelho(`Nenhum número de nota do ateste (${ateste.notas.join(', ')}) é o da nota (${chave.numero}).`)
    avisarValorUnico(ateste, vermelho)
    const valor = portal && portal.valor
    if (valor && ateste.valores.length && !ateste.valores.some(doAteste => ajudas.centavos(doAteste) === ajudas.centavos(valor))) vermelho(textoDoValorDiferente(ateste, valor), true, true)
    return { cnpj: daChave || doAteste || null, escolher, opcoes, avisos }
  }

  function avisarValorUnico (ateste, vermelho) {
    if (ateste.notas.length > 1 && ateste.valores.length === 1) vermelho(`O ateste tem ${ateste.notas.length} notas e um valor só. Peça para refazer o ateste com o valor de cada nota.`, false, true)
  }

  // v0.41.1 (usuário, 02/12/2026): o aviso mostra o valor do ateste e o da nota lado a lado, com a diferença.
  function textoDoValorDiferente (ateste, daNota) {
    const diferenca = daNota && ateste.valores.length === 1 ? ` (diferença de R$ ${ajudas.valorDeCentavos(Math.abs(ajudas.centavos(daNota) - ajudas.centavos(ateste.valores[0])))})` : ''
    return `Valor diferente – no ateste: R$ ${ateste.valores.join(', R$ ')}; na nota: ${daNota ? 'R$ ' + daNota : 'não encontrei o valor total'}${diferenca}.`
  }

  // nota: { sei, numero } da nota conferida: com o valor dela no ateste, é só ele que vale (notas trocadas, v0.64.0).
  // v0.64.0 (S9): o valor do ateste contra o bruto; o líquido é amarelo, outro é vermelho.
  function conferirValorBruto (doAteste, lida, { vermelho, amarelo }) {
    const igual = (a, b) => ajudas.centavos(a) === ajudas.centavos(b)
    if (doAteste.some(valor => igual(valor, lida.valor))) return
    const liquido = doAteste.find(valor => (lida.valoresLiquidos || []).some(outro => igual(valor, outro)))
    if (liquido) amarelo(ajudas.textoDoValorLiquido(liquido, lida.valor))
    else vermelho(`Ateste R$ ${doAteste.join(', R$ ')}, nota R$ ${lida.valor}. Confira com quem atestou.`, true, true)
  }

  // lida: { valor, valoresLiquidos } da nota (lerNotaParaIc): com ela, o ateste tem de trazer o valor bruto (S9).
  function conferirNota (texto, ateste, { naoLeu = false, chave = null, portal = null, nota = null, lida = null } = {}) {
    const { avisos, vermelho, amarelo } = criarAvisos()
    const semTexto = notaSemTexto(texto)
    const daNota = semTexto ? [] : cnpjsDaNota(texto)
    const cnpj = daNota[0] || null
    const opcoes = [...new Set([cnpj, ateste && ateste.cnpj].filter(Boolean))]
    if (naoLeu) {
      amarelo('Não consegui ler a nota: confira o CNPJ.')
      return { cnpj: ateste && ateste.cnpj ? ateste.cnpj : null, escolher: true, opcoes, avisos }
    }
    if (semTexto && chave && !naoLeu) return conferirPelaChave(chave, ateste, portal)
    if (semTexto) {
      amarelo('A nota é uma imagem: confira o CNPJ.')
      return { cnpj: ateste && ateste.cnpj ? ateste.cnpj : null, escolher: true, opcoes, avisos }
    }
    // Tomador: Campus Palmas.
    const doIfto = todosOsCnpjs(texto).filter(ehDoIfto)
    if (!doIfto.includes(CNPJ_CAMPUS_PALMAS)) {
      if (doIfto.length) vermelho(`A nota é para outra unidade do IFTO (CNPJ ${formatarCnpj(doIfto[0])}), não para o Campus Palmas.`, false, true)
      else vermelho('A nota não tem o CNPJ do Campus Palmas (10.742.006/0003-50) como tomador.', false, true)
    }
    if (!cnpj) vermelho('Não encontrei o CNPJ do fornecedor na nota.')
    if (!ateste) {
      amarelo('Não encontrei o ateste desta nota (depois da última Folha de Encaminhamento).')
      return { cnpj, escolher: !cnpj, opcoes, avisos }
    }
    let escolher = !cnpj
    if (ateste.cnpj && cnpj && ateste.cnpj !== cnpj) {
      vermelho(`CNPJ diferente: nota ${formatarCnpj(cnpj)}, ateste ${formatarCnpj(ateste.cnpj)}.`, true, true)
      escolher = true
    }
    if (!ateste.cnpj) amarelo('O ateste não tem o CNPJ da empresa.')
    const numeros = numerosDoTexto(texto)
    const faltaNumero = ateste.notas.filter(numero => !numeros.has(numero) && !(ateste.comAno || []).includes(numero))
    if (faltaNumero.length && ateste.notas.length === 1) vermelho(`Número da nota do ateste (${ateste.notas[0]}) não aparece na nota.`)
    if (ateste.notas.length > 1 && faltaNumero.length === ateste.notas.length) vermelho(`Nenhum número de nota do ateste (${ateste.notas.join(', ')}) aparece na nota.`)
    // v0.49.0 (spec ateste-valores, V1): aviso do ateste, não da nota; nunca bloqueia.
    avisarValorUnico(ateste, vermelho)
    const valores = valoresDoTexto(texto)
    const dela = nota ? valorDaNota(ateste, nota) : ''
    const doAteste = dela ? [dela] : ateste.valores
    const bruto = lida && lida.valor
    if (bruto && doAteste.length) conferirValorBruto(doAteste, lida, { vermelho, amarelo })
    else if (doAteste.length && !doAteste.some(valor => valores.has(valorLimpo(valor)))) {
      vermelho(textoDoValorDiferente({ ...ateste, valores: doAteste }, valorTotalDoTexto(texto)), true, true)
    }
    const empenhosDaNota = empenhosDoTexto(texto)
    if (empenhosDaNota.length && ateste.empenhos.length && !ateste.empenhos.some(empenho => empenhosDaNota.includes(empenho))) {
      vermelho(`Empenho diferente: nota ${empenhosDaNota[0]}, ateste ${ateste.empenhos.join(', ')}.`)
    }
    if (ateste.empresa && !nomeNoTexto(ateste.empresa, texto)) amarelo(`Nome da empresa do ateste ("${ateste.empresa}") não aparece igual na nota.`)
    return { cnpj, escolher, opcoes, avisos }
  }

  // v0.40.0 (D43, D44): caixas da janela das notas. Cada uma começa marcada só quando falta o documento em alguma
  // nota (TCU: nenhuma Consulta Consolidada no trecho); com caixas guardadas para o processo, só as guardadas.
  // salvas: { sicaf, simples, tcu, anexo } ou null; sem guardadas, o TCU começa desmarcado.
  function caixasIniciais (notas, { salvas = null, temTcu = false, comIc = false } = {}) {
    const lista = notas || []
    const falta = {
      sicaf: lista.some(nota => !nota.temSicaf),
      simples: lista.some(nota => !nota.temConsulta),
      tcu: !temTcu,
      anexo: comIc ? lista.some(nota => !nota.anexoFeito) : true
    }
    if (!salvas) return { ...falta, tcu: false }
    return { sicaf: Boolean(salvas.sicaf) && falta.sicaf, simples: Boolean(salvas.simples) && falta.simples, tcu: Boolean(salvas.tcu) && falta.tcu, anexo: Boolean(salvas.anexo) && falta.anexo }
  }

  const api = { datasDasAssinaturas, linksDoSei, nomesParecidos, nomeNoTexto, lerAteste, posicaoNoAteste, empenhoDaNota, conferirEmpenho, valorDaNota, cnpjsDaNota, todosOsCnpjs, numerosDoTexto, valoresDoTexto, notaSemTexto, empenhosDoTexto, valorTotalDoTexto, criarAvisos, conferirNota, caixasIniciais, palavras }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { regrasSicafAteste: api })
})(globalThis)
