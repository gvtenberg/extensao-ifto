// v0.44.0 (spec folha-encaminhamento, etapas 2 e 3): botão "Folha de Encaminhamento" na barra da extensão (só na
// CGOC, com um processo aberto). Lê o que veio depois da última Folha (nota, ateste, Sicaf, Consulta, empenho),
// mostra numa janela o que será preenchido e os avisos e, no clique em "Criar Folha de Encaminhamento", guarda
// a tarefa e duplica a última Folha (mesmo código de "Duplicar documento"). O editor que o SEI abre depois recebe
// os valores sem salvar (fundo/folha.js). Nada é escrito no SEI antes do clique; a pessoa confere e salva.
(async function () {
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { folhaEncaminhamento: regras, sicaf, instrumentoCobranca: regrasIc, seiPedidos, janela, barra, menuDocumento, ajudas } = ExtensaoIFTO
  const unidade = ExtensaoIFTO.sei.unidadeDaPagina()
  if (!regras || !sicaf || !barra || !janela || !seiPedidos || !unidade || !document.getElementById('ifrArvore')) return
  if (!sicaf.ehCgoc(unidade)) return
  const navegador = globalThis.browser || globalThis.chrome
  const { criar } = janela
  const TITULO = 'Folha de Encaminhamento'
  const LOG = 'Extensão IFTO: Folha de Encaminhamento:'
  const log = ExtensaoIFTO.registro.criar('Folha de Encaminhamento: nota de empenho')

  barra.botao('folha-encaminhamento', { texto: TITULO, titulo: 'Preparar a próxima Folha de Encaminhamento com os dados da nota, do ateste, do Sicaf, da Consulta e do empenho', ordem: 17, aoClicar: () => abrir() })
  // v0.43.2 (teste no navegador T390): o botão nasce escondido (barra-extensao.js) e nada o mostrava; aparece com o
  // processo aberto nesta unidade, como o do Instrumento de Cobrança, e é revisto a cada recarga da árvore.
  function mostrarBotao () {
    const lida = seiPedidos.arvoreAberta()
    barra.mostrar('folha-encaminhamento', Boolean(lida && lida.processoAberto))
  }
  document.getElementById('ifrArvore').addEventListener('load', () => setTimeout(mostrarBotao, 300))
  mostrarBotao()

  // v0.44.0 (etapa 4): último passo do fluxo Sicaf + Consulta (+ Anexo): a janela de inclusão (sei-pedidos.js) oferece
  // "Criar Folha de Encaminhamento" quando incluiu o Sicaf e a Consulta (só aparece na CGOC, onde este código roda).
  ExtensaoIFTO.folhaEncaminhamentoPasso = {
    // v0.55.2: também depois de incluir o PDF do Instrumento de Cobrança (item "Anexo"), se o Sicaf e a Consulta já estão
    // no processo depois da última Folha (lida = a árvore de antes da inclusão).
    quer: (itens, lida) => {
      // v0.55.4: vale o que entrou agora mais o que já estava; a Consulta pode ser a do TCU (a Folha aceita as duas).
      const tem = tipo => (itens || []).some(item => item.tipo === tipo)
      if (!tem('Sicaf') && !tem('Consulta') && !tem('Anexo')) return false
      const trecho = lida ? sicaf.trechoPendente(lida.documentos) : []
      const comPdf = (...tipos) => trecho.some(doc => doc.temArquivo && tipos.includes(sicaf.tipoNaArvore(doc.rotulo)))
      return (tem('Sicaf') || comPdf('sicaf')) && (tem('Consulta') || comPdf('consulta', 'tcu'))
    },
    abrir: () => abrir()
  }

  const apagarTarefa = () => navegador.storage.local.remove(regras.CHAVE_TAREFA)
  let janelaAberta = null

  async function abrir () {
    if (janelaAberta && janelaAberta.corpo && janelaAberta.corpo.isConnected) janelaAberta.fechar()
    const aberta = janela.abrir({ titulo: TITULO, conteudo: [criar('p', { textContent: 'Lendo os documentos do processo…' })], botoes: [{ texto: 'Cancelar', aoClicar: j => j.cancelar() }], aoCancelar: () => console.log(LOG, 'janela fechada pela pessoa; nada foi feito.') })
    janelaAberta = aberta
    try {
      const preparo = await preparar(aberta)
      if (aberta.cancelada) return
      mostrar(aberta, preparo)
    } catch (erro) {
      if (aberta.cancelada) return
      if (erro.cancelado) { log('a pessoa fechou a consulta da nota: a Folha não segue'); aberta.cancelar(); return }
      console.warn(LOG, 'não consegui preparar:', erro)
      aberta.mostrarAviso(erro.message)
    }
  }

  // ---------- Ler o processo (só leitura) ----------
  const refSei = doc => doc ? { id: doc.id, numero: sicaf.numeroSei(doc.rotulo) } : null
  const emTexto = ref => ref ? ref.numero : 'não encontrei'

  async function preparar (aberta) {
    let lida = await seiPedidos.esperarArvore(null, { continua: () => !aberta.cancelada })
    if (aberta.cancelada) return null
    if (!lida) throw new Error('Não consegui ler a árvore do processo. Abra um processo e espere a árvore aparecer.')
    // v0.44.0 (etapa 4): logo depois de incluir Sicaf e Consulta a árvore da tela pode ser a de antes; lê de novo no SEI.
    const endereco = document.getElementById('ifrArvore').getAttribute('src')
    if (endereco) {
      const nova = await seiPedidos.pedirAoSei(endereco).then(pagina => ExtensaoIFTO.sei.lerArvore(pagina.html)).catch(erro => { console.warn(LOG, 'não li a árvore de novo; uso a da tela:', erro && erro.message); return null })
      if (nova && nova.idProcesso === lida.idProcesso) lida = { ...lida, documentos: nova.documentos }
    }
    let documentos = lida.documentos
    const { ehFolha } = sicaf
    // Processo longo: sem Folha na pasta aberta, abre as pastas de antes (como o Sicaf faz).
    if (menuDocumento) {
      lida = await menuDocumento.arvoreComFolha(lida, ehFolha)
      documentos = lida.documentos
    }
    if (aberta.cancelada) return null
    const folhas = documentos.filter(ehFolha)
    const ultima = folhas[folhas.length - 1] || null
    const atestes = {}
    for (const doc of sicaf.trechoPendente(documentos).filter(doc => sicaf.tipoNaArvore(doc.rotulo) === 'ateste')) {
      atestes[doc.id] = await seiPedidos.lerAtesteDoSei(doc).catch(erro => { console.warn(LOG, 'não li o ateste', doc.rotulo, erro && erro.message); return [] })
    }
    if (aberta.cancelada) return null
    const situacao = sicaf.situacaoDoProcesso(documentos, { atestes })
    if (!situacao.notas.length) throw new Error('Não encontrei nota fiscal com PDF depois da última Folha de Encaminhamento.')
    const notas = []
    // v0.49.0 (spec ateste-nao-confiavel, etapa 4): a nota de empenho (PDF) no processo, achada pelo nome na árvore.
    let completaDoProcesso = null // as pastas abrem uma vez para todas as notas
    const procurador = ExtensaoIFTO.notaEmpenhoArvore.criar({
      notaEmpenho: ExtensaoIFTO.notaEmpenho,
      textoDoDocumento: async doc => (await seiPedidos.leituraDoDocumento(doc)).texto,
      arvoreDoTrecho: async () => lida,
      comPastasAnteriores: lidaAtual => (completaDoProcesso = completaDoProcesso || menuDocumento.arvoreCompletaOuMesma(lidaAtual)), // v0.55.2: o mesmo que o Sicaf (o empenho pode estar numa pasta fechada)
      criar
    })
    for (const nota of situacao.notas) {
      if (aberta.cancelada) return null
      const daNota = await dadosDaNota(nota, documentos, procurador)
      // v0.55.2 (teste no processo 23236.021488/2026-98): toda nota depois da última Folha vem marcada na janela; a que
      // tem "Cancelamento" na árvore vem desmarcada, com o motivo. A pessoa decide quais entram.
      daNota.cancelamento = refSei(sicaf.cancelamentoDaNota(documentos, nota))
      daNota.marcada = !daNota.cancelamento
      conferirComPdf(daNota)
      notas.push(daNota)
    }
    let modeloHtml = ''
    let folhaLida = null
    if (ultima) {
      modeloHtml = (await seiPedidos.pedirAoSei(ultima.link)).html
      folhaLida = regras.lerFolha(modeloHtml)
      if (!folhaLida) throw new Error(`Não encontrei a tabela da Folha ${sicaf.numeroSei(ultima.rotulo) || ''} para usar de modelo. Abra essa Folha e confira a tabela.`)
    }
    // A prévia (avisos da montagem) é refeita na janela quando a pessoa escolhe entre o PDF do empenho e o ateste (D9).
    const marcadas = notas.filter(nota => nota.marcada)
    const previa = marcadas.length ? prever({ modeloHtml, notas: marcadas, tipoConsulta: tipoDasNotas(marcadas) }) : { avisos: [] }
    if (previa.erro) throw new Error(previa.erro)
    console.log(LOG, 'dados lidos (sem senhas):', { notas: notas.map(n => ({ numero: n.numero, marcada: n.marcada, cancelada: emTexto(n.cancelamento), nota: emTexto(n.seiNota), empresa: n.empresa, emissao: n.emissao, empenho: n.empenho, ateste: emTexto(n.ateste), sicaf: emTexto(n.sicaf), consulta: emTexto(n.consulta) })), modelo: ultima ? ultima.rotulo : 'nenhuma Folha no processo', avisos: notas.flatMap(n => n.avisos) })
    return { lida, ultima, folhaLida, notas, modeloHtml, procurador }
  }

  // D7: a coluna segue a Consulta feita; notas com Consultas diferentes: vale a primeira.
  const tiposDasNotas = notas => [...new Set(notas.map(nota => nota.tipoConsulta).filter(Boolean))]
  const tipoDasNotas = notas => tiposDasNotas(notas)[0] || 'simples'
  const prever = ({ modeloHtml, notas, tipoConsulta }) => modeloHtml ? regras.montarFolha(modeloHtml, { notas, tipoConsulta, hoje: new Date() }) : { avisos: [] }

  // v0.60.19: o PDF do Instrumento de Cobrança desta nota, no Anexo do processo; null = não há, não abriu ou é de outra nota.
  async function lerIcDoProcesso (nota, documentos, docNota) {
    const { anexoComPdf } = sicaf.anexosDaNota(documentos, nota.numeroIc, nota.fornecedor, docNota)
    if (!anexoComPdf) return null
    try {
      const ic = regrasIc.lerPdfDoIc((await seiPedidos.leituraDoDocumento(anexoComPdf)).texto)
      const serve = ic && ic.numero === ajudas.semZeros(nota.numeroIc)
      log('nota', nota.numeroIc, serve ? '- data do Instrumento de Cobrança:' : '- o Anexo não serve:', anexoComPdf.rotulo, ic ? `(número ${ic.numero}, emissão ${ic.emissao})` : '(não reconheci o PDF)')
      return serve ? ic : null
    } catch (erro) { log.erro('não li o Instrumento de Cobrança', anexoComPdf.rotulo, erro && erro.message); return null }
  }
  // Tudo o que a linha da Folha precisa de uma nota. O que não for achado fica vazio e vira aviso amarelo.
  async function dadosDaNota (nota, documentos, procurador) {
    const avisos = [] // desta nota: só entram na janela se ela estiver marcada
    const rotulo = `${nota.numeroIc || nota.numero || '?'}`
    const docNota = documentos.find(doc => doc.id === nota.id)
    let texto = ''
    let lido = null
    let doIc = null
    try {
      if (!docNota || !docNota.link) throw new Error('o documento da nota está sem o endereço do arquivo na árvore')
      const leitura = await seiPedidos.leituraDoDocumento(docNota)
      texto = leitura.texto
      lido = regrasIc.lerNotaParaIc(texto, leitura.itens)
      // v0.60.19: nota em imagem: a data está no PDF do Instrumento de Cobrança do processo.
      if (!String(texto || '').trim()) doIc = await lerIcDoProcesso(nota, documentos, docNota)
      // v0.60.18: sem ele, a mesma leitura do Instrumento de Cobrança (guardada, site oficial ou OCR).
      if (!String(texto || '').trim() && !doIc) lido = await ExtensaoIFTO.notasDoProcesso.lerNotaEmImagem(nota) || lido
      if (lido && lido.doOcr && lido.emissao) avisos.push(`Nota ${rotulo}: data lida da imagem. Confira.`)
    } catch (erro) {
      if (erro && erro.cancelado) throw erro
      console.warn(LOG, 'não li o PDF da nota', rotulo, '-', erro && erro.message)
      avisos.push(`Nota ${rotulo}: não li o PDF; confira a data de emissão e o número na Folha.`)
    }
    const nota2 = lido && lido.modelo ? lido : null
    const emissao = doIc ? doIc.emissao : nota2 ? nota2.emissao : ''
    if (!emissao && !avisos.length) avisos.push(`Nota ${rotulo}: não li a data de emissão.`)
    const empresa = String((nota.ateste && nota.ateste.empresa) || nota.fornecedor || '').toUpperCase()
    // D9: o PDF da nota de empenho vale mais que o ateste; o que diferir é escolhido pela pessoa na janela (valor do PDF marcado).
    let empenhoPdf = null
    try { empenhoPdf = await procurador.procurar(nota, texto) } catch (erro) { log.erro('não procurei a nota de empenho', rotulo, erro) }
    // v0.55.4: o nome pode estar só no ateste, só na nota ou só no empenho; o Sicaf e a Consulta são procurados por todos.
    const doEmpenho = (empenhoPdf && empenhoPdf.escolhido && empenhoPdf.escolhido.empresa) || ''
    const nomes = [...new Set([empresa, nota.fornecedor, doEmpenho].filter(Boolean))]
    if (!nomes.length) avisos.push(`Nota ${rotulo}: não encontrei o nome da empresa.`)
    const atesteDoc = nota.ateste ? documentos.find(doc => doc.id === nota.ateste.idAteste) : null
    if (!atesteDoc) avisos.push(`Nota ${rotulo}: não encontrei o ateste.`)
    // O documento com PDF vale antes do vazio (Consulta do Simples vazia e TCU com PDF: vai o TCU).
    const buscas = [true, false].flatMap(soComPdf => nomes.map(nome => sicaf.jaTemNoTrecho(documentos, { nome, doc: docNota, tipo: 'nota' }, { soComPdf })))
    const sicafDoc = buscas.map(busca => busca.sicaf).find(Boolean) || null
    if (!sicafDoc) avisos.push(`Nota ${rotulo}: não encontrei o Sicaf de ${nomes[0] || 'a empresa'}.`)
    const comConsulta = buscas.find(busca => busca.simples || busca.tcu)
    const consultaDoc = comConsulta ? comConsulta.simples || comConsulta.tcu : null
    if (!consultaDoc) avisos.push(`Nota ${rotulo}: não encontrei a Consulta (Simples Nacional ou TCU).`)
    const empenho = sicaf.empenhoDaNota(nota.ateste, nota) || sicaf.empenhosDoTexto(texto)[0] || ''
    // v0.55.7: o documento do empenho vem só da busca comum (a mesma das janelas do Sicaf e das notas); a Folha não procura de novo.
    const empenhoDoc = documentoDoEmpenho(empenhoPdf, empenho)
    const deAteste = { empresa, empenho, empenhoSei: refSei(empenhoDoc) }
    return {
      avisos,
      deAteste,
      empenhoPdf,
      empresa,
      emissao,
      numero: regras.numeroParaFolha({ chaveNfse: nota2 ? nota2.chaveNfse : '', rotulo: nota.rotulo, numero: (nota2 && nota2.numero) || nota.numeroIc || nota.numero || '' }),
      seiNota: refSei(docNota),
      ateste: refSei(atesteDoc),
      consumoImediato: Boolean(nota.ateste && nota.ateste.consumoImediato),
      sicaf: refSei(sicafDoc),
      consulta: refSei(consultaDoc),
      tipoConsulta: comConsulta ? (comConsulta.simples ? 'simples' : 'tcu') : '',
      empenho,
      empenhoSei: refSei(empenhoDoc)
    }
  }

  // D9: o documento do empenho do ateste entre os PDFs que a busca comum leu; null = a busca não o achou.
  function documentoDoEmpenho (empenhoPdf, empenho) {
    const alvo = regras.empenhoCurto(empenho)
    const achado = alvo && empenhoPdf && empenhoPdf.achados.find(item => regras.empenhoCurto(item.empenho.numero) === alvo)
    return achado ? achado.empenho.doc : null
  }

  // ---------- Nota de empenho (D9) ----------
  // O PDF do empenho vale mais que o ateste (D2): em cada campo que os dois dizem diferente (empresa, número do empenho),
  // o valor do PDF vem escolhido e a pessoa pode trocar na janela. Nada é escrito antes do clique em "Criar Folha".
  function aplicarEscolha (nota) {
    const pdf = nota.empenhoPdf && nota.empenhoPdf.escolhido
    const ateste = nota.deAteste
    const pdfEmpresa = pdf && pdf.empresa && (!ateste.empresa || (nota.diferencas.empresa && nota.escolha.empresa === 'pdf'))
    const pdfNumero = pdf && (!ateste.empenho || (nota.diferencas.numero && nota.escolha.numero === 'pdf'))
    nota.empresa = pdfEmpresa ? pdf.empresa : ateste.empresa
    nota.empenho = pdfNumero ? pdf.numero : ateste.empenho
    nota.empenhoSei = pdfNumero ? refSei(pdf.doc) : ateste.empenhoSei
    // v0.55.6: empenho de outro processo, digitado pela pessoa: vai para a coluna como ela informou.
    nota.empenhoDigitado = (nota.empenhoPdf && nota.empenhoPdf.foraDoProcesso) || null
    // v0.55.2: vários empenhos marcados na janela: a coluna do empenho leva todos, cada um com o seu documento.
    nota.empenhosVarios = pdfNumero && pdf.partes ? pdf.partes.map(parte => ({ numero: parte.numero, sei: refSei(parte.doc) })) : null
  }
  function conferirComPdf (nota) {
    const pdf = nota.empenhoPdf && nota.empenhoPdf.escolhido
    nota.diferencas = ExtensaoIFTO.notaEmpenho.diferencasComEmpenho(pdf, { empresa: nota.deAteste.empresa, numero: nota.deAteste.empenho })
    nota.escolha = { empresa: 'pdf', numero: 'pdf' }
    aplicarEscolha(nota)
    const rotulo = nota.numeroIc || nota.numero || '?'
    if (!pdf) log('nota', rotulo, '- sem PDF da nota de empenho: valem o ateste e a nota')
    else log('nota', rotulo, '- nota de empenho', pdf.numero, 'empresa', nota.diferencas.empresa ? 'diferente do ateste' : 'igual', ', número', nota.diferencas.numero ? 'diferente do ateste (' + nota.deAteste.empenho + ')' : 'igual', '- escolhido o do PDF')
  }
  // Bloco da janela de uma nota: aviso e campo do número SEI (se não achou), escolha entre dois empenhos e, em cada campo
  // diferente, "nota de empenho" ou "ateste".
  function blocoDaNota (nota, procurador, aoMudar) {
    const raiz = criar('div', {})
    const escolhas = criar('div', {})
    const prefixo = `Nota ${regras.numeroNaFolha(nota.numero) || '?'}: `
    function desenhar () {
      const pdf = nota.empenhoPdf && nota.empenhoPdf.escolhido
      const linhas = []
      for (const [campo, nome, doPdf, doAteste] of [['empresa', 'Empresa', pdf && pdf.empresa, nota.deAteste.empresa], ['numero', 'Empenho', pdf && pdf.numero, nota.deAteste.empenho]]) {
        if (!nota.diferencas[campo]) continue
        linhas.push(criar('p', { className: 'aviso amarelo', textContent: `${prefixo}${nome.toLowerCase()} diferente entre a nota de empenho e o ateste. Escolha:` }))
        for (const [origem, valor, texto] of [['pdf', doPdf, 'nota de empenho'], ['ateste', doAteste, 'ateste']]) {
          const marca = criar('input', { type: 'radio', name: `${campo}-${nota.id}`, checked: nota.escolha[campo] === origem })
          marca.addEventListener('change', () => { if (!marca.checked) return; nota.escolha[campo] = origem; aplicarEscolha(nota); log('nota', nota.numero || '?', '- a pessoa escolheu', nome.toLowerCase(), 'do', texto); aoMudar() })
          linhas.push(criar('label', { className: 'escolha' }, [marca, ` ${valor} (${texto})`]))
        }
      }
      escolhas.replaceChildren(...linhas)
    }
    desenhar()
    const depoisDoBloco = () => { conferirComPdf(nota); desenhar(); aoMudar() }
    if (nota.empenhoPdf) raiz.append(procurador.bloco(nota.empenhoPdf, depoisDoBloco))
    raiz.append(escolhas)
    return raiz
  }

  // ---------- Janela ----------
  function mostrar (aberta, preparo) {
    const { lida, ultima, folhaLida, notas, modeloHtml, procurador } = preparo
    const conteudo = [criar('p', { textContent: ultima ? `A extensão copia a última Folha (${sicaf.numeroSei(ultima.rotulo) || ultima.rotulo}) e escreve estes dados no editor, sem salvar:` : 'Não há Folha de Encaminhamento neste processo. Digite o número SEI de uma Folha de outro processo, para servir de modelo:' })]
    let campoModelo = null
    if (!ultima) {
      campoModelo = criar('input', { type: 'text', placeholder: 'Número SEI da Folha modelo (ex.: 3376780)', size: 30 })
      conteudo.push(criar('p', {}, [campoModelo]))
    }
    const lista = criar('ul')
    const zonaDosAvisos = criar('div', {})
    // Lista das notas e avisos: refeitos quando a pessoa marca uma nota ou escolhe entre a nota de empenho e o ateste (D9).
    const blocos = new Map()
    const desenhar = () => {
      const marcadas = notas.filter(nota => nota.marcada)
      const tipoConsulta = tipoDasNotas(marcadas)
      lista.replaceChildren(...notas.map(nota => {
        const caixa = criar('input', { type: 'checkbox', checked: nota.marcada })
        caixa.addEventListener('change', () => { nota.marcada = caixa.checked; log('nota', nota.numero || '?', nota.marcada ? '- marcada pela pessoa' : '- desmarcada pela pessoa'); desenhar() })
        const motivo = nota.cancelamento ? ` · cancelada (documento ${emTexto(nota.cancelamento)})` : ''
        return criar('li', {}, [criar('label', { className: 'escolha' }, [caixa, ` Nota ${regras.numeroNaFolha(nota.numero) || '?'} (SEI ${emTexto(nota.seiNota)}) – ${nota.empresa || 'empresa não lida'} – emitida em ${nota.emissao || '?'} · ateste ${emTexto(nota.ateste)} · Sicaf ${emTexto(nota.sicaf)} · ${regras.cabecalhoDaConsulta(nota.tipoConsulta || tipoConsulta).toLowerCase()} ${emTexto(nota.consulta)} · empenho ${nota.empenhoDigitado ? nota.empenhoDigitado.numero + ' (outro processo)' : nota.empenho ? regras.empenhoCurto(nota.empenho) : 'não encontrei'}${motivo}`])])
      }))
      for (const [nota, bloco] of blocos) bloco.hidden = !nota.marcada
      const avisos = marcadas.flatMap(nota => nota.avisos)
      if (tiposDasNotas(marcadas).length > 1) avisos.push('As notas têm Consultas diferentes (Simples Nacional e TCU): o cabeçalho da coluna segue a da primeira nota.')
      const previa = marcadas.length ? prever({ modeloHtml, notas: marcadas, tipoConsulta }) : { avisos: ['Marque ao menos uma nota.'] }
      zonaDosAvisos.replaceChildren(...[...avisos, ...(previa.avisos || [])].map(texto => criar('p', { className: 'aviso amarelo', textContent: texto })))
    }
    for (const nota of notas.filter(nota => nota.empenhoPdf)) blocos.set(nota, blocoDaNota(nota, procurador, desenhar))
    desenhar()
    conteudo.push(lista)
    conteudo.push(...blocos.values())
    conteudo.push(criar('p', { className: 'apoio', textContent: 'Até você clicar em Salvar no editor, a nova Folha continua com os valores da antiga. A extensão nunca salva nem assina.' }), zonaDosAvisos)
    aberta.trocarConteudo(conteudo)
    aberta.trocarBotoes([
      { texto: 'Cancelar', aoClicar: j => j.cancelar() },
      {
        texto: 'Criar Folha de Encaminhamento',
        tipo: 'principal',
        aoClicar: j => {
          let modelo = ultima
          if (!ultima) {
            const numero = ajudas.soDigitos(campoModelo.value)
            if (numero.length < 6) { campoModelo.focus(); return }
            // Folha de outro processo (D6/D10): só o número SEI; o SEI copia o texto dela para o documento novo.
            modelo = { id: null, rotulo: `Folha de Encaminhamento (${numero})`, feitoNoSei: true, semConteudo: false, linkCadastro: '' }
          }
          const escolhidas = notas.filter(nota => nota.marcada)
          if (!escolhidas.length) return
          criarFolha(j, lida, modelo, ultima ? folhaLida : null, escolhidas, tipoDasNotas(escolhidas))
        }
      }
    ])
  }

  // ---------- Criar (escreve no SEI: confirmado pelo clique) ----------
  async function criarFolha (aberta, lida, modelo, folhaLida, notas, tipoConsulta) {
    const fluxo = ExtensaoIFTO.duplicarDocumentoFluxo
    if (!fluxo) { console.warn(LOG, 'o código de duplicar documento não está carregado.'); aberta.trocarConteudo([criar('p', { className: 'aviso vermelho', textContent: 'Não consegui duplicar a Folha: recarregue a página do SEI (F5) e tente de novo.' })]); return }
    const primeira = folhaLida && folhaLida.linhas[0]
    const tarefa = regras.criarTarefa({ idProcesso: lida.idProcesso, modelo: primeira ? { nota: primeira.nota, competencia: primeira.competencia } : null, notas, tipoConsulta, processoNovo: !folhaLida })
    if (!tarefa) { aberta.trocarConteudo([criar('p', { className: 'aviso vermelho', textContent: 'Faltam dados para criar a Folha.' })]); return }
    try {
      await navegador.storage.local.set({ [regras.CHAVE_TAREFA]: tarefa })
    } catch (erro) {
      console.warn(LOG, 'não consegui guardar a tarefa:', erro && erro.message)
      aberta.trocarConteudo([criar('p', { className: 'aviso vermelho', textContent: 'Não consegui criar a Folha. Atualize a página (F5) e tente de novo.' })])
      return
    }
    console.log(LOG, 'tarefa guardada (vale 10 minutos); duplicando', modelo.rotulo)
    aberta.fechar()
    // × ou Cancelar na janela da duplicação (ou erro nela) apaga a tarefa: a extensão não escreve depois.
    fluxo.duplicar(lida, modelo, apagarTarefa, { nivel: 'publico' })
  }
})()
