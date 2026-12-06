// v0.24.0 (spec tabelas-editor): na janela do editor do SEI, pede à parte de fundo para preparar as tabelas
// (recortar e colar sem perder a formatação; margens na janela "Propriedades da tabela"), se estiverem ligadas.
(async function () {
  // v0.28.0 (spec aviso-versao-sei): a pessoa desativou a extensão nesta versão do SEI.
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const opcoes = await globalThis.ExtensaoIFTO.configuracoes.lerConfiguracoes()
  if (!opcoes.moverTabelas && !opcoes.margensTabela) return
  const log = globalThis.ExtensaoIFTO.registro.criar('tabelas do editor') // v0.49.0 (spec mensagens-console, etapa 4)
  const preparar = () => {
    log('preparando: recortar e colar', opcoes.moverTabelas ? 'ligado' : 'desligado', '; margens', opcoes.margensTabela ? 'ligado' : 'desligado')
    return globalThis.ExtensaoIFTO.recadoFundo.pedir({ tipo: 'tabelasPreparar', mover: opcoes.moverTabelas, margens: opcoes.margensTabela }).then(resposta => { if (!resposta || !resposta.ok) log.erro('não consegui preparar as tabelas:', resposta && resposta.erro); return resposta }) // v0.44.0: comum/recado-fundo.js
  }
  preparar()
  globalThis.ExtensaoIFTO.caixaEditor.quandoRemontar(preparar)
})()
