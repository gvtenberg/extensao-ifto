// v0.44.0 (spec dividir-sicaf-sei, etapa 2): parte de sites/sei/sicaf.js, só movida (mesmo comportamento).
// Instrumento de Cobrança das notas: busca no Contratos.gov.br, escolha do contrato, cadastro que falta e notas de
// material à espera do contrato do tipo Empenho. sicaf.js chama criar() com os nomes que esta parte usa; o que muda
// (opcoes, janelaDoResultado) vem como função; partes.notas é lida só na hora da chamada.
globalThis.ExtensaoIFTO.sicafIc = {
  criar ({ regras, seiPedidos, janela, regrasIc, navegador, criar, opcoes, partes, pedirAoFundo, linkDoPdf, janelaDoResultado, textoDoDocumento, arvoreDoTrecho }) {
    const log = globalThis.ExtensaoIFTO.registro.criar('Instrumento de Cobrança') // v0.49.0 (spec mensagens-console)
    // ---------- Instrumento de Cobrança já cadastrado (v0.40.0, spec instrumento-cobranca, etapa 2) ----------
    // v0.40.0 (spec instrumento-cobranca, etapa 2): a busca do Instrumento de Cobrança no Contratos.gov.br espera
    // o resultado aqui.
    let esperaIc = null
    // v0.41.0: aba da busca que ficou aberta para virar a tela de cadastro (nota sem Instrumento de Cobrança).
    let abaLivreIc = null
    // v0.44.0 (spec dividir-sicaf-sei, etapa 2): recado "icPronto" do fundo (antes direto no ouvinte de sicaf.js).
    function icPronto (recado) {
      abaLivreIc = recado.abaLivre == null ? null : recado.abaLivre
      if (esperaIc) esperaIc(recado.resultados || {})
      esperaIc = null
    }
    // Para cada nota sem o PDF do Instrumento no Anexo: procura no Contratos.gov.br, nos contratos salvos para o
    // processo (D24), pelo número da nota (D12, D26). Achou: nota.ic (PDF da página "Visualizar"); não: nota.icErro.
    // soEstes: só estes contratos (botão "Instrumento de Cobrança", contrato já escolhido).
    // manterFila (v0.60.20): as notas que já esperam a vez do cadastro continuam na fila.
    // aba (v0.60.5): aba do Contratos.gov.br já aberta, usada na busca em vez de abrir outra.
    async function buscarIcs (fornecedores, processo, soEstes = null, { cadastrar = true, aba = null, manterFila = false } = {}) {
      // v0.41.0 (usuário, 02/12/2026): empresa com 2 ou mais contratos no processo: a pessoa diz antes de qual contrato é
      // cada nota (ou "Não sei", que procura em todos, como antes). Não fica guardado: cada nota tem um número diferente.
      const escolhidos = soEstes ? new Map() : await escolherContratos(fornecedores, processo)
      if (!escolhidos) return
      const porContrato = new Map()
      for (const fornecedor of fornecedores) {
        for (const nota of fornecedor.notas || []) {
          // v0.41.2 (usuário, 03/12/2026): Sicaf, Consulta e Instrumento entram juntos no SEI, depois do cadastro; a
          // Consulta ainda não está na árvore quando o cadastro abre: o cadastro usa o PDF que a busca acabou de trazer.
          if (fornecedor.simplesBytes) nota.consultaDaBusca = fornecedor.simplesBytes
          if (nota.anexoFeito || nota.ic) continue
          delete nota.icSemContrato // v0.41.1: de uma busca anterior, antes de o contrato ser salvo
          const contratos = soEstes || escolhidos.get(nota.id) || regrasIc.contratosDaNota(opcoes().contratosIc, processo, fornecedor.cnpj)
          // v0.40.0 (D45): sem contrato salvo, o aviso ganha o botão "Abrir Contratos.gov.br" (linhasDoIc), que procura o CNPJ lá.
          if (!contratos.length) {
            // v0.45.0 (F15): nota de material = procura no site o contrato do tipo Empenho pelo empenho do ateste.
            // v0.43.0 (usuário, 03/12/2026): ateste de material sem empenho: procura na nota; nota de material (DANFE) também
            // sem empenho = a janela pede para a pessoa digitar (só nesse caso; nas outras segue pelo CNPJ, como antes).
            // v0.43.0 (usuário, 04/12/2026): com empenho no ateste, a nota fiscal também é lida, para conferir.
            // v0.43.2 (usuário, 04/12/2026): no processo "Gestão de Contrato: Processo de Pagamento" a nota de material é de
            // um contrato: procura pelo CNPJ (escolher o contrato), como as de serviço.
            const tipoProcesso = (seiPedidos.arvoreAberta() || {}).tipoProcesso || ''
            const deContrato = regras.processoDeContrato(tipoProcesso)
            if (nota.ateste && nota.ateste.material) log('nota de material', nota.numeroIc || nota.numero, '· tipo do processo:', tipoProcesso || '(não li)', deContrato ? '→ é de contrato: procuro pelo CNPJ, não pelo empenho' : '→ procuro pelo empenho')
            const material = Boolean(nota.ateste && nota.ateste.material) && !deContrato
            const doAteste = material ? regras.empenhoDaNota(nota.ateste, nota) : ''
            let conferencia = { empenho: '', origem: '', conferido: false, naNota: [] }
            let pedirEmpenho = false
            if (material) {
              const texto = nota.link ? await textoDoDocumento(nota).catch(() => '') : ''
              const modelo = regrasIc.modeloDaNota(texto)
              conferencia = regras.conferirEmpenho(doAteste, modelo === 'nfe' ? regras.empenhosDoTexto(texto) : [])
              pedirEmpenho = !conferencia.empenho && modelo === 'nfe'
              log('nota', nota.numeroIc || nota.numero, '· empenho no ateste:', doAteste || 'nenhum', '· modelo da nota:', modelo || (nota.link ? 'não reconhecido' : 'nota fora da árvore lida'), '· empenhos na nota:', conferencia.naNota.join(', ') || 'nenhum', '· conferido:', conferencia.conferido ? 'sim' : conferencia.outro ? 'NÃO, a nota traz outro' : 'não', pedirEmpenho ? '· vou pedir o empenho na janela' : '')
            }
            const empenho = conferencia.empenho
            nota.icErro = empenho || pedirEmpenho ? 'O contrato do tipo Empenho desta nota ainda não foi escolhido.' : 'Este processo ainda não tem contrato ligado a ele.'
            // v0.43.0 (usuário, 04/12/2026): nome da empresa da nota, para o aviso "empenho de outra empresa" na lista do site.
            const empresa = fornecedor.nomeNoSicaf || fornecedor.nomeNoSimples || fornecedor.nome || nota.fornecedor || ''
            nota.icSemContrato = { processo, cnpj: fornecedor.cnpj, empresa, empenho, conferencia, pedirEmpenho }
            continue
          }
          if (!nota.numeroIc) { nota.icErro = 'Não consegui ler o número da nota no nome dela na árvore.'; continue }
          nota.icContratos = contratos
          const ateste = nota.ateste
          const valor = ateste && ateste.valores && ateste.valores.length === 1 && (ateste.notas || []).length <= 1 ? ateste.valores[0] : null
          for (const contrato of contratos) {
            if (!porContrato.has(contrato.id)) porContrato.set(contrato.id, [])
            porContrato.get(contrato.id).push({ notaId: nota.id, numero: nota.numeroIc, valor })
          }
        }
      }
      if (!porContrato.size) return
      const todas = fornecedores.flatMap(fornecedor => fornecedor.notas || []).filter(nota => [...porContrato.values()].flat().some(pedido => pedido.notaId === nota.id))
      const alerta = criar('p', { className: 'aviso amarelo', hidden: true, textContent: 'O Contratos.gov.br não responde há mais de 45 segundos. Se você está entrando com o gov.br, termine a entrada; se não, clique em "Pular o Contratos.gov.br".' })
      const aberta = janela.abrir({
        titulo: 'Procurando no Contratos.gov.br',
        conteudo: [
          criar('p', { textContent: `Procurando no Contratos.gov.br o Instrumento de Cobrança ${todas.length === 1 ? 'da nota ' + (todas[0].numeroIc || '') : 'de ' + todas.length + ' notas'}…` }),
          criar('p', { className: 'apoio', textContent: 'O site abre numa nova aba. Se pedir, entre com o gov.br. O resto é automático e, no fim, você volta para cá. Para parar, clique no × no canto da janela.' }),
          alerta
        ],
        aoCancelar: () => pedirAoFundo({ tipo: 'icCancelar' }),
        botoes: [{ texto: 'Pular o Contratos.gov.br', aoClicar: j => { j.botoes[0].disabled = true; pedirAoFundo({ tipo: 'icPular' }) } }]
      })
      const chegou = new Promise(resolve => { esperaIc = resolve })
      const resposta = await pedirAoFundo({ tipo: 'icBuscar', pedidos: [...porContrato].map(([id, notas]) => ({ id, notas })), aba })
      let resultados = {}
      if (!resposta || resposta.erro || resposta.semPermissao || !resposta.faltam) {
        esperaIc = null
        const motivo = resposta && resposta.semPermissao
          ? 'A extensão não tem permissão para abrir o Contratos.gov.br. Nas configurações, desligue e ligue de novo "Instrumento de Cobrança" e aceite o pedido do navegador.'
          : 'Não consegui abrir o Contratos.gov.br.'
        for (const nota of todas) resultados[nota.id] = { erro: motivo }
      } else {
        const relogio = setInterval(async () => {
          const andamento = await pedirAoFundo({ tipo: 'icAndamento' })
          alerta.hidden = !(andamento && andamento.semResposta)
        }, 3000)
        resultados = await chegou
        clearInterval(relogio)
      }
      if (aberta.cancelada) return 'cancelado' // v0.42.1: × na janela da busca = para o fluxo todo
      aberta.fechar()
      for (const nota of todas) {
        const achado = resultados[nota.id] || { erro: 'O Contratos.gov.br não respondeu.' }
        nota.icNenhum = Boolean(achado.nenhum) // v0.60.5: o "não tem" de uma busca anterior não vale mais
        if (achado.arquivo) nota.ic = globalThis.ExtensaoIFTO.icContratos.icComBytes(achado)
        if (achado.nenhum) nota.icErro = 'Esta nota ainda não tem Instrumento de Cobrança no Contratos.gov.br' + (achado.filtrada ? ' (a lista do site estava com filtros: tire os filtros no site e tente de novo)' : '') + '.'
        else nota.icErro = achado.erro || 'O Contratos.gov.br não respondeu.'
      }
      if (cadastrar) await cadastrarFaltantes(todas, manterFila)
      else fecharAbaLivre()
    }
    // Janela "De qual contrato é cada nota?": só as notas com 2 ou mais contratos possíveis. Devolve Map nota → [contrato]
    // (só as escolhidas; "Não sei" fica de fora e procura em todos) ou null se a pessoa cancelar.
    function escolherContratos (fornecedores, processo) {
      const perguntas = []
      for (const fornecedor of fornecedores) {
        for (const nota of fornecedor.notas || []) {
          if (nota.anexoFeito || nota.ic || !nota.numeroIc) continue
          const contratos = regrasIc.contratosDaNota(opcoes().contratosIc, processo, fornecedor.cnpj)
          if (contratos.length < 2) continue
          const lista = criar('select', {}, [
            criar('option', { value: '', textContent: 'Escolha o contrato…' }),
            ...contratos.map((contrato, posicao) => criar('option', { value: String(posicao), textContent: regrasIc.nomeParaEscolha(contrato) })),
            criar('option', { value: 'todos', textContent: 'Não sei: procurar em todos' })
          ])
          perguntas.push({ nota, contratos, lista })
        }
      }
      if (!perguntas.length) return Promise.resolve(new Map())
      const aviso = criar('p', { className: 'aviso amarelo', hidden: true, textContent: 'Escolha o contrato de cada nota (ou "Não sei: procurar em todos").' })
      return new Promise(resolve => {
        let respondeu = false
        const responder = valor => { if (!respondeu) { respondeu = true; resolve(valor) } }
        janela.abrir({
          titulo: 'De qual contrato é cada nota?',
          conteudo: [
            criar('p', { textContent: 'A empresa tem mais de um contrato neste processo. Escolha o contrato de cada nota: a extensão procura o Instrumento de Cobrança só nele.' }),
            // Uma nota por bloco: número em cima, nome no SEI embaixo (menor) e a lista na largura toda (02/12/2026:
            // lado a lado, o nome ficava espremido, uma letra por linha).
            ...perguntas.map(({ nota, lista }) => criar('label', { className: 'nota-contrato' }, [
              criar('strong', { textContent: `Nota ${nota.numeroIc}` }),
              nota.rotulo ? criar('span', { className: 'apoio', textContent: nota.rotulo }) : null,
              lista
            ])),
            aviso
          ],
          aoFechar: () => responder(null),
          botoes: [
            { texto: 'Cancelar', aoClicar: j => { responder(null); j.fechar() } },
            {
              texto: 'Procurar',
              tipo: 'principal',
              aoClicar: j => {
                if (perguntas.some(({ lista }) => !lista.value)) { aviso.hidden = false; return }
                const escolhidos = new Map()
                for (const { nota, contratos, lista } of perguntas) if (lista.value !== 'todos') escolhidos.set(nota.id, [contratos[Number(lista.value)]])
                responder(escolhidos)
                j.fechar()
              }
            }
          ]
        })
      })
    }
    // Linhas do cartão do fornecedor: Instrumento achado (com o PDF) ou o motivo de não ter achado.
    function linhasDoIc (fornecedor) {
      // v0.40.0 (spec documentos-do-cnpj): nota escolhida que já tem o Instrumento de Cobrança no processo.
      const jaFeitas = (fornecedor.notas || []).filter(nota => nota.daSelecao && nota.anexoFeito)
        .map(nota => criar('p', { className: 'aviso verde', textContent: `Nota ${nota.numeroIc || nota.numero || '?'}: o Instrumento de Cobrança já está no processo.` }))
      return jaFeitas.concat((fornecedor.notas || []).filter(nota => nota.ic || nota.icErro).map(nota => nota.ic
        ? criar('p', {}, [`Instrumento de Cobrança da nota ${nota.numeroIc}: nº ${nota.ic.numero}${nota.ic.situacao ? ', ' + nota.ic.situacao : ''}${nota.ic.valor ? ', ' + nota.ic.valor : ''}. `, linkDoPdf(nota.ic.bytes)])
        : nota.icSemContrato ? avisoSemContrato(nota)
        : nota.icCadastroAberto ? avisoCadastroAberto(nota)
        : nota.icNaFila ? avisoNaFila(nota)
        : (nota.icNenhum || nota.icSemConferir) && (nota.icContratos || []).length ? avisoCadastrar(nota)
        : criar('p', { className: 'aviso amarelo', textContent: `Nota ${nota.numeroIc || nota.numero || '?'}: ${nota.icErro}` })))
    }
    function avisoCadastroAberto (nota) {
      const botao = criar('button', { type: 'button', className: 'acao', textContent: 'Abrir o cadastro de novo' })
      botao.addEventListener('click', async () => { botao.disabled = true; await abrirCadastroIc(nota.icContratos[0], nota, await arvoreDoTrecho()); botao.disabled = false })
      const texto = nota.icCadastroSemDados
        ? `Nota ${nota.numeroIc || nota.numero || '?'}: ainda não tinha Instrumento de Cobrança. Abri o cadastro no Contratos.gov.br, mas não consegui ler a nota: preencha lá e salve. `
        : `Nota ${nota.numeroIc || nota.numero || '?'}: ainda não tinha Instrumento de Cobrança. Abri o cadastro no Contratos.gov.br, já preenchido: confira lá e salve. `
      return criar('p', { className: 'aviso amarelo' }, [texto, botao])
    }
    // v0.41.0 (correção, 02/12/2026): a nota ainda não tem Instrumento de Cobrança: um clique abre o cadastro dele no
    // site, que se preenche sozinho (antes só aparecia o aviso). Um botão por contrato salvo para o processo.
    function avisoCadastrar (nota) {
      const botoes = nota.icContratos.map(contrato => {
        const botao = criar('button', { type: 'button', className: 'acao', textContent: nota.icContratos.length === 1 ? 'Cadastrar no Contratos.gov.br' : `Cadastrar no contrato ${contrato.contrato || contrato.id}` })
        botao.addEventListener('click', async () => {
          botao.disabled = true
          await abrirCadastroIc(contrato, nota, await arvoreDoTrecho())
          botao.disabled = false
        })
        return botao
      })
      return criar('p', { className: 'aviso amarelo' }, [`Nota ${nota.numeroIc || nota.numero || '?'}: ${nota.icErro} `, ...botoes])
    }
    async function guardarPacote (pacote) {
      const { icPreencher } = await navegador.storage.local.get('icPreencher')
      await navegador.storage.local.set({ icPreencher: regrasIc.juntarPacote(icPreencher, pacote) })
    }
    // v0.41.0 (usuário, 02/12/2026): nota sem Instrumento de Cobrança no site = a extensão já abre o cadastro dele,
    // preenchido, numa aba nova (o site recusa duas vezes a mesma nota). A aba é aberta pelo fundo, que não esbarra no
    // bloqueio de janelas. Com mais de um contrato possível, fica o botão para a pessoa escolher.
    // v0.53.0 (spec documentos-vazios-ic, R6): um Instrumento de Cobrança de cada vez. Duas notas do mesmo contrato abertas
    // juntas levavam os dados trocados (cada aba pegava "o pacote mais antigo do contrato"). Abre só o cadastro da primeira;
    // as outras esperam na fila e abrem uma a uma, quando o anterior foi salvo no site e o PDF dele chegou ao SEI
    // (abrirProximoIc, chamado por sites/sei/instrumento-cobranca.js).
    const fila = []
    // Lê a nota e guarda os dados dela para a tela do site. Devolve { pacote, motivo }; a pessoa que cancela a leitura lança o erro.
    async function prepararCadastro (nota, lida, contrato, motivo = '') {
      let pacote = null
      if (nota && lida) {
        try { pacote = await partes.notas.pacoteDoCadastro(nota, lida, contrato) } catch (erro) {
          if (erro && erro.cancelado) throw erro
          motivo = (erro && erro.message) || 'erro desconhecido'
          log.erro('não consegui preparar os dados da nota para o cadastro -', motivo)
        }
      }
      if (pacote) await guardarPacote(pacote)
      await partes.notas.avisarAbertura(contrato.id, pacote ? '' : motivo)
      return { pacote, motivo }
    }
    // Abre o cadastro de uma nota: dados guardados (só os dela), aviso para a tela do site e a aba. true = a aba abriu.
    async function abrirCadastroDaNota (nota, lida, ativa, aba) {
      try {
        const contrato = nota.icContratos[0]
        const { pacote, motivo } = await prepararCadastro(nota, lida, contrato, lida ? '' : 'não consegui ler a árvore do processo')
        // v0.54.6: o que foi preparado para a tela de cadastro (sem dados pessoais).
        log('dados da nota', nota.numeroIc || '?', pacote ? `preparados (nota ${pacote.nota.numero || '?'}, valor ${pacote.nota.valor || 'vazio'}, emissão ${pacote.nota.emissao || 'vazia'}, PDF ${pacote.arquivo ? 'sim' : 'não'}, ${pacote.avisos.length} aviso(s), ${pacote.avisosVermelhos.length} vermelho(s))` : 'NÃO preparados: ' + (motivo || 'sem motivo'))
        log('abri o cadastro do Instrumento de Cobrança da nota', nota.numeroIc, '(contrato', contrato.id + ', valor ' + (pacote ? pacote.nota.valor || '?' : 'sem dados') + ')')
        const resposta = await pedirAoFundo({ tipo: 'icAbrirCadastro', id: contrato.id, ativa, aba })
        if (resposta && resposta.ok) { nota.icCadastroAberto = true; nota.icCadastroSemDados = !pacote; nota.icNaFila = false; return true }
      } catch (erro) {
        // v0.60.10: fechou a aba do site oficial da nota = para o fluxo; o botão "Cadastrar no Contratos.gov.br" fica na janela.
        if (erro && erro.cancelado) { nota.icNaFila = false; log('conferência da nota', nota.numeroIc, 'no site oficial cancelada pela pessoa: não abro o cadastro'); return 'cancelado' }
        log.erro('não consegui abrir o cadastro do Instrumento de Cobrança da nota', nota.numeroIc, '-', erro && erro.message)
      }
      return false
    }
    function fecharAbaLivre () {
      if (abaLivreIc != null) pedirAoFundo({ tipo: 'icFecharAba', aba: abaLivreIc })
      abaLivreIc = null
    }
    async function cadastrarFaltantes (notas, manterFila) {
      const faltam = notas.filter(nota => nota.icNenhum && (nota.icContratos || []).length === 1)
      if (!manterFila) fila.length = 0
      if (!faltam.length) { fecharAbaLivre(); return }
      const lida = await arvoreDoTrecho()
      const [primeira, ...resto] = faltam
      const abriu = await abrirCadastroDaNota(primeira, lida, true, abaLivreIc)
      if (abriu === 'cancelado') { fecharAbaLivre(); return }
      if (abriu) abaLivreIc = null
      for (const nota of resto) { nota.icNaFila = true; nota.icDepoisDe = primeira.numeroIc; fila.push(nota) }
      if (resto.length) log('na fila para o cadastro, um de cada vez:', resto.map(nota => nota.numeroIc).join(', '), '(abre depois de salvar a nota', primeira.numeroIc + ')')
    }
    // Abre o cadastro da próxima nota da fila (nota anterior salva e com o PDF no SEI). false = não havia próxima.
    async function abrirProximoIc (depoisDe = '') {
      const nota = fila.shift()
      if (!nota) return false
      log('abrindo o cadastro da próxima nota, a', nota.numeroIc, depoisDe ? '(depois de ' + depoisDe + ')' : '')
      await abrirCadastroDaNota(nota, await arvoreDoTrecho(), true, null)
      return true
    }
    // × ou Cancelar na janela do resultado: a fila de notas esperando para cadastrar acaba.
    function limparFila () {
      if (!fila.length) return
      log('fila de cadastros esvaziada:', fila.map(nota => nota.numeroIc).join(', '))
      for (const nota of fila) nota.icNaFila = false
      fila.length = 0
    }
    // Nota esperando a vez: diz de quem espera e deixa abrir agora (a pessoa decide).
    function avisoNaFila (nota) {
      const botao = criar('button', { type: 'button', className: 'acao', textContent: 'Abrir o cadastro agora' })
      botao.addEventListener('click', async () => {
        const posicao = fila.indexOf(nota)
        if (posicao >= 0) fila.splice(posicao, 1)
        botao.disabled = true
        await abrirCadastroDaNota(nota, await arvoreDoTrecho(), true, null)
      })
      return criar('p', { className: 'aviso amarelo' }, [`Nota ${nota.numeroIc || nota.numero || '?'}: ainda não tinha Instrumento de Cobrança. Abro o cadastro dela depois que você salvar o da nota ${nota.icDepoisDe}. `, botao])
    }
    // Abre o cadastro do Instrumento de Cobrança do contrato; com a nota, os dados dela ficam guardados 2 horas para a
    // tela do site se preencher (F1); sem nota, apaga o que sobrou para nada ser preenchido por engano.
    // v0.66.7 (usuário, 26/12/2026): a aba é aberta pelo fundo, como na busca: com a sessão vencida, ele clica em "Entrar com
    // gov.br" e volta ao cadastro. Antes, a aba aberta aqui parava na tela de entrada.
    async function abrirCadastroIc (contrato, nota = null, lida = null) {
      janela.mensagemRapida('Abrindo o cadastro no Contratos.gov.br…')
      try { await prepararCadastro(nota, lida, contrato, nota ? '' : 'sem nota escolhida') } catch (erro) {
        if (!erro || !erro.cancelado) throw erro
        return
      }
      const resposta = await pedirAoFundo({ tipo: 'icAbrirCadastro', id: contrato.id }).catch(() => null)
      if (resposta && resposta.ok) return
      log.erro('o fundo não abriu o cadastro; abro daqui:', resposta && resposta.erro)
      // v0.66.7 (revisão): fora do clique, o navegador pode bloquear a aba.
      if (!window.open(regrasIc.enderecoCadastro(contrato.id), '_blank')) janela.mensagemRapida('Não consegui abrir o cadastro. Recarregue a página (F5) e tente novamente.')
    }
    // v0.40.0 (D45): sem contrato salvo para o processo, um clique abre a lista de contratos do site; lá a extensão
    // procura o CNPJ da empresa (sites/contratos/lista-contratos.js) e a pessoa escolhe o contrato.
    // v0.45.0 (F15): notas de material à espera do contrato do tipo Empenho escolhido no site (chave: processo + empenho).
    // v0.60.5: cada uma é { nota, processo, fornecedor, mostrar(linhas) }.
    const esperandoEmpenho = new Map()
    const chaveDoEmpenho = (processo, empenho) => globalThis.ExtensaoIFTO.ajudas.soDigitos(processo) + '|' + regrasIc.normalizarEmpenho(empenho)
    // v0.60.5 (usuário, 23/12/2026): a pessoa escolheu no site o contrato do tipo Empenho da nota de material. O contrato já
    // existia, então a nota pode já ter Instrumento de Cobrança: procura antes, com a mesma busca dos contratos salvos, na
    // aba da lista. Não tem = buscarIcs abre o cadastro nessa aba. Tem = o PDF vai para o Anexo. Sem resposta = a pessoa decide.
    async function cadastrarNoEmpenho ({ nota, processo, fornecedor, mostrar }, { contrato, aba }) {
      log('nota', nota.numeroIc, 'no contrato do tipo Empenho', contrato.contrato, '(ID', contrato.id + '): procurando se já tem Instrumento de Cobrança')
      const semContrato = nota.icSemContrato
      const contratos = [{ ...contrato, viaEmpenho: true }]
      Object.assign(nota, { icCadastroAberto: false, icSemConferir: false, icContratos: contratos })
      if (!nota.numeroIc) { // sem o número não há o que procurar: abre o cadastro, como antes
        log.erro('nota sem número lido: abro o cadastro sem procurar se já tem Instrumento de Cobrança')
        await abrirCadastroDaNota(nota, await arvoreDoTrecho(), true, aba)
        return
      }
      const fim = await buscarIcs([{ ...fornecedor, notas: [nota] }], processo, contratos, { aba, manterFila: true })
      if (fim === 'cancelado') { nota.icSemContrato = semContrato; return }
      log('nota', nota.numeroIc, nota.ic ? `já tem Instrumento de Cobrança (nº ${nota.ic.numero}): não abro o cadastro` : nota.icNenhum ? 'sem Instrumento de Cobrança' : 'sem conferir: ' + nota.icErro)
      if (!nota.ic && !nota.icNenhum) {
        nota.icSemConferir = true
        nota.icErro = `não consegui conferir se já tem Instrumento de Cobrança. ${nota.icErro} Confira no site antes de cadastrar.`
      }
      mostrar(linhasDoIc({ notas: [nota] }))
      if (nota.ic) globalThis.ExtensaoIFTO.icSalvo.receber({ numero: nota.numeroIc, contrato, ic: nota.ic, jaExistia: true })
    }
    function avisoSemContrato (nota) {
      const { processo, cnpj, empresa, conferencia = {}, pedirEmpenho } = nota.icSemContrato
      let { empenho } = nota.icSemContrato
      const botao = criar('button', { type: 'button', className: 'acao', textContent: 'Abrir Contratos.gov.br' })
      // v0.43.0: campo do empenho, só quando o ateste e a nota (de material) não trazem nenhum.
      const campoEmpenho = pedirEmpenho ? criar('input', { type: 'text', placeholder: 'Empenho (ex.: 2026NE167)', size: 22 }) : null
      const erroEmpenho = criar('span', { textContent: '' })
      erroEmpenho.style.color = '#9B1C1C'
      botao.addEventListener('click', async () => {
        if (campoEmpenho) {
          empenho = regrasIc.normalizarEmpenho(campoEmpenho.value)
          erroEmpenho.textContent = empenho ? '' : ' Digite o empenho no formato 2026NE167.'
          log('empenho digitado para a nota', nota.numeroIc || nota.numero, '→', empenho || 'formato não reconhecido')
          if (!empenho) return
          nota.icSemContrato.empenho = empenho
        }
        // v0.41.1 (usuário, 02/12/2026): a janela não se redesenha; se o contrato foi salvo depois que ela abriu, o
        // clique faz o mesmo que "Cadastrar": procura a nota no contrato e abre o cadastro preenchido (antes procurava
        // o CNPJ de novo).
        const salvos = regrasIc.contratosDaNota(opcoes().contratosIc, processo, cnpj)
        if (salvos.length) {
          botao.disabled = true
          delete nota.icErro
          // v0.41.1 (correção, usuário 02/12/2026): janela sem nada mais para incluir fica inútil (a busca abre a dela
          // e o cadastro segue no site): fecha. Com SICAF ou Simples para incluir, fica aberta e só troca o aviso.
          const daJanela = janelaDoResultado() && janelaDoResultado().corpo.contains(paragrafo) ? janelaDoResultado() : null
          if (daJanela && !daJanela.temItens) daJanela.fechar()
          await buscarIcs([{ cnpj, notas: [nota] }], processo)
          if (paragrafo.isConnected) paragrafo.replaceWith(...linhasDoIc({ notas: [nota] }))
          return
        }
        if (empenho) esperandoEmpenho.set(chaveDoEmpenho(processo, empenho), { nota, processo, fornecedor: { cnpj, nome: empresa }, mostrar: mostrarNoLugar })
        await navegador.storage.local.set({ icProcessoPendente: { processo, cnpj, empresa: empresa || '', empenho: empenho || '', material: Boolean(nota.ateste && nota.ateste.material), quando: Date.now() } })
        log('abrindo a lista de contratos para procurar', empenho ? 'o empenho ' + empenho + ' (nota de material)' : 'o CNPJ')
        // O fundo abre a aba e cuida da entrada no site (como no SICAF); sem resposta dele, abre a lista simples.
        const resposta = await pedirAoFundo({ tipo: 'icAbrirLista' })
        if (!resposta || resposta.semPermissao) window.open(regrasIc.ENDERECO_LISTA_CONTRATOS, '_blank')
      })
      // v0.43.0 (usuário, 04/12/2026): uma informação por linha, com o que importa em negrito.
      const negrito = valor => criar('strong', { textContent: valor })
      const numeroNota = String(nota.numeroIc || nota.numero || '?')
      const linhas = [['Nota fiscal ', negrito(numeroNota), pedirEmpenho || empenho ? ' (material)' : '']]
      if (pedirEmpenho) {
        linhas.push([negrito('Nem o ateste nem a nota fiscal trazem o empenho.')])
        linhas.push(['Digite o empenho (confira o número: a extensão não tem como conferir) e clique para abrir o Contratos.gov.br; a extensão procura o contrato do tipo Empenho e você confirma. '])
      } else if (empenho) {
        linhas.push(['Empenho ', negrito(empenho), ', tirado ', negrito(conferencia.origem === 'nota' ? 'da nota fiscal' : 'do ateste')])
        if (conferencia.conferido) linhas.push([negrito('Conferido'), ': a nota fiscal traz o mesmo empenho.'])
        else if (conferencia.outro) linhas.push([negrito('Atenção'), ': a nota fiscal traz outro empenho: ', negrito(conferencia.naNota.join(', ')), '. Confira qual é o certo antes de seguir.'])
        else linhas.push([negrito('Não conferido'), conferencia.origem === 'nota' ? ': o ateste não traz o empenho.' : ': a nota fiscal não traz o empenho.'])
        linhas.push(['A extensão procura este empenho no Contratos.gov.br e você confirma. '])
      } else {
        linhas.push(['Este processo ainda não tem contrato ligado.'])
        linhas.push(['A extensão procura a empresa no Contratos.gov.br e você escolhe o contrato. '])
      }
      const texto = linhas.flatMap((linha, posicao) => posicao ? [criar('br'), ...linha] : linha)
      const paragrafo = criar('p', { className: 'aviso amarelo' }, [...texto, ...(campoEmpenho ? [campoEmpenho, ' '] : []), botao, erroEmpenho])
      // v0.60.5: o fim da procura entra no lugar deste aviso; com a janela já fechada, o que falta decidir abre outra.
      const mostrarNoLugar = novas => {
        if (paragrafo.isConnected) paragrafo.replaceWith(...novas)
        else if (nota.icSemConferir) janela.abrir({ titulo: 'Instrumento de Cobrança', conteudo: novas, botoes: [{ texto: 'Fechar', tipo: 'principal', aoClicar: j => j.fechar() }] })
      }
      // v0.41.1 (correção, usuário 02/12/2026): contrato salvo no site com esta janela aberta = o aviso muda na hora
      // (antes continuava pedindo para abrir o Contratos.gov.br).
      const aoMudar = (mudancas, area) => {
        if (!paragrafo.isConnected && paragrafo.dataset.mostrado) { navegador.storage.onChanged.removeListener(aoMudar); return }
        if (area !== 'local' || !mudancas.configuracoes) return
        const contratos = regrasIc.contratosDaNota((mudancas.configuracoes.newValue || {}).contratosIc, processo, cnpj)
        if (!contratos.length || botao.disabled) return
        // v0.53.1: `texto` é uma lista de nós; troca os nós do parágrafo (mantém campo, botão e aviso de erro).
        const primeiroFixo = campoEmpenho || botao
        for (const no of [...paragrafo.childNodes]) if (no !== campoEmpenho && no !== botao && no !== erroEmpenho && !(campoEmpenho && no.nodeType === 3 && no.previousSibling === campoEmpenho)) no.remove()
        paragrafo.insertBefore(document.createTextNode(`Nota ${nota.numeroIc || nota.numero || '?'}: contrato salvo. Clique para procurar a nota nele e abrir o cadastro do Instrumento de Cobrança. `), primeiroFixo)
        botao.textContent = 'Procurar a nota no contrato'
      }
      navegador.storage.onChanged.addListener(aoMudar)
      requestAnimationFrame(() => { paragrafo.dataset.mostrado = '1' })
      return paragrafo
    }

    return { buscarIcs, linhasDoIc, abrirProximoIc, limparFila, abrirCadastroIc, icPronto, cadastrarNoEmpenho, esperandoEmpenho, chaveDoEmpenho }
  }
}
