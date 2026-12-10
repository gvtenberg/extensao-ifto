// v0.55.0 (spec consulta-habilitacao-licitacao, etapa 2, D9): página "Nível I - Credenciamento" do SICAF, aberta na mesma
// aba depois dos relatórios. Pesquisa o CNPJ, lê o CPF de cada "Responsável Legal" e pega o PDF do botão "Relatório".
// Os CPFs seguem para a fila (fundo/busca-habilitacao.js); nada fica guardado depois da consulta (D9a).
(async function () {
  if (globalThis.extensaoIftoNivel1Rodando) return
  globalThis.extensaoIftoNivel1Rodando = true
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { sicaf: regras, habilitacao, sicafRelatorio, sei: { esperar } } = ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('habilitação, SICAF Nível I')
  const enviar = recado => ExtensaoIFTO.recadoFundo.pedir(recado).then(resposta => { if (resposta && resposta.recadoFalhou) throw new Error(resposta.erro); return resposta })

  const pedido = await enviar({ tipo: 'nivel1QualCnpj' })
  if (!pedido || pedido.fim || !pedido.cnpj) return
  const { cnpj } = pedido
  ExtensaoIFTO.avisoDoSite.criar({ nome: 'aviso-sicaf', tipoParar: 'habilitacaoCancelar', titulo: 'Consulta de habilitação' }).textContent = 'Extensão IFTO: lendo o responsável legal no SICAF (Nível I). Não feche esta aba.'

  let saindo = false
  window.addEventListener('beforeunload', () => { saindo = true })
  const botaoRelatorio = () => document.querySelector('[id$=":btnRelatorio"]')
  // Resultado = o botão "Relatório" e o bloco do responsável legal na página.
  const temResultado = () => Boolean(botaoRelatorio()) && /Respons[aá]vel Legal/i.test(document.body.textContent)

  try {
    if (!temResultado() && !pedido.pesquisado) {
      await pesquisar()
      for (let vez = 0; vez < 60 && !temResultado() && !saindo; vez++) await esperar(500)
      if (saindo) return
    }
    for (let vez = 0; vez < 40 && !temResultado() && !saindo && !sicafRelatorio.textoDosErros(); vez++) await esperar(500)
    if (saindo) return
    if (!temResultado()) throw new Error(sicafRelatorio.textoDosErros() || 'O SICAF não encontrou este CNPJ no Nível I.')
    const cpfs = habilitacao.cpfsDoNivel1(document.body.textContent)
    log('CPFs do responsável legal na página:', cpfs.length, cpfs.map(habilitacao.cpfParaConsole).join(', '))
    let arquivo = ''
    try {
      await esperar(1000)
      arquivo = regras.paraBase64(await sicafRelatorio.pegarPdf(botaoRelatorio()))
    } catch (erro) {
      log.erro('não consegui o PDF do Nível I:', erro.message)
    }
    await enviar({ tipo: 'nivel1Resultado', cnpj, cpfs, arquivo })
  } catch (erro) {
    log.erro(erro.message)
    await enviar({ tipo: 'nivel1Resultado', cnpj, erro: erro.message })
  } finally {
    globalThis.extensaoIftoNivel1Rodando = false
  }

  // Pessoa Jurídica, CNPJ no campo e Pesquisar (os números do final dos ids mudam; por isso a busca pelo final).
  async function pesquisar () {
    if (document.readyState !== 'complete') await new Promise(pronto => window.addEventListener('load', pronto, { once: true }))
    await esperar(1000)
    const juridica = document.querySelector('input[type="radio"][value="PESSOA_JURIDICA"]')
    if (juridica && !juridica.checked) { juridica.click(); await esperar(1000) }
    const campo = document.querySelector('input[id$=":cnpjPesquisa"]')
    const botao = document.querySelector('button[id$=":btnPesquisar"]')
    if (!campo || !botao) throw new Error('Não encontrei o campo CNPJ na página do SICAF.')
    campo.focus()
    await esperar(400)
    for (const valor of [regras.formatarCnpj(cnpj), cnpj]) {
      campo.value = valor
      for (const tipo of ['input', 'keyup', 'change']) campo.dispatchEvent(new Event(tipo, { bubbles: true }))
      await esperar(400)
      if (regras.soDigitos(campo.value) === cnpj) break
    }
    if (regras.soDigitos(campo.value) !== cnpj) throw new Error('O campo CNPJ da página do SICAF não aceitou o número.')
    await enviar({ tipo: 'nivel1Pesquisei' })
    botao.click()
  }
})()
