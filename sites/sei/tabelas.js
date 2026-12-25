// v0.24.0 (spec tabelas-editor): na janela do editor do SEI, pede à parte de fundo para preparar as tabelas
// (recortar e colar sem perder a formatação; margens na janela "Propriedades da tabela"; v0.64.2, quantidade de
// linhas a inserir), se estiverem ligadas.
(async function () {
  // v0.28.0 (spec aviso-versao-sei): a pessoa desativou a extensão nesta versão do SEI.
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const opcoes = await globalThis.ExtensaoIFTO.configuracoes.lerConfiguracoes()
  if (!opcoes.moverTabelas && !opcoes.margensTabela && !opcoes.quantidadeDeLinhas) return
  const log = globalThis.ExtensaoIFTO.registro.criar('tabelas do editor') // v0.49.0 (spec mensagens-console, etapa 4)
  const preparar = () => {
    log('preparando: recortar e colar', opcoes.moverTabelas ? 'ligado' : 'desligado', '; margens', opcoes.margensTabela ? 'ligado' : 'desligado', '; quantidade de linhas', opcoes.quantidadeDeLinhas ? 'ligado' : 'desligado')
    return globalThis.ExtensaoIFTO.caixaEditor.pedirAoFundo('tabelasPreparar', { mover: opcoes.moverTabelas, margens: opcoes.margensTabela, linhas: opcoes.quantidadeDeLinhas }).then(resposta => { if (!resposta || !resposta.ok) log.erro('não consegui preparar as tabelas:', resposta && resposta.erro); return resposta })
  }
  preparar()
  globalThis.ExtensaoIFTO.caixaEditor.quandoRemontar(preparar)
})()
