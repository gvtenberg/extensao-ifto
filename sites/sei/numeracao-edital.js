// v0.25.0 (spec numeracao-edital): na janela do editor do SEI, em qualquer documento e unidade, a caixa
// "Corrigir a numeração" aparece só quando um item de edital (nível 2, 3 ou 4) está com o texto empurrado para
// a linha de baixo por um número longo ("10.10."). Nada muda sem o clique; a pessoa confere e clica em Salvar.
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('Numeração do edital') // v0.49.0 (spec mensagens-console)
  // v0.28.0 (spec aviso-versao-sei): a pessoa desativou a extensão nesta versão do SEI.
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const { configuracoes, caixaEditor } = globalThis.ExtensaoIFTO
  const opcoes = await configuracoes.lerConfiguracoes()
  if (!opcoes.numeracaoEdital) return

  let caixa = null
  let corrigindo = false
  const texto = n => n === 1
    ? 'Um item numerado do edital está com o texto na linha de baixo, porque o número (como "10.10.") não cabe no espaço.'
    : `${n} itens numerados do edital estão com o texto na linha de baixo, porque o número (como "10.10.") não cabe no espaço.`

  // v0.43.3 (T124): depois do clique, a resposta ("corrigidos" ou o erro) fica; a correção dispara outra procura
  // com 0 itens, que não pode tirá-la. A próxima procura com itens quebrados (novos "10.10." ou Ctrl+Z) cria
  // uma caixa nova, com o botão (a caixa da resposta não tem mais botão).
  function mostrar (quebrados) {
    if (corrigindo) return
    if (!quebrados) { if (caixa) { caixa.remover(); caixa = null } return }
    if (caixa && caixa.item.isConnected) { caixa.corpo.querySelector('p').textContent = texto(quebrados); return }
    log('itens do edital com o número longo:', quebrados)
    const esta = caixaEditor.criarCaixa('numeracao-edital', texto(quebrados), 'Corrigir espaço dos números longos')
    caixa = esta
    esta.botao.addEventListener('click', async () => {
      corrigindo = true
      esta.botao.disabled = true
      esta.botao.textContent = 'Corrigindo…'
      const resultado = await caixaEditor.pedirAoFundo('numeracaoCorrigir')
      caixa = null
      corrigindo = false
      if (!resultado || !resultado.ok) {
        log('numeração do edital não corrigida:', (resultado && resultado.erro) || 'sem resposta')
        esta.mostrar('erro', 'Não consegui corrigir. ' + ((resultado && resultado.erro) || '') + ' Nada foi salvo.')
        return
      }
      log('numeração do edital corrigida; itens ainda quebrados:', resultado.quebrados)
      esta.mostrar('ok', 'Números longos corrigidos; os outros ficaram iguais. Confira e clique em Salvar no editor. Para desfazer, use Ctrl+Z ou feche o editor sem salvar.')
    })
  }

  // Avisos da parte que roda dentro do editor (procura de novo quando o texto muda).
  window.addEventListener('message', evento => {
    if (evento.source !== window || !evento.data || !evento.data.extensaoIftoNumeracao) return
    mostrar(Number(evento.data.quebrados) || 0)
  })
  const preparar = () => globalThis.ExtensaoIFTO.recadoFundo.pedir({ tipo: 'numeracaoPreparar' }) // v0.44.0: comum/recado-fundo.js
  preparar()
  caixaEditor.quandoRemontar(preparar)
})()
