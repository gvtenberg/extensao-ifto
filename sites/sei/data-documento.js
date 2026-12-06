// v0.23.0 (spec data-documento): na janela do editor do SEI, em Ofício e Portaria com data de um dia que já
// passou (a seção da data não dá para editar no SEI 5), um aviso com o botão "Mudar a data para hoje".
// v0.26.9 (spec conferir-documento, etapa 8): vale para todo documento: avisa a data com mês ou ano errado,
// de um dia que ainda não chegou ou escrita fora do padrão ("Palmas, 1º de dezembro de 2026."), com o botão
// "Corrigir a data". A extensão troca só a data no texto do editor; a pessoa confere e clica em Salvar.
(async function () {
  // v0.28.0 (spec aviso-versao-sei): a pessoa desativou a extensão nesta versão do SEI.
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const { configuracoes, caixaEditor } = globalThis.ExtensaoIFTO
  const opcoes = await configuracoes.lerConfiguracoes()
  if (!opcoes.conferirData) return

  const log = globalThis.ExtensaoIFTO.registro.criar('data do documento') // v0.49.0 (spec mensagens-console, etapa 3)
  const titulo = document.title
  // v0.36.2: confere de novo quando a pessoa clica em "Abrir o editor para corrigir" com o editor já aberto.
  // Devolve true (há aviso), false (nada a corrigir) ou null (não deu para conferir).
  async function conferir () {
    const verificado = await caixaEditor.pedirAoFundo('dataVerificar', { titulo })
    if (!verificado || !verificado.ok) { log.erro('não consegui conferir a data:', verificado && verificado.erro); return null }
    const conferido = verificado.conferido
    caixaEditor.tirarAviso('data-documento')
    if (!conferido || conferido.certo) { log('data do documento confere'); return false }
    log.erro('data a corrigir:', conferido.problemas)
    avisar(conferido)
    return true
  }
  function avisar (conferido) {
    const caixa = caixaEditor.criarCaixa('data-documento', 'A data do documento precisa de correção:', `Corrigir data para ${conferido.nova}`)
    const lista = caixaEditor.criar('ul')
    for (const problema of conferido.problemas) lista.append(caixaEditor.criar('li', { textContent: problema }))
    caixa.botao.before(lista)
    caixa.botao.addEventListener('click', async () => {
      caixa.botao.disabled = true
      caixa.botao.textContent = 'Corrigindo…'
      const resultado = await caixaEditor.pedirAoFundo('dataAtualizar', { titulo })
      if (!resultado || !resultado.ok) {
        log.erro('não consegui corrigir a data:', resultado && resultado.erro)
        caixa.mostrar('erro', 'Não consegui corrigir a data. ' + ((resultado && resultado.erro) || '') + ' Nada foi salvo.')
        return
      }
      log('data corrigida para', resultado.nova)
      caixa.mostrar('ok', `Data corrigida para ${resultado.nova}. Confira e clique em Salvar no editor. Para desfazer, use Ctrl+Z ou feche o editor sem salvar.`)
    })
  }
  caixaEditor.quandoConferirDeNovo(conferir)
  await conferir()
})()
