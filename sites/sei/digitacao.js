// v0.38.0 (#355, usuário): três ajustes na digitação do editor do SEI 5, feitos dentro da página
// (sites/sei/editor-digitacao.js): o "R$" (valor por extenso) mantém a formatação do valor (negrito etc.);
// linha nova depois de uma linha em branco mantém a formatação da linha de cima; a lista de estilos abre
// rolada e marcada no estilo em uso. Nunca salva.
(async function () {
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const log = globalThis.ExtensaoIFTO.registro.criar('digitação no editor') // v0.49.0 (spec mensagens-console, etapa 4)
  const preparar = async () => {
    const resposta = await globalThis.ExtensaoIFTO.recadoFundo.pedir({ tipo: 'digitacaoPreparar' }) // v0.44.0: comum/recado-fundo.js
    if (!resposta || !resposta.ok) log.erro('ajustes de digitação do editor:', resposta && resposta.erro)
    else log('ajustes de digitação preparados')
  }
  globalThis.ExtensaoIFTO.caixaEditor.quandoRemontar(preparar)
  await preparar()
})()
