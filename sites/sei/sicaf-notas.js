// v0.44.0 (spec dividir-sicaf-sei, etapa 1): parte de sites/sei/sicaf.js, só movida (mesmo comportamento).
// Notas sem SICAF: clique no botão, leitura e conferência das notas com o ateste, janela das notas e preparo
// do cadastro do Instrumento de Cobrança (pacoteDoCadastro, avisarAbertura).
// sicaf.js chama criar() com os nomes que esta parte usa; opcoes muda, por isso vem como função.
globalThis.ExtensaoIFTO.sicafNotas = {
  criar ({ ExtensaoIFTO, regras, configuracoes, seiPedidos, pdfTexto, janela, regrasIc, quadroArvore, navegador, criar, BUSCAR, partes: irmas, notaEmpenho, opcoes, comIc, escreverNoBotao, funcaoLigada, leituraDaNota, leituraComNomes, textoDaNota, textoDoDocumento, cnpjsDoDocumento, comPastasAnteriores, arvoreDoTrecho, analisar, atualizarDepois, buscarFornecedores }) {
    // ---------- Clique: ler as notas e conferir com o ateste (v0.12.0, decisões D8 e D9) ----------
    let ocupado = false
    const log = ExtensaoIFTO.registro.criar('valores do ateste/nota')
    async function clicou () {
      if (ocupado) return
      ocupado = true
      try {
        const resultado = await analisar()
        const pendentes = resultado ? resultado.situacao.pendentes : []
        if (!pendentes.length) { window.alert(`Este processo não tem notas sem SICAF ou Simples${comIc() ? ' (ou sem Instrumento de Cobrança)' : ''} depois da última Folha de Encaminhamento.`); return }
        const conferidas = []
        // v0.49.0 (spec ateste-valores, V1): "duas notas e um valor só" é do ateste: aparece uma vez, na primeira nota dele.
        const atestesAvisados = new Set()
        for (let posicao = 0; posicao < pendentes.length; posicao++) {
          escreverNoBotao(`Lendo notas (${posicao + 1}/${pendentes.length})…`)
          const conferida = await conferir(pendentes[posicao])
          if (conferida.ateste && conferida.avisos.some(aviso => aviso.texto.includes('um valor só'))) {
            if (atestesAvisados.has(conferida.ateste)) { conferida.avisos = conferida.avisos.filter(aviso => !aviso.texto.includes('um valor só')); conferida.semAvisoValorSo = true }
            atestesAvisados.add(conferida.ateste)
          }
          conferidas.push(conferida)
        }
        await conferirJuntas(conferidas, resultado.lida)
        janelaDasNotas(conferidas, resultado)
      } catch (erro) {
        // v0.54.0: a pessoa fechou a aba do Portal da NF-e: o fluxo para sem mensagem de erro (regra: fechar para o fluxo).
        if (erro && erro.cancelado) log('conferência no Portal da NF-e cancelada pela pessoa; as notas não são mostradas.')
        else window.alert('Não consegui ler as notas do processo: ' + erro.message)
      } finally {
        ocupado = false
        atualizarDepois()
      }
    }

    // v0.64.0 (spec dados-da-nota, etapa 10): empenho, ateste, SUAP e as notas entre si. Com "Conferir a nota com o
    // ateste" desligada, nada muda nestas janelas. Uma falha aqui não esconde os avisos de hoje.
    // Devolve false quando falhou.
    async function conferirJuntas (notas, lida) {
      if (!lida || !funcaoLigada('conferirNotaAteste')) return true
      try {
        const documentos = ((await arvoreDoTrecho()) || lida).documentos
        const porNota = await ExtensaoIFTO.conferenciasDaNota.conferir(notas, documentos)
        for (const nota of notas) {
          nota.avisosJuntos = porNota[nota.id]
          nota.avisos = ExtensaoIFTO.conferenciaNota.umPorProblema(nota.avisos || [], nota.avisosJuntos, { blocoDoEmpenho: Boolean(nota.empenhoDados && nota.empenhoDados.aviso) })
          if (nota.avisosJuntos.length) log('nota', nota.numeroIc || nota.numero || '?', '-', nota.avisosJuntos.map(aviso => aviso.texto).join(' | '))
        }
        return true
      } catch (erro) {
        log.erro('não fiz as conferências de empenho, ateste e SUAP -', erro && erro.message)
        return false
      }
    }

    // v0.54.0 (spec nota-imagem, etapa 3): conferência da NF-e no Portal da NF-e (só NF-e com chave de acesso válida, D9).
    // Devolve { resultado, avisos } ou null (opção desligada ou sem chave). A pessoa fechar a aba do site para todo o fluxo.
    // v0.64.0 (D6): antes do Instrumento de Cobrança (antesDoIc), o site é consultado mesmo com a opção desligada.
    async function conferirNoSite (nota, leitura, { antesDoIc = false, novo = false } = {}) {
      if (!(antesDoIc || funcaoLigada('conferirNotaSite')) || !leitura) return null
      const dados = regrasIc.lerNotaParaIc(leitura.texto, leitura.itens, leitura.chaveDaImagem)
      // v0.54.4 (etapa 7, usuário 07/12/2026): toda NFS-e Nacional (com chave de 50 números), de texto ou imagem, é conferida no site da NFS-e.
      const nfse = dados.modelo === 'nfse'
      const chave = dados.modelo === 'nfe' ? dados.chave : (nfse ? dados.chaveNfse : '')
      if (!chave || !ExtensaoIFTO.chaveNota.chaveValida(chave)) return null
      const site = nfse ? 'site da NFS-e' : 'Portal da NF-e'
      escreverNoBotao(`Conferindo a nota no ${site}…`)
      const resultado = await ExtensaoIFTO.notaImagem.conferirNotaNoPortal(nota, chave, { novo })
      if (resultado.cancelado) throw Object.assign(new Error('Conferência no Portal da NF-e cancelada pela pessoa.'), { cancelado: true })
      const sei = { numero: dados.numero, serie: dados.serie, emissao: dados.emissao, valor: dados.daChave ? '' : dados.valor, cnpjs: leitura.texto ? regras.todosOsCnpjs(leitura.texto) : [] }
      const falhou = Boolean(resultado.falhou || resultado.semPermissao || (resultado.portal && resultado.portal.origem === 'meudanfe'))
      return { resultado, falhou, avisos: ExtensaoIFTO.portalNfe.avisosDoPortal(resultado, sei, site, antesDoIc) }
    }

    // Texto do PDF da nota (vazio se for imagem) conferido com o ateste.
    // v0.17.3: nota que não abriu tem aviso próprio (antes aparecia como "imagem"); o motivo vai para o console.
    async function conferir (nota, noFluxo = {}) {
      let texto = ''
      let naoLeu = false
      let chaveDaImagem = null
      let leitura = null
      try {
        // v0.54.0 (spec nota-imagem, etapa 2): nota só em imagem traz a chave lida do código de barras ou QR.
        leitura = await leituraDaNota(nota)
        texto = leitura.texto
        chaveDaImagem = leitura.chaveDaImagem || null
      } catch (erro) {
        naoLeu = true
        console.warn('Extensão IFTO: não consegui ler a nota', nota.sei || nota.id, '-', erro && erro.message)
      }
      // v0.54.0 (spec nota-imagem, etapa 3, D3–D5a): NF-e (texto ou imagem) conferida no Portal da NF-e; fechar a aba para tudo.
      const noSite = naoLeu || noFluxo.semSite ? null : await conferirNoSite(nota, leitura, noFluxo)
      // v0.49.0 (spec ateste-nao-confiavel, etapas 2 e 3): a nota de empenho no processo; a conferência usa os dados dela.
      let empenhoDados = null
      if (!naoLeu) {
        try { empenhoDados = await (noFluxo.empenho || irmas.empenho).procurar(nota, texto) } catch (erro) { log.erro('não procurei a nota de empenho', nota.numeroIc || nota.numero || '?', erro) }
      }
      // v0.64.0: os nomes de empresa que a conferência procura na nota (a guardada pode não ter a resposta).
      if (leitura && !naoLeu) {
        const nomes = [nota.ateste && nota.ateste.empresa, ...((empenhoDados && empenhoDados.achados) || []).map(item => item.empenho.empresa), empenhoDados && empenhoDados.escolhido && empenhoDados.escolhido.empresa]
        try { texto = (await leituraComNomes(nota, leitura, nomes)).texto } catch (erro) { log.erro('não li a nota de novo para conferir o nome da empresa', erro) }
      }
      // v0.49.0 (spec ateste-valores, V2–V4): conta de cada item da nota e soma contra o valor; vermelho, nunca bloqueia.
      const avisosDasContas = []
      let lida = null
      let produtos = []
      if (!naoLeu && texto) {
        try {
          const { avisos: dasContas, resumo, lida: daNota, produtos: daTabela } = await contasDaNota(nota, texto)
          produtos = daTabela
          lida = daNota
          avisosDasContas.push(...dasContas)
          if (resumo.length) log('nota', nota.numeroIc || nota.numero || '?', resumo.join(' | '))
        } catch (erro) { log.erro('não conferi as contas da nota', nota.numeroIc || nota.numero || '?', erro) }
      }
      const conferida = { ...nota, texto, naoLeu, chaveDaImagem, portal: (noSite && noSite.resultado.portal) || null, avisosPortal: noSite ? noSite.avisos : [], siteConsultado: Boolean(noFluxo.antesDoIc || funcaoLigada('conferirNotaSite')), siteFalhou: Boolean(noSite && noSite.falhou), empenhoDados, avisosDasContas, lida, produtos, avisos: [], conferirSempre: Boolean(noFluxo.sempre) }
      aplicarConferencia(conferida)
      conferida.cnpjEscolhido = conferida.cnpj
      if (noFluxo.sempre) atualizarDepois() // o botão das notas volta ao texto dele
      return conferida
    }

    // v0.49.0 (spec ateste-nao-confiavel, etapa 3, D2, D7, D10): conferência da nota com o ateste e com a nota de empenho
    // escolhida (a mais recente do número; a pessoa escolhe entre dois, D3b); refeita quando a pessoa muda o empenho.
    function aplicarConferencia (nota) {
      const empenho = nota.empenhoDados && nota.empenhoDados.escolhido
      const resultado = notaEmpenho.conferirNotaComEmpenho(nota.texto, nota.ateste, empenho, { naoLeu: nota.naoLeu, numeroNota: nota.numero || '', nota, lida: nota.lida, chave: nota.chaveDaImagem, portal: nota.portal })
      // v0.54.0 (spec nota-imagem, D11): "Conferir a nota com o ateste" desligada: nenhum aviso desta conferência (o CNPJ continua a escolher).
      // v0.65.0: a janela da Folha confere mesmo com a opção desligada (conferirSempre).
      if (!nota.conferirSempre && !funcaoLigada('conferirNotaAteste')) resultado.avisos = []
      const numero = nota.numeroIc || nota.numero || '?'
      log('nota', numero, 'conferida com', empenho ? 'a nota de empenho ' + empenho.numero : 'o ateste (sem nota de empenho)', '-', resultado.avisos.map(aviso => aviso.texto).join(' | ') || 'tudo igual', resultado.cnpjConferido ? '(CNPJ conferido com o empenho)' : '')
      // v0.64.0 (D12): as conferências novas entram sem repetir os avisos de hoje.
      const deHoje = [...resultado.avisos, ...(nota.avisosPortal || []), ...nota.avisosDasContas]
      const avisos = ExtensaoIFTO.conferenciaNota.umPorProblema(deHoje, nota.avisosJuntos, { blocoDoEmpenho: Boolean(nota.empenhoDados && nota.empenhoDados.aviso) })
      Object.assign(nota, { avisos, cnpj: resultado.cnpj, opcoes: resultado.opcoes, escolher: resultado.escolher, cnpjDoEmpenho: resultado.cnpjDoEmpenho, cnpjConferido: resultado.cnpjConferido })
      if (nota.semAvisoValorSo) nota.avisos = nota.avisos.filter(aviso => !aviso.texto.includes('um valor só'))
    }
    // O mesmo texto, outro empenho (a pessoa escolheu ou digitou o número SEI): refaz os avisos e o CNPJ.
    // v0.65.1: com notas (as da janela) e lida, refaz também as conferências entre elas: a soma do empenho muda para todas.
    async function reconferir (nota, notas = [nota], lida = null) {
      const empresa = nota.empenhoDados && nota.empenhoDados.escolhido && nota.empenhoDados.escolhido.empresa
      if (empresa && !nota.naoLeu) {
        try { nota.texto = (await leituraComNomes(nota, { texto: nota.texto }, [empresa])).texto } catch (erro) { log.erro('não li a nota de novo para conferir o nome da empresa', erro) }
      }
      const comAvisos = avisosDe => { for (const outra of notas) { outra.avisosJuntos = avisosDe(outra); aplicarConferencia(outra) } }
      const antes = new Map(notas.map(outra => [outra, outra.avisosJuntos]))
      comAvisos(() => [])
      nota.cnpjEscolhido = nota.cnpj
      // v0.66.1: sem conseguir conferir, ficam os avisos de antes (um vermelho não some calado).
      if (!await conferirJuntas(notas, lida)) comAvisos(outra => antes.get(outra))
    }

    // v0.49.0 (spec ateste-valores): produtos da tabela da nota (mesma leitura do PDF já guardada) e as contas deles.
    async function contasDaNota (nota, texto) {
      const leitura = await leituraDaNota(nota)
      const produtos = ExtensaoIFTO.leituras.produtosDa(leitura)
      const lida = regrasIc.lerNotaParaIc(texto, leitura.itens)
      if (!produtos.length) return { avisos: [], resumo: ['sem tabela de produtos lida: nada a conferir'], lida }
      const conferido = regrasIc.conferirContasDaNota(produtos, lida.valor, lida.encargos)
      // v0.64.0 (S4): a soma explicada por frete, imposto ou desconto é amarela.
      const avisos = [...conferido.avisos.map(texto => ({ nivel: 'vermelho', texto })), ...(conferido.explicada ? [{ nivel: 'amarelo', texto: conferido.explicada }] : [])]
      return { avisos, resumo: [`${produtos.length} item(ns)`, ...conferido.resumo], lida, produtos }
    }

    // v0.41.0 (etapa 4a, spec instrumento-cobranca-preencher): dados da nota para o cadastro do Instrumento de Cobrança
    // e se a empresa é optante (Consulta Simples Nacional do processo; sem ela, o texto da nota). Só leitura.
    // v0.43.0 (usuário, 04/12/2026): com várias notas no ateste, só o valor desta (antes iam todos e nenhum servia).
    function valoresDoAteste (nota) {
      if (!nota.ateste) return []
      const desta = regras.valorDaNota(nota.ateste, nota)
      return desta ? [desta] : nota.ateste.valores
    }
    // v0.60.18: a leitura da nota (PDF, chave, site oficial ou OCR), a mesma para o IC e a Folha de Encaminhamento.
    async function lerNota (nota) {
      let { texto, itens, chaveDaImagem, doOcr } = await leituraDaNota(nota)
      // v0.54.5 (etapa 5, D1 passo 4): a nota tem chave mas o site oficial não deu os dados: o OCR lê a imagem (só com a opção ligada).
      const doPortalAntes = nota.portal || await ExtensaoIFTO.notaImagem.portalGuardado(nota).catch(() => null)
      const ocrComChave = !doPortalAntes && Boolean(chaveDaImagem) && !String(texto || '').trim() && funcaoLigada('lerNotaImagem')
      if (ocrComChave) {
        const lidoPorOcr = await ExtensaoIFTO.notaImagem.textoPeloOcr(nota)
        if (lidoPorOcr) { texto = lidoPorOcr; doOcr = true }
      }
      // v0.43.0 (usuário, 04/12/2026, notas 2195 e 2190 "Microsoft: Print To PDF"): PDF só com imagem não tem texto.
      if (!String(texto || '').trim()) console.warn('Extensão IFTO: Instrumento de Cobrança, nota', nota.numeroIc || nota.numero || '?', '- o PDF da nota foi baixado, mas é só imagem (sem texto): não dá para ler data, mês nem produtos', { sei: nota.sei, rotulo: nota.rotulo })
      const dados = regrasIc.lerNotaParaIc(texto, itens, chaveDaImagem)
      if (doOcr) dados.doOcr = true // v0.54.3: aviso amarelo "Lido da imagem" (resumoDaNota)
      // v0.54.0 (spec nota-imagem, etapa 3, D4): os dados do Portal da NF-e valem mais que o PDF (a empresa pode ter mexido nele).
      const doPortal = doPortalAntes
      if (doPortal && (dados.chave || dados.chaveNfse) && doPortal.chave === (dados.chave || dados.chaveNfse)) {
        Object.assign(dados, { emissao: doPortal.emissao, numero: doPortal.numero, serie: doPortal.serie, valor: doPortal.valor, origemDoValor: 'portal', rotuloDoValor: doPortal.origem === 'nfse' ? 'site da NFS-e' : 'Portal da NF-e', maiorValor: '', faltando: (dados.faltando || []).filter(item => !['data de emissão', 'número', 'valor'].includes(item)) })
        console.info('Extensão IFTO: Instrumento de Cobrança, nota', nota.numeroIc || nota.numero || '?', '- emissão, número, série e valor vieram do Portal da NF-e')
      }
      if (dados.daChave) console.info('Extensão IFTO: Instrumento de Cobrança, nota', nota.numeroIc || nota.numero || '?', '- nota em imagem: número, série, mês e ano vieram da chave de acesso; data de emissão e valor ficam para a pessoa (ou o valor do ateste)')
      return { dados, texto, chaveDaImagem }
    }
    // v0.60.18: nota em imagem para a Folha de Encaminhamento: consulta o site oficial se a leitura não está guardada.
    // null = o PDF tem texto. A pessoa fechar a aba do site para o fluxo (erro.cancelado).
    async function lerNotaEmImagem (nota) {
      const leitura = await leituraDaNota(nota)
      if (!leitura.somenteImagem) return null
      try { await conferirNoSite(nota, leitura, { antesDoIc: true }) } finally { atualizarDepois() }
      return (await lerNota(nota)).dados
    }
    async function lerDadosDaNota (nota, lida) {
      const { dados, texto, chaveDaImagem } = await lerNota(nota)
      // v0.47.0 (spec ic-valor-bruto): qual valor foi lido, por qual rótulo, o maior valor do texto e o líquido (sem dados pessoais).
      console.info('Extensão IFTO: Instrumento de Cobrança: valor da nota', nota.numeroIc || nota.numero || '?', '- rótulo:', dados.rotuloDoValor || '?', ', valor lido:', dados.valor || '?', ', maior valor do texto:', dados.maiorValor || '?', ', valor líquido:', (dados.valoresLiquidos || []).join(' / ') || '?', ', número:', dados.numero || '?')
      const raiz = regras.raizDoCnpj(nota.cnpjEscolhido || nota.cnpj || regras.cnpjsDaNota(texto)[0] || (chaveDaImagem && chaveDaImagem.cnpj) || '')
      // v0.41.2 (usuário, 03/12/2026): primeiro a Consulta do Simples Nacional desta busca (ainda não incluída no SEI).
      let textoConsulta = nota.consultaDaBusca ? await pdfTexto.textoDoPdf(nota.consultaDaBusca).catch(() => '') : ''
      if (regrasIc.optanteDaConsulta(textoConsulta)) {
        return { motivoConsulta: '', ...regrasIc.resumoDaNota(dados, regrasIc.optanteDoPagamento(textoConsulta, texto), { numeroDaArvore: nota.numeroIc || '', valoresDoAteste: valoresDoAteste(nota) }) }
      }
      textoConsulta = ''
      // v0.41.0 (correção, 02/12/2026): a Consulta que a extensão inclui fica logo depois da nota e do ateste; procura
      // depois da própria nota (o CNPJ confirma a empresa). A árvore lida antes da inclusão não a tem: sem nenhuma,
      // lê a árvore de novo no SEI. Diz por que a Consulta não serviu (antes só "não encontrei na Consulta").
      // Correção (02/12/2026): nota sem id na árvore ou Consulta fora do trecho: tenta as outras Consultas (regras.consultasDaNota).
      let achadas = regras.consultasDaNota(lida.documentos, nota)
      if (!achadas.depois.length) achadas = regras.consultasDaNota(await arvoreDoSei(lida).catch(() => lida.documentos), nota)
      // v0.42.1 (correção, usuário 03/12/2026, processo 23236.023830/2025-11): nota e Consulta numa pasta fechada (a
      // aberta só tinha a Consulta de outra empresa): abre as pastas de antes (até 2), como o CNPJ selecionado já faz.
      if (!achadas.depois.length) {
        const completa = await comPastasAnteriores(lida)
        if (completa.documentos.length > lida.documentos.length) {
          console.info('Extensão IFTO: Consulta do Simples Nacional da nota', nota.numeroIc || nota.numero || '?', '- a nota não está na pasta aberta: procurando nas pastas de antes')
          achadas = regras.consultasDaNota(completa.documentos, nota)
        }
      }
      const consultas = [...achadas.depois, ...achadas.outras].slice(0, 6)
      let motivoConsulta = consultas.length ? '' : 'não há documento "Consulta" com PDF na árvore'
      if (!raiz) motivoConsulta = 'não li o CNPJ da nota para achar a Consulta dela'
      for (const doc of raiz ? consultas : []) {
        const cnpjs = await cnpjsDoDocumento(doc)
        if (cnpjs && cnpjs.some(cnpj => regras.raizDoCnpj(cnpj) === raiz)) {
          textoConsulta = await textoDoDocumento(doc).catch(() => '')
          motivoConsulta = regrasIc.optanteDaConsulta(textoConsulta) ? '' : `não encontrei "Situação no Simples Nacional" no texto de "${doc.rotulo}"`
          break
        }
        motivoConsulta = cnpjs === null ? `não consegui ler o PDF de "${doc.rotulo}"`
          : !cnpjs.length ? `não encontrei CNPJ no texto de "${doc.rotulo}" (PDF só com imagem?)`
            : `o CNPJ de "${doc.rotulo}" é diferente do da nota`
      }
      if (motivoConsulta) console.warn('Extensão IFTO: Consulta do Simples Nacional da nota', nota.numeroIc || nota.numero || '?', '-', motivoConsulta, { nota: nota.id, sei: nota.sei, depoisDaNota: achadas.depois.map(doc => doc.rotulo), outras: achadas.outras.map(doc => doc.rotulo) })
      return { motivoConsulta, ...regrasIc.resumoDaNota(dados, regrasIc.optanteDoPagamento(textoConsulta, texto), { numeroDaArvore: nota.numeroIc || '', valoresDoAteste: valoresDoAteste(nota) }) }
    }

    // Documentos da árvore lidos agora no SEI (a da tela pode ser de antes da inclusão de documentos). Só a árvore
    // como o SEI a abre (a última pasta), nunca todas as pastas: há processos com quase 100 volumes (usuário, 02/12/2026).
    async function arvoreDoSei (lida) {
      const quadro = document.getElementById('ifrArvore')
      const endereco = quadro && quadro.getAttribute('src')
      if (!endereco) return lida.documentos
      const nova = ExtensaoIFTO.sei.lerArvore((await seiPedidos.pedirAoSei(endereco)).html)
      return nova.idProcesso === lida.idProcesso ? nova.documentos : lida.documentos
    }

    // v0.41.0 (etapas 4b e 4c): tudo o que o cadastro do Instrumento de Cobrança precisa, com o PDF da nota (F1, F5–F8).
    // Dt. Recebimento = dia em que o ateste foi assinado (decidido em 02/12/2026). null = nota de modelo desconhecido.
    // Cada passo tem o seu motivo de erro (aparece na tela do site e no console); o que não der para ler fica de fora
    // e a tela marca o campo para a pessoa preencher. Sem o texto da nota, usa o nome dela no SEI e o ateste.
    // v0.60.10 (usuário, 23/12/2026): nota que chegou ao cadastro sem passar pela conferência ("CNPJ selecionado", contrato do
    // tipo Empenho): com a chave lida, os dados vêm do site oficial antes, uma vez por nota. Nota em imagem: todos os avisos
    // (ateste e empenho); nota com texto: só os do site, porque a janela do CNPJ já mostrou os outros.
    async function conferirAntesDoCadastro (nota) {
      if (!nota.avisosPortal || !nota.siteConsultado) {
        const { texto, portal, avisosPortal, avisos, empenhoDados } = await conferir(nota, { antesDoIc: true })
        atualizarDepois()
        Object.assign(nota, { portal, avisosPortal, subelementosDosPdfs: notaEmpenho.subelementosDosPdfs(empenhoDados), avisosDoCadastro: String(texto || '').trim() ? avisosPortal : avisos })
      }
      return nota.avisosDoCadastro || []
    }
    async function pacoteDoCadastro (nota, lida, contrato) {
      const avisos = []
      const avisosVermelhos = []
      const passo = async (nome, fazer) => {
        try { return await fazer() } catch (erro) {
          if (erro && erro.cancelado) throw erro // a pessoa fechou a aba do site oficial: para o fluxo
          console.warn(`Extensão IFTO: Instrumento de Cobrança, passo "${nome}" da nota ${nota.numeroIc || nota.numero || '?'}:`, erro)
          avisos.push(`${nome}: ${(erro && erro.message) || erro}`)
          return null
        }
      }
      // v0.43.0 (correção, 04/12/2026): nota achada logo antes do ateste porque o nome dela no SEI tem outro número.
      if (nota.nomeComOutroNumero) avisos.push(`achar a nota pelo número do ateste (${nota.numeroIc}): usei "${nota.nomeComOutroNumero}", logo antes do ateste. O número da nota no nome dela no SEI não é o do ateste: devolva o processo ao setor de origem para corrigir o Ateste`)
      const daConferencia = await passo('conferir a nota com o ateste e o empenho', () => conferirAntesDoCadastro(nota)) || []
      avisosVermelhos.push(...daConferencia.filter(aviso => aviso.nivel === 'vermelho').map(aviso => aviso.texto))
      let lido = await passo('ler o texto da nota', () => lerDadosDaNota(nota, lida))
      if (lido && lido.motivoConsulta) avisos.push(`usar a Consulta do Simples Nacional (${lido.motivoConsulta})`)
      if (!lido || !lido.nota.modelo) {
        // v0.43.0 (usuário, 04/12/2026): PDF só com imagem tem aviso próprio; o optante lido na Consulta não se perde.
        const semTexto = lido && !String(await textoDaNota(nota).catch(() => '') || '').trim()
        if (lido) avisos.push(semTexto ? 'ler o texto da nota: o PDF da nota é só imagem (sem texto); data de emissão, mês e produtos vão à mão' : 'ler o texto da nota: não reconheci o modelo (NFS-e, NF-e/DANFE ou Fatura)')
        lido = regrasIc.resumoDaNota(regrasIc.notaPeloSei(nota), lido && lido.optante ? lido.optante : { valor: 'Não', origem: 'nenhuma' }, { numeroDaArvore: nota.numeroIc || '', valoresDoAteste: valoresDoAteste(nota) })
      }
      const texto = await passo('procurar o empenho na nota', () => textoDaNota(nota)) || ''
      // v0.49.0 (spec ateste-nao-confiavel, D2): o número do PDF da nota de empenho vale mais que o do ateste e o da nota fiscal.
      const empenhoDoPdf = nota.empenhoDados && nota.empenhoDados.escolhido ? (nota.empenhoDados.escolhido.numeros || [nota.empenhoDados.escolhido.numero])[0] : ''
      const empenho = empenhoDoPdf || regras.empenhoDaNota(nota.ateste, nota) || regras.empenhosDoTexto(texto)[0] || ''
      if (empenhoDoPdf) log('Instrumento de Cobrança, nota', nota.numeroIc || nota.numero || '?', '- empenho do cadastro: o da nota de empenho (PDF)', empenhoDoPdf)
      const base64 = await passo('baixar o PDF da nota', async () => regras.paraBase64(new Uint8Array(await seiPedidos.baixarPdf((await seiPedidos.comEndereco(nota)).link))))
      // v0.47.0 (spec ic-produtos-da-nota, etapa 2, D1–D2): nota de material: produtos do DANFE (mesma leitura do PDF,
      // já guardada) para uma linha do item por produto; contrato do tipo Empenho fica como antes.
      const material = Boolean(nota.ateste && nota.ateste.material)
      const tipoEmpenho = material && regrasIc.contratoTipoEmpenho(contrato)
      let produtos = null
      if (material) {
        const leitura = await passo('ler os produtos da nota', () => leituraDaNota(nota))
        produtos = leitura ? ExtensaoIFTO.leituras.produtosDa(leitura) : []
        // v0.49.0 (spec ateste-valores, V5): contas erradas da nota aparecem em vermelho na janela do cadastro; nada bloqueia.
        if (produtos.length) {
          const conferido = regrasIc.conferirContasDaNota(produtos, lido.nota.valor, lido.nota.encargos)
          avisosVermelhos.push(...conferido.avisos)
          log('Instrumento de Cobrança, nota', nota.numeroIc || nota.numero || '?', conferido.resumo.join(' | '))
        }
        console.log(`Extensão IFTO: Instrumento de Cobrança, nota de material ${nota.numeroIc || nota.numero || '?'}: ${produtos.length} produto(s) lido(s) do DANFE${produtos.length ? ' – ' + produtos.map(produto => `${produto.quantidade} × ${produto.unitario} = ${produto.total}${produto.desconto && produto.desconto !== '0,00' ? ' (desconto ' + produto.desconto + ')' : ''}`).join('; ') : ''}; contrato ${tipoEmpenho ? 'do tipo Empenho (uma linha, como antes)' : 'comum (uma linha por produto)'}`)
      }
      // v0.54.5 (spec nota-imagem, etapa 4, D4): PDF só em imagem e o site oficial deu o PDF dele (DANFSe ou meudanfe, com texto): vai o do site.
      const leituraDaImagem = await leituraDaNota(nota).catch(() => null)
      const pdfDoSite = ExtensaoIFTO.notaImagem.pdfDoSite(nota, leituraDaImagem)
      if (pdfDoSite) log('Instrumento de Cobrança, nota', nota.numeroIc || nota.numero || '?', '- o PDF do cadastro é o do site oficial (o do SEI é só imagem)')
      const subelementosDosPdfs = nota.empenhoDados ? notaEmpenho.subelementosDosPdfs(nota.empenhoDados) : nota.subelementosDosPdfs || {}
      log('Instrumento de Cobrança, nota', nota.numeroIc || nota.numero || '?', '- subelementos lidos do PDF do empenho:', Object.entries(subelementosDosPdfs).map(([numero, subs]) => `${numero}: ${subs.map(sub => sub.codigo).join(', ')}`).join('; ') || 'nenhum')
      const pacote = regrasIc.montarPacote({
        material,
        tipoEmpenho,
        produtos,
        subelementosDosPdfs,
        processo: lida.numero,
        contratoId: contrato.id,
        nota: lido.nota,
        optante: lido.optante,
        empenho,
        citado: notaEmpenho.empenhoCitado({ texto, ateste: nota.ateste, nota, dados: nota.empenhoDados }),
        recebimento: nota.ateste ? nota.ateste.data : '',
        tipoLista: contrato.tipoLista,
        arquivo: (base64 || pdfDoSite) ? { base64: pdfDoSite || base64, nome: `Nota_${lido.nota.numero || 'fiscal'}.pdf` } : null
      })
      if (!pacote) throw new Error(`faltou o número do processo (${lida.numero || 'vazio'}) ou o ID do contrato`)
      pacote.avisos = avisos
      pacote.avisosVermelhos = avisosVermelhos
      pacote.avisosAmarelos = daConferencia.filter(aviso => aviso.nivel !== 'vermelho').map(aviso => aviso.texto)
      return pacote
    }
    // v0.41.0: recado para a tela de cadastro que vai abrir: quando os dados da nota não puderam ser preparados, ela
    // mostra o motivo em vez de ficar em branco sem dizer nada.
    async function avisarAbertura (contratoId, motivo) {
      await navegador.storage.local.set({ icAbrindo: { id: String(contratoId), quando: Date.now(), motivo: motivo || '' } })
    }

    // Janela com cada nota: CNPJ (ou escolha), avisos vermelhos e amarelos. Vermelho pede um segundo clique.
    // v0.18.5 (pedido de 18/11/2026): com mais de uma nota, cada uma tem "Consultar esta nota", todas marcadas;
    // a nota desmarcada (ex.: cancelada) não ganha Sicaf, Consulta nem Anexo. A escolha não fica guardada.
    function janelaDasNotas (notas, resultado) {
      // v0.29.3 (T160, T173): a caixa de marcar aparece sempre, até com uma nota só, para ficar claro que dá
      // para tirar uma nota da busca.
      for (const nota of notas) if (nota.marcada === undefined) nota.marcada = true
      const marcadas = () => notas.filter(nota => nota.marcada)
      const alerta = criar('p', { className: 'aviso vermelho', hidden: true, textContent: 'Há diferenças em vermelho. Confira a nota e o ateste antes de continuar.' })
      // v0.40.0 (D15): CNPJ ou valor diferente pede duas confirmações; os outros vermelhos, uma.
      let confirmouVermelho = 0
      let aberta = null
      // v0.38.0 (usuário, 27/11/2026): o que incluir. SICAF, Simples e Instrumento de Cobrança vêm marcados
      // (servem a quase todo processo); a escolha fica ao voltar para esta janela.
      // v0.40.0 (D44): cada caixa começa marcada só quando falta o documento em alguma nota; marcar uma que começou
      // desmarcada busca e inclui de novo (forcarSicaf, forcarSimples).
      // D43: caixas guardadas para o processo (as outras começam desmarcadas).
      const processo = resultado.lida ? resultado.lida.numero : ''
      const salvas = regras.caixasDoProcesso(opcoes().caixasPorProcesso, processo)
      if (!notas.escolhas) {
        const temTcu = Boolean(resultado.lida) && regras.trechoPendente(resultado.lida.documentos).some(doc => regras.tipoNaArvore(doc.rotulo) === 'tcu')
        notas.escolhas = regras.caixasIniciais(notas, { salvas, temTcu, comIc: comIc() })
        notas.inicio = { ...notas.escolhas }
        notas.tocadas = []
      }
      const escolhas = notas.escolhas
      const oQueMarcado = () => ({ ...escolhas, icNoSite: comIc(), forcarSicaf: escolhas.sicaf && !notas.inicio.sicaf, forcarSimples: escolhas.simples && !notas.inicio.simples, forcarTcu: escolhas.tcu && !notas.inicio.tcu })
      // v0.40.0 (usuário, 01/12/2026): guarda sozinho a escolha deste processo no clique de buscar (sem caixa).
      const guardarAsCaixas = async () => {
        const guardar = regras.caixasParaGuardar(escolhas, notas.tocadas, salvas)
        if (!processo || (!guardar && !salvas)) return
        const atuais = await configuracoes.lerConfiguracoes()
        atuais.caixasPorProcesso = regras.guardarCaixas(atuais.caixasPorProcesso, processo, guardar)
        await configuracoes.gravarConfiguracoes(atuais)
      }
      const algumaEscolha = () => Object.values(escolhas).some(Boolean)
      const textoDoBotao = () => marcadas().length ? regras.textoDaBusca(marcadas(), oQueMarcado()) : BUSCAR.tudo
      const aoMarcar = () => {
        confirmouVermelho = 0
        alerta.hidden = true
        const botao = aberta && aberta.botoes[1]
        // v0.40.0 (usuário, 01/12/2026): as 4 caixas desmarcadas = botão de buscar cinza, com o que fazer.
        if (botao) { botao.textContent = algumaEscolha() ? textoDoBotao() : 'Ligue pelo menos um documento'; botao.className = algumaEscolha() ? 'acao principal' : 'acao'; botao.disabled = !marcadas().length || !algumaEscolha() }
      }
      // v0.41.1 (usuário, 02/12/2026): caixas de marcar iguais às da janela do CNPJ selecionado (antes, botões de ligar e
      // desligar, de 01/12/2026): as janelas da extensão ficam parecidas (docs/padrao-visual.md).
      const OPCOES = ['sicaf', 'simples', 'tcu', 'anexo'].map(chave => [chave, regras.NOMES_DOCUMENTOS_CNPJ[chave === 'anexo' ? 'ic' : chave]])
      // v0.40.0 (usuário, 01/12/2026): avisa quando os botões vieram da escolha guardada (some ao mudar um botão).
      const guardado = criar('p', { className: 'guardado', textContent: 'Guardado para este processo', hidden: !salvas || notas.tocadas.length > 0 })
      const caixas = criar('div', { className: 'caixas' }, [criar('p', { className: 'apoio', textContent: 'Incluir no processo:' }), ...OPCOES.map(([chave, nome]) => {
        const caixa = criar('input', { type: 'checkbox', checked: Boolean(escolhas[chave]) })
        caixa.addEventListener('change', () => {
          escolhas[chave] = caixa.checked
          if (!notas.tocadas.includes(chave)) notas.tocadas.push(chave)
          guardado.hidden = true
          aoMarcar()
        })
        return criar('label', { className: 'escolha' }, [caixa, ' ' + nome])
      })])
      // Outro empenho numa nota: os avisos das outras também podem mudar.
      const aoTrocarEmpenho = async nota => {
        // Enquanto confere, o botão de buscar espera: os avisos ainda vão mudar.
        const principais = aberta.botoes.filter(botao => botao.classList.contains('principal'))
        for (const botao of principais) botao.disabled = true
        try { await reconferir(nota, notas, resultado.lida) } finally { for (const botao of principais) botao.disabled = false }
        cartoes.forEach((cartao, i) => { cartoes[i] = cartaoDaNota(notas[i], resultado, aoMarcar, aoTrocarEmpenho); cartao.replaceWith(cartoes[i]) })
        aoMarcar()
      }
      const cartoes = notas.map(nota => cartaoDaNota(nota, resultado, aoMarcar, aoTrocarEmpenho))
      aberta = janela.abrir({
        titulo: regras.textoDoAviso(notas, { comIc: comIc() }),
        conteudo: [
          caixas,
          guardado,
          criar('p', { className: 'apoio', textContent: 'Notas depois da última Folha de Encaminhamento, conferidas com o ateste. Desmarque a nota que não deve entrar na busca (por exemplo, uma nota cancelada).' }),
          ...cartoes,
          resultado.lida ? ExtensaoIFTO.leituras.botaoLerNovamente(resultado.lida.documentos, () => { aberta.fechar(); clicou() }) : null,
          alerta
        ],
        botoes: [
          { texto: 'Cancelar', aoClicar: j => j.fechar() },
          {
            texto: textoDoBotao(),
            tipo: 'principal',
            aoClicar: j => {
              const escolhidas = marcadas()
              if (!escolhidas.length || !algumaEscolha()) return
              const semCnpj = escolhidas.filter(nota => !regras.cnpjValido(nota.cnpjEscolhido))
              if (semCnpj.length) {
                alerta.hidden = false
                alerta.textContent = 'Escolha ou digite o CNPJ do fornecedor da nota ' + semCnpj.map(nota => nota.numero || '?').join(', ') + '.'
                return
              }
              const vermelhos = escolhidas.flatMap(nota => nota.avisos.filter(aviso => aviso.nivel === 'vermelho').map(aviso => `Nota ${nota.numero || '?'}: ${aviso.texto}`))
              if (confirmouVermelho < regras.confirmacoesNecessarias(escolhidas.flatMap(nota => nota.avisos))) {
                confirmouVermelho++
                alerta.hidden = false
                alerta.textContent = confirmouVermelho === 1
                  ? 'Há diferenças em vermelho. Confira a nota e o ateste antes de continuar.'
                  : 'Confirme de novo: CNPJ ou valor diferente pode registrar o pagamento errado. ' + vermelhos.join(' ')
                j.botoes[1].textContent = confirmouVermelho === 1 ? 'Continuar mesmo assim' : 'Sim, continuar mesmo assim'
                j.botoes[1].className = 'acao perigo'
                return
              }
              const grupos = regras.agruparPorFornecedor(escolhidas.map(nota => ({ ...nota, cnpj: nota.cnpjEscolhido })))
              guardarAsCaixas().catch(erro => console.warn('[extensão IFTO] Não consegui guardar as caixas:', erro.message))
              buscarFornecedores(grupos, resultado, j, () => janelaDasNotas(notas, resultado), oQueMarcado())
            }
          }
        ]
      })
      aoMarcar()
    }

    function cartaoDaNota (nota, resultado, aoMarcar, aoTrocarEmpenho) {
      const { cnpjsComSicaf, raizesComConsulta } = resultado
      // v0.29.3 (T160): título sem o número SEI (fica na dica do "Ver a nota") e o CNPJ numa linha só.
      const titulo = `Nota ${nota.numero || '?'} – ${nota.fornecedor || 'fornecedor'}`
      // v0.26.10 (pedido de 19/11/2026, T76): cartão compacto (caixa de marcar na linha do título) para caberem
      // umas 10 notas sem rolar; um clique em qualquer parte livre do cartão marca ou desmarca a nota.
      const cabeca = [criar('h2', { textContent: titulo }), botaoVerNota(nota)]
      const partes = [criar('div', { className: 'linha' }, cabeca)]
      // v0.41.1 (usuário, 02/12/2026): nota em lista simples, sem moldura, como as notas da janela do CNPJ selecionado.
      const cartao = criar('div', { className: 'cartao compacto lista' })
      if (aoMarcar) {
        const marca = criar('input', { type: 'checkbox', className: 'marcar', checked: nota.marcada, title: 'Marcada: entra na busca. Desmarcada: fica de fora.' })
        const mudar = () => { nota.marcada = marca.checked; cartao.classList.toggle('desmarcada', !marca.checked); aoMarcar() }
        marca.addEventListener('change', mudar)
        cartao.classList.toggle('desmarcada', !nota.marcada)
        cartao.classList.add('clicavel')
        cartao.addEventListener('click', evento => {
          if (evento.target.closest('input, button, label, a, select, textarea')) return
          marca.checked = !marca.checked
          mudar()
        })
        // v0.31.1 (T186): a linha do título já foi montada; a caixa entra nela (antes ia só para a lista e não aparecia).
        partes[0].prepend(marca)
      }
      if (nota.escolher) {
        const nome = 'cnpj-' + nota.id
        // v0.18.5: ao voltar à janela, o CNPJ digitado antes continua no campo.
        const digitado = nota.cnpjEscolhido && !nota.opcoes.includes(nota.cnpjEscolhido)
        const outro = criar('input', { type: 'text', placeholder: nota.opcoes.length ? 'outro CNPJ' : 'digite ou cole o CNPJ', value: digitado ? regras.formatarCnpj(nota.cnpjEscolhido) : '' })
        const opcoes = nota.opcoes.map(cnpj => {
          const marca = criar('input', { type: 'radio', name: nome, value: cnpj, checked: cnpj === nota.cnpjEscolhido })
          marca.addEventListener('change', () => { if (marca.checked) { nota.cnpjEscolhido = cnpj; outro.value = '' } })
          // Sem nota de empenho a conta é a de antes; com ela, nota.cnpj é o do empenho e o da nota fiscal vem de dentro do PDF.
          const origem = nota.cnpjDoEmpenho ? (cnpj === nota.cnpjDoEmpenho ? 'da nota de empenho' : regras.cnpjsDaNota(nota.texto || '').includes(cnpj) ? 'da nota' : 'do ateste') : cnpj === (nota.ateste && nota.ateste.cnpj) && cnpj !== nota.cnpj ? 'do ateste' : 'da nota'
          return criar('label', { className: 'escolha' }, [marca, `${regras.formatarCnpj(cnpj)} (${origem})`])
        })
        outro.addEventListener('input', () => {
          outro.value = regras.mascaraCnpj(outro.value)
          const achado = regras.cnpjDaSelecao(outro.value)
          nota.cnpjEscolhido = achado && achado.valido ? achado.cnpj : null
          for (const marca of opcoes.map(rotulo => rotulo.firstChild)) marca.checked = false
        })
        partes.push(criar('div', { className: 'linha cnpj' }, ['CNPJ:', ...opcoes, outro]))
      } else {
        partes.push(criar('p', { className: 'detalhe', textContent: 'CNPJ: ' + regras.formatarCnpj(nota.cnpj) }))
      }
      for (const aviso of nota.avisos) partes.push(criar('p', { className: 'aviso ' + aviso.nivel, textContent: aviso.texto }))
      // v0.49.0 (spec ateste-nao-confiavel, D3b, D4): nota de empenho não achada (campo do número SEI) ou dois empenhos (escolha).
      if (nota.empenhoDados) {
        // A pessoa escolheu outro empenho ou digitou o número SEI: confere de novo e redesenha a nota (desmarcar fica como estava).
        partes.push(irmas.empenho.bloco(nota.empenhoDados, () => aoTrocarEmpenho(nota), { compacto: true }))
      }
      const cnpjDaNota = nota.cnpjEscolhido || nota.cnpj // v0.55.1: o que a pessoa escolheu
      if (cnpjDaNota && cnpjsComSicaf.has(cnpjDaNota)) partes.push(criar('p', { className: 'aviso verde', textContent: 'Este fornecedor já tem Sicaf neste trecho do processo.' }))
      if (cnpjDaNota && raizesComConsulta.has(regras.raizDoCnpj(cnpjDaNota))) partes.push(criar('p', { className: 'aviso verde', textContent: 'Este fornecedor já tem a Consulta do Simples Nacional neste trecho do processo.' }))
      cartao.append(...partes)
      return cartao
    }

    // v0.17.3: "Ver a nota" abre a nota ao lado da árvore, como o clique na árvore (a janela não tampa mais o SEI).
    function botaoVerNota (nota) {
      const botao = criar('button', { type: 'button', className: 'pequeno', textContent: 'Ver a nota', title: nota.sei ? `Abrir a nota (SEI ${nota.sei})` : 'Abrir a nota' })
      botao.addEventListener('click', () => {
        let ancora = null
        try { ancora = quadroArvore.contentDocument.getElementById('anchor' + nota.id) } catch (erro) { /* árvore fechada */ }
        if (ancora) ancora.click()
        else window.open(nota.link, '_blank', 'noopener')
      })
      return botao
    }

    return { conferirJuntas, clicou, conferir, reconferir, lerNotaEmImagem, lerDadosDaNota, pacoteDoCadastro, avisarAbertura }
  }
}
