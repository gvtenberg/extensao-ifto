// v0.45.0 (spec instrumento-cobranca-preencher, etapa 4d3, F22, F23, F25): página "Minutas de empenho" (módulo Gestão
// orçamentária) aberta pela janela da lista de contratos, quando o empenho da nota de material ainda não virou
// contrato do tipo Empenho. A extensão pesquisa o empenho, fica só com a minuta emitida pela UG do campus (outros
// campi têm o mesmo número), lê no menu "Ações" em que passo ela está e abre o menu com a opção destacada.
// Nada é gravado pela extensão: "Definir/Remover substitutivo de contrato" é sempre clicado pela pessoa (F22).
(async function () {
  if (window.top !== window) return
  const { instrumentoCobranca: regras, configuracoes, quadroContratos } = globalThis.ExtensaoIFTO
  const navegador = globalThis.browser || globalThis.chrome
  if (document.querySelector('[data-extensao-ifto="minutas-empenho"]')) return
  const opcoes = await configuracoes.lerConfiguracoes()
  if (!opcoes.instrumentoCobranca) return
  const { icProcessoPendente } = await navegador.storage.local.get('icProcessoPendente')
  const empenho = regras.empenhoPendente(icProcessoPendente)
  if (!empenho) return

  const { criar, abrirQuadro, pesquisar, destacar, esperar, colunaPorTitulo } = quadroContratos
  const q = abrirQuadro('minutas-empenho', async () => {
    await navegador.storage.local.remove(['icProcessoPendente', 'trocaUasgPendente'])
    globalThis.ExtensaoIFTO.recadoFundo.avisar({ tipo: 'icCancelar' }) // v0.44.0: comum/recado-fundo.js
    console.log('Extensão IFTO: minutas de empenho: procura parada pela pessoa; recados apagados.')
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
  async function criarContrato (id, token, botao) {
    botao.disabled = true
    try {
      await regras.renovarPendente(navegador)
    } catch (erro) {
      botao.disabled = false
      console.warn('Extensão IFTO: contrato do tipo Empenho: não consegui renovar o recado antes de criar o contrato:', erro.message)
      window.alert('Extensão IFTO: não consegui criar o contrato. Atualize a página (F5) e tente de novo.')
      return
    }
    log('criando o contrato do tipo Empenho pela minuta', id)
    const form = criar('form', { method: 'post', action: new URL('/gescon/contrato/contrato-tipo-empenho', location.origin).href, enctype: 'multipart/form-data', style: 'display:none' }, [
      criar('input', { type: 'hidden', name: '_token', value: token }),
      criar('input', { type: 'hidden', name: 'minuta[]', value: id })
    ])
    document.body.appendChild(form)
    form.submit()
  }

  // Um passo por situação da minuta (tabela em docs/specs/instrumento-cobranca-empenho-site.md).
  const PASSOS = {
    definir: async minuta => {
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
      const botaoCriar = q.botao('Criar contrato do tipo Empenho', () => criarContrato(id, token, botaoCriar), true)
      mostrar(
        criar('h2', { textContent: 'Falta criar o contrato do tipo Empenho' }),
        criar('p', { textContent: `O empenho ${empenho} já é substitutivo de contrato (linha destacada). Confira e clique no botão: o site cria o contrato do tipo Empenho e a extensão volta à lista de contratos para seguir com o Instrumento de Cobrança.` }),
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

  async function procurar () {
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
