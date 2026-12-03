// v0.40.0 (spec instrumento-cobranca, D45): na lista de contratos do Contratos.gov.br, aberta pelo botão "Abrir
// Contratos.gov.br" do aviso do SEI, a extensão tira os filtros, pesquisa o CNPJ da empresa e mostra os contratos
// achados. A pessoa escolhe; só então abre a tela de cadastro (onde vem o quadro "Salvar este contrato?").
// Nada é escrito no site. A lista só mostra os contratos da unidade (UASG) em uso: se o contrato é de outra, o
// quadro oferece "Trocar UASG" (v0.42.0, spec trocar-uasg-contratos): troca a unidade do site e procura de novo.
(async function () {
  if (window.top !== window) return
  const { instrumentoCobranca: regras, configuracoes, trocarUasg: uasgs } = globalThis.ExtensaoIFTO
  const navegador = globalThis.browser || globalThis.chrome
  if (document.querySelector('[data-extensao-ifto="lista-contratos"]')) return
  const opcoes = await configuracoes.lerConfiguracoes()
  if (!opcoes.instrumentoCobranca) return
  const { icProcessoPendente } = await navegador.storage.local.get('icProcessoPendente')
  const cnpj = regras.cnpjPendente(icProcessoPendente)
  if (!cnpj) return
  const cnpjFormatado = cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')

  // v0.45.0: janela e pesquisa na tabela vêm de sites/contratos/quadro-contratos.js (iguais às da página Minutas de empenho).
  const { criar, abrirQuadro, pesquisar, destacar, esperar } = globalThis.ExtensaoIFTO.quadroContratos
  // v0.41.2 (usuário, 03/12/2026): × = parar a procura e fechar. Apaga o CNPJ guardado pelo SEI (senão a extensão
  // voltava a procurar em toda página da lista aberta por conta própria) e avisa o fundo, que apaga o resto.
  const q = abrirQuadro('lista-contratos', async () => {
    await navegador.storage.local.remove(['icProcessoPendente', 'trocaUasgPendente'])
    navegador.runtime.sendMessage({ tipo: 'icCancelar' }).catch(() => null)
    console.log('Extensão IFTO: contratos: procura parada pela pessoa; recados apagados.')
  })
  const { mostrar, aviso } = q
  const parado = () => q.parado
  const log = (...partes) => console.log('Extensão IFTO: contratos, trocar UASG:', ...partes)
  // v0.45.0 (F15): nota de material = procura o empenho do ateste (contrato do tipo Empenho), não o CNPJ.
  const empenho = regras.empenhoPendente(icProcessoPendente)
  const logEmpenho = (...partes) => console.log('Extensão IFTO: contrato do tipo Empenho:', ...partes)

  const linhas = () => [...document.querySelectorAll('#crudTable tbody tr')].filter(tr => !tr.querySelector('.dataTables_empty') && tr.cells.length > 3).map(tr => ({
    numero: (tr.cells[1] && tr.cells[1].textContent) || '',
    fornecedor: ((tr.cells[2] && (tr.cells[2].querySelector('[title]') || tr.cells[2]).getAttribute('title')) || (tr.cells[2] && tr.cells[2].textContent) || '').trim(),
    href: ((tr.querySelector('a[title="Visualizar"]') || {}).href) || ''
  }))

  // R2: UASG que o site está usando, lida do cabeçalho ("UG/UASG: 158131").
  const uasgAtual = () => uasgs.uasgDoCabecalho((document.querySelector('div.pull-left.info') || {}).textContent || '')

  async function procurar (textoInicial) {
    const alvo = empenho ? `Empenho ${empenho}, empresa de CNPJ ${cnpjFormatado}` : `CNPJ ${cnpjFormatado}`
    mostrar(criar('h2', { textContent: textoInicial || 'Procurando o contrato…' }), criar('p', { textContent: `${alvo}. Tirando os filtros do site e pesquisando. Para parar, clique no × do quadro.` }))
    const situacao = await pesquisar(empenho || cnpjFormatado, parado)
    if (situacao === 'parado') return
    if (situacao === 'sem-tabela') { mostrar(aviso('A lista de contratos não abriu. Entre no site (gov.br) e clique em "Procurar novamente".'), q.botoes([botaoDeNovo()])); return }
    if (situacao === 'sem-campo') { mostrar(aviso(`Não encontrei o campo "Pesquisar" da lista. Digite ${empenho ? 'o empenho ' + empenho : 'o CNPJ'} nele e escolha o contrato.`)); return }
    if (empenho) { mostrarEmpenho(); return }
    const contratos = regras.contratosDoCnpjNaLista(linhas(), cnpj)
    if (!contratos.length) {
      mostrar(
        criar('h2', { textContent: 'Nenhum contrato deste CNPJ' }),
        aviso(uasgs.textoSemContrato(cnpjFormatado, uasgAtual())),
        q.botoes([botaoTrocar(), botaoDeNovo()])
      )
      return
    }
    mostrar(
      criar('h2', { textContent: contratos.length === 1 ? 'Contrato encontrado' : 'Escolha o contrato da nota' }),
      criar('p', { textContent: 'Clique para abrir o cadastro do Instrumento de Cobrança deste contrato. Lá a extensão pergunta se você quer salvar o contrato para o processo.' }),
      q.botoes(contratos.map(contrato => q.botao(`Contrato ${contrato.contrato || contrato.id} – ${contrato.fornecedor}`, () => { window.location.href = regras.enderecoCadastro(contrato.id) }, contratos.length === 1)))
    )
  }
  function botaoDeNovo () { return q.botao('Procurar novamente', () => procurar()) }

  // ---- v0.45.0 (spec instrumento-cobranca-preencher, etapas 4d1 e 4d2, F15, F22, F25) ----
  // O recado do SEI vale 10 minutos; enquanto a pessoa segue os passos no site, cada passo o renova.
  async function renovarPendente (mudanca = {}) {
    const { icProcessoPendente: atual } = await navegador.storage.local.get('icProcessoPendente')
    if (atual) await navegador.storage.local.set({ icProcessoPendente: { ...atual, ...mudanca, quando: Date.now() } })
  }
  async function mostrarEmpenho () {
    const daLista = linhas()
    const contratos = regras.contratosDoEmpenhoNaLista(daLista, empenho, cnpj)
    logEmpenho('procurei', empenho, '· linhas na lista:', daLista.length, '· do empenho e do CNPJ:', contratos.length, '· UASG do site:', uasgAtual() || '(não lida)')
    // 4d1 (F15): achou = a pessoa confere e clica; o contrato não é salvo no processo.
    if (contratos.length) {
      mostrar(
        criar('h2', { textContent: contratos.length === 1 ? 'Contrato do tipo Empenho encontrado' : 'Escolha o contrato do tipo Empenho' }),
        criar('p', { textContent: 'Confira e clique no contrato: a extensão abre o cadastro do Instrumento de Cobrança, já preenchido com a nota. O contrato não fica salvo no processo.' }),
        q.botoes(contratos.map(contrato => q.botao(`Empenho ${contrato.contrato} – ${contrato.fornecedor}`, () => usarContrato(contrato), contratos.length === 1)))
      )
      return
    }
    // 4d2 (F22): ainda não é contrato, mas está na janela "Minutas de Empenho Substitutivas de Contrato".
    const doModal = linhasDoModal()
    const minuta = regras.minutaNoModal(doModal, empenho, cnpj)
    logEmpenho('janela de minutas substitutivas:', doModal.length, 'linhas · o empenho', minuta ? 'está nela' : 'não está nela')
    if (minuta) { await prepararModal(minuta); return }
    // 4d3: nem na lista nem na janela: a página "Minutas de empenho" mostra o passo que falta.
    mostrar(
      criar('h2', { textContent: 'O empenho ainda não é contrato' }),
      aviso(`O empenho ${empenho} desta empresa não está na lista de contratos nem na janela "Minutas de Empenho Substitutivas de Contrato"${uasgAtual() ? ' da UASG ' + uasgAtual() : ''}.`),
      criar('p', { textContent: 'Na página "Minutas de empenho", a extensão procura o empenho e mostra o passo que falta. Se o contrato for de outra UASG, use "Trocar UASG".' }),
      q.botoes([q.botao('Abrir Minutas de empenho', abrirMinutas, true), botaoTrocar(), botaoDeNovo()])
    )
  }
  // Janela do site já está na página (escondida): número do empenho e CNPJ achados pelo formato de cada coluna.
  function linhasDoModal () {
    return [...document.querySelectorAll('#modal-lista-minutas-empenho-forca-contrato tbody tr')].map(tr => {
      const textos = [...tr.cells].map(celula => celula.textContent.trim())
      const caixa = tr.querySelector('input.minuta-check')
      return { numero: textos.find(texto => /\d{4}\s*NE\s*\d+/i.test(texto)) || '', cnpj: textos.find(texto => /\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/.test(texto)) || '', minuta: caixa ? caixa.value : '', tr, caixa }
    }).filter(linha => linha.caixa)
  }
  // F22: a extensão abre a janela do site (não grava), marca o empenho e destaca "Criar Contrato(s) do tipo Empenho";
  // quem clica é a pessoa. Depois de o site criar, a lista abre de novo e a procura (4d1) acha o contrato.
  async function prepararModal (minuta) {
    const modal = document.getElementById('modal-lista-minutas-empenho-forca-contrato')
    const abrir = document.querySelector('[data-target="#modal-lista-minutas-empenho-forca-contrato"]')
    if (abrir && modal && getComputedStyle(modal).display === 'none') abrir.click()
    await esperar(600)
    if (!minuta.caixa.checked) minuta.caixa.click()
    destacar(minuta.tr)
    const criarBotao = document.getElementById('submeter-dados')
    destacar(criarBotao)
    await renovarPendente()
    logEmpenho('janela de minutas aberta, empenho marcado (minuta', minuta.minuta + '); botão "Criar"', criarBotao ? 'destacado' : 'não encontrado')
    mostrar(
      criar('h2', { textContent: 'Falta criar o contrato do tipo Empenho' }),
      criar('p', { textContent: `O empenho ${empenho} está na janela "Minutas de Empenho Substitutivas de Contrato". Abri a janela e marquei o empenho.` }),
      aviso('Confira e clique em "Criar Contrato(s) do tipo Empenho" (botão destacado). Depois que o site criar o contrato, a extensão procura o empenho de novo.'),
      q.botoes([botaoDeNovo()])
    )
  }
  async function abrirMinutas () {
    await renovarPendente({ semModal: true })
    logEmpenho('abrindo Minutas de empenho para', empenho)
    location.href = new URL('/empenho/minuta', location.origin).href
  }
  // 4d1: a aba do SEI com a nota prepara os dados e o fundo abre o cadastro nesta aba.
  // v0.43.0 (spec unidade-descentralizada-ic, D7): antes de abrir o cadastro, confere se a UASG 158336 está na lista
  // "Unidade" dele; sem ela, a mesma janela mostra o botão que a cadastra no contrato e só depois segue. Sem conseguir
  // conferir, segue (a tela de cadastro confere de novo, D1).
  async function usarContrato (contrato) {
    const unidade = globalThis.ExtensaoIFTO.unidadeDescentralizada
    mostrar(criar('h2', { textContent: 'Conferindo o contrato…' }), criar('p', { textContent: `Vendo se a UG ${regras.UG_CAMPUS} está na lista "Unidade" do cadastro.` }))
    const conferido = await unidade.verificar(contrato.id)
    if (q.parado) return
    if (conferido.tem === false) {
      mostrar(criar('h2', { textContent: 'Falta a UG no contrato' }), ...unidade.avisoComBotao({ criar, contratoId: contrato.id, classeAviso: 'aviso', aoAdicionar: () => { if (!q.parado) abrirCadastro(contrato) } }))
      return
    }
    abrirCadastro(contrato)
  }
  async function abrirCadastro (contrato) {
    mostrar(criar('h2', { textContent: 'Abrindo o cadastro…' }), criar('p', { textContent: 'A aba do SEI está preparando os dados da nota.' }))
    const resposta = await navegador.runtime.sendMessage({ tipo: 'icContratoEmpenho', processo: icProcessoPendente.processo, empenho, contrato }).catch(erro => ({ ok: false, erro: erro.message }))
    logEmpenho('contrato escolhido', contrato.id, '· resposta:', resposta)
    if ((resposta && resposta.ok) || q.parado) return
    mostrar(
      aviso('Não encontrei a aba do SEI com esta nota. No SEI, abra o processo e clique de novo em "Abrir Contratos.gov.br" na nota. Se preferir, abra o cadastro sem preencher.'),
      q.botoes([q.botao('Abrir o cadastro sem preencher', () => { window.location.href = regras.enderecoCadastro(contrato.id) }), botaoDeNovo()])
    )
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
    if (q.parado) return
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
