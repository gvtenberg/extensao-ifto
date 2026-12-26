// v0.44.0 (spec dividir-sicaf-sei, etapa 4): parte de sites/sei/sicaf.js, só movida (mesmo comportamento).
// Busca no SICAF e no Simples Nacional (pedida ao fundo), conferência dos sites, consulta do TCU e escolha dos
// fornecedores a buscar. sicaf.js chama criar() com os nomes que esta parte usa; partes.inclusao é lida só na hora
// da chamada.
globalThis.ExtensaoIFTO.sicafBusca = {
  criar ({ regras, simplesNacional, pdfTexto, janela, criar, partes, BUSCAR, pedirAoFundo, arvoreDoTrecho }) {
    const log = globalThis.ExtensaoIFTO.registro.criar('busca no SICAF (SEI)') // v0.49.0 (spec mensagens-console, etapa 5)
    const certidoes = globalThis.ExtensaoIFTO.sicafCertidoes
    // ---------- Busca no SICAF (v0.13.0) ----------
    // v0.13.0: busca em andamento (fornecedores pedidos e situação do processo) e a janela que espera o SICAF.
    let pedidoAtual = null
    let janelaDaBusca = null
    // Pede ao fundo da extensão: abre a aba do SICAF, pesquisa cada CNPJ e devolve os PDFs (sicafPronto).
    // v0.18.5 (pedido de 18/11/2026: com o SICAF fora do ar a busca travou): a janela mostra o site e o CNPJ da
    // vez, avisa quando o site fica sem responder e tem sempre "Pular" e "Cancelar"; "voltar" reabre a janela
    // anterior (notas ou CNPJ) com o que a pessoa escolheu.
    let vigia = null
    const pararVigia = () => { clearInterval(vigia); vigia = null }

    // v0.36.2 (pedido do usuário, 25/11/2026): antes de abrir as abas, confere se os sites respondem. Devolve a
    // lista dos sites a pular ([] = buscar em todos) ou null (a pessoa cancelou ou fechou a janela).
    async function conferirSites (grupos, aberta, voltar) {
      const NOMES = { sicaf: 'SICAF', simples: 'Simples Nacional' }
      const sites = [grupos.some(grupo => grupo.precisaSicaf) && 'sicaf', grupos.some(grupo => grupo.precisaSimples) && 'simples'].filter(Boolean)
      const cancelar = { texto: voltar ? 'Cancelar e voltar' : 'Cancelar', aoClicar: j => { j.cancelar(); if (voltar) voltar() } }
      aberta.trocarConteudo([criar('p', { textContent: `Conferindo se ${sites.length > 1 ? 'os sites respondem' : 'o site responde'} (até ${regras.LIMITE_DA_RESPOSTA_MS / 1000} segundos)…` })])
      aberta.trocarBotoes([cancelar])
      const respostas = await globalThis.ExtensaoIFTO.ajudas.comPrazo(pedirAoFundo({ tipo: 'sitesRespondem', sites }), regras.LIMITE_DA_RESPOSTA_MS + 5000)
      if (!aberta.corpo.isConnected) return null
      const fora = sites.filter(site => respostas && respostas[site] === false)
      log('sites conferidos:', sites.join(', '), '- fora do ar:', fora.length ? fora.join(', ') : 'nenhum', respostas ? '' : '(sem resposta do fundo)')
      if (!fora.length) return []
      const nomes = fora.map(site => 'o ' + NOMES[site]).join(' e ')
      const varios = fora.length > 1
      return new Promise(resolve => {
        aberta.aoCancelar = () => resolve(null) // v0.42.1: × também responde à pergunta, senão a busca ficava esperando
        aberta.trocarConteudo([
          criar('p', { className: 'aviso amarelo', textContent: `${nomes[0].toUpperCase() + nomes.slice(1)} não ${varios ? 'estão' : 'está'} respondendo agora. ${varios ? 'Os sites podem' : 'O site pode'} estar fora do ar, ou a internet caiu.` }),
          criar('p', { className: 'apoio', textContent: 'Você pode tentar assim mesmo, pular (o que faltar não será buscado) ou cancelar e tentar mais tarde.' })
        ])
        aberta.trocarBotoes([
          { ...cancelar, aoClicar: j => { resolve(null); cancelar.aoClicar(j) } },
          { texto: varios ? 'Pular os dois' : 'Pular o ' + NOMES[fora[0]], aoClicar: () => resolve(fora) },
          { texto: 'Tentar assim mesmo', tipo: 'principal', aoClicar: () => resolve([]) }
        ])
      })
    }

    // v0.40.0 (etapa 3, D15): extra = { matrizDe } na busca da matriz de uma filial sem SICAF.
    // v0.66.7: "pronto" só com o PDF de todas as empresas.
    function textoDoTcu (achados) {
      const prontos = achados.filter(achado => achado.arquivo).length
      if (!prontos) return 'TCU: sem resultado'
      return prontos === achados.length ? 'TCU: pronto' : `TCU: ${prontos} de ${achados.length} empresas`
    }

    async function buscarNoSicaf (grupos, resultado, aberta, quais, voltar, oQue = null, extra = {}) {
      const permissao = await pedirAoFundo({ tipo: 'sicafPermissao' })
      if (!permissao || !permissao.permitido) {
        log.erro('sem a permissão para abrir o SICAF e o Simples Nacional; peço à pessoa')
        aberta.trocarConteudo([
          criar('p', { textContent: 'Para buscar no SICAF e no Simples Nacional, a extensão precisa de permissão para abrir esses sites e salvar os PDFs na pasta Downloads. O navegador pede uma vez só.' }),
          criar('p', { className: 'apoio', textContent: `Clique em "Abrir configurações" e depois em "Permitir acesso ao Compras.gov.br e ao Simples Nacional". Volte a esta aba e clique em "${BUSCAR[quais]}".` })
        ])
        aberta.trocarBotoes([
          { texto: 'Cancelar', aoClicar: j => j.cancelar() },
          { texto: 'Abrir configurações', aoClicar: () => pedirAoFundo({ tipo: 'abrirConfiguracoes' }) },
          { texto: BUSCAR[quais], tipo: 'principal', aoClicar: j => buscarNoSicaf(grupos, resultado, j, quais, voltar, oQue, extra) }
        ])
        return
      }
      const pular = await conferirSites(grupos, aberta, voltar)
      if (!pular || aberta.cancelada) { log('busca parada antes de começar (pessoa cancelou ou fechou)'); return }
      log('busca pedida ao fundo:', quais, '-', grupos.length, 'CNPJ(s)', pular.length ? '- pulando ' + pular.join(', ') : '')
      const tcuJunto = oQue && oQue.tcu ? pedirTcuJunto(grupos, oQue) : null
      pedidoAtual = { grupos, resultado, quais, voltar, oQue, tcuJunto, ...extra }
      janelaDaBusca = aberta
      const sites = { sicaf: 'O SICAF abre', simples: 'O Simples Nacional abre' }[quais] || 'O SICAF e o Simples Nacional abrem'
      const titulo = { sicaf: 'Buscando no SICAF:', simples: 'Consultando no Simples Nacional:' }[quais] || 'Buscando no SICAF e no Simples Nacional:'
      const daVez = criar('p', { className: 'apoio', textContent: 'Abrindo o site…' })
      const alerta = criar('p', { className: 'aviso amarelo', hidden: true })
      const linhaDoTcu = criar('p', { className: 'apoio', role: 'status', hidden: true, textContent: 'TCU: consultando…' })
      if (tcuJunto) {
        tcuJunto.cnpjs.then(cnpjs => { linhaDoTcu.hidden = !cnpjs.length })
        tcuJunto.resposta.then(({ resultados }) => { linhaDoTcu.textContent = textoDoTcu(Object.values(resultados)) })
      }
      aberta.trocarConteudo([
        criar('p', { textContent: titulo }),
        criar('ul', {}, grupos.map(grupo => criar('li', { textContent: regras.formatarCnpj(grupo.cnpj) + (grupo.nome ? ' – ' + grupo.nome : '') }))),
        daVez,
        linhaDoTcu,
        alerta,
        criar('p', { className: 'apoio', textContent: `${sites} numa nova aba. Se pedirem, entre com Gov.br ou resolva a verificação. O resto é automático e, no fim, você volta para cá. Para parar, clique no × no canto da janela.` })
      ])
      // v0.66.5 (R15): a busca que acaba sem resultado para também o TCU.
      const esquecer = () => { pararVigia(); pedidoAtual = null; janelaDaBusca = null; if (tcuJunto) tcuJunto.parar() }
      // v0.42.1 (usuário, 03/12/2026): × ou Esc na janela da busca = cancelar: fecha a aba do site e apaga a tarefa do fundo.
      aberta.aoCancelar = () => { esquecer(); pedirAoFundo({ tipo: 'sicafCancelar' }) }
      const voltarOuFechar = voltar
        ? [{ texto: 'Voltar', tipo: 'principal', aoClicar: j => { j.fechar(); voltar() } }, { texto: 'Fechar', aoClicar: j => j.cancelar() }]
        : [{ texto: 'Fechar', tipo: 'principal', aoClicar: j => j.cancelar() }]
      const pararComAviso = texto => {
        esquecer()
        aberta.aoCancelar = null // a busca já parou: nada mais a cancelar
        aberta.trocarConteudo([criar('p', { className: 'aviso vermelho', textContent: texto })])
        aberta.trocarBotoes(voltarOuFechar)
      }
      aberta.trocarBotoes([
        { texto: voltar ? 'Cancelar e voltar' : 'Cancelar', aoClicar: j => { j.cancelar(); if (voltar) voltar() } },
        { texto: 'Pular este site', aoClicar: j => { alerta.hidden = true; j.botoes[1].disabled = true; pedirAoFundo({ tipo: 'sicafPular' }) } }
      ])
      // Acompanha a busca a cada 3 s (o fundo da extensão grava cada passo com a hora).
      let semBusca = 0
      let faseVista = null
      pararVigia()
      vigia = setInterval(async () => {
        const andamento = await pedirAoFundo({ tipo: 'sicafAndamento' })
        if (!pedidoAtual || janelaDaBusca !== aberta) return
        if (!andamento || !andamento.ativa) {
          // O resultado pode estar a caminho; sem ele depois de uns segundos, a busca parou.
          if (++semBusca >= 4) pararComAviso('A busca parou sem trazer o resultado. Tente novamente.')
          return
        }
        semBusca = 0
        const site = andamento.fase === 'sicaf' ? 'SICAF' : 'Simples Nacional'
        daVez.textContent = andamento.cnpj
          ? `Agora: ${site}, CNPJ ${regras.formatarCnpj(andamento.cnpj)} (${andamento.posicao + 1} de ${andamento.total}).`
          : `Agora: ${site}.`
        const pular = aberta.botoes[1]
        if (pular && faseVista !== andamento.fase) { faseVista = andamento.fase; pular.textContent = 'Pular o ' + site; pular.disabled = false }
        alerta.hidden = !andamento.semResposta
        alerta.textContent = `O ${site} não responde há mais de ${regras.SEM_RESPOSTA_MS / 1000} segundos e pode estar fora do ar. Se você está entrando com o Gov.br, termine a entrada. Se não, clique em "Pular o ${site}" (o que faltar dele não será incluído) ou em "Cancelar".`
      }, 3000)
      for (const endereco of enderecosDosPdfs.splice(0)) URL.revokeObjectURL(endereco)
      const resposta = await pedirAoFundo({
        tipo: 'sicafBuscar',
        cnpjs: grupos.filter(grupo => grupo.precisaSicaf).map(grupo => grupo.cnpj),
        cnpjsSimples: grupos.filter(grupo => grupo.precisaSimples).map(grupo => grupo.cnpj),
        pular
      })
      if (resposta && resposta.ocupado) pararComAviso('Há outra busca no SICAF em andamento. Termine-a e tente novamente.')
      else if (!resposta || resposta.erro) pararComAviso('Não consegui abrir a busca' + (resposta && resposta.erro ? ': ' + resposta.erro : '. Tente novamente.'))
    }

    // PDFs que voltaram do SICAF: confere o CNPJ dentro do PDF e mostra cada fornecedor.
    async function aoChegarDoSicaf (resultados) {
      // v0.55.1: resposta que chega depois do × não abre outra janela.
      if (janelaDaBusca && janelaDaBusca.cancelada) { janelaDaBusca = null; pararVigia(); return }
      const pedido = pedidoAtual
      pedidoAtual = null
      log('resultados da busca recebidos:', resultados.length, 'CNPJ(s)')
      pararVigia()
      if (janelaDaBusca) janelaDaBusca.fechar()
      janelaDaBusca = null
      const fornecedores = []
      for (const item of resultados) {
        const grupo = (pedido && pedido.grupos.find(outro => outro.cnpj === item.cnpj)) || { cnpj: item.cnpj, nome: '', notas: [] }
        const fornecedor = { ...grupo, nomeNoSicaf: item.nome || '', erro: item.erro || null, bytes: null, nomeDoArquivo: item.nomeDoArquivo, avisos: [], pediuSicaf: !item.semSicaf, pediuSimples: Boolean(item.simples), salvo: Boolean(item.salvo), simplesSalvo: Boolean(item.simples && item.simples.salvo) }
        // v0.18.0: consulta do Simples Nacional (PDF da extensão, com texto) vai para a Consulta.
        if (item.simples && item.simples.arquivo) {
          fornecedor.simplesBytes = regras.deBase64(item.simples.arquivo)
          fornecedor.simplesArquivo = item.simples.nomeDoArquivo
          fornecedor.nomeConsulta = simplesNacional.nomeDaConsulta(item.simples.nome || fornecedor.nomeNoSicaf || grupo.nome)
          fornecedor.nomeNoSimples = item.simples.nome || ''
        } else if (item.simples) {
          fornecedor.simplesErro = item.simples.erro || 'A consulta do Simples Nacional não foi feita.'
        }
        if (item.arquivo) {
          fornecedor.bytes = regras.deBase64(item.arquivo)
          try {
            const textoDoPdf = await pdfTexto.textoDoPdf(fornecedor.bytes)
            const lido = regras.lerPdfDoSicaf(textoDoPdf)
            if (lido.cnpj && lido.cnpj !== item.cnpj) log.erro('o PDF do SICAF é de outro CNPJ: pedi', item.cnpj, 'e veio', lido.cnpj)
            if (lido.cnpj && lido.cnpj !== item.cnpj) fornecedor.avisos.push({ nivel: 'vermelho', texto: `O PDF do SICAF é de outro CNPJ (${regras.formatarCnpj(lido.cnpj)}).` })
            // v0.18.2: a razão social do próprio PDF vale mais que a lida na página do SICAF.
            if (lido.razaoSocial) fornecedor.nomeNoSicaf = lido.razaoSocial
            // v0.60.0 (spec certidoes-sicaf): só com o CNPJ do PDF conferido, para nunca avisar a empresa errada.
            if (lido.cnpj === item.cnpj) Object.assign(fornecedor, { cnpjDoPdf: lido.cnpj, nomeDoPdf: lido.razaoSocial, certidoes: certidoes.lerCertidoes(textoDoPdf) })
          } catch (erro) {
            log.erro('não consegui ler o PDF do SICAF do CNPJ', item.cnpj, '-', erro && erro.message)
            fornecedor.avisos.push({ nivel: 'amarelo', texto: 'Não consegui ler o PDF do SICAF para conferir o CNPJ.' })
          }
        }
        // v0.18.6: nome da Consulta sem PDF (Simples pulado ou com erro), para manter a ordem da árvore.
        if (!fornecedor.nomeConsulta) fornecedor.nomeConsulta = simplesNacional.nomeDaConsulta(fornecedor.nomeNoSicaf || grupo.nome)
        fornecedores.push(fornecedor)
      }
      // v0.40.0 (etapa 3, D15): SICAF da matriz de uma filial: entra no lugar do SICAF que faltou, na mesma janela.
      if (pedido && pedido.matrizDe) {
        const { fornecedor: filial, fornecedores: todos, pedido: original } = pedido.matrizDe
        const achado = fornecedores[0]
        filial.matrizBuscada = true
        if (achado && achado.bytes) {
          Object.assign(filial, { bytes: achado.bytes, nomeDoArquivo: achado.nomeDoArquivo, nomeNoSicaf: achado.nomeNoSicaf || filial.nomeNoSicaf, salvo: achado.salvo, erro: null, cnpjDoPdf: achado.cnpjDoPdf, nomeDoPdf: achado.nomeDoPdf, certidoes: achado.certidoes })
          filial.avisos = [...filial.avisos, ...achado.avisos, { nivel: 'amarelo', texto: `SICAF da matriz ${regras.formatarCnpj(achado.cnpj)}: a filial não tem SICAF próprio.` }]
        } else {
          filial.avisos = [...filial.avisos, { nivel: 'vermelho', texto: `Matriz ${regras.formatarCnpj((achado && achado.cnpj) || '')}: ${(achado && achado.erro) || 'o SICAF não respondeu.'}` }]
        }
        partes.inclusao.mostrarResultadoDoSicaf(todos, { ...(original || {}), jaBuscado: true })
        return
      }
      // v0.38.0: com as caixas, a empresa que não precisou de SICAF nem Simples ainda pode ganhar TCU e Anexo.
      for (const grupo of (pedido && pedido.oQue && pedido.grupos) || []) {
        if (!fornecedores.some(outro => outro.cnpj === grupo.cnpj)) fornecedores.push({ ...grupo, nomeNoSicaf: '', avisos: [], pediuSicaf: false, pediuSimples: false })
      }
      partes.inclusao.mostrarResultadoDoSicaf(fornecedores, pedido)
    }

    const enderecosDosPdfs = [] // v0.55.1: soltos quando começa outra busca
    function linkDoPdf (bytes) {
      const link = criar('a', { textContent: 'Ver o PDF', target: '_blank', rel: 'noopener' })
      link.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
      enderecosDosPdfs.push(link.href)
      return link
    }

    // v0.66.5 (spec consultas-em-paralelo, R12, R15): um pedido de TCU ao fundo, que pode ser parado. cnpjs: lista ou promessa
    // dela. resposta nunca falha: { resultados, semPermissao }.
    function pedirTcu (cnpjs) {
      const id = `sei-${Date.now()}-${Math.random()}` // o fundo sabe qual consulta cancelar ou pular
      const consulta = { cnpjs: Promise.resolve(cnpjs), acabou: false, parada: false }
      consulta.parar = (pular = false) => {
        if (consulta.acabou || consulta.parada) return
        consulta.parada = true
        pedirAoFundo(pular ? { tipo: 'tcuPular', id } : { tipo: 'tcuCancelar', id })
      }
      consulta.resposta = consulta.cnpjs.then(async lista => {
        const veio = lista.length && !consulta.parada ? await pedirAoFundo({ tipo: 'tcuBuscar', id, cnpjs: lista }) : null
        consulta.acabou = true
        return { semPermissao: Boolean(veio && veio.semPermissao), resultados: { ...(veio && veio.resultados) } }
      })
      return consulta
    }
    // R13: junto com o SICAF e o Simples, só das empresas sem TCU no trecho do processo, pelos nomes que já se conhece.
    function pedirTcuJunto (grupos, oQue) {
      const semTcu = async () => {
        try {
          const lida = oQue.forcarTcu ? null : await arvoreDoTrecho()
          return grupos.filter(grupo => !lida || !regras.tcuNoTrecho(lida.documentos, regras.nomesDoFornecedor(grupo))).map(grupo => grupo.cnpj)
        } catch (erro) { log.erro('TCU junto com o SICAF: não li a árvore; consulto no fim:', erro && erro.message); return [] }
      }
      return pedirTcu(semTcu())
    }

    // v0.40.0 (etapa 2b, D43): Consulta Consolidada do TCU de cada fornecedor, pedida ao fundo da extensão (que
    // consulta o site do TCU sem abrir aba). Cadastro fora do ar: o PDF entra assim mesmo, com aviso amarelo.
    // v0.66.5 (R14): junto = a consulta que correu com o SICAF; a empresa que está nela não é pedida outra vez.
    async function consultarTcu (fornecedores, junto = null) {
      if (!fornecedores.length) { if (junto) junto.parar(); return }
      const jaPedidos = junto ? await junto.cnpjs : []
      const faltam = fornecedores.map(fornecedor => fornecedor.cnpj).filter(cnpj => !jaPedidos.includes(cnpj))
      log('consultando o TCU:', fornecedores.length, 'CNPJ(s);', faltam.length, 'fora da consulta que correu com o SICAF')
      let pulou = false // v0.66.2: "Pular o TCU": segue com o que já veio
      let atual = junto
      // v0.42.1 (usuário, 03/12/2026): × cancela a consulta (o fundo aborta os pedidos ao site) e o fluxo todo (devolve 'cancelado').
      const aberta = junto && junto.acabou && !faltam.length ? null : janela.abrir({ titulo: 'Consultando o TCU', aoCancelar: () => atual.parar(), conteudo: [criar('p', { textContent: `Consultando a Consulta Consolidada do TCU de ${fornecedores.length === 1 ? '1 empresa' : fornecedores.length + ' empresas'} (de 3 a 10 segundos cada)…` }), criar('p', { className: 'apoio', textContent: 'Para parar, clique no × no canto da janela.' })], botoes: [{ texto: 'Pular o TCU', aoClicar: j => { pulou = true; j.botoes[0].disabled = true; atual.parar(true) } }] })
      const resposta = junto ? await junto.resposta : { resultados: {} }
      if (faltam.length && !pulou && !aberta.cancelada) {
        atual = pedirTcu(faltam)
        const outra = await atual.resposta
        resposta.semPermissao = outra.semPermissao
        Object.assign(resposta.resultados, outra.resultados)
      }
      if (aberta && aberta.cancelada) return 'cancelado'
      if (aberta) aberta.fechar()
      for (const fornecedor of fornecedores) {
        fornecedor.pediuTcu = true
        fornecedor.tcuErro = ''
        const achado = resposta.resultados[fornecedor.cnpj]
        if (achado && achado.arquivo) {
          Object.assign(fornecedor, { temTcu: true, jaTemTcu: false, tcuBytes: regras.deBase64(achado.arquivo), tcuArquivo: achado.nomeDoArquivo, nomeNoTcu: achado.razaoSocial || '', tcuAvisos: achado.avisos || [] })
        } else {
          if (achado && achado.detalhe) log.erro('TCU: resposta do site:', achado.detalhe)
          fornecedor.tcuErro = resposta.semPermissao
            ? 'A extensão não tem permissão para o site do TCU. Nas configurações, em "SICAF e Simples Nacional", clique em "Permitir acesso ao Compras.gov.br, ao Simples Nacional e ao TCU".'
            : (achado && achado.erro) || (pulou ? 'Você pulou esta consulta.' : 'O site do TCU não respondeu.')
        }
      }
    }

    // v0.13.0: fornecedores conferidos vão para o SICAF (os que já têm Sicaf neste trecho ficam de fora).
    // v0.18.0: e para o Simples Nacional (os que já têm a Consulta com o PDF ficam de fora).
    // v0.38.0: oQue = caixas marcadas na janela das notas ({ sicaf, simples, tcu, anexo }).
    function buscarFornecedores (grupos, resultado, aberta, voltar, oQue) {
      const marcados = grupos.map(grupo => ({
        ...grupo,
        precisaSicaf: oQue.sicaf && (oQue.forcarSicaf || !resultado.cnpjsComSicaf.has(grupo.cnpj)),
        precisaSimples: oQue.simples && (oQue.forcarSimples || !resultado.raizesComConsulta.has(regras.raizDoCnpj(grupo.cnpj)))
      }))
      const faltam = marcados.filter(grupo => grupo.precisaSicaf || grupo.precisaSimples)
      const quais = oQue.sicaf && oQue.simples ? 'tudo' : oQue.sicaf ? 'sicaf' : 'simples'
      if (faltam.length) { buscarNoSicaf(marcados, resultado, aberta, quais, voltar, oQue); return }
      // Nada a buscar nos sites: segue direto para a lista do que incluir (TCU e Instrumento de Cobrança).
      if (oQue.tcu || oQue.anexo) {
        aberta.fechar()
        partes.inclusao.mostrarResultadoDoSicaf(marcados.map(grupo => ({ ...grupo, nomeNoSicaf: '', avisos: [], pediuSicaf: false, pediuSimples: false })), { grupos: marcados, resultado, quais: 'tudo', voltar, oQue })
        return
      }
      aberta.trocarConteudo([criar('p', { textContent: 'Todos esses fornecedores já têm Sicaf e Consulta do Simples Nacional neste trecho do processo.' })])
      aberta.trocarBotoes([{ texto: 'Voltar', aoClicar: j => { j.fechar(); voltar() } }, { texto: 'Fechar', tipo: 'principal', aoClicar: j => j.fechar() }])
    }

    return { buscarNoSicaf, aoChegarDoSicaf, linkDoPdf, consultarTcu, buscarFornecedores }
  }
}
