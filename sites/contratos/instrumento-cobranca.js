// v0.40.0 (spec instrumento-cobranca, etapa 1, D40): na tela "Cadastrar instrumento de cobrança" do Contratos.gov.br,
// quadro "Salvar este contrato para o processo …?" com o Tipo Lista. Nada é preenchido nem salvo no site.
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('Instrumento de Cobrança') // v0.49.0 (spec mensagens-console)
  if (window.top !== window) return
  const { instrumentoCobranca: regras, configuracoes } = globalThis.ExtensaoIFTO
  const navegador = globalThis.browser || globalThis.chrome
  const id = regras.idDaTelaDeCadastro(location.href)
  if (!id || document.querySelector('[data-extensao-ifto="salvar-contrato"]')) return
  const opcoes = await configuracoes.lerConfiguracoes()
  if (!opcoes.instrumentoCobranca) return
  const { icProcessoPendente } = await navegador.storage.local.get('icProcessoPendente')
  const pergunta = regras.perguntaNaTela(opcoes.contratosIc, id, icProcessoPendente)
  if (!pergunta) return

  // Cabeçalho do contrato (o mesmo em todas as abas): o primeiro de cada campo.
  const campo = nome => ((document.querySelector(`[bp-field-name="${nome}"] span`) || {}).textContent || '').trim()
  const cabecalho = regras.lerCabecalho({ unidade: campo('unidade2'), contrato: campo('contrato2'), fornecedor: campo('fornecedor2') })
  if (!cabecalho.contrato) { log.erro('Não encontrei o cabeçalho do contrato nesta página.'); return }
  // v0.43.0 (usuário, 03/12/2026): contrato do tipo Empenho (número 2026NE…) nunca é salvo, venha de onde vier: quase
  // sempre há um só IC por empenho. Antes, a pergunta voltava após 10 minutos do clique no SEI ou com a tela aberta à mão.
  if (regras.contratoTipoEmpenho({ numero: cabecalho.contrato })) { log('contrato', cabecalho.contrato, 'é do tipo Empenho: não pergunto se deve ser salvo.'); return }

  // v0.43.0 (spec quadro-unico-e-cores, etapa 5): quadro de comum/quadro.js (IFTO, ×, Esc, foco, cores).
  // v0.41.2 (usuário, 03/12/2026): "Agora não" também apaga o processo guardado pelo SEI (não pergunta de novo em outro contrato).
  // v0.43.0: movível (regra das janelas); ×, Esc e "Agora não" fazem o mesmo.
  const janela = globalThis.ExtensaoIFTO.quadro.criarQuadro({
    titulo: 'Salvar este contrato?',
    pai: null,
    aoCancelar: () => navegador.storage.local.remove('icProcessoPendente'),
    estilo: `
      .janela { right: 16px; bottom: 16px; width: min(380px, calc(100vw - 32px)); }
      p { margin: 0 0 8px; }
      label { display: block; margin: 8px 0 2px; font-weight: 600; }
      input, select { width: 100%; padding: 6px 8px; border: 1px solid var(--borda-forte); border-radius: 6px; font: inherit; }
      .erro { color: var(--erro); font-size: 13px; min-height: 1em; margin: 6px 0 0; }
    `
  })
  const criar = (tag, propriedades = {}, filhos = []) => { const el = Object.assign(document.createElement(tag), propriedades); el.append(...filhos); return el }
  janela.hospedeiro.dataset.extensaoIfto = 'salvar-contrato'
  const processo = criar('input', { value: pergunta.processo, placeholder: '23236.000000/2026-00', inputMode: 'numeric' })
  const tipo = criar('select', {}, [criar('option', { value: '', textContent: 'Escolha…' }), ...regras.TIPOS_LISTA.map(texto => criar('option', { value: texto, textContent: texto }))])
  const erro = criar('p', { className: 'erro' })
  const salvar = criar('button', { type: 'button', className: 'acao principal', textContent: 'Salvar' })
  const agoraNao = criar('button', { type: 'button', className: 'acao', textContent: 'Agora não' })
  // v0.49.0 (D36): nota de material já vem com "Fornecimento de bens" escolhido.
  if (pergunta.tipoLista) { tipo.value = pergunta.tipoLista; log('Tipo Lista sugerido (nota de material):', pergunta.tipoLista) }
  janela.corpo.append(
    criar('p', { textContent: `Contrato ${cabecalho.contrato} – ${cabecalho.fornecedor}` }),
    criar('p', { textContent: 'Salvo, o botão "Instrumento de Cobrança" do SEI abre direto esta tela, e o Tipo Lista fica guardado para as próximas notas.' }),
    criar('label', { textContent: 'Processo de pagamento no SEI' }), processo,
    criar('label', { textContent: 'Tipo Lista' }), tipo,
    erro
  )
  janela.barra.append(agoraNao, salvar)
  document.body.append(janela.hospedeiro)
  janela.focar()
  agoraNao.addEventListener('click', () => janela.cancelar())
  salvar.addEventListener('click', async () => {
    if (!regras.processoValido(processo.value)) { erro.textContent = 'Digite o número completo do processo (17 números).'; processo.focus(); return }
    if (!tipo.value) { erro.textContent = 'Escolha o Tipo Lista.'; tipo.focus(); return }
    // Lê de novo antes de gravar, para não apagar o que outra aba salvou.
    try {
      const atuais = await configuracoes.lerConfiguracoes()
      atuais.contratosIc = regras.guardarContrato(atuais.contratosIc, { processo: processo.value, id, tipoLista: tipo.value, ...cabecalho })
      await configuracoes.gravarConfiguracoes(atuais)
      await navegador.storage.local.remove('icProcessoPendente')
    } catch (falha) {
      console.warn('Extensão IFTO: contrato do Instrumento de Cobrança não gravado:', falha && falha.message)
      erro.textContent = 'Não consegui gravar. Atualize a página (F5) e tente de novo.'
      return
    }
    janela.corpo.replaceChildren(criar('p', { className: 'aviso verde', textContent: 'Contrato salvo. Da próxima vez, o botão do SEI abre direto esta tela.' }))
    janela.barra.replaceChildren()
    setTimeout(() => janela.fechar(), 4000)
  })
})()
