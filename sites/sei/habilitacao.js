// v0.55.0 (spec consulta-habilitacao-licitacao, D1, D3, D5): botão "Consultar habilitação" na barra da extensão do SEI.
// Abre a janela comum (comum/habilitacao-janela.js) com o campo do CNPJ. "Incluir no processo" só aparece com um processo
// aberto nesta unidade e só escreve no SEI depois que a pessoa vê a lista e clica nele.
(async function () {
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { configuracoes, barra, seiPedidos, janela, habilitacaoJanela, sei } = ExtensaoIFTO
  const campoUnidade = document.getElementById('lnkInfraUnidade')
  if (!barra || !campoUnidade || !habilitacaoJanela) return
  const log = ExtensaoIFTO.registro.criar('habilitação no SEI')
  const unidade = campoUnidade.textContent.trim()
  const navegador = globalThis.browser || globalThis.chrome
  let opcoes = await configuracoes.lerConfiguracoes()
  const ligada = () => sei.funcaoLigada(opcoes, 'consultarHabilitacao', unidade)

  const ID = 'habilitacao'
  barra.botao(ID, {
    texto: 'Consultar habilitação',
    titulo: 'Consultar o SICAF, o TCU, a CGU e a Receita de uma empresa',
    ordem: 17,
    aoClicar: () => log('janela aberta;', sei.processoAbertoNaPagina(document) ? 'com processo aberto' : 'sem processo aberto') || habilitacaoJanela.abrirConsulta({
      abrir: janela.abrir,
      criar: janela.criar,
      pedir: ExtensaoIFTO.recadoFundo.pedirOuNada,
      comProcesso: sei.processoAbertoNaPagina(document),
      // v0.55.3: documento vazio do processo que recebe o arquivo (mesma função do SICAF, Simples e TCU).
      vazioPara: (item, usados) => {
        const lida = seiPedidos.arvoreAberta()
        return lida && ExtensaoIFTO.sicaf.vazioDoItem(lida.documentos, item, usados)
      },
      incluir: (itens, aberta) => seiPedidos.incluirNaJanela(itens, aberta, item => item.nomeArvore)
    })
  })
  const desenhar = () => barra.mostrar(ID, ligada())
  desenhar()
  navegador.storage.onChanged.addListener(async (mudancas, area) => {
    if (area !== 'local' || !mudancas.configuracoes) return
    opcoes = await configuracoes.lerConfiguracoes()
    desenhar()
  })
})()
