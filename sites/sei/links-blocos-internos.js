// v0.60.21 (spec melhorias-pequenas-sei, etapa 1; D1): nos Blocos Internos, clicar na "Descrição" abre o bloco e
// clicar nas "Anotações" abre o processo. O endereço é sempre o do número da mesma linha (tem o código de segurança).
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('Blocos Internos')
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (!(await globalThis.ExtensaoIFTO.configuracoes.lerConfiguracoes()).linksBlocosInternos) return
  const acao = new URL(location.href).searchParams.get('acao')
  // O endereço dos processos do bloco é o mesmo nos Blocos de Assinatura: só o título diz qual é.
  if (acao === 'rel_bloco_protocolo_listar' && !/Processos do Bloco Interno/.test(document.title)) return
  const lista = acao === 'bloco_interno_listar'
    ? { tabela: 'tblBlocos', numero: 'Número', texto: 'Descrição' }
    : { tabela: 'tblProtocolosBlocos', numero: 'Processo', texto: 'Anotações' }
  let feitos = 0
  for (const linha of document.querySelectorAll(`#${lista.tabela} tr`)) {
    const numero = linha.querySelector(`td[data-label="${lista.numero}"] a[href]`)
    const celula = linha.querySelector(`td[data-label="${lista.texto}"]`)
    if (!numero || !celula || !celula.textContent.trim() || celula.querySelector('a')) continue
    const link = document.createElement('a')
    link.href = numero.getAttribute('href')
    if (numero.target) link.target = numero.target
    link.className = 'ancoraPadraoPreta'
    link.dataset.extensaoIfto = 'link-bloco'
    link.append(...celula.childNodes) // as quebras de linha continuam
    celula.append(link)
    feitos++
  }
  log(feitos ? `${feitos} texto(s) da coluna "${lista.texto}" viraram link.` : `nenhum texto para ligar na coluna "${lista.texto}".`)
})()
