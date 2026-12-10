// v0.55.0 (spec consulta-habilitacao-licitacao, etapa 5, D13, D17): consulta de sanções do Portal da Transparência
// (sem captcha), aberta pela fila só quando a CGU mostra o link da sanção (CEIS ou CNEP). A página preenche a tabela por
// script; este script espera as linhas e entrega o texto da tabela (a extensão monta o PDF).
(async function () {
  if (globalThis.extensaoIftoPortalRodando) return
  globalThis.extensaoIftoPortalRodando = true
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { sei: { esperar } } = ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('habilitação, Portal da Transparência')
  const pedido = await ExtensaoIFTO.recadoFundo.pedir({ tipo: 'habilitacaoQualPagina' })
  if (!pedido || pedido.fim) return
  ExtensaoIFTO.avisoDoSite.criar({ nome: 'aviso-portal', tipoParar: 'habilitacaoCancelar', titulo: 'Consulta de habilitação' }).textContent = 'Extensão IFTO: lendo as sanções no Portal da Transparência. Não feche esta aba.'
  const entregar = resultado => ExtensaoIFTO.recadoFundo.pedir({ tipo: 'habilitacaoPaginaPronta', resultado })
  const texto = elemento => (elemento.textContent || '').replace(/\s+/g, ' ').trim()

  for (let vez = 0; vez < 100; vez++) {
    const linhas = [...document.querySelectorAll('table#lista tbody tr')]
    if (linhas.length) {
      const vazia = linhas.length === 1 && linhas[0].querySelector('td.dataTables_empty')
      const info = document.querySelector('#lista_info')
      const resultado = { endereco: location.href, info: info ? texto(info) : '' }
      if (vazia) resultado.vazio = texto(linhas[0])
      else resultado.tabela = { cabecalhos: [...document.querySelectorAll('table#lista thead th')].map(texto), linhas: linhas.map(linha => [...linha.querySelectorAll('td')].map(texto)) }
      log('tabela lida:', vazia ? 'sem registros' : linhas.length + ' linha(s)')
      return entregar(resultado)
    }
    await esperar(1000)
  }
  log.erro('a tabela não apareceu em 100 segundos')
  return entregar({ erro: 'O Portal da Transparência não mostrou a tabela.' })
})()
