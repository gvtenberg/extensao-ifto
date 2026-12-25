// v0.62.0 (spec enviar-empenhos-fornecedores): botão e janela "Enviar empenhos". Lê os documentos do processo e mostra
// uma empresa por bloco; o e-mail é sempre conferido e enviado pela pessoa, na tela do SEI. Nunca clica em Enviar.
(async function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  if (window.top !== window) return
  if (!(await ExtensaoIFTO.sei.ligadaNoSei())) return
  const { sei, configuracoes, barra, seiPedidos, janela, ajudas, conferirDocumento, sicafCertidoes, envioEmpenho: regras, atrasoEmpenho, enviarEmpenhosLeitura, enviarEmpenhosEntrega: entrega, enviarEmpenhosEnvio: envio } = ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('enviar empenhos')
  const unidade = sei.unidadeDaPagina()
  const quadroArvore = document.getElementById('ifrArvore')
  if (!barra || !unidade || !quadroArvore) return
  const { criar } = janela
  let opcoes = await configuracoes.lerConfiguracoes()
  let ultimaTela = null // a da última janela aberta

  const TITULO = 'Enviar empenhos'
  const TIPO_DO_PROCESSO = 'financas: execucao financeira'
  const ID = 'enviar-empenhos'
  const ESTILO = `
    .empresa h2 { margin: 0; font-size: 15px; }
    .empresa h3 { margin: 6px 0 0; font-size: 13px; }
    .lista { margin: 0; padding-left: 18px; }
    .apoio { font-size: 12px; margin: 0; }
    .motivo { margin: 0 0 2px 24px; font-size: 12px; color: var(--texto-2); }
    .motivo.atrasado { color: var(--pendente); font-weight: 600; }
    .recuo { margin-left: 24px; }
    .falta { position: sticky; bottom: 0; }
    .campo { display: grid; gap: 2px; font-size: 13px; }
    .campo input, .campo textarea { font: inherit; font-size: 13px; padding: 4px 6px; border: 1px solid var(--borda-forte); border-radius: 6px; }
  `
  barra.botao(ID, { texto: TITULO, titulo: 'Enviar os empenhos de material às empresas pelo e-mail do SEI', ordem: 18, aoClicar: () => abrir() })

  // D6: "Automática" só no almoxarifado. v0.65.2 (E2): em processo de execução financeira e, nos outros, quando a árvore
  // mostra um empenho ou tem pasta fechada (o empenho pode estar nela).
  function ligado (lida) {
    if (!lida || !sei.funcaoLigada(opcoes, 'enviarEmpenhos', unidade)) return false
    if (opcoes.enviarEmpenhos === 'sempre') return true
    return ajudas.semAcento(lida.tipoProcesso).toLowerCase().trim() === TIPO_DO_PROCESSO ||
      lida.documentos.some(doc => regras.tipoNoEnvio(doc) === 'empenho') ||
      ExtensaoIFTO.menuDocumento.pastasFechadas(lida.documentos).length > 0
  }
  const atualizar = () => barra.mostrar(ID, ligado(seiPedidos.arvoreAberta()))

  const paragrafo = (texto, classe = '') => criar('p', { className: classe, textContent: texto })
  const aviso = (texto, cor = 'amarelo') => paragrafo(texto, 'aviso ' + cor)
  const itens = lista => criar('ul', { className: 'lista' }, lista.map(texto => criar('li', { textContent: texto })))

  // "Pesquisei as pastas 29 e 30 de 30."; '' em processo sem pastas.
  function linhaDasPastas ({ todas, pesquisadas }) {
    if (!todas.length) return ''
    const quais = pesquisadas.length > 6 ? `${pesquisadas.length} pastas` : `${pesquisadas.length > 1 ? 'as pastas' : 'a pasta'} ${ajudas.listaEmTexto(pesquisadas.map(String))}`
    return `Pesquisei ${quais} de ${todas.length}.`
  }

  // O que a pessoa marcou ou digitou fica em tela.escolhas e vale quando a janela é montada de novo.
  const escolhido = (tela, chave, padrao) => tela.escolhas.has(chave) ? tela.escolhas.get(chave) : padrao

  // Caixa de marcar com o motivo embaixo; marcar ou desmarcar monta a janela de novo.
  function caixa (tela, chave, padrao, texto, { motivo = '', classe = '', classeDoMotivo = '' } = {}) {
    const campo = criar('input', { type: 'checkbox', checked: escolhido(tela, chave, padrao) })
    campo.dataset.chave = chave
    campo.addEventListener('change', () => { tela.escolhas.set(chave, campo.checked); tela.recado = ''; mostrar(tela) })
    return [criar('label', { className: 'escolha ' + classe }, [campo, texto]), motivo ? paragrafo(motivo, 'motivo ' + classeDoMotivo) : null]
  }
  // Campo de texto; digitar não monta a janela de novo (o cursor fica no lugar).
  function campoDeTexto (tela, chave, padrao, rotulo, { linhas = 0, aoMudar = null } = {}) {
    const campo = criar(linhas ? 'textarea' : 'input', linhas ? { rows: linhas } : { type: 'text' })
    campo.value = escolhido(tela, chave, padrao)
    campo.dataset.chave = chave
    campo.addEventListener('input', () => { tela.escolhas.set(chave, campo.value); tela.recado = ''; tela.atualizarRodape() })
    if (aoMudar) campo.addEventListener('change', () => aoMudar(campo.value))
    return criar('label', { className: 'campo' }, [rotulo, campo])
  }

  // Edital, Termo de Referência ou Aviso: o que vem marcado está em regras.motivoDoDocumento. nome '' = sem aviso de falta.
  function documentosDoProcesso (tela, tipo, lista, nome) {
    if (!lista.length) return nome ? [aviso(`Não encontrei o ${nome}.`)] : []
    return lista.flatMap(documento => {
      const motivo = regras.motivoDoDocumento(tipo, documento, lista, tela.compra)
      return caixa(tela, `${tipo}:${documento.doc.id}`, !motivo, documento.doc.rotulo, { motivo })
    })
  }
  const marcadosDe = (tela, tipo, lista) => lista.filter(documento => escolhido(tela, `${tipo}:${documento.doc.id}`, !regras.motivoDoDocumento(tipo, documento, lista, tela.compra)))

  const unidadeDaConfiguracao = () => conferirDocumento.acharUnidade(opcoes.unidades, unidade)
  const emailDaUnidade = () => sicafCertidoes.emailDoSetor('', unidadeDaConfiguracao())

  // E-mails guardados da área requisitante.
  const emailsDaArea = area => (opcoes.empenhoAreas.find(item => regras.chaveDaArea(item.area) === regras.chaveDaArea(area)) || {}).emails || []
  async function guardarEmailsDaArea (area, texto) {
    const emails = ajudas.extrairEmails(texto)
    const outras = opcoes.empenhoAreas.filter(item => regras.chaveDaArea(item.area) !== regras.chaveDaArea(area))
    opcoes = { ...opcoes, empenhoAreas: emails.length ? [...outras, { area, emails }] : outras }
    try {
      await configuracoes.gravarConfiguracoes(opcoes)
      log('e-mails da área requisitante guardados:', emails.length)
    } catch (erro) { log.erro('não consegui guardar o e-mail da área:', erro.message) }
  }

  // Tudo de uma empresa, com as marcas da pessoa: o que a janela mostra e o que o e-mail usa.
  function montarEmpresa (tela, empresa) {
    const { dados } = tela
    const chave = empresa.cnpj
    const empenhos = empresa.empenhos.map(nota => ({ ...nota, marcadoPelaPessoa: escolhido(tela, `empenho:${chave}:${nota.numero}`, nota.marcado) }))
    const marcados = empenhos.filter(nota => nota.marcadoPelaPessoa)
    // Sem nenhum marcado, as atas ficam como se todos os de material estivessem.
    const { dispensa, pregao } = tela.compra
    const atas = regras.atasDaEmpresa(empresa, dados.atas, marcados.length ? marcados : empenhos.filter(nota => nota.tipo === 'material'), { pregao })
      .map(linha => ({ ...linha, escolhida: escolhido(tela, `ata:${chave}:${linha.ata.doc.id}`, linha.marcado) }))
    const propostas = regras.propostasDaEmpresa(empresa, dados.propostas)
      .map(linha => ({ ...linha, escolhida: escolhido(tela, `proposta:${chave}:${linha.proposta.doc.id}`, linha.marcado) }))
    const enderecos = (tela.enderecos.get(chave) || []).map(endereco => ({ ...endereco, escolhido: escolhido(tela, `endereco:${chave}:${endereco.email}`, endereco.marcado) }))
    const marcadosDoFornecedor = enderecos.filter(endereco => endereco.escolhido).map(endereco => endereco.email)
    const digitados = marcadosDoFornecedor.length ? [] : ajudas.extrairEmails(escolhido(tela, `digitado:${chave}`, ''))
    // v0.66.0 (etapa 9): a área de quem pediu também vale para o empenho atrasado (cópia da cobrança).
    const cobranca = entrega.cobrancaDaEmpresa(tela, empresa, enderecos)
    const areas = regras.areasDaEmpresa(empresa, [...marcados, ...cobranca.marcadas.map(linha => linha.nota)], dados.pedidos).map(area => ({
      area,
      emails: ajudas.extrairEmails(escolhido(tela, `area:${regras.chaveDaArea(area)}`, emailsDaArea(area).join('; ')))
    }))
    const copias = ajudas.semRepetirEmails([opcoes.empenhoEmailAlmoxarifado, emailDaUnidade(), ...areas.flatMap(area => area.emails)].filter(Boolean))
      .map(email => ({ email, escolhida: escolhido(tela, `copia:${chave}:${email}`, true) }))
    const semEnvio = regras.semEnvio(empresa)
    const situacao = tela.situacoes.get(chave) || semEnvio || (dados.emailsSemLer ? 'Não consegui conferir o envio' : 'A enviar')
    const marcada = escolhido(tela, `empresa:${chave}`, !semEnvio && marcados.length > 0)
    const precos = dispensa
      ? regras.conferirPrecosDaProposta(marcados, propostas.filter(linha => linha.escolhida).map(linha => linha.proposta.texto))
      : regras.conferirPrecos(empresa, marcados, atas, dados.pedidos)
    return { precos, empresa, empenhos, marcados, atas, propostas, enderecos, fornecedor: [...marcadosDoFornecedor, ...digitados], areas, copias, situacao, marcada, cobranca }
  }

  // v0.65.2: na dispensa, a proposta fica no lugar das atas.
  function propostasNoBloco (tela, { empresa, propostas }) {
    return [
      criar('h3', { textContent: 'Proposta' }),
      ...propostas.flatMap(linha => caixa(tela, `proposta:${empresa.cnpj}:${linha.proposta.doc.id}`, linha.marcado, linha.proposta.doc.rotulo, { motivo: linha.motivo })),
      propostas.some(linha => linha.proposta.cnpjs.length) ? null : aviso('Não encontrei a proposta desta empresa.')
    ]
  }
  function atasNoBloco (tela, { empresa, atas }) {
    return [
      criar('h3', { textContent: 'Atas' }),
      ...atas.flatMap(linha => [
        ...caixa(tela, `ata:${empresa.cnpj}:${linha.ata.doc.id}`, linha.marcado, `Ata ${linha.ata.numero || 'sem número'} (${linha.ata.sei || 'sem nº SEI'})`, { motivo: linha.motivo }),
        linha.aviso ? aviso(linha.aviso, linha.cor) : null
      ]),
      ...(atas.length ? [] : [aviso('Não encontrei a ata desta empresa.')])
    ]
  }

  function blocoDaEmpresa (tela, bloco) {
    const { empresa, empenhos, enderecos, areas, copias, situacao, cobranca } = bloco
    // v0.66.0 (etapa 9): o empenho já enviado diz desde quando e até quando.
    const ui = { caixa, campoDeTexto, paragrafo, mostrar }
    const entregaDe = numero => cobranca.linhas.find(linha => linha.nota.numero === numero)
    const chave = empresa.cnpj
    return criar('div', { className: 'cartao empresa' }, [
      ...caixa(tela, `empresa:${chave}`, bloco.marcada, criar('h2', { textContent: empresa.nome })),
      paragrafo(`${ajudas.formatarCnpj(chave)} · ${situacao}`, 'apoio'),
      criar('h3', { textContent: 'Empenhos' }),
      ...empenhos.flatMap(nota => [
        ...caixa(tela, `empenho:${chave}:${nota.numero}`, nota.marcado, `${nota.numero} · ${nota.valor ? 'R$ ' + nota.valor : 'valor não lido'}`, { motivo: (entregaDe(nota.numero) && atrasoEmpenho.linhaDaSituacao(entregaDe(nota.numero).situacao)) || nota.motivo, classeDoMotivo: entregaDe(nota.numero)?.situacao.atraso ? 'atrasado' : '' }),
        ...entrega.nosDaLinha(tela, cobranca, nota.numero, ui)
      ]),
      ...(tela.compra.dispensa ? propostasNoBloco : atasNoBloco)(tela, bloco),
      ...bloco.precos.map(preco => aviso(preco.texto, preco.cor)),
      criar('h3', { textContent: 'E-mail do fornecedor' }),
      ...enderecos.flatMap(endereco => caixa(tela, `endereco:${chave}:${endereco.email}`, endereco.marcado, endereco.email, { motivo: endereco.origens.join(', ') + (endereco.motivo ? ' – ' + endereco.motivo : '') })),
      enderecos.some(endereco => endereco.escolhido) ? null : campoDeTexto(tela, `digitado:${chave}`, '', 'E-mail do fornecedor (separe com ";")'),
      ...entrega.nosDaCobranca(tela, bloco, ui),
      ...areas.map(({ area }) => campoDeTexto(tela, `area:${regras.chaveDaArea(area)}`, emailsDaArea(area).join('; '), `E-mail de quem pediu: ${area || 'área requisitante'}`, {
        aoMudar: texto => guardarEmailsDaArea(area, texto).then(() => mostrar(tela))
      })),
      criar('h3', { textContent: 'Cópias' }),
      ...copias.flatMap(copia => caixa(tela, `copia:${chave}:${copia.email}`, true, copia.email))
    ])
  }

  function mostrar (tela) {
    const { dados, aberta } = tela
    if (aberta.cancelada) return
    const rolagem = aberta.corpo.scrollTop
    const foco = aberta.corpo.getRootNode().activeElement?.dataset?.chave
    // A compra do processo é uma só: pregão ou, v0.65.2, dispensa (o campo 'pregao' guarda o número dela).
    const dispensa = regras.ehDispensa(dados.empenhos)
    const numero = dispensa
      ? regras.dispensaDoProcesso(dados.empenhos, dados.avisos.map(documento => documento.numero).find(Boolean))
      : regras.pregaoDoProcesso(dados.editais.map(edital => edital.pregao).find(Boolean), dados.empenhos)
    tela.compra = { dispensa, pregao: numero }
    // Na dispensa o prazo é o do Termo marcado.
    const prazo = (dispensa ? marcadosDe(tela, 'termo', dados.termos) : dados.termos).map(termo => termo.prazo).find(Boolean)
    tela.lidos = { pregao: numero, prazo: prazo ? prazo.texto : '' }
    tela.documentosMarcados = () => [['edital', dados.editais], ['termo', dados.termos], ['aviso', dados.avisos]].flatMap(([tipo, lista]) => marcadosDe(tela, tipo, lista).map(documento => ({ tipo, documento })))
    const empresas = regras.empresasDosEmpenhos(regras.marcarEnviados(dados.empenhos, dados.emails), { atas: dados.atas, pregao: numero, dispensa })
    tela.enderecos ||= regras.enderecosDosFornecedores(empresas, [
      ...dados.atas.map(ata => ({ origem: ata.doc.rotulo, texto: ata.texto })),
      ...[...dados.pedidos, ...dados.solicitacoes].map(documento => ({ origem: documento.doc.rotulo, texto: documento.texto }))
    ])
    tela.blocos = empresas.map(empresa => montarEmpresa(tela, empresa))
    for (const bloco of tela.blocos) for (const preco of bloco.precos) log('preços:', preco.texto)
    const linha = linhaDasPastas(dados.pastas)
    const faltaPesquisar = dados.pastas.todas.length > dados.pastas.pesquisadas.length
    const semSetor = !emailDaUnidade()
    aberta.trocarConteudo([
      campoDeTexto(tela, 'pregao', numero, dispensa ? 'Dispensa Eletrônica' : 'Pregão'),
      campoDeTexto(tela, 'prazo', prazo ? prazo.texto : '', 'Prazo de entrega', { linhas: 3 }),
      prazo?.aviso ? aviso(prazo.aviso) : null,
      ...documentosDoProcesso(tela, 'edital', dados.editais, dispensa ? '' : 'Edital'),
      ...documentosDoProcesso(tela, 'termo', dados.termos, 'Termo de Referência'),
      ...documentosDoProcesso(tela, 'aviso', dados.avisos, ''),
      dispensa && regras.modeloCitaPregao(opcoes.empenhoEmailModelo) ? aviso('O texto cita pregão. Confira.') : null,
      semSetor ? ExtensaoIFTO.emailEmpresa.faltaOEmailDoSetor('Falta o e-mail do setor. ') : null,
      dados.emailsSemLer ? aviso('Não consegui ler um e-mail do processo: confira se os empenhos já foram enviados.') : null,
      entrega.semEmpresa(tela),
      ...tela.blocos.map(bloco => blocoDaEmpresa(tela, bloco)),
      ...(empresas.length ? [] : [paragrafo('Não encontrei empenhos nos documentos lidos.')]),
      ...dados.falhas.map(texto => aviso(texto)),
      ...dados.pastas.falharam.map(numero => aviso(`Não consegui abrir a pasta ${numero}.`)),
      dados.procuraParada ? aviso('Não procurei em todas as pastas.') : null,
      dados.anulados.length ? paragrafo(`Anulados, não incluídos: ${ajudas.listaEmTexto(dados.anulados)}.`, 'apoio') : null,
      linha ? paragrafo(linha, 'apoio') : null,
      faltaPesquisar ? paragrafo('Há pastas não pesquisadas: pode haver empenho mais antigo em atraso.', 'apoio') : null,
      tela.situacao
    ].filter(Boolean))
    // O rodapé muda quando se digita ou chega o endereço da tela de e-mail; o resto da janela fica como está.
    const desenharRodape = () => {
      const falta = tela.abrindo ? 'Abrindo…' : envio.oQueFalta(tela)
      tela.situacao.textContent = tela.recado || falta
      tela.situacao.hidden = !(tela.recado || falta)
      const doEnvio = envio.botoes(tela)
      aberta.trocarBotoes([
        { texto: 'Fechar', aoClicar: j => j.cancelar() },
        ...(faltaPesquisar && !tela.aberto ? [{ texto: 'Pesquisar em todo o processo', aoClicar: () => ler(tela, { tudo: true }) }] : []),
        ...doEnvio
      ])
      const principal = aberta.botoes.find(botao => botao.textContent === doEnvio.find(b => b.tipo === 'principal')?.texto)
      if (principal) principal.disabled = Boolean(falta)
    }
    tela.atualizarRodape = () => {
      if (aberta.cancelada || tela.lendo) return
      tela.blocos = empresas.map(empresa => montarEmpresa(tela, empresa))
      desenharRodape()
    }
    desenharRodape()
    envio.pedirEnderecos(tela, tela.atualizarRodape)
    aberta.corpo.scrollTop = rolagem
    if (foco) [...aberta.corpo.querySelectorAll('[data-chave]')].find(campo => campo.dataset.chave === foco)?.focus()
  }

  // Lê (ou lê mais) e monta a janela de novo. "Parar" fica com o que já foi lido.
  async function ler (tela, { tudo = false } = {}) {
    const { aberta } = tela
    const { outroProcesso, avisoDeOutroProcesso } = ExtensaoIFTO.emailEmpresa
    if (outroProcesso(tela.lida)) { log('outro processo aberto'); aberta.mostrarAviso(avisoDeOutroProcesso(tela.lida)); return }
    let parar = false
    tela.lendo = true
    const andamento = paragrafo('Lendo os documentos do processo…')
    andamento.setAttribute('role', 'status')
    aberta.trocarConteudo([andamento])
    aberta.trocarBotoes([{ texto: 'Parar', aoClicar: j => { parar = true; j.botoes[0].disabled = true; andamento.textContent = 'Parando…' } }])
    let dados
    try {
      dados = await tela.leitura.ler({ tudo, continua: () => !parar && !aberta.cancelada, aoAndar: texto => { andamento.textContent = texto } })
    } catch (erro) {
      log.erro('não consegui ler o processo:', erro.message)
      tela.lendo = false
      if (!aberta.cancelada) aberta.mostrarAviso('Não consegui ler o processo. Atualize a página (F5) e tente novamente.')
      return
    }
    tela.lendo = false
    if (aberta.cancelada) return
    if (dados.sessao) { aberta.mostrarAviso(dados.sessao); return }
    tela.dados = dados
    tela.prazos = await entrega.lerPrazos()
    if (aberta.cancelada) return
    tela.enderecos = null
    mostrar(tela)
  }

  function abrir () {
    const lida = seiPedidos.arvoreAberta()
    if (!lida) { janela.mensagemRapida('Espere o processo terminar de abrir e clique novamente.'); return }
    const tela = { lida, leitura: enviarEmpenhosLeitura.prepararLeitura(lida), escolhas: new Map(), situacoes: new Map(), links: new Map(), pedidos: new Set(), situacao: envio.linha() }
    tela.aberta = janela.abrir({ titulo: TITULO, estilo: ESTILO, aoCancelar: () => envio.cancelar(tela) })
    tela.montar = () => mostrar(tela)
    tela.dizer = texto => { tela.recado = texto; tela.atualizarRodape() }
    tela.texto = chave => tela.escolhas.get(chave) ?? tela.lidos[chave] ?? ''
    tela.contexto = () => ({ opcoes, emailDaUnidade: emailDaUnidade(), unidade })
    ultimaTela = tela
    ler(tela)
  }

  quadroArvore.addEventListener('load', () => setTimeout(atualizar, 300))
  configuracoes.quandoMudarem(novas => {
    const antes = JSON.stringify([opcoes.unidades, opcoes.empenhoEmailAlmoxarifado, opcoes.empenhoEmailModelo])
    opcoes = novas
    atualizar()
    // E-mail da unidade cadastrado com a janela aberta: monta de novo, já com a cópia.
    if (ultimaTela?.dados && !ultimaTela.lendo && antes !== JSON.stringify([novas.unidades, novas.empenhoEmailAlmoxarifado, novas.empenhoEmailModelo])) mostrar(ultimaTela)
  })
  atualizar()
})()
