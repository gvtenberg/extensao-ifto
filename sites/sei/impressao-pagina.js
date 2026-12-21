// v0.56.2: imprime a página inteira do SEI (regra em comum/impressao.js). Sem isto, telas com rolagem própria
// (ex.: Estatísticas da Unidade) saem no PDF só com a parte que aparece na tela.
(async function () {
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  const { configuracoes, impressao } = globalThis.ExtensaoIFTO
  const opcoes = await configuracoes.lerConfiguracoes()
  if (!opcoes.impressaoPaginaInteira) return
  const log = globalThis.ExtensaoIFTO.registro.criar('impressão da página inteira')
  const estilo = document.createElement('style')
  estilo.dataset.extensaoIfto = 'impressao-pagina-inteira'
  estilo.textContent = impressao.ESTILO_PAGINA_INTEIRA
  impressao.manterNoFim(estilo)
  log('página inteira ao imprimir ligada nesta tela.')
})()
