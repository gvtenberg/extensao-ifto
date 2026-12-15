// v0.49.0 (spec ateste-nao-confiavel, etapas 2 e 3): acha na árvore do processo a nota de empenho (PDF do SIAFI) da
// nota fiscal e a lê; a regra de comparar está em comum/nota-empenho.js. Só leitura: nada é escrito no SEI.
// D3: só pelo nome do documento na árvore ("2026NE18", "2026NE000018", "2026 NE 18"). D4: não achou = aviso amarelo e
// campo opcional "Número SEI da nota de empenho". sicaf.js chama criar() com a leitura que já usa.
globalThis.ExtensaoIFTO.notaEmpenhoArvore = {
  criar ({ notaEmpenho, textoDoDocumento, arvoreDoTrecho, comPastasAnteriores, criar }) {
    const log = globalThis.ExtensaoIFTO.registro.criar('nota de empenho')
    const NAO_ACHEI = 'Não encontrei a nota de empenho no processo.'

    // Lê um documento da árvore como nota de empenho; null = não abriu, sem texto ou não é nota de empenho.
    async function lerDocumento (doc) {
      try {
        const lido = notaEmpenho.lerNotaEmpenho(await textoDoDocumento(doc))
        if (lido) lido.doc = doc // a janela da Folha de Encaminhamento liga o empenho ao documento (número SEI)
        log(lido ? 'lida' : 'o documento não é nota de empenho (ou o PDF não tem texto)', doc.rotulo, lido ? { numero: lido.numero, versao: lido.versao, dataHora: lido.dataHora, valor: lido.valor, natureza: lido.natureza, tipo: lido.tipo, valorConfere: lido.valorConfere } : '')
        return lido
      } catch (erro) { log.erro('não consegui ler o PDF', doc.rotulo, erro); return null }
    }

    // Todas as versões do empenho na árvore: a mais recente conta (D5). Pasta fechada de antes: abre só se não achou.
    async function lerDoNumero (numero, documentos) {
      const docs = notaEmpenho.documentosDoEmpenho(documentos, numero)
      const lidas = []
      log('documentos da árvore com', numero, 'no nome:', docs.map(doc => doc.rotulo).join(' | ') || 'nenhum', `(de ${documentos.length} lidos)`)
      for (const doc of docs) {
        const lido = await lerDocumento(doc)
        if (lido && lido.numero === numero) lidas.push(lido)
        else if (lido) log('o PDF tem outro número que o do nome', doc.rotulo, { nome: numero, pdf: lido.numero })
      }
      const escolhida = notaEmpenho.maisRecente(lidas)
      if (lidas.length > 1) log('várias versões', numero, lidas.map(lida => `v${lida.versao} ${lida.dataHora}`).join(' | '), '- vale a mais recente: v' + escolhida.versao)
      if (escolhida && escolhida.valorConfere === false) log('o "Valor" do cabeçalho não bate com o total da lista de itens', numero, { valor: escolhida.valor })
      return escolhida
    }

    // Procura o empenho da nota fiscal (texto) e do ateste. Devolve { numeros, achados: [{ empenho, pontos, … }], escolhido, aviso }.
    // aviso = texto amarelo (D4) quando não achou nenhum. A pessoa escolhe entre dois (D3b): escolhido = o que mais confere.
    async function procurar (nota, texto) {
      const numeros = notaEmpenho.numerosParaProcurar(texto, nota.ateste, nota)
      const resposta = { numeros, achados: [], escolhido: null, aviso: NAO_ACHEI }
      log('nota', nota.numeroIc || nota.numero || '?', '- empenhos a procurar:', numeros.join(', ') || 'nenhum (a nota e o ateste não citam)')
      if (!numeros.length) return resposta
      const lida = await arvoreDoTrecho()
      if (!lida) { log('sem a árvore do processo: não procurei'); return resposta }
      let documentos = lida.documentos
      let empenhos = []
      for (let tentativa = 0; tentativa < 2 && !empenhos.length; tentativa++) {
        if (tentativa === 1) {
          const completa = await comPastasAnteriores(lida)
          if (completa.documentos.length === documentos.length) break
          log('não achei na pasta aberta: procurando nas pastas de antes')
          documentos = completa.documentos
        }
        for (const numero of numeros) {
          const achado = await lerDoNumero(numero, documentos)
          if (achado) empenhos.push(achado)
        }
      }
      if (!empenhos.length) { log('nenhum PDF de empenho achado na árvore para', numeros.join(', ')); return resposta }
      empenhos = notaEmpenho.ordenarPorConferencia(empenhos, { texto, ateste: nota.ateste })
      if (empenhos.length > 1) log('a nota e o ateste citam empenhos diferentes', empenhos.map(item => `${item.empenho.numero}: CNPJ ${item.cnpjCerto ? 'confere' : 'não confere'}, valor ${item.valorCerto ? 'cabe' : 'não cabe ou não li'}`).join(' | '))
      return { ...resposta, achados: empenhos, escolhido: empenhos[0].empenho, aviso: '' }
    }

    // D4: o número SEI digitado. Devolve { empenho } ou { aviso }.
    async function doNumeroSei (texto) {
      const lida = await arvoreDoTrecho()
      let doc = lida ? notaEmpenho.documentoPeloNumeroSei(lida.documentos, texto) : null
      if (lida && !doc) doc = notaEmpenho.documentoPeloNumeroSei((await comPastasAnteriores(lida)).documentos, texto)
      if (!doc) { log('o número SEI digitado não está no processo', texto); return { aviso: 'Não encontrei este documento no processo.' } }
      const empenho = await lerDocumento(doc)
      if (!empenho) return { aviso: 'Este documento não é uma nota de empenho.' }
      log('nota de empenho escolhida pelo número SEI', doc.rotulo, empenho.numero)
      return { empenho }
    }

    // Bloco da janela: aviso amarelo + campo do número SEI (não achou) ou a escolha entre dois empenhos (D3b).
    // dados: resultado de procurar (ou de doNumeroSei); aoMudar(empenho): a janela confere de novo com o empenho novo.
    // Ao mudar, guarda o empenho em dados (escolhido), apaga o aviso e se desenha de novo.
    // compacto: o aviso e o campo numa linha só (cartões da janela das notas, onde cabem umas 10 notas).
    function bloco (dados, aoMudar, { compacto = false } = {}) {
      const raiz = criar('div', {})
      const mudou = empenho => { dados.escolhido = empenho; dados.aviso = ''; desenhar(); aoMudar(empenho) }
      function desenhar () { raiz.replaceChildren(...partesDoBloco(dados, mudou, compacto)) }
      desenhar()
      return raiz
    }
    let grupos = 0 // v0.55.1: cada bloco com as suas opções (dois blocos com os mesmos empenhos não se misturam)
    function partesDoBloco (dados, aoMudar, compacto) {
      const partes = []
      const grupoDeOpcoes = 'empenho-' + (++grupos)
      if (dados.achados && dados.achados.length > 1) {
        const [melhor] = dados.achados
        const confere = [melhor.cnpjCerto ? 'o CNPJ' : '', melhor.valorCerto ? 'o valor' : ''].filter(Boolean).join(' e ')
        partes.push(criar('p', { className: 'aviso amarelo', textContent: `A nota e o ateste citam empenhos diferentes (${dados.achados.map(item => item.empenho.numero).join(' e ')}).${confere ? ` O ${melhor.empenho.numero} confere com ${confere}.` : ''} Escolha:` }))
        for (const item of dados.achados) {
          const marca = criar('input', { type: 'radio', name: grupoDeOpcoes, checked: item.empenho === dados.escolhido })
          marca.addEventListener('change', () => { if (marca.checked) { log('a pessoa escolheu o empenho', item.empenho.numero); aoMudar(item.empenho) } })
          partes.push(criar('label', { className: 'escolha' }, [marca, ` ${item.empenho.numero} – R$ ${item.empenho.valor}`]))
        }
      }
      if (dados.aviso) {
        const campo = criar('input', { type: 'text', placeholder: 'Ex.: 3384844' })
        const resposta = criar('p', { className: 'aviso amarelo', textContent: dados.aviso })
        const usar = criar('button', { type: 'button', className: 'pequeno', textContent: 'Usar' })
        const clicou = async () => {
          if (!campo.value.trim()) return
          usar.disabled = true
          let achado
          try {
            achado = await doNumeroSei(campo.value)
          } catch (erro) {
            log('não consegui ler o documento digitado -', erro && erro.message)
            achado = { aviso: 'Não consegui ler o documento. Tente de novo.' }
          } finally {
            usar.disabled = false
          }
          if (achado.empenho) aoMudar(achado.empenho)
          else { resposta.textContent = achado.aviso; resposta.hidden = false }
        }
        usar.addEventListener('click', clicou)
        campo.addEventListener('keydown', evento => { if (evento.key === 'Enter') { evento.preventDefault(); clicou() } })
        if (compacto) {
          campo.placeholder = 'Nº SEI da nota de empenho'
          campo.title = 'Número SEI da nota de empenho (se souber)'
          // O campo só aparece no clique em "Informar nº SEI" (a linha fica baixa e cabem muitas notas).
          campo.hidden = true
          usar.hidden = true
          const informar = criar('button', { type: 'button', className: 'pequeno', textContent: 'Informar nº SEI' })
          informar.addEventListener('click', () => { campo.hidden = false; usar.hidden = false; informar.hidden = true; campo.focus() })
          partes.push(criar('div', { className: 'linha empenho' }, [resposta, informar, campo, usar]))
        } else partes.push(resposta, criar('div', { className: 'linha' }, [criar('label', {}, ['Número SEI da nota de empenho (se souber) ', campo]), usar]))
      }
      return partes
    }

    return { procurar, doNumeroSei, bloco }
  }
}
