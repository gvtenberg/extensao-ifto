// v0.40.0 (spec instrumento-cobranca, etapa 1, D40): na tela "Cadastrar instrumento de cobrança" do Contratos.gov.br,
// quadro "Salvar este contrato para o processo …?" com o Tipo Lista. Nada é preenchido nem salvo no site.
(async function () {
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
  if (!cabecalho.contrato) { console.warn('[extensão IFTO] Não encontrei o cabeçalho do contrato nesta página.'); return }
  // v0.43.0 (usuário, 03/12/2026): contrato do tipo Empenho (número 2026NE…) nunca é salvo, venha de onde vier: quase
  // sempre há um só IC por empenho. Antes, a pergunta voltava após 10 minutos do clique no SEI ou com a tela aberta à mão.
  if (regras.contratoTipoEmpenho({ numero: cabecalho.contrato })) { console.log('Extensão IFTO: contrato', cabecalho.contrato, 'é do tipo Empenho: não pergunto se deve ser salvo.'); return }

  const hospedeiro = document.createElement('div')
  hospedeiro.dataset.extensaoIfto = 'salvar-contrato'
  const raiz = hospedeiro.attachShadow({ mode: 'open' })
  const criar = (tag, propriedades = {}, filhos = []) => { const el = Object.assign(document.createElement(tag), propriedades); el.append(...filhos); return el }
  const estilo = criar('style', { textContent: `
    :host { all: initial; }
    .quadro { position: fixed; z-index: 2147483000; right: 16px; bottom: 16px; width: min(380px, calc(100vw - 32px));
      background: #fff; color: #1B2420; border: 1px solid #C9D1CC; border-radius: 10px; box-shadow: 0 4px 14px rgba(0,0,0,.18);
      font: 14px/1.45 system-ui, sans-serif; padding: 14px 16px; }
    .marca { display: inline-block; background: #1E5E33; color: #fff; font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 4px; }
    h2 { font-size: 15px; margin: 6px 0; }
    p { margin: 0 0 8px; }
    label { display: block; margin: 8px 0 2px; font-weight: 600; }
    input, select { box-sizing: border-box; width: 100%; padding: 6px 8px; border: 1px solid #9AA6A0; border-radius: 6px; font: inherit; }
    .erro { color: #A61B1B; font-size: 13px; min-height: 1em; margin: 6px 0 0; }
    .x { float: right; border: 0; background: none; font-size: 20px; line-height: 1; padding: 0 4px; color: #5B6660; }
    .botoes { display: flex; gap: 8px; justify-content: flex-end; margin-top: 10px; }
    button { padding: 6px 14px; border-radius: 6px; border: 1px solid #9AA6A0; background: #fff; font: inherit; cursor: pointer; }
    button.principal { background: #1E5E33; border-color: #1E5E33; color: #fff; }
  ` })
  const processo = criar('input', { value: pergunta.processo, placeholder: '23236.000000/2026-00', inputMode: 'numeric' })
  const tipo = criar('select', {}, [criar('option', { value: '', textContent: 'Escolha…' }), ...regras.TIPOS_LISTA.map(texto => criar('option', { value: texto, textContent: texto }))])
  const erro = criar('p', { className: 'erro' })
  const salvar = criar('button', { type: 'button', className: 'principal', textContent: 'Salvar' })
  const agoraNao = criar('button', { type: 'button', textContent: 'Agora não' })
  const quadro = criar('div', { className: 'quadro' }, [
    criar('span', { className: 'marca', textContent: 'Extensão IFTO' }),
    criar('button', { type: 'button', className: 'x', title: 'Fechar (igual a "Agora não")', textContent: '×', onclick: () => agoraNao.click() }),
    criar('h2', { textContent: 'Salvar este contrato?' }),
    criar('p', { textContent: `Contrato ${cabecalho.contrato} – ${cabecalho.fornecedor}` }),
    criar('p', { textContent: 'Salvo, o botão "Instrumento de Cobrança" do SEI abre direto esta tela, e o Tipo Lista fica guardado para as próximas notas.' }),
    criar('label', { textContent: 'Processo de pagamento no SEI' }), processo,
    criar('label', { textContent: 'Tipo Lista' }), tipo,
    erro,
    criar('div', { className: 'botoes' }, [agoraNao, salvar])
  ])
  raiz.append(estilo, quadro)
  document.body.append(hospedeiro)

  // v0.41.2 (usuário, 03/12/2026): "Agora não" também apaga o processo guardado pelo SEI (não pergunta de novo em outro contrato).
  // v0.43.0: movível (regra das janelas); ×, Esc e "Agora não" fazem o mesmo.
  globalThis.ExtensaoIFTO.janelaMovel.tornarMovel(quadro)
  const aoTeclar = evento => { if (evento.key === 'Escape' && !evento.defaultPrevented && hospedeiro.isConnected) agoraNao.click() }
  document.addEventListener('keydown', aoTeclar)
  agoraNao.addEventListener('click', () => { hospedeiro.remove(); document.removeEventListener('keydown', aoTeclar); navegador.storage.local.remove('icProcessoPendente') })
  salvar.addEventListener('click', async () => {
    if (!regras.processoValido(processo.value)) { erro.textContent = 'Digite o número completo do processo (17 números).'; processo.focus(); return }
    if (!tipo.value) { erro.textContent = 'Escolha o Tipo Lista.'; tipo.focus(); return }
    // Lê de novo antes de gravar, para não apagar o que outra aba salvou.
    const atuais = await configuracoes.lerConfiguracoes()
    atuais.contratosIc = regras.guardarContrato(atuais.contratosIc, { processo: processo.value, id, tipoLista: tipo.value, ...cabecalho })
    await configuracoes.gravarConfiguracoes(atuais)
    await navegador.storage.local.remove('icProcessoPendente')
    quadro.replaceChildren(criar('span', { className: 'marca', textContent: 'Extensão IFTO' }), criar('p', { textContent: 'Contrato salvo. Da próxima vez, o botão do SEI abre direto esta tela.' }))
    setTimeout(() => hospedeiro.remove(), 4000)
  })
})()
