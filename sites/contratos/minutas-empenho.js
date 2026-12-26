// v0.45.0 (spec instrumento-cobranca-preencher, etapa 4d3, F22, F23, F25): página "Minutas de empenho" (módulo Gestão
// orçamentária) aberta pela janela da lista de contratos, quando o empenho da nota de material ainda não virou
// contrato do tipo Empenho. A extensão pesquisa o empenho, fica só com a minuta emitida pela UG do campus (outros
// campi têm o mesmo número), lê no menu "Ações" em que passo ela está e abre o menu com a opção destacada.
// "Definir substitutivo de contrato" e "Criar contrato do tipo Empenho" só com o clique da pessoa (F22). v0.58.0 (spec
// minutas-empenho-antes-de-trocar-ug, R7): se o site não criar o contrato, a extensão remove e define o substitutivo e
// cria outra vez sozinha, uma única vez; o clique em "Criar contrato do tipo Empenho" é a confirmação.
(async function () {
  if (window.top !== window) return
  const { instrumentoCobranca: regras, configuracoes, quadroContratos, impressao } = globalThis.ExtensaoIFTO
  const navegador = globalThis.browser || globalThis.chrome
  if (document.querySelector('[data-extensao-ifto="minutas-empenho"]')) return
  const opcoes = await configuracoes.lerConfiguracoes()
  if (!opcoes.instrumentoCobranca || await impressao.acessoRevogado(navegador, 'contratos')) return
  const { icProcessoPendente } = await navegador.storage.local.get('icProcessoPendente')
  const empenho = regras.empenhoPendente(icProcessoPendente)
  if (!empenho) return

  const { criar, abrirQuadro, pesquisar, destacar, esperar, colunaPorTitulo } = quadroContratos
  let passoDoReparo = '' // v0.58.0: para o console dizer onde o conserto parou (× no meio)
  const q = abrirQuadro('minutas-empenho', async () => {
    await navegador.storage.local.remove(['icProcessoPendente', 'trocaUasgPendente'])
    globalThis.ExtensaoIFTO.recadoFundo.avisar({ tipo: 'icCancelar' }) // v0.44.0: comum/recado-fundo.js
    console.log('Extensão IFTO: minutas de empenho: procura parada pela pessoa; recados apagados.' + (passoDoReparo ? ' O conserto parou em: ' + passoDoReparo + '.' : ''))
  }, 'Minutas de empenho')
  const { mostrar, aviso } = q
  const parado = () => q.parado
  const log = globalThis.ExtensaoIFTO.registro.criar('minutas de empenho') // v0.44.0 (spec mensagens-console)

  async function voltarALista (mudanca = {}) {
    await regras.renovarPendente(navegador, { vindoDasMinutas: true, ...mudanca })
    location.href = new URL('/gescon/contrato', location.origin).href
  }
  const botaoVoltar = (principal = true) => q.botao('Voltar à lista de contratos', () => voltarALista(), principal)
  const botaoDeNovo = () => q.botao('Procurar novamente', () => procurar())
  // v0.58.0 (R3): depois da troca de UG/UASG, a lista de contratos procura tudo de novo, desde o começo.
  const { botaoTrocar } = globalThis.ExtensaoIFTO.trocarUasgJanela({
    q,
    botaoDeNovo,
    uasgAtual: () => globalThis.ExtensaoIFTO.trocarUasg.uasgDaPagina(document),
    depoisDaTroca: async () => {
      await regras.renovarPendente(navegador)
      location.href = new URL('/gescon/contrato', location.origin).href
    }
  })

  // Colunas pelo cabeçalho ("Unidade Emitente do Empenho", "Mensagem SIAFI"); sem ele, a ordem da página salva.
  function linhas () {
    const emitente = colunaPorTitulo('EMITENTE', 2, { contem: true })
    const siafi = colunaPorTitulo('SIAFI', 7, { contem: true })
    return [...document.querySelectorAll('#crudTable tbody tr')].filter(tr => tr.cells.length > siafi).map(tr => ({
      tr,
      emitente: tr.cells[emitente].textContent.trim(),
      empenho: tr.cells[siafi].textContent.trim(),
      acoes: [...tr.querySelectorAll('a')].filter(a => /substitutivo/i.test(a.textContent)).map(a => ({
        texto: a.textContent.trim(),
        ativo: a.getAttribute('href') !== '#' && !a.classList.contains('disabled') && !a.closest('.disabled'),
        el: a
      }))
    }))
  }
  // Abre o menu "Ações" da linha (não grava) e destaca a opção que a pessoa deve clicar.
  async function abrirMenu (minuta, trecho) {
    const menu = minuta.tr.querySelector('.dropdown-toggle')
    if (menu && menu.getAttribute('aria-expanded') !== 'true') menu.click()
    await esperar(300)
    const opcao = minuta.acoes.find(acao => acao.texto.toUpperCase().includes(trecho))
    destacar(minuta.tr)
    log('menu aberto; opção', trecho, opcao ? 'destacada' : 'não encontrada')
    return Boolean(opcao && destacar(opcao.el))
  }

  // Número interno da minuta (o mesmo da caixa da janela do site): está no endereço do menu, ".../minuta/7240631/toogleforcacontrato".
  function idDaMinuta (minuta) {
    for (const acao of minuta.acoes) {
      const achado = /\/minuta\/(\d+)\//.exec(acao.el.getAttribute('href') || '')
      if (achado) return achado[1]
    }
    return ''
  }
  // Envia o mesmo formulário do botão "Criar Contrato(s) do tipo Empenho" do site (chave do site + a minuta);
  // o site responde abrindo a lista de contratos, onde a extensão segue sozinha.
  // v0.58.0 (R5): "tentouCriar" fica nos dados da nota. "criacaoConferida" só vem da lista de contratos (abrirMinutas),
  // depois de o contrato não aparecer lá: um F5 aqui, com o site ainda criando, não conta como falha.
  async function criarContrato (id, token, botao = {}) {
    botao.disabled = true
    try {
      await regras.renovarPendente(navegador, { tentouCriar: id, criacaoConferida: false })
    } catch (erro) {
      botao.disabled = false
      console.warn('Extensão IFTO: contrato do tipo Empenho: não consegui renovar o recado antes de criar o contrato:', erro.message)
      window.alert('Extensão IFTO: não consegui criar o contrato. Atualize a página (F5) e tente de novo.')
      return
    }
    if (parado()) return
    log('criando o contrato do tipo Empenho pela minuta', id)
    const form = criar('form', { method: 'post', action: new URL('/gescon/contrato/contrato-tipo-empenho', location.origin).href, enctype: 'multipart/form-data', style: 'display:none' }, [
      criar('input', { type: 'hidden', name: '_token', value: token }),
      criar('input', { type: 'hidden', name: 'minuta[]', value: id })
    ])
    document.body.appendChild(form)
    form.submit()
  }

  // v0.58.0 (R5a): um dos links "Remover/Definir substitutivo" do site, sem recarregar a página. Só segue quando a
  // situação mudar, e nunca envia outra vez antes: a resposta atrasada do site desfaria o envio anterior.
  async function alternar (minuta, trecho, esperado) {
    const id = idDaMinuta(minuta)
    const acao = minuta.acoes.find(a => a.ativo && a.texto.toUpperCase().includes(trecho))
    if (!acao) { log('conserto: não achei a opção', trecho); return null }
    await regras.renovarPendente(navegador)
    if (parado()) return null
    passoDoReparo = trecho + ' substitutivo'
    try {
      // v0.66.2: no limite, segue para a leitura da situação (o envio pode ter entrado); nunca envia outra vez.
      const resposta = await globalThis.ExtensaoIFTO.ajudas.noLimite('O Contratos.gov.br', signal => fetch(acao.el.href, { credentials: 'include', signal }))
      log('conserto:', trecho, 'substitutivo · resposta do site', resposta.status)
    } catch (erro) { log.erro('conserto:', trecho, 'substitutivo falhou:', erro.message) }
    for (let leitura = 1; leitura <= 3 && !parado(); leitura++) {
      const atual = await pesquisar(empenho, parado) === 'ok' ? regras.minutasDoEmpenho(linhas(), empenho).find(outra => idDaMinuta(outra) === id) : null
      const estado = atual ? regras.estadoDaMinuta(atual.acoes) : ''
      log('conserto: leitura', leitura, 'depois de', trecho, '· situação:', estado || '(não lida)')
      if (estado === esperado) return atual
      if (leitura < 3) await esperar(5000)
    }
    return null
  }
  function mostrarNaoCriou () {
    mostrar(
      criar('h2', { textContent: 'O contrato não foi criado' }),
      aviso('Não consegui criar o contrato do tipo Empenho. No menu Ações do empenho, clique em Remover substitutivo (se aparecer), depois em Definir substitutivo, e volte à lista de contratos.'),
      q.botoes([botaoDeNovo(), botaoVoltar(false)])
    )
  }
  // Criação pedida e lista de contratos ainda não conferida: pode estar em andamento. Nada é enviado.
  function mostrarConferir () {
    log('a criação foi pedida, mas a lista de contratos ainda não foi conferida')
    mostrar(
      criar('h2', { textContent: 'Confira se o contrato foi criado' }),
      aviso('O contrato do tipo Empenho já foi pedido ao site. Volte à lista de contratos: a extensão procura lá.'),
      q.botoes([q.botao('Voltar à lista de contratos', () => voltarALista({ vindoDasMinutas: false }), true)])
    )
  }
  // R5a, R6: um conserto só ("reparoFeito" é marcado antes do primeiro envio).
  async function consertar (minuta, id, token) {
    await regras.renovarPendente(navegador, { reparoFeito: true })
    log('o site não criou o contrato: vou remover e definir o substitutivo e criar outra vez')
    mostrar(
      criar('h2', { textContent: 'Tentando criar o contrato novamente…' }),
      criar('p', { textContent: `O site não criou o contrato. A extensão vai remover e definir o substitutivo do empenho ${empenho} e criar o contrato novamente. Para parar, clique no × do quadro.` })
    )
    const semMarca = await alternar(minuta, 'REMOVER', 'definir')
    const marcado = semMarca && await alternar(semMarca, 'DEFINIR', 'substitutivo')
    if (parado()) return
    if (!marcado) { log('conserto: a situação não mudou; parei'); mostrarNaoCriou(); return }
    passoDoReparo = 'criar o contrato'
    await criarContrato(id, token)
  }

  // Um passo por situação da minuta (tabela em docs/specs/instrumento-cobranca-empenho-site.md).
  const PASSOS = {
    definir: async minuta => {
      // v0.58.0: sem a marca de substitutivo (removida à mão, por exemplo), a próxima criação começa do zero.
      await regras.renovarPendente(navegador, { tentouCriar: '', criacaoConferida: false, reparoFeito: false })
      await abrirMenu(minuta, 'DEFINIR')
      mostrar(
        criar('h2', { textContent: 'Falta definir o substitutivo de contrato' }),
        aviso(`Abri o menu do empenho ${empenho}: clique em "Definir substitutivo de contrato" (destacado).`),
        criar('p', { textContent: 'Depois que o site marcar o empenho, a extensão mostra aqui o botão para criar o contrato do tipo Empenho. Se o botão não aparecer, clique em "Procurar novamente".' }),
        q.botoes([botaoDeNovo(), botaoVoltar(false)])
      )
    },
    // v0.43.0 (usuário, 04/12/2026): já é substitutivo = botão que cria o contrato do tipo Empenho daqui mesmo, como o
    // botão "Criar Contrato(s) do tipo Empenho" da lista de contratos (mesmo formulário do site), sem depender da janela
    // "Minutas de Empenho Substitutivas de Contrato" da lista (que às vezes não mostrava o empenho). Só grava no clique.
    substitutivo: async minuta => {
      const id = idDaMinuta(minuta)
      const token = (document.querySelector('meta[name="csrf-token"]') || {}).content || ''
      log('minuta', id || '(id não lido)', '· chave do site', token ? 'lida' : 'não encontrada')
      if (!id || !token) {
        await abrirMenu(minuta, 'REMOVER')
        mostrar(
          criar('h2', { textContent: 'Falta criar o contrato do tipo Empenho' }),
          aviso(`O empenho ${empenho} já é substitutivo de contrato, mas não consegui preparar o botão que cria o contrato. Volte à lista de contratos e use o botão "Criar Contratos do tipo Empenho" do site.`),
          q.botoes([botaoVoltar(), botaoDeNovo()])
        )
        return
      }
      destacar(minuta.tr)
      const { icProcessoPendente: nota } = await navegador.storage.local.get('icProcessoPendente')
      if (nota && nota.tentouCriar === id) {
        if (!nota.criacaoConferida) { mostrarConferir(); return }
        if (nota.reparoFeito) { log('a criação falhou outra vez, depois do conserto'); mostrarNaoCriou(); return }
        await consertar(minuta, id, token)
        return
      }
      const botaoCriar = q.botao('Criar contrato do tipo Empenho', () => criarContrato(id, token, botaoCriar), true)
      mostrar(
        criar('h2', { textContent: 'Falta criar o contrato do tipo Empenho' }),
        criar('p', { textContent: `O empenho ${empenho} já é substitutivo de contrato. Confira a linha destacada e clique no botão. Depois a extensão volta à lista de contratos.` }),
        q.botoes([botaoCriar, botaoDeNovo()])
      )
    },
    contrato: async () => {
      mostrar(
        criar('h2', { textContent: 'O empenho já é contrato' }),
        aviso(`O empenho ${empenho} já virou contrato do tipo Empenho, mas não apareceu na lista de contratos. Ele pode ser de outra UASG: clique em "Trocar UG/UASG".`),
        q.botoes([botaoTrocar(), botaoDeNovo(), botaoVoltar(false)])
      )
    },
    usada: async () => {
      mostrar(
        criar('h2', { textContent: 'Empenho de contrato comum' }),
        aviso(`O empenho ${empenho} está em um contrato comum (não pode ser substitutivo). Procure o contrato pelo CNPJ da empresa.`),
        q.botoes([q.botao('Procurar pelo CNPJ', () => voltarALista({ empenho: '' }), true), botaoDeNovo()])
      )
    },
    '': async () => {
      mostrar(
        aviso(`Não encontrei as opções de substitutivo de contrato no menu do empenho ${empenho}. Abra o menu "Ações" dele e confira.`),
        q.botoes([botaoVoltar(false), botaoDeNovo()])
      )
    }
  }

  // Extensão atualizada com a página aberta: os dados da nota não abrem mais, e o quadro ficava parado sem dizer nada.
  async function procurar () {
    try { await procurarEmpenho() } catch (erro) {
      log.erro('a procura parou:', erro && erro.message)
      if (!parado()) mostrar(aviso('A procura parou. Atualize a página (F5).'))
    }
  }
  async function procurarEmpenho () {
    mostrar(criar('h2', { textContent: 'Procurando o empenho…' }), criar('p', { textContent: `Empenho ${empenho}. Tirando os filtros do site e pesquisando. Para parar, clique no × do quadro.` }))
    const situacao = await pesquisar(empenho, parado)
    if (situacao === 'parado') return
    if (situacao !== 'ok') { mostrar(aviso(`A lista de minutas de empenho não abriu ou não tem o campo "Pesquisar". Entre no site (gov.br) e clique em "Procurar novamente", ou pesquise ${empenho} à mão.`), q.botoes([botaoDeNovo()])); return }
    const todas = linhas()
    const doCampus = regras.minutasDoEmpenho(todas, empenho)
    log('procurei', empenho, '· linhas:', todas.length, '· da UG', regras.UG_CAMPUS + ':', doCampus.length)
    await regras.renovarPendente(navegador) // a troca de UG/UASG pode demorar: os dados da nota continuam valendo
    if (!doCampus.length) {
      mostrar(
        criar('h2', { textContent: 'Empenho não encontrado' }),
        aviso(`Não encontrei o empenho ${empenho} emitido pela UG ${regras.UG_CAMPUS} nas minutas de empenho. Confira o número do empenho no ateste e na nota; se estiver certo, pode ser um problema do site.`),
        q.botoes([botaoTrocar(), botaoDeNovo(), botaoVoltar(false)])
      )
      return
    }
    const minuta = doCampus[0]
    const estado = regras.estadoDaMinuta(minuta.acoes)
    log('situação da minuta:', estado || '(sem opção de substitutivo)', '· opções:', minuta.acoes.map(acao => acao.texto + (acao.ativo ? '' : ' (desativada)')).join('; '))
    await PASSOS[estado](minuta)
  }
  procurar()
})()
