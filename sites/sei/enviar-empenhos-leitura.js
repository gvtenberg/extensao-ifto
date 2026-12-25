// v0.62.0 (spec enviar-empenhos-fornecedores): lê no processo os documentos de "Enviar empenhos". Procura os
// empenhos nas 2 últimas pastas e abre as outras só se faltar documento ou a pessoa pedir. Só leitura; o que foi
// lido fica na memória enquanto a janela está aberta. As regras estão em comum/envio-empenho.js.
(function () {
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { envioEmpenho: regras, sicafCertidoes, sicaf, notaEmpenho, sei, seiPedidos, emailEmpresa, ajudas } = ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('enviar empenhos: leitura')

  const PAGINAS_DO_DOCUMENTO_LONGO = 150 // atas salvas chegam a 37 páginas; Termo de Referência, a 51
  const SESSAO = 'A sessão do SEI terminou. Entre novamente.'
  const pastaDe = doc => sei.numeroDaPasta(doc.pasta)

  // Um e-mail já enviado: { para, data, numeros (os empenhos dos anexos) }.
  async function lerEmail (doc, documentos) {
    const { html, texto } = await emailEmpresa.paginaDoDocumento(doc)
    const { para, data, assunto } = sicafCertidoes.lerEmailEnviado(texto)
    const { numeros } = await emailEmpresa.empenhosDosAnexos(sicafCertidoes.anexosDoHtml(html), documentos, { comCnpjNoNome: true })
    log(doc.rotulo, '· empenhos anexados', numeros.join(', ') || 'nenhum', '· enviado em', data || '(data não lida)')
    return { para, data, numeros, assunto }
  }

  // prepararLeitura(lida) → { ler({ tudo, continua, aoAndar }) }. continua() falso: para e devolve o que já leu.
  function prepararLeitura (lidaDoInicio) {
    let lida = lidaDoInicio
    const lidos = new Map() // uso e id do documento → o que foi lido
    const pastasQueFalharam = new Set()
    const carregada = numero => lida.documentos.some(doc => pastaDe(doc) === numero && doc.link)

    async function ler ({ tudo = false, continua = () => true, aoAndar = () => {} } = {}) {
      const falhas = []
      let sessaoTerminada = false
      const pastas = ExtensaoIFTO.menuDocumento.numerosDasPastas()
      const segue = () => continua() && !sessaoTerminada

      // Depois de uma falha: a sessão terminada para tudo. true = terminou.
      async function terminouASessao (erro) {
        let atual = null
        try { atual = await seiPedidos.lerArvoreAtual(lida) } catch (outro) { log.erro('não consegui conferir a sessão:', outro.message) }
        sessaoTerminada ||= erro.message === emailEmpresa.SESSAO_TERMINADA || !atual
        return sessaoTerminada
      }

      async function abrirPasta (numero) {
        if (carregada(numero) || !segue()) return
        aoAndar(`Abrindo a pasta ${numero}…`)
        try {
          const nova = await ExtensaoIFTO.menuDocumento.abrirPasta(lida, numero)
          if (nova) {
            lida = nova
            pastasQueFalharam.delete(numero)
            log('pasta', numero, 'aberta')
          } else {
            pastasQueFalharam.add(numero)
            log.erro('pasta não abriu:', numero)
          }
        } catch (erro) {
          pastasQueFalharam.add(numero) // a pasta é dita na linha das pastas
          log.erro('não consegui abrir a pasta', numero, '-', erro.message)
          await terminouASessao(erro)
        }
      }

      // Lê um documento uma vez por janela; null = não abriu. uso: o mesmo documento pode ser lido de dois jeitos (a nota
      // fiscal com "Empenho" no nome é aberta como empenho e, depois, como nota).
      async function lerUm (doc, ler, uso = '') {
        const chave = `${uso}:${doc.id}`
        if (!lidos.has(chave)) {
          if (!segue()) return null
          aoAndar(`Lendo ${doc.rotulo}…`)
          try {
            lidos.set(chave, await ler(doc))
          } catch (erro) {
            log.erro('não consegui ler', doc.rotulo, '-', erro.message)
            if (!await terminouASessao(erro)) falhas.push(`Não consegui ler ${doc.rotulo}: ${erro.message}.`)
            return null
          }
        }
        return lidos.get(chave)
      }
      const doTipo = tipo => lida.documentos.filter(doc => regras.tipoNoEnvio(doc) === tipo && (doc.link || doc.temArquivo))

      async function lerEmpenho (doc) {
        const texto = await emailEmpresa.textoDoDocumento(doc)
        const nota = await ExtensaoIFTO.notasDoProcesso.lerEmpenho(doc)
        if (!nota) { log('não é nota de empenho (ou o PDF não tem texto):', doc.rotulo); return { nota: null } }
        return { nota: { ...nota, ...regras.lerItensDoEmpenho(texto) } }
      }
      const lerAta = async doc => {
        const ata = regras.lerAtaDeRegistro(await emailEmpresa.textoDoDocumento(doc, { paginas: PAGINAS_DO_DOCUMENTO_LONGO }))
        ata.numero ||= regras.numeroDaAtaNoNome(doc.rotulo)
        log('ata', ata.numero || '(sem número)', '· itens', ata.itens.join(', ') || 'não lidos', '· assinaturas', ata.datas.length)
        return ata
      }
      const lerEdital = async doc => ({ pregao: regras.pregaoDoTexto(await emailEmpresa.textoDoDocumento(doc)) })
      const lerTermo = async doc => {
        const prazo = regras.lerPrazo(await emailEmpresa.textoDoDocumento(doc, { paginas: PAGINAS_DO_DOCUMENTO_LONGO }))
        log('prazo de entrega no Termo de Referência:', prazo ? `item ${prazo.item}` : 'não encontrado')
        return { prazo }
      }
      const lerPedido = async doc => {
        const texto = await emailEmpresa.textoDoDocumento(doc)
        return { ...regras.lerPedido(texto), texto }
      }
      const lerSolicitacao = async doc => ({ texto: await emailEmpresa.textoDoDocumento(doc) })
      // v0.65.2 (etapa 10): na dispensa, a proposta de cada empresa e o número no título do Aviso.
      const lerProposta = async doc => {
        const texto = await emailEmpresa.textoDoDocumento(doc, { paginas: PAGINAS_DO_DOCUMENTO_LONGO })
        return { texto, cnpjs: sicaf.cnpjsDaNota(texto) }
      }
      const lerAviso = async doc => ({ numero: regras.numeroDaDispensa(await emailEmpresa.textoDoDocumento(doc)) })

      async function empenhosLidos () {
        const notas = []
        for (const doc of doTipo('empenho')) {
          const achado = await lerUm(doc, lerEmpenho)
          if (achado?.nota) notas.push({ ...achado.nota, doc })
        }
        const versoes = regras.versoesDosEmpenhos(notas, notaEmpenho.maisRecente)
        // v0.66.0 (etapa 9): a pasta do PDF mais antigo de cada empenho; de lá em diante tudo precisa ter sido lido.
        for (const empenho of versoes.empenhos) empenho.pastaInicial = Math.min(...notas.filter(nota => nota.numero === empenho.numero).map(nota => pastaDe(nota.doc)))
        return versoes
      }

      // 1) Os empenhos: nas 2 últimas pastas (ou em tudo).
      for (const numero of [...(tudo ? pastas : pastas.slice(-2))].reverse()) await abrirPasta(numero)
      const primeiros = await empenhosLidos()

      // 2) O que os empenhos pedem: Edital, Termo de Referência, os Pedidos e as atas citadas. Faltando algum, abre a
      // primeira pasta e depois da mais nova para a mais antiga, até achar.
      const material = primeiros.empenhos.filter(nota => nota.tipo === 'material')
      const atasCitadas = ajudas.semRepetir(material.flatMap(nota => nota.atas))
      const pedidosCitados = ajudas.semRepetir(material.map(nota => nota.pedidoSei).filter(Boolean))
      // Na dispensa não há ata nem Edital: o Termo, a proposta e o Pedido (o empenho não o cita).
      const faltaDocumento = () => regras.ehDispensa(primeiros.empenhos)
        ? !doTipo('termo').length || !doTipo('proposta').length || !doTipo('pedido').length
        : !doTipo('edital').length || !doTipo('termo').length ||
        pedidosCitados.some(numero => !doTipo('pedido').some(doc => sicaf.numeroSei(doc.rotulo) === numero)) ||
        atasCitadas.some(numero => !doTipo('ata').some(doc => regras.numeroDaAtaNoNome(doc.rotulo) === numero))
      if (material.length) {
        for (const numero of [pastas[0], ...pastas.slice(1).reverse()].filter(Boolean)) {
          if (!faltaDocumento()) break
          await abrirPasta(numero)
        }
      }

      const { empenhos, anulados } = tudo || !segue() ? await empenhosLidos() : primeiros

      const dispensa = regras.ehDispensa(empenhos)

      // 3) Atas: as citadas e as sem número no nome (sem nenhuma citada, todas).
      const citadas = ajudas.semRepetir(empenhos.flatMap(nota => nota.atas))
      const interessa = doc => !citadas.length || !regras.numeroDaAtaNoNome(doc.rotulo) || citadas.includes(regras.numeroDaAtaNoNome(doc.rotulo))
      const atasLidas = async () => {
        const lista = []
        for (const doc of dispensa ? [] : doTipo('ata').filter(interessa)) {
          const ata = await lerUm(doc, lerAta)
          if (ata) lista.push({ ...ata, doc, sei: sicaf.numeroSei(doc.rotulo) || '', ordem: lida.documentos.findIndex(outro => outro.id === doc.id) })
        }
        return lista
      }
      let atas = await atasLidas()

      // 4) Ata vencida (ou sem data e com preço que não bate): procura a prorrogada nas pastas seguintes.
      let procuraParada = false
      for (const antiga of atas.filter(ata => regras.precisaProcurarNova(ata, empenhos))) {
        const pasta = pastaDe(antiga.doc)
        const haNova = () => atas.some(ata => ata.numero === antiga.numero && ata.ordem > lida.documentos.findIndex(doc => doc.id === antiga.doc.id))
        for (const numero of pastas.filter(numero => numero > pasta).reverse()) {
          if (haNova()) break
          await abrirPasta(numero)
          atas = await atasLidas()
        }
        if (!haNova() && !continua()) procuraParada = true
      }

      const lerTodos = async (tipo, ler) => {
        const lista = []
        for (const doc of doTipo(tipo)) {
          const lido = await lerUm(doc, ler)
          if (lido) lista.push({ ...lido, doc, sei: sicaf.numeroSei(doc.rotulo) || '', ordem: lida.documentos.indexOf(doc) })
        }
        return lista
      }
      const emails = await lerTodos('email', doc => lerEmail(doc, lida.documentos))
      const emailsSemLer = doTipo('email').length - emails.length

      const editais = await lerTodos('edital', lerEdital)
      const termos = await lerTodos('termo', lerTermo)
      const pedidos = await lerTodos('pedido', lerPedido)
      const solicitacoes = await lerTodos('solicitacao', lerSolicitacao)
      const propostas = dispensa ? await lerTodos('proposta', lerProposta) : []
      const avisos = dispensa ? await lerTodos('aviso', lerAviso) : []

      // v0.66.0 (etapa 9): só com empenho já enviado.
      const entrega = await ExtensaoIFTO.enviarEmpenhosEntrega.ler({ lida, empenhos: regras.marcarEnviados(empenhos, emails), lerUm })

      const pesquisadas = pastas.filter(carregada)
      log('pastas pesquisadas:', pesquisadas.length, 'de', pastas.length, '· empenhos', empenhos.length, '· anulados', anulados.length, '· atas', atas.length, '· Edital', editais.length, '· Termo', termos.length, '· Pedidos', pedidos.length, '· Solicitações', solicitacoes.length, dispensa ? `· dispensa: propostas ${propostas.length}, Avisos ${avisos.length}` : '')
      return {
        lida,
        empenhos,
        anulados,
        atas,
        emails,
        emailsSemLer,
        entrega,
        editais,
        termos,
        pedidos,
        solicitacoes,
        propostas,
        avisos,
        falhas,
        procuraParada,
        parada: !continua(),
        sessao: sessaoTerminada ? SESSAO : '',
        pastas: { todas: pastas, pesquisadas, falharam: [...pastasQueFalharam].filter(numero => !carregada(numero)) }
      }
    }
    return { ler }
  }

  ExtensaoIFTO.enviarEmpenhosLeitura = { prepararLeitura, lerEmail }
})()
