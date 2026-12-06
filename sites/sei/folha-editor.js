// v0.43.0 (spec folha-encaminhamento, etapa 3): na janela do editor que o SEI abre depois de "Criar Folha de
// Encaminhamento" (cópia da última Folha), a parte de fundo escreve a tabela nova e a data (sem salvar) e aqui
// aparece o resultado e os avisos amarelos. A tarefa vem guardada pela página principal e vale 10 minutos; em
// qualquer outro editor nada acontece. A pessoa confere e clica em Salvar; a extensão nunca salva nem assina.
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('Folha de Encaminhamento') // v0.49.0 (spec mensagens-console)
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const { folhaEncaminhamento: regras, caixaEditor } = globalThis.ExtensaoIFTO
  if (!regras || !caixaEditor) return
  const navegador = globalThis.browser || globalThis.chrome
  const guardada = (await navegador.storage.local.get(regras.CHAVE_TAREFA))[regras.CHAVE_TAREFA]
  if (!regras.tarefaValida(guardada)) return
  log('há uma tarefa guardada; conferindo se este editor é a cópia.')
  const resultado = await caixaEditor.pedirAoFundo('folhaNoEditor')
  if (!resultado || !resultado.ok) {
    log.erro('não consegui escrever no editor:', resultado && resultado.erro)
    const caixa = caixaEditor.criarCaixa('folha-encaminhamento', 'Folha de Encaminhamento:', 'Fechar')
    caixa.mostrar('erro', `Não consegui preencher a Folha. ${(resultado && resultado.erro) || ''} Nada foi salvo; preencha a tabela à mão.`)
    return
  }
  if (resultado.nada) return
  const caixa = caixaEditor.criarCaixa('folha-encaminhamento', 'Folha de Encaminhamento:', 'Fechar')
  caixa.mostrar('ok', `Folha preenchida pela extensão (${resultado.linhas} ${resultado.linhas === 1 ? 'nota' : 'notas'}). Confira cada célula e clique em Salvar. Para desfazer, use Ctrl+Z ou feche o editor sem salvar.`)
  ;(resultado.avisos || []).forEach((texto, i) => caixaEditor.criarCaixa('folha-encaminhamento-' + i, 'Atenção:', 'Fechar').mostrar('aviso', texto))
})()
