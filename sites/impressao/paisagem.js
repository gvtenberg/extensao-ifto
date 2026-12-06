// v0.39.0: libera Retrato/Paisagem na tela de impressão (regra em comum/impressao.js). O estilo vai no fim da
// página e volta para o fim antes de imprimir, para vencer o estilo do site carregado depois.
(async function () {
  if (document.documentElement.dataset.extensaoIftoImpressao) return
  document.documentElement.dataset.extensaoIftoImpressao = '1'
  const opcoes = await globalThis.ExtensaoIFTO.configuracoes.lerConfiguracoes()
  if (!opcoes.impressaoPaisagem) { console.log('Extensão IFTO: impressão em paisagem: desligada nas configurações.'); return } // v0.49.0 (spec mensagens-console, etapa 2): comum/registro.js ainda não está neste grupo do manifest.json; por ora só o console
  const estilo = document.createElement('style')
  estilo.dataset.extensaoIfto = 'impressao-paisagem'
  estilo.textContent = globalThis.ExtensaoIFTO.impressao.ESTILO_LIBERAR
  const porNoFim = () => (document.head || document.documentElement).appendChild(estilo)
  porNoFim()
  window.addEventListener('beforeprint', porNoFim)
  console.log('Extensão IFTO: impressão em paisagem: Retrato/Paisagem liberado nesta página.')
})()
