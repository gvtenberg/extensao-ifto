// v0.40.0 (spec instrumento-cobranca, etapa 1): botão "Instrumento de Cobrança" na barra da extensão. Mesmas regras do
// aviso do SICAF (D41): só na CGOC com "Automática", e só com nota ou fatura depois da última Folha ou contrato salvo.
// Contrato salvo: abre a tela de cadastro dele no Contratos.gov.br; nenhum: abre o site e guarda o processo, para o
// quadro "Salvar este contrato" (sites/contratos/instrumento-cobranca.js) sugerir o número (D40).
(async function () {
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { sicaf, instrumentoCobranca: regras, configuracoes, barra, seiPedidos, janela } = ExtensaoIFTO
  const campoUnidade = document.getElementById('lnkInfraUnidade')
  const quadroArvore = document.getElementById('ifrArvore')
  if (!barra || !campoUnidade || !quadroArvore) return
  const unidade = campoUnidade.textContent.trim()
  const navegador = globalThis.browser || globalThis.chrome
  const { criar } = janela
  let opcoes = await configuracoes.lerConfiguracoes()

  const ID = 'instrumento-cobranca'
  barra.botao(ID, { texto: 'Instrumento de Cobrança', titulo: 'Abrir o cadastro do Instrumento de Cobrança no Contratos.gov.br', ordem: 17, aoClicar: () => clicou() })
  const ligado = () => opcoes.instrumentoCobranca && sicaf.ehCgoc(unidade) && opcoes.incluirSicaf === 'automatica'

  function atualizar () {
    const lida = ligado() ? seiPedidos.arvoreAberta() : null
    if (!lida) { barra.mostrar(ID, false); return }
    const temNota = sicaf.situacaoDoProcesso(lida.documentos).notas.length > 0
    barra.mostrar(ID, temNota || regras.contratosDoProcesso(opcoes.contratosIc, lida.numero).length > 0)
  }

  function clicou () {
    const lida = seiPedidos.arvoreAberta()
    if (!lida) { janela.mensagemRapida('Espere o processo terminar de abrir e clique de novo.'); return }
    const salvos = regras.contratosDoProcesso(opcoes.contratosIc, lida.numero)
    if (salvos.length === 1) { abrirCadastro(salvos[0]); return }
    if (salvos.length > 1) { escolher(salvos); return }
    semContrato(lida.numero)
  }

  const abrirCadastro = contrato => window.open(regras.enderecoCadastro(contrato.id), '_blank')
  const nomeDoContrato = item => [item.contrato ? 'Contrato ' + item.contrato : 'ID ' + item.id, item.fornecedor].filter(Boolean).join(' – ')

  // D6: mais de um contrato no processo: a pessoa escolhe.
  function escolher (salvos) {
    janela.abrir({
      titulo: 'Instrumento de Cobrança',
      conteudo: [criar('p', { textContent: 'Este processo tem mais de um contrato salvo. Escolha o contrato da nota:' })],
      botoes: [
        ...salvos.map(item => ({ texto: nomeDoContrato(item), aoClicar: j => { j.fechar(); abrirCadastro(item) } })),
        { texto: 'Cancelar', aoClicar: j => j.fechar() }
      ]
    })
  }

  async function semContrato (processo) {
    await navegador.storage.local.set({ icProcessoPendente: { processo, quando: Date.now() } })
    janela.abrir({
      titulo: 'Instrumento de Cobrança',
      conteudo: [
        criar('p', { textContent: `Nenhum contrato salvo para o processo ${processo}.` }),
        criar('p', { textContent: 'No Contratos.gov.br, abra o contrato, vá em "Instrumentos de cobrança" e clique em "Adicionar". A extensão vai perguntar se você quer salvar o contrato para este processo. Da próxima vez, este botão abre direto a tela certa.' })
      ],
      botoes: [
        { texto: 'Abrir o Contratos.gov.br', tipo: 'principal', aoClicar: j => { j.fechar(); window.open(regras.SITE, '_blank') } },
        { texto: 'Cancelar', aoClicar: j => j.fechar() }
      ]
    })
  }

  quadroArvore.addEventListener('load', () => setTimeout(atualizar, 300))
  navegador.storage.onChanged.addListener(async (mudancas, area) => {
    if (area !== 'local' || !mudancas.configuracoes) return
    opcoes = await configuracoes.lerConfiguracoes()
    atualizar()
  })
  atualizar()
})()
