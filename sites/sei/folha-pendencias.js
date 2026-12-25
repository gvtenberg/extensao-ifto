// v0.65.0 (spec folha-encaminhamento-material, etapa 4): o que a janela da Folha mostra além das notas novas: nota que
// ficou fora de uma Folha (S1) e SICAF vencido na data em que foi emitido, sem e-mail à empresa (S11). Só lê.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO = globalThis.ExtensaoIFTO || {}
  const log = ExtensaoIFTO.registro.criar('Folha de Encaminhamento: pendências')

  const itemDaArvore = ({ doc }) => ({ id: doc.id, nome: doc.rotulo, empresa: ExtensaoIFTO.sicaf.empresaNoNome(doc.rotulo) })

  // S1: as notas que nenhuma Folha levou e que não têm Ordem Bancária, como as de situacaoDoProcesso, com ficouFora.
  async function notasForaDaFolha (documentos) {
    const { sicaf, leituras, notaDocumentos, ordensPendentesRegras } = ExtensaoIFTO
    const antigas = documentos.slice(0, sicaf.ultimaFolha(documentos) + 1).filter(doc => sicaf.tipoNaArvore(doc.rotulo) === 'nota' && doc.temArquivo)
    if (!antigas.length) return []
    const fora = sicaf.notasForaDaFolha(documentos, await leituras.folhasDepoisDe(documentos, antigas.map(doc => doc.id)))
    const comOrdem = ordensPendentesRegras.comOrdemNaArvore(documentos, fora.map(itemDaArvore)).map(item => item.id)
    const notas = []
    for (const { doc, folha } of fora.filter(item => !comOrdem.includes(item.doc.id))) {
      const itens = {}
      for (const ateste of notaDocumentos.atestesDoIntervalo(documentos, { id: doc.id })) {
        itens[ateste.id] = await leituras.ateste(ateste).catch(erro => { log.erro('não li o ateste', ateste.rotulo, erro && erro.message); return [] })
      }
      const achado = notaDocumentos.atesteDaNota(documentos, { id: doc.id, numero: sicaf.numeroDoIc(doc.rotulo), sei: sicaf.numeroSei(doc.rotulo), fornecedor: sicaf.empresaNoNome(doc.rotulo) }, itens)
      const ateste = achado ? { ...achado.item, idAteste: achado.doc.id, material: sicaf.atesteDeMaterial(achado.doc.rotulo) } : null
      log('nota', doc.rotulo, '- nenhuma Folha a levou; a primeira depois dela:', folha)
      notas.push({ ...sicaf.notaDaArvore(documentos, doc, ateste), ficouFora: folha })
    }
    return notas
  }

  // O e-mail (enviado pelo SEI ou em PDF) sobre as certidões vencidas desta empresa, no dia do SICAF ou depois.
  async function temEmailSobreVencidas (documentos, empresa, desde) {
    const { sicaf, sicafCertidoes: regras, emailEmpresa } = ExtensaoIFTO
    const candidatos = sicaf.trechoPendente(documentos).filter(doc => doc.email || (doc.temArquivo && /e-?mail/i.test(doc.rotulo))).reverse()
    for (const doc of candidatos) {
      try {
        const texto = await emailEmpresa.textoDoDocumento(doc)
        const email = doc.email ? regras.lerEmailEnviado(texto) : regras.lerEmailEmPdf(texto)
        if (regras.emailSobreVencidas(email, empresa, desde)) { log('e-mail sobre as certidões vencidas:', doc.rotulo, 'de', email.data); return true }
      } catch (erro) { log.erro('não li o e-mail', doc.rotulo, erro && erro.message) }
    }
    return false
  }

  // S11: um item por SICAF das notas. { vencido: true, empresa, notas, texto } ou { texto } quando não deu para ler.
  async function sicafsVencidos (notas, documentos) {
    const { sicaf, sicafCertidoes: regras, emailEmpresa } = ExtensaoIFTO
    const ids = ExtensaoIFTO.ajudas.semRepetir(notas.map(nota => nota.sicaf && nota.sicaf.id).filter(Boolean))
    const achados = []
    for (const id of ids) {
      const documento = documentos.find(doc => doc.id === id)
      const delas = notas.filter(nota => nota.sicaf && nota.sicaf.id === id)
      const nome = delas[0].empresa
      let texto
      try {
        texto = await emailEmpresa.textoDoDocumento(documento)
      } catch (erro) {
        log.erro('não li o SICAF', documento.rotulo, erro && erro.message)
        achados.push({ notas: delas, texto: `Não consegui ler o SICAF de ${nome}: confira no PDF.` })
        continue
      }
      const lido = regras.lerCertidoes(texto)
      const vencidas = regras.vencidasNaEmissao(lido)
      if (!vencidas.length) continue
      const empresa = { cnpj: sicaf.cnpjsDaNota(texto)[0] || delas[0].cnpj || '', nome, emitidoEm: lido.emitidoEm, vencidas, id, documento }
      log('SICAF de', lido.emitidoEm, 'com certidão vencida:', vencidas.map(certidao => certidao.nome).join(', '))
      if (await temEmailSobreVencidas(documentos, empresa, lido.emitidoEm)) continue
      achados.push({ vencido: true, empresa, notas: delas, texto: `SICAF de ${lido.emitidoEm} com certidão vencida, sem e-mail à empresa no processo.` })
    }
    return achados
  }

  // Botão pequeno da janela da Folha; aoClicar recebe o próprio botão.
  function botao (texto, aoClicar) {
    const novo = ExtensaoIFTO.janela.criar('button', { type: 'button', className: 'pequeno', textContent: texto })
    novo.addEventListener('click', () => aoClicar(novo))
    return novo
  }

  // Os avisos destas pendências, que ficam na janela mesmo com a nota desmarcada. aoConferir(): ler a árvore de novo.
  function bloco ({ notas, sicafs, lida, aoConferir }) {
    const { janela: { criar }, folhaEncaminhamento } = ExtensaoIFTO
    const numero = nota => folhaEncaminhamento.numeroNaFolha(nota.numero) || '?'
    const aviso = (cor, texto) => criar('p', { className: `aviso ${cor}`, textContent: texto })
    return criar('div', { className: 'pendencias' }, [
      ...notas.filter(nota => nota.ficouFora).map(nota => aviso('amarelo', `Nota ${numero(nota)}: ficou fora da ${nota.ficouFora}.`)),
      ...sicafs.flatMap(item => item.vencido
        ? [aviso('vermelho', item.texto), criar('p', { className: 'apoio', textContent: `${item.empresa.nome} – nota ${item.notas.map(numero).join(', ')}` }),
            criar('p', {}, [botao('Avisar a empresa', clicado => ExtensaoIFTO.avisarEmpresa.abrir(item.empresa, lida, clicado)), ' ', botao('Conferir novamente', aoConferir)])]
        : [aviso('amarelo', item.texto)])
    ])
  }

  ExtensaoIFTO.folhaPendencias = { notasForaDaFolha, sicafsVencidos, bloco, botao }
})()
