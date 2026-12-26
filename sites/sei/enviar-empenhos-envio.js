// v0.62.0 (spec enviar-empenhos-fornecedores, D19): o rodapé de "Enviar empenhos": abre a tela de e-mail do SEI de uma
// empresa por vez e, quando ela fecha, confere nos e-mails novos do processo se o envio aconteceu. Nunca clica em Enviar.
(function () {
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { envioEmpenho: regras, atrasoEmpenho, emailEmpresa, enviarEmpenhosLeitura, seiPedidos, sei, janela, ajudas } = ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('enviar empenhos: e-mail')
  const navegador = globalThis.browser || globalThis.chrome

  const ABERTO = 'Aberto no SEI'
  // Um item é um e-mail: { bloco (a empresa), cobranca (true: o da entrega atrasada) }.
  const chaveDoItem = item => (item.cobranca ? 'cobranca:' : '') + item.bloco.empresa.cnpj
  const notasDe = ({ bloco, cobranca }) => cobranca ? bloco.cobranca.marcadas.map(linha => linha.nota) : bloco.marcados
  // Na cobrança entram também os endereços do primeiro envio que a pessoa deixou marcados.
  const fornecedorDe = ({ bloco, cobranca }) => !cobranca ? bloco.fornecedor : ajudas.semRepetirEmails([...bloco.fornecedor, ...bloco.cobranca.antigos.filter(antigo => antigo.escolhido).map(antigo => antigo.email)])
  const { outroProcesso, avisoDeOutroProcesso } = emailEmpresa

  // O endereço da tela de e-mail de cada e-mail da fila é pedido quando a janela aparece ou uma caixa muda: no clique a tela precisa abrir logo,
  // senão o navegador a bloqueia. tela.links: id do documento → endereço ('' = o SEI não tem; undefined = esperando).
  function pedirEnderecos (tela, aoChegar) {
    for (const item of fila(tela)) {
      const doc = notasDe(item)[0]?.doc
      if (!doc || tela.pedidos.has(doc.id)) continue
      tela.pedidos.add(doc.id)
      emailEmpresa.linkDoEmailDoDocumento(doc).then(link => tela.links.set(doc.id, link), erro => {
        log.erro('não achei a tela de e-mail de', doc.rotulo, '-', erro.message)
        tela.links.set(doc.id, '')
      }).then(aoChegar)
    }
  }

  // De cada empresa marcada, primeiro o empenho novo e depois a cobrança; a que está aberta no SEI espera.
  const fila = tela => tela.blocos.flatMap(bloco => [
    ...(bloco.marcada ? [{ bloco, cobranca: false }] : []),
    ...(bloco.cobranca.marcadas.length ? [{ bloco, cobranca: true }] : [])
  ])
  const proxima = tela => fila(tela).find(item => tela.situacoes.get(chaveDoItem(item)) !== ABERTO)

  // O que falta para abrir este e-mail; '' quando nada. A cobrança não precisa de pregão nem de prazo.
  function falta (tela, item) {
    const notas = notasDe(item)
    const link = tela.links.get(notas[0]?.doc.id)
    if (!notas.length) return 'Marque um empenho.'
    if (!item.cobranca && !tela.texto('pregao').trim()) return tela.compra.dispensa ? 'Digite a dispensa.' : 'Digite o pregão.'
    if (!item.cobranca && !tela.texto('prazo').trim()) return 'Digite o prazo de entrega.'
    if (!fornecedorDe(item).length) return 'Marque ou digite o e-mail do fornecedor.'
    if (link === undefined) return 'Aguarde a tela de e-mail do SEI…'
    if (!link) return 'Não encontrei a tela de e-mail deste empenho no SEI.'
    return ''
  }

  const anexo = (tipo, numero, numeroSei, doc) => ({ tipo, numero, sei: numeroSei, id: doc.id, doc })
  const anexoDoEmpenho = nota => anexo('empenho', nota.numero, sei.numeroSeiDoRotulo(nota.doc.rotulo), nota.doc)
  // Os anexos do empenho novo: empenhos, atas ou proposta e os documentos marcados.
  function anexosDoEmpenho (tela, bloco) {
    return [
      ...bloco.marcados.map(anexoDoEmpenho),
      ...bloco.atas.filter(linha => linha.escolhida).map(({ ata }) => anexo('ata', ata.numero, ata.sei, ata.doc)),
      // v0.65.2: na dispensa, a proposta fica no lugar das atas.
      ...bloco.propostas.filter(linha => linha.escolhida).map(({ proposta }) => anexo('proposta', '', proposta.sei, proposta.doc)),
      ...tela.documentosMarcados().map(({ tipo, documento }) => anexo(tipo, '', documento.sei, documento.doc))
    ]
  }
  // As cópias deste e-mail: as marcadas, sem as de uma área que só pediu o que vai no outro e-mail. doSetor: o
  // almoxarifado e a unidade, que vão nos dois.
  function copiasDe (bloco, areas, doSetor) {
    const minusculos = emails => new Set(emails.map(email => email.toLowerCase()))
    const deTodas = minusculos(bloco.areas.flatMap(area => area.emails))
    const ficam = minusculos([...doSetor, ...areas.flatMap(area => area.emails)])
    return bloco.copias.filter(copia => copia.escolhida && (!deTodas.has(copia.email.toLowerCase()) || ficam.has(copia.email.toLowerCase()))).map(copia => copia.email)
  }

  // Tudo que vai neste e-mail: { assunto, texto, destinatarios, anexos para a tela do SEI }.
  function emailDoItem (tela, item) {
    const { bloco, cobranca } = item
    const { opcoes, emailDaUnidade, unidade } = tela.contexto()
    const notas = notasDe(item)
    const doEnvio = new Set(regras.areasDaEmpresa(bloco.empresa, notas, tela.dados.pedidos).map(regras.chaveDaArea))
    const areas = bloco.areas.filter(area => doEnvio.has(regras.chaveDaArea(area.area)))
    const anexos = cobranca ? notas.map(anexoDoEmpenho) : anexosDoEmpenho(tela, bloco)
    const comum = { empresa: bloco.empresa.nome, processo: tela.lida.numero, almoxarifado: opcoes.empenhoEmailAlmoxarifado, emailDaUnidade, assinatura: opcoes.empenhoAssinatura, unidade }
    const montado = cobranca
      ? atrasoEmpenho.montarEmailDoAtraso(opcoes.empenhoAtrasoModelo, {
        ...comum,
        empenhos: bloco.cobranca.marcadas.map(({ nota, situacao }) => ({ numero: nota.numero, enviadoEm: situacao.enviadoEm, prazo: situacao.terminou, parcial: situacao.parcial }))
      })
      : regras.montarEmailDoEmpenho(opcoes.empenhoEmailModelo, {
        ...comum,
        dispensa: tela.compra.dispensa,
        pregao: tela.texto('pregao').trim(),
        prazo: tela.texto('prazo').trim(),
        empenhos: notas.map(nota => nota.numero),
        atas: ajudas.semRepetir(bloco.atas.filter(linha => !linha.motivo || linha.motivo === 'vencida').map(linha => linha.ata.numero).filter(Boolean)),
        contato: opcoes.empenhoContato,
        areas,
        anexos
      })
    return {
      ...montado,
      destinatarios: ajudas.semRepetirEmails([...fornecedorDe(item), ...copiasDe(bloco, areas, [opcoes.empenhoEmailAlmoxarifado, emailDaUnidade].filter(Boolean))]),
      anexos: anexos.map(({ id, sei: numeroSei, doc, tipo, numero }) => ({
        id: String(id),
        texto: `${numeroSei ? numeroSei + ' - ' : ''}${ajudas.semNumeroSei(doc.rotulo)}`,
        nome: `${tipo === 'ata' ? 'Ata ' + numero : tipo === 'empenho' ? numero : ajudas.semNumeroNoFim(doc.rotulo)}${numeroSei ? ` (${numeroSei})` : ''}`
      }))
    }
  }
  async function abrir (tela) {
    const item = proxima(tela)
    if (!item || tela.aberto || tela.abrindo) return
    if (outroProcesso(tela.lida)) return tela.dizer(avisoDeOutroProcesso(tela.lida))
    const notas = notasDe(item)
    const doc = notas[0].doc
    const endereco = tela.links.get(doc.id)
    const email = emailDoItem(tela, item)
    tela.abrindo = true
    tela.atualizarRodape()
    try {
      // Os e-mails que já estão no processo, para depois olhar só os novos; e a sessão.
      // Com o SEI lento, o navegador bloqueia a tela (o clique ficou para trás): o clique seguinte abre sem ler novamente.
      const lidoAntes = tela.bloqueado && tela.bloqueado.id === doc.id && Date.now() - tela.bloqueado.hora < 60000 ? tela.bloqueado.atual : null
      const [atual, semEmail] = lidoAntes ? [lidoAntes, false] : await Promise.all([seiPedidos.lerArvoreAtual(tela.lida), emailEmpresa.faltaEmailDaUnidade(doc, endereco)])
      tela.bloqueado = null
      if (tela.aberta.cancelada) return
      if (!atual) return tela.dizer(outroProcesso(tela.lida) ? avisoDeOutroProcesso(tela.lida) : 'A sessão do SEI terminou. Entre novamente.')
      if (semEmail) return tela.dizer('Esta unidade não tem e-mail cadastrado no SEI.')
      // v0.66.7: o envio anterior que não apareceu (SEI lento ou sem resposta) pode ter chegado depois: não abre outro igual.
      const anterior = tela.tentativas?.get(chaveDoItem(item))
      const mesmoEnvio = anterior && notas.every(nota => anterior.notas.some(outra => outra.numero === nota.numero))
      if (mesmoEnvio && await situacaoDoEnvio(tela, anterior, atual) === 'Enviado') {
        anotarSituacao(tela, item, notas, 'Enviado')
        return tela.dizer('')
      }
      const antes = mesmoEnvio ? anterior.antes : new Set([...tela.dados.lida.documentos, ...atual.documentos].map(outro => outro.id))
      const aberto = await emailEmpresa.abrirTelaDoEmail(endereco, {
        documento: String(doc.id), destinatarios: email.destinatarios, semEmpresa: false, assunto: email.assunto, texto: email.texto, anexos: email.anexos
      })
      if (!aberto.janela) {
        tela.bloqueado = { id: doc.id, atual, hora: Date.now() }
        return tela.dizer(aberto.falha)
      }
      log('tela de e-mail do SEI aberta ·', email.destinatarios.length, 'destinatário(s) ·', email.anexos.length, 'anexo(s)')
      tela.situacoes.set(chaveDoItem(item), ABERTO)
      tela.aberto = { item, notas, janela: aberto.janela, antes }
      tela.aberto.vigia = setInterval(() => { if (aberto.janela.closed) conferir(tela) }, 700)
      tela.dizer('')
    } catch (erro) {
      log.erro('não consegui abrir a tela de e-mail:', erro.message)
      tela.dizer('Não consegui abrir a tela de e-mail. Tente novamente.')
    } finally {
      tela.abrindo = false
      if (!tela.aberta.cancelada) tela.montar()
    }
  }

  // 'Enviado' | 'Não enviado' | 'Não consegui conferir o envio'. Só os e-mails que não estavam quando a tela abriu.
  async function situacaoDoEnvio (tela, { notas, antes }, lida = null) {
    try {
      const atual = lida || await seiPedidos.lerArvoreAtual(tela.lida)
      if (!atual) throw new Error('não li a árvore do processo')
      const novos = atual.documentos.filter(doc => doc.email && !antes.has(doc.id))
      const documentos = [...atual.documentos, ...tela.dados.lida.documentos]
      const emails = []
      for (const doc of novos) {
        if (!doc.link) throw new Error('e-mail novo sem endereço na árvore')
        emails.push(await enviarEmpenhosLeitura.lerEmail(doc, documentos))
      }
      log('e-mails novos no processo:', novos.length)
      // Só o número: o empenho já enviado antes não conta como enviado agora.
      return regras.marcarEnviados(notas.map(({ numero }) => ({ numero })), emails).some(nota => nota.enviadoEm) ? 'Enviado' : 'Não enviado'
    } catch (erro) {
      log.erro('não consegui conferir o envio:', erro.message)
      return 'Não consegui conferir o envio'
    }
  }

  function anotarSituacao (tela, item, notas, situacao) {
    tela.situacoes.set(chaveDoItem(item), situacao)
    tela.tentativas?.delete(chaveDoItem(item))
    // Enviado sai das marcadas; para enviar novamente, a pessoa marca.
    if (situacao !== 'Enviado') return
    const { cnpj } = item.bloco.empresa
    for (const chave of item.cobranca ? notas.map(nota => `atraso:${cnpj}:${nota.numero}`) : [`empresa:${cnpj}`]) tela.escolhas.set(chave, false)
  }

  // A tela do SEI fechou (ou a pessoa clicou em "Continuar").
  async function conferir (tela) {
    const aberto = tela.aberto
    if (!aberto || aberto.conferindo) return
    aberto.conferindo = true
    clearInterval(aberto.vigia)
    const situacao = await situacaoDoEnvio(tela, aberto)
    if (tela.aberta.cancelada) return
    tela.aberto = null
    anotarSituacao(tela, aberto.item, aberto.notas, situacao)
    if (situacao !== 'Enviado') (tela.tentativas ||= new Map()).set(chaveDoItem(aberto.item), aberto)
    if (situacao !== 'Não enviado') tela.abertas = (tela.abertas || 0) + 1
    log('situação depois de fechar:', situacao)
    tela.montar()
  }

  // Botão do rodapé e a linha do que falta.
  function botoes (tela) {
    if (tela.aberto) return [{ texto: 'Continuar', aoClicar: () => conferir(tela) }]
    const item = proxima(tela)
    if (!item) return []
    const texto = item.cobranca ? 'Abrir cobrança' : tela.abertas ? 'Abrir próximo' : 'Abrir e-mail'
    return [{ texto: `${texto}: ${item.bloco.empresa.nome}`, tipo: 'principal', aoClicar: () => abrir(tela) }]
  }
  function oQueFalta (tela) {
    if (tela.aberto) return 'Feche a tela de e-mail do SEI para continuar.'
    const item = proxima(tela)
    return item ? falta(tela, item) : ''
  }

  // × ou "Fechar": para de vigiar a tela do SEI e apaga o que foi guardado.
  function cancelar (tela) {
    if (!tela?.aberto) return
    clearInterval(tela.aberto.vigia)
    tela.aberto = null
    navegador.storage.local.remove('emailCertidao')
  }

  const linha = () => janela.criar('p', { className: 'aviso amarelo falta', role: 'status', hidden: true })

  ExtensaoIFTO.enviarEmpenhosEnvio = { pedirEnderecos, botoes, oQueFalta, cancelar, linha }
})()
