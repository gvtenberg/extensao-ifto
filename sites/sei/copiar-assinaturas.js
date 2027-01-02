// v0.66.8: corpo de documento no SEI, feito no SEI ("documento_visualizar") ou externo em HTML ("documento_download_anexo").
(async function () {
  // v0.28.0 (spec aviso-versao-sei): a pessoa desativou a extensão nesta versão do SEI.
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  const configuracoes = await globalThis.ExtensaoIFTO.configuracoes.lerConfiguracoes()
  if (!configuracoes.copiarAssinaturas) return

  // v0.26.1 (D15): no SEI 5 a caixa "Documento assinado eletronicamente por …" vem com unselectable="on" e
  // user-select:none, e não dá para copiar o nome de quem assinou. A extensão só libera a seleção nesta
  // página: nada é gravado no SEI e o PDF do SEI não muda.
  // v0.66.8: o documento do SEI salvo em HTML e incluído como externo leva a mesma caixa.
  const caixas = [...document.querySelectorAll('[unselectable="on"]')].filter(caixa => /assinado eletronicamente/i.test(caixa.textContent))
  if (!caixas.length) return
  const MARCA = 'data-extensao-ifto-selecionavel'
  const estilo = document.createElement('style')
  // !important na folha vence o user-select:none escrito no próprio elemento (sem !important).
  estilo.textContent = `[${MARCA}], [${MARCA}] * { -moz-user-select: text !important; -webkit-user-select: text !important; user-select: text !important; }`
  document.head.append(estilo)
  for (const caixa of caixas) {
    caixa.removeAttribute('unselectable')
    caixa.setAttribute(MARCA, '')
  }
  globalThis.ExtensaoIFTO.registro.criar('copiar assinaturas')('seleção liberada em', caixas.length, 'caixa(s) de assinatura')
})()
