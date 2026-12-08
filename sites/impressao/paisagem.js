// v0.39.0: libera Retrato/Paisagem na tela de impressão (regra em comum/impressao.js). O estilo vai no fim da
// página e volta para o fim antes de imprimir, para vencer o estilo do site carregado depois.
(async function () {
  // v0.54.6: linha direta no console (não passa por registro.criar, que guarda o endereço da página em qualquer site para "Copiar diagnóstico").
  const log = texto => console.log('Extensão IFTO: impressão em paisagem: ' + texto)
  if (document.documentElement.dataset.extensaoIftoImpressao) return
  document.documentElement.dataset.extensaoIftoImpressao = '1'
  const opcoes = await globalThis.ExtensaoIFTO.configuracoes.lerConfiguracoes()
  if (!opcoes.impressaoPaisagem) { log('desligada nas configurações.'); return }
  const estilo = document.createElement('style')
  estilo.dataset.extensaoIfto = 'impressao-paisagem'
  estilo.textContent = globalThis.ExtensaoIFTO.impressao.ESTILO_LIBERAR
  const porNoFim = () => (document.head || document.documentElement).appendChild(estilo)
  porNoFim()
  window.addEventListener('beforeprint', porNoFim)
  log('Retrato/Paisagem liberado nesta página.')
})()
