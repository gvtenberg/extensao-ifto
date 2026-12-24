// v0.49.0 (spec ateste-nao-confiavel, etapas 2 e 3): acha na árvore do processo a nota de empenho (PDF do SIAFI) da
// nota fiscal e a lê; a regra de comparar está em comum/nota-empenho.js. Só leitura: nada é escrito no SEI.
// D3: só pelo nome do documento na árvore ("2026NE18", "2026NE000018", "2026 NE 18"). D4: não achou = aviso amarelo e
// campo opcional "Número SEI da nota de empenho". sicaf.js chama criar() com a leitura que já usa.
// v0.55.2: empenho que a pessoa escolheu ou digitou, por nota fiscal (id do documento), até recarregar a página;
// a janela do CNPJ e a da Folha de Encaminhamento usam o mesmo.
const empenhosEscolhidos = new Map()
// v0.55.6: empenho de outro processo que a pessoa mandou usar mesmo assim (só o número SEI, sem conferir), por nota.
const empenhosDeFora = new Map()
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
      const resposta = { numeros, achados: [], escolhido: null, aviso: NAO_ACHEI, chave: nota.id, nota: nota.numeroIc || nota.numero || '' }
      const lembrado = empenhosEscolhidos.get(nota.id)
      if (lembrado) { log('nota', nota.numeroIc || nota.numero || '?', '- uso o empenho que a pessoa escolheu antes:', lembrado.numero); return { ...resposta, escolhido: lembrado, daPessoa: true, aviso: '' } }
      const deFora = empenhosDeFora.get(nota.id)
      if (deFora) return { ...resposta, aviso: '', foraDoProcesso: deFora }
      log('nota', nota.numeroIc || nota.numero || '?', '- empenhos a procurar:', numeros.join(', ') || 'nenhum (a nota e o ateste não citam)')
      const lida = await arvoreDoTrecho()
      // v0.55.2: sem número na nota e no ateste, vale o que o nome dos documentos "Empenho …" do processo diz.
      // v0.55.2: olha também as pastas de antes (o empenho de um contrato pode estar numa pasta fechada).
      let documentos = lida ? lida.documentos : []
      if (!numeros.length && lida) {
        const completa = await comPastasAnteriores(lida)
        documentos = completa.documentos
        const doProcesso = notaEmpenho.empenhosDaArvore(documentos)
        if (doProcesso.length) { numeros.push(...doProcesso); log('nota', nota.numeroIc || nota.numero || '?', '- empenhos pelo nome dos documentos da árvore:', doProcesso.join(', ')) }
      }
      if (!numeros.length) return resposta
      if (!lida) { log('sem a árvore do processo: não procurei'); return resposta }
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
      // v0.60.19 (2026NE166 na pasta 6 de 11): o ateste traz o link do empenho: segue pelas pastas mais antigas até ele.
      const doAteste = numero => ((nota.ateste || {}).empenhosSei || {})[numero]
      for (const numero of numeros.filter(numero => doAteste(numero) && doAteste(numero).id && !empenhos.some(achado => achado.numero === numero))) {
        try {
          documentos = (await globalThis.ExtensaoIFTO.menuDocumento.arvoreAteDocumento({ ...lida, documentos }, doAteste(numero).id)).documentos
          const achado = await lerDoNumero(numero, documentos)
          if (achado) empenhos.push(achado)
        } catch (erro) { log.erro('não abri as pastas para achar', numero, '-', erro && erro.message) }
      }
      const citado = numeros.map(doAteste).find(Boolean)
      if (!empenhos.length && citado) { log('sem o PDF do empenho: uso o número SEI do ateste,', citado.numero); return { ...resposta, aviso: '', foraDoProcesso: { ...citado, doAteste: true } } }
      if (!empenhos.length) { log('nenhum PDF de empenho achado na árvore para', numeros.join(', ')); return resposta }
      empenhos = notaEmpenho.ordenarPorConferencia(empenhos, { texto, ateste: nota.ateste })
      if (empenhos.length > 1) log('a nota e o ateste citam empenhos diferentes', empenhos.map(item => `${item.empenho.numero}: CNPJ ${item.cnpjCerto ? 'confere' : 'não confere'}, valor ${item.valorCerto ? 'cabe' : 'não cabe ou não li'}`).join(' | '))
      return { ...resposta, achados: empenhos, escolhido: empenhos[0].empenho, aviso: '' }
    }

    // D4: o número SEI (ou o link) digitado. Devolve { empenho } ou { aviso }; fora do processo: também { fora }.
    async function doNumeroSei (digitado) {
      const ref = notaEmpenho.refDoSeiDigitado(digitado)
      const texto = ref.numero
      const lida = await arvoreDoTrecho()
      let doc = lida ? notaEmpenho.documentoPeloNumeroSei(lida.documentos, texto) : null
      if (lida && !doc) doc = notaEmpenho.documentoPeloNumeroSei((await comPastasAnteriores(lida)).documentos, texto)
      if (lida && !doc && ref.id) doc = (await globalThis.ExtensaoIFTO.menuDocumento.arvoreAteDocumento(lida, ref.id)).documentos.find(outro => outro.id === ref.id)
      if (!doc) { log('o número SEI digitado não está no processo', texto); return { aviso: 'Não encontrei este documento no processo.', fora: texto.length >= 6 ? ref : null } }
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
      const mudou = empenho => { if (dados.chave) { empenhosEscolhidos.set(dados.chave, empenho); empenhosDeFora.delete(dados.chave) } dados.escolhido = empenho; dados.daPessoa = true; dados.foraDoProcesso = null; dados.aviso = ''; desenhar(); aoMudar(empenho) }
      const usarDeFora = ref => {
        log('a pessoa usou um empenho de fora do processo, sem conferência:', ref.numero, ref.id ? '(com link)' : '(só o número)')
        if (dados.chave) { empenhosDeFora.set(dados.chave, ref); empenhosEscolhidos.delete(dados.chave) }
        dados.escolhido = null; dados.foraDoProcesso = ref; dados.aviso = ''; desenhar(); aoMudar(null)
      }
      function desenhar () { raiz.replaceChildren(...partesDoBloco(dados, mudou, usarDeFora, compacto)) }
      desenhar()
      return raiz
    }
    function partesDoBloco (dados, aoMudar, usarDeFora, compacto) {
      const partes = []
      const daNf = dados.nota ? ` da NF ${dados.nota}` : ''
      if (dados.achados && dados.achados.length > 1) {
        const [melhor] = dados.achados
        const confere = [melhor.cnpjCerto ? 'o CNPJ' : '', melhor.valorCerto ? 'o valor' : ''].filter(Boolean).join(' e ')
        const marcados = (dados.escolhido && dados.escolhido.partes) || [dados.escolhido]
        partes.push(criar('p', { className: 'aviso amarelo', textContent: `Empenhos achados: ${dados.achados.map(item => item.empenho.numero).join(', ')}.${confere ? ` O ${melhor.empenho.numero} confere com ${confere}.` : ''} Marque os que valem para a NF${dados.nota ? ' ' + dados.nota : ''}:` }))
        const caixas = dados.achados.map(item => {
          const marca = criar('input', { type: 'checkbox', checked: marcados.includes(item.empenho) })
          marca.addEventListener('change', () => {
            const lista = dados.achados.filter((_, i) => caixas[i].checked).map(outro => outro.empenho)
            if (!lista.length) { marca.checked = true; return } // sempre fica um marcado
            log('a pessoa marcou os empenhos', lista.map(empenho => empenho.numero).join(', '))
            aoMudar(notaEmpenho.juntarEmpenhos(lista))
          })
          partes.push(criar('label', { className: 'escolha' }, [marca, ` ${item.empenho.numero} – R$ ${item.empenho.valor}`]))
          return marca
        })
      }
      const fora = dados.foraDoProcesso
      if (fora) partes.push(criar('p', { className: 'aviso amarelo', textContent: `Empenho ${fora.numero}${daNf}: ${fora.doAteste ? 'nº SEI do ateste' : 'de outro processo'}, não conferido.` }))
      if (dados.aviso || fora) {
        const campo = criar('input', { type: 'text', placeholder: 'Ex.: 3384844' })
        const resposta = criar('p', { className: 'aviso amarelo', textContent: dados.aviso })
        const mesmoAssim = criar('button', { type: 'button', className: 'pequeno', textContent: 'Usar mesmo assim', hidden: true })
        let refDeFora = null
        mesmoAssim.addEventListener('click', () => usarDeFora(refDeFora))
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
          else {
            refDeFora = achado.fora || null
            mesmoAssim.hidden = !refDeFora
            resposta.textContent = achado.aviso; resposta.hidden = false
          }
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
          resposta.hidden = !dados.aviso
          partes.push(criar('div', { className: 'linha empenho' }, [resposta, informar, campo, usar]))
        } else {
          // v0.55.6 (usuário, 16/12/2026): o campo diz de qual nota é o empenho; o aviso só aparece se o número não servir.
          resposta.hidden = !dados.aviso || dados.aviso === NAO_ACHEI
          partes.push(criar('div', { className: 'linha' }, [criar('label', {}, [`Nº SEI do Empenho${daNf} `, campo]), usar]), resposta)
        }
        partes.push(mesmoAssim)
      }
      return partes
    }

    // v0.60.0 (spec certidoes-sicaf): o PDF do empenho anexado a um e-mail (bytes); null = não é nota de empenho.
    const lerDoArquivo = async bytes => notaEmpenho.lerNotaEmpenho((await globalThis.ExtensaoIFTO.pdfTexto.lerPdf(bytes)).texto)

    return { procurar, doNumeroSei, bloco, lerDocumento, lerDoArquivo }
  }
}
