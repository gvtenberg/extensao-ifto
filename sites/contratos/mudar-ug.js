// v0.42.0 (spec trocar-uasg-contratos, etapa 3, R6): caminho de reserva da troca de UASG. Quando a troca em segundo
// plano falha, a janela da lista guarda uma nota (modo "formulario") e abre a página "Mudar UG" do site. Aqui a
// extensão escolhe a UASG, clica em "Alterar" (a mesma troca que a pessoa faria à mão) e volta para a lista, onde a
// janela confere o cabeçalho e procura de novo. Só age com a nota recente; sem ela não faz nada no site.
(async function () {
  if (window.top !== window) return
  const { trocarUasg: uasgs } = globalThis.ExtensaoIFTO
  const navegador = globalThis.browser || globalThis.chrome
  const { trocaUasgPendente: nota } = await navegador.storage.local.get('trocaUasgPendente')
  if (!nota || nota.modo !== 'formulario' || nota.etapa === 'concluida') return
  const log = globalThis.ExtensaoIFTO.registro.criar('Mudar UG') // v0.44.0 (spec mensagens-console)
  if (!uasgs.notaValida(nota)) { await navegador.storage.local.remove('trocaUasgPendente'); log('nota antiga, apagada'); return }

  const noMudarUg = location.pathname.startsWith('/mudar-ug')
  const cabecalho = uasgs.uasgDoCabecalho((document.querySelector('div.pull-left.info') || {}).textContent || '')
  const voltarParaLista = async () => {
    await navegador.storage.local.set({ trocaUasgPendente: { ...nota, etapa: 'concluida' } })
    log('voltando para a lista de contratos; cabeçalho mostra', cabecalho || '(não lido)')
    location.href = location.origin + '/gescon/contrato'
  }

  // Depois do "Alterar": o site abriu outra página (ou a mesma): volta para a lista.
  if (nota.etapa === 'enviada') { await voltarParaLista(); return }
  if (!noMudarUg) return

  const lista = document.getElementById('ug')
  const opcao = lista && [...lista.options].find(o => new RegExp('^\\s*' + nota.uasg + '\\b').test(o.textContent))
  const botao = lista && lista.form && lista.form.querySelector('button[type="submit"], input[type="submit"]')
  if (!opcao || !botao) { log('não achei a UASG', nota.uasg, 'ou o botão "Alterar" na página; opções:', lista ? [...lista.options].map(o => o.value).join(', ') : '(sem lista)'); await voltarParaLista(); return }
  log('escolhendo a UASG', nota.uasg, '(valor do site', opcao.value + ') e clicando em "Alterar"')
  lista.value = opcao.value
  lista.dispatchEvent(new Event('change', { bubbles: true }))
  await navegador.storage.local.set({ trocaUasgPendente: { ...nota, etapa: 'enviada' } })
  botao.click()
})()
