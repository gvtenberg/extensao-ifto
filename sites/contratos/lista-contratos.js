// v0.40.0 (spec instrumento-cobranca, D45): na lista de contratos do Contratos.gov.br, aberta pelo botão "Abrir
// Contratos.gov.br" do aviso do SEI, a extensão tira os filtros, pesquisa o CNPJ da empresa e mostra os contratos
// achados. A pessoa escolhe; só então abre a tela de cadastro (onde vem o quadro "Salvar este contrato?").
// Nada é escrito no site. A lista só mostra os contratos da unidade (UASG) em uso: se o contrato é de outra, o
// quadro oferece "Trocar UASG" (v0.42.0, spec trocar-uasg-contratos): troca a unidade do site e procura de novo.
(async function () {
  if (window.top !== window) return
  const { instrumentoCobranca: regras, configuracoes, trocarUasg: uasgs, janelaMovel } = globalThis.ExtensaoIFTO
  const navegador = globalThis.browser || globalThis.chrome
  if (document.querySelector('[data-extensao-ifto="lista-contratos"]')) return
  const opcoes = await configuracoes.lerConfiguracoes()
  if (!opcoes.instrumentoCobranca) return
  const { icProcessoPendente } = await navegador.storage.local.get('icProcessoPendente')
  const cnpj = regras.cnpjPendente(icProcessoPendente)
  if (!cnpj) return
  const cnpjFormatado = cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')

  const criar = (tag, propriedades = {}, filhos = []) => { const el = Object.assign(document.createElement(tag), propriedades); el.append(...filhos); return el }
  const hospedeiro = criar('div')
  hospedeiro.dataset.extensaoIfto = 'lista-contratos'
  const raiz = hospedeiro.attachShadow({ mode: 'open' })
  raiz.append(criar('style', { textContent: `
    :host { all: initial; }
    .quadro { position: fixed; z-index: 2147483000; right: 16px; bottom: 16px; width: min(420px, calc(100vw - 32px)); max-height: 80vh; overflow: auto;
      background: #fff; color: #1B2420; border: 1px solid #C9D1CC; border-radius: 10px; box-shadow: 0 4px 14px rgba(0,0,0,.18);
      font: 14px/1.45 system-ui, sans-serif; padding: 14px 16px; }
    .topo { cursor: move; user-select: none; display: flex; align-items: center; justify-content: space-between; }
    .topo .parar { border: 0; background: none; font-size: 20px; line-height: 1; padding: 0 4px; color: #5B6660; text-align: center; }
    .marca { display: inline-block; background: #1E5E33; color: #fff; font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 4px; }
    h2 { font-size: 15px; margin: 6px 0; }
    p { margin: 0 0 8px; }
    .aviso { background: #FFF6D6; border: 1px solid #B7791F; border-radius: 6px; padding: 6px 8px; }
    .botoes { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
    button { padding: 6px 12px; border-radius: 6px; border: 1px solid #9AA6A0; background: #fff; font: inherit; cursor: pointer; text-align: left; }
    button.principal { background: #1E5E33; border-color: #1E5E33; color: #fff; }
    select { padding: 6px 8px; border-radius: 6px; border: 1px solid #9AA6A0; font: inherit; width: 100%; }
  ` }))
  const quadro = criar('div', { className: 'quadro' })
  raiz.append(quadro)
  document.body.append(hospedeiro)
  // v0.42.0 (R9, regra do usuário): a janela se arrasta pelo topo, para não tampar a lista do site.
  janelaMovel.tornarMovel(quadro, alvo => Boolean(alvo.closest('.topo')))
  // v0.41.2 (usuário, 03/12/2026): × = parar a procura e fechar. Apaga o CNPJ guardado pelo SEI (senão a extensão
  // voltava a procurar em toda página da lista aberta por conta própria) e avisa o fundo, que apaga o resto.
  let parado = false
  async function parar () {
    parado = true
    hospedeiro.remove()
    await navegador.storage.local.remove(['icProcessoPendente', 'trocaUasgPendente'])
    navegador.runtime.sendMessage({ tipo: 'icCancelar' }).catch(() => null)
    console.log('Extensão IFTO: contratos: procura parada pela pessoa; recados apagados.')
  }
  const topo = () => criar('div', { className: 'topo', title: 'Arraste para mover' }, [criar('span', { className: 'marca', textContent: 'Extensão IFTO' }), criar('button', { type: 'button', className: 'parar', textContent: '×', title: 'Parar a procura e fechar', onclick: parar })])
  const mostrar = (...filhos) => quadro.replaceChildren(topo(), ...filhos)
  const aviso = texto => criar('p', { className: 'aviso', textContent: texto })
  const log = (...partes) => console.log('Extensão IFTO: contratos, trocar UASG:', ...partes)

  const esperar = ms => new Promise(resolver => setTimeout(resolver, ms))
  const tabelaPronta = () => {
    if (!document.getElementById('crudTable')) return false
    const caixa = document.getElementById('crudTable_processing')
    if (caixa && caixa.offsetParent !== null && getComputedStyle(caixa).display !== 'none') return false
    return Boolean(document.querySelector('#crudTable tbody tr'))
  }
  async function esperarTabela (limiteMs = 20000) {
    const fim = Date.now() + limiteMs
    while (Date.now() < fim && !parado) { if (tabelaPronta()) return true; await esperar(300) }
    return false
  }
  const linhas = () => [...document.querySelectorAll('#crudTable tbody tr')].filter(tr => !tr.querySelector('.dataTables_empty') && tr.cells.length > 3).map(tr => ({
    numero: (tr.cells[1] && tr.cells[1].textContent) || '',
    fornecedor: ((tr.cells[2] && (tr.cells[2].querySelector('[title]') || tr.cells[2]).getAttribute('title')) || (tr.cells[2] && tr.cells[2].textContent) || '').trim(),
    href: ((tr.querySelector('a[title="Visualizar"]') || {}).href) || ''
  }))

  // R2: UASG que o site está usando, lida do cabeçalho ("UG/UASG: 158131").
  const uasgAtual = () => uasgs.uasgDoCabecalho((document.querySelector('div.pull-left.info') || {}).textContent || '')

  async function procurar (textoInicial) {
    mostrar(criar('h2', { textContent: textoInicial || 'Procurando o contrato…' }), criar('p', { textContent: `CNPJ ${cnpjFormatado}. Tirando os filtros do site e pesquisando. Para parar, clique no × do quadro.` }))
    if (!(await esperarTabela())) { if (parado) return; mostrar(aviso('A lista de contratos não abriu. Entre no site (gov.br) e clique em "Procurar novamente".'), criar('div', { className: 'botoes' }, [botaoDeNovo()])); return }
    // Filtros ligados escondem contratos: o botão "Remover filtros" só aparece quando há algum.
    const remover = document.getElementById('remove_filters_button')
    if (parado) return
    if (remover && !remover.classList.contains('hidden')) { remover.click(); await esperar(1500); await esperarTabela(); if (parado) return }
    const campo = document.querySelector('#crudTable_filter input[type="search"]')
    if (!campo) { mostrar(criar('p', { className: 'aviso', textContent: 'Não encontrei o campo "Pesquisar" da lista. Digite o CNPJ nele e escolha o contrato.' })); return }
    campo.value = cnpjFormatado
    campo.dispatchEvent(new Event('input', { bubbles: true }))
    campo.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: '0' }))
    await esperar(1500)
    await esperarTabela(10000)
    if (parado) return
    const contratos = regras.contratosDoCnpjNaLista(linhas(), cnpj)
    if (!contratos.length) {
      mostrar(
        criar('h2', { textContent: 'Nenhum contrato deste CNPJ' }),
        aviso(uasgs.textoSemContrato(cnpjFormatado, uasgAtual())),
        criar('div', { className: 'botoes' }, [botaoTrocar(), botaoDeNovo()])
      )
      return
    }
    mostrar(
      criar('h2', { textContent: contratos.length === 1 ? 'Contrato encontrado' : 'Escolha o contrato da nota' }),
      criar('p', { textContent: 'Clique para abrir o cadastro do Instrumento de Cobrança deste contrato. Lá a extensão pergunta se você quer salvar o contrato para o processo.' }),
      criar('div', { className: 'botoes' }, contratos.map((contrato, i) => {
        const botao = criar('button', { type: 'button', className: contratos.length === 1 ? 'principal' : '', textContent: `Contrato ${contrato.contrato || contrato.id} – ${contrato.fornecedor}` })
        botao.addEventListener('click', () => { window.location.href = regras.enderecoCadastro(contrato.id) })
        return botao
      }))
    )
  }
  function botaoDeNovo () {
    const botao = criar('button', { type: 'button', textContent: 'Procurar novamente' })
    botao.addEventListener('click', () => procurar())
    return botao
  }

  // ---- v0.42.0 (spec trocar-uasg-contratos): Trocar UASG ----
  const guardarNota = nota => navegador.storage.local.set({ trocaUasgPendente: nota })
  function botaoTrocar () {
    const botao = criar('button', { type: 'button', className: 'principal', textContent: 'Trocar UASG' })
    botao.addEventListener('click', escolherUasg)
    return botao
  }

  // R6: lê a página "Mudar UG" do mesmo site (a lista está nele), com a sessão da pessoa.
  async function lerMudarUg () {
    const resposta = await fetch(uasgs.enderecoMudarUg(location.origin), { credentials: 'include' })
    log('Mudar UG: resposta', resposta.status)
    if (!resposta.ok) throw new Error('Mudar UG respondeu ' + resposta.status)
    const html = await resposta.text()
    return { token: uasgs.lerTokenMudarUg(html), opcoes: uasgs.lerOpcoesMudarUg(html), atual: uasgs.uasgDoCabecalho(html) || uasgAtual() }
  }

  // R4: uma só outra UASG: troca direto; várias: lista dentro da janela (as salvas primeiro).
  async function escolherUasg () {
    mostrar(criar('h2', { textContent: 'Trocar UASG' }), criar('p', { textContent: 'Lendo as UASGs que o site oferece…' }))
    let pagina
    try { pagina = await lerMudarUg() } catch (erro) {
      log('não consegui ler a página Mudar UG:', erro.message)
      return trocarPelaPagina(null, 'a leitura da página Mudar UG falhou')
    }
    const atual = pagina.atual
    const outras = uasgs.opcoesParaTrocar(pagina.opcoes, atual)
    const opcoes = await configuracoes.lerConfiguracoes()
    const { opcoes: ordenadas, ausentes } = uasgs.ordenarOpcoes(outras, uasgs.lerUasgs(opcoes.uasgsContratos))
    log('UASG em uso:', atual || '(não lida)', '· opções do site:', pagina.opcoes.map(o => o.uasg).join(', '), '· UASGs salvas que o site não oferece:', ausentes.join(', ') || 'nenhuma')
    if (!ordenadas.length) { mostrar(criar('h2', { textContent: 'Trocar UASG' }), aviso('O site não oferece outra UASG para o seu usuário.'), criar('div', { className: 'botoes' }, [botaoDeNovo()])); return }
    if (ordenadas.length === 1) { await trocar(pagina, ordenadas[0], atual); return }
    const lista = criar('select', {}, [criar('option', { value: '', textContent: 'Escolha a UASG…' }), ...ordenadas.map(o => criar('option', { value: o.uasg, textContent: `${o.uasg} - ${o.nome}` }))])
    lista.addEventListener('change', () => { const escolhida = ordenadas.find(o => o.uasg === lista.value); if (escolhida) trocar(pagina, escolhida, atual) })
    mostrar(criar('h2', { textContent: 'Trocar UASG' }), criar('p', { textContent: `O site está na UASG ${atual || '(não consegui ler)'}. Escolha a UASG do contrato:` }), lista, criar('div', { className: 'botoes' }, [botaoDeNovo()]))
  }

  // R5: UASG escolhida que não está na lista das configurações entra nela (lista vazia continua vazia).
  async function acrescentarNasConfiguracoes (uasg) {
    const atuais = await configuracoes.lerConfiguracoes()
    const novo = uasgs.salvasComEscolhida(atuais.uasgsContratos, uasg)
    if (novo === uasgs.uasgsEmTexto(uasgs.lerUasgs(atuais.uasgsContratos))) return
    atuais.uasgsContratos = novo
    await configuracoes.gravarConfiguracoes(atuais)
    log('UASG', uasg, 'acrescentada à lista das configurações')
  }

  // R6: troca em segundo plano (o mesmo formulário do site); o site recarrega a lista e a janela volta sozinha.
  async function trocar (pagina, opcao, atual) {
    mostrar(criar('h2', { textContent: `Trocando para a UASG ${opcao.uasg}…` }), criar('p', { textContent: 'Depois da troca, a página recarrega e a procura recomeça.' }))
    log('UASG escolhida:', opcao.uasg, '(valor do site', opcao.valor + ') · antes:', atual || '(não lida)')
    await acrescentarNasConfiguracoes(opcao.uasg)
    if (!pagina.token) return trocarPelaPagina(opcao.uasg, 'o formulário do site não trouxe o código de segurança')
    await guardarNota(uasgs.notaDaTroca(opcao.uasg))
    try {
      const resposta = await fetch(uasgs.enderecoTrocaUg(location.origin), { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: uasgs.corpoDaTroca(pagina.token, opcao.valor) })
      log('troca em segundo plano: resposta', resposta.status)
      if (!resposta.ok) return trocarPelaPagina(opcao.uasg, 'o site recusou a troca (' + resposta.status + ')')
    } catch (erro) { return trocarPelaPagina(opcao.uasg, 'a troca falhou: ' + erro.message) }
    if (parado) return
    location.reload()
  }

  // R6 (etapa 3): se a troca em segundo plano não deu certo, abre a página "Mudar UG" na mesma aba;
  // sites/contratos/mudar-ug.js escolhe a UASG, clica em "Alterar" e volta para a lista.
  async function trocarPelaPagina (uasg, motivo) {
    if (!uasg) { mostrar(aviso('Não consegui ler as UASGs do site. Entre no site (gov.br), troque a UASG no menu "Mudar UG/UASG" e clique em "Procurar novamente".'), criar('div', { className: 'botoes' }, [botaoDeNovo()])); return }
    log('usando a página Mudar UG, porque', motivo)
    await guardarNota(uasgs.notaDaTroca(uasg, 'formulario'))
    location.href = uasgs.enderecoMudarUg(location.origin)
  }

  // Depois de uma troca (recarregamento da lista ou volta da página "Mudar UG"): a janela diz o que houve e procura de novo.
  async function aposTroca () {
    const { trocaUasgPendente: nota } = await navegador.storage.local.get('trocaUasgPendente')
    if (!nota) return false
    if (!uasgs.notaValida(nota) || nota.etapa !== 'concluida') {
      if (!uasgs.notaValida(nota)) await navegador.storage.local.remove('trocaUasgPendente')
      return false
    }
    await navegador.storage.local.remove('trocaUasgPendente')
    const agora = uasgAtual()
    log('depois da troca: pedida', nota.uasg, '· cabeçalho do site mostra', agora || '(não lido)', '· modo', nota.modo)
    if (agora === nota.uasg) { procurar(`UASG trocada para ${nota.uasg}. Procurando o contrato…`); return true }
    if (nota.modo === 'segundoplano') { await trocarPelaPagina(nota.uasg, 'o cabeçalho ainda mostra a UASG ' + (agora || 'antiga')); return true }
    mostrar(aviso(`Não consegui trocar para a UASG ${nota.uasg}. Troque no menu "Mudar UG/UASG" do site e clique em "Procurar novamente".`), criar('div', { className: 'botoes' }, [botaoDeNovo()]))
    return true
  }

  if (!(await aposTroca())) procurar()
})()
