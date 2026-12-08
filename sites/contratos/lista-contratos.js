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
  // v0.43.0 (usuário, 04/12/2026): nome da empresa da nota, guardado pelo SEI, no aviso de empenho de outra empresa.
  const empresaDaNota = String((icProcessoPendente && icProcessoPendente.empresa) || '').trim()

  // v0.45.0: janela e pesquisa na tabela vêm de sites/contratos/quadro-contratos.js (iguais às da página Minutas de empenho).
  const { criar, abrirQuadro, pesquisar, destacar, esperar, esperarTabela } = globalThis.ExtensaoIFTO.quadroContratos
  // v0.41.2 (usuário, 03/12/2026): × = parar a procura e fechar. Apaga o CNPJ guardado pelo SEI (senão a extensão
  // voltava a procurar em toda página da lista aberta por conta própria) e avisa o fundo, que apaga o resto.
  const q = abrirQuadro('lista-contratos', async () => {
    await navegador.storage.local.remove(['icProcessoPendente', 'trocaUasgPendente'])
    globalThis.ExtensaoIFTO.recadoFundo.avisar({ tipo: 'icCancelar' }) // v0.44.0: comum/recado-fundo.js
    console.log('Extensão IFTO: contratos: procura parada pela pessoa; recados apagados.')
  }, 'Procurando no Contratos.gov.br')
  const { mostrar, aviso } = q
  const parado = () => q.parado
  const log = globalThis.ExtensaoIFTO.registro.criar('contratos, trocar UASG') // v0.44.0 (spec mensagens-console)
  // v0.45.0 (F15): nota de material = procura o empenho do ateste (contrato do tipo Empenho), não o CNPJ.
  const empenho = regras.empenhoPendente(icProcessoPendente)
  const logEmpenho = globalThis.ExtensaoIFTO.registro.criar('contrato do tipo Empenho')

  // v0.43.0: colunas achadas pelo título (a coluna "Unidade Gestora Origem do Contrato", quando aparece, fica antes
  // de "Fornecedor" e empurra as outras); sem o título, as posições de antes (1 = número, 2 = fornecedor).
  const TITULO_UG = 'Unidade Gestora Origem do Contrato'
  const titulos = () => [...document.querySelectorAll('#crudTable thead th')].map(th => th.textContent.replace(/\s+/g, ' ').trim())
  const coluna = (nome, padrao) => { const i = titulos().indexOf(nome); return i >= 0 ? i : padrao }
  const linhas = () => {
    const [cNumero, cFornecedor, cUg] = [coluna('Número do instrumento', 1), coluna('Fornecedor', 2), coluna(TITULO_UG, -1)]
    return [...document.querySelectorAll('#crudTable tbody tr')].filter(tr => !tr.querySelector('.dataTables_empty') && tr.cells.length > 3).map(tr => {
      const celula = tr.cells[cFornecedor]
      return {
        numero: (tr.cells[cNumero] && tr.cells[cNumero].textContent) || '',
        fornecedor: ((celula && (celula.querySelector('[title]') || celula).getAttribute('title')) || (celula && celula.textContent) || '').trim(),
        ug: (cUg >= 0 && tr.cells[cUg] && tr.cells[cUg].textContent.replace(/\s+/g, ' ').trim()) || '',
        href: ((tr.querySelector('a[title="Visualizar"]') || {}).href) || ''
      }
    })
  }
  // v0.43.0 (usuário, 03/12/2026): liga a coluna como a pessoa faria: "Visibilidade da coluna" > "Unidade Gestora
  // Origem do Contrato" (desde 03/12, pelo código do site, em fundo/preencher-ic.js). Só mostra a coluna na tela (nada é gravado no site). Devolve true se a coluna está na tabela.
  async function mostrarColunaUg () {
    if (titulos().includes(TITULO_UG)) { logEmpenho('coluna', TITULO_UG, 'já aparece na lista'); return true }
    // Primeiro pelo código do site (sem abrir o menu na tela); se falhar, clica no menu como antes.
    const resposta = await globalThis.ExtensaoIFTO.recadoFundo.pedir({ tipo: 'contratosMostrarColuna', titulo: TITULO_UG }) // v0.44.0: comum/recado-fundo.js
    logEmpenho('coluna', TITULO_UG, 'pelo código do site:', resposta && resposta.ok ? (resposta.jaAparecia ? 'já aparecia' : 'ligada (coluna ' + resposta.indice + ')') : 'falhou (' + ((resposta && resposta.erro) || 'sem resposta') + '); vou clicar no menu')
    if (resposta && resposta.ok) {
      for (let i = 0; i < 20 && !parado() && !titulos().includes(TITULO_UG); i++) await esperar(300)
      await esperarTabela(parado, 5000)
      if (titulos().includes(TITULO_UG)) return true
    }
    const botao = document.querySelector('button.buttons-colvis')
    if (!botao) { logEmpenho('não encontrei o botão "Visibilidade da coluna" do site'); return false }
    botao.click()
    await esperar(400)
    const opcao = [...document.querySelectorAll('.buttons-columnVisibility')].find(li => li.textContent.replace(/\s+/g, ' ').trim() === TITULO_UG)
    if (!opcao) logEmpenho('o menu "Visibilidade da coluna" não tem a opção', TITULO_UG)
    else if (!opcao.classList.contains('active')) (opcao.querySelector('a') || opcao).click()
    const fundo = document.querySelector('.dt-button-background')
    if (fundo) fundo.click()
    else document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape', keyCode: 27 }))
    for (let i = 0; i < 20 && !parado(); i++) { await esperar(300); if (titulos().includes(TITULO_UG) && await esperarTabela(parado, 5000)) break }
    const ok = titulos().includes(TITULO_UG)
    logEmpenho('coluna', TITULO_UG, ok ? 'ligada pela extensão' : 'não apareceu depois do clique')
    return ok
  }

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
  function renovarPendente (mudanca) { return regras.renovarPendente(navegador, mudanca) } // v0.43.2: versão comum
  // v0.43.0 (usuário, 03/12/2026): só os contratos da UG 158336 viram botão; os de outra unidade do IFTO (mesmo número
  // e mesma empresa, raro) ficam atrás de "Mostrar contratos de outras unidades".
  const rotuloUg = contrato => (/^\s*(\d{6})\b/.exec(contrato.ug || '') || [])[1]
  const botaoContrato = (contrato, principal) => q.botao(`Empenho ${contrato.contrato} – ${contrato.fornecedor}${rotuloUg(contrato) && rotuloUg(contrato) !== regras.UG_CAMPUS ? ' – UG ' + rotuloUg(contrato) : ''}`, () => usarContrato(contrato), principal)
  function botaoOutras (outros) {
    return q.botao(`Mostrar contratos de outras unidades (${outros.length})`, () => {
      logEmpenho('a pessoa pediu os contratos de outras unidades:', outros.map(c => `${c.id} (${c.ug})`).join(', '))
      mostrar(
        criar('h2', { textContent: 'Contratos de outras unidades' }),
        aviso(`Estes contratos do tipo Empenho são de outra unidade do IFTO, não da UG ${regras.UG_CAMPUS}. Use um deles só se a nota for mesmo de um empenho feito por outra unidade para o Campus Palmas.`),
        q.botoes([...outros.map(contrato => botaoContrato(contrato, false)), botaoDeNovo()])
      )
    })
  }
  // Botão amarelo: segue com o contrato de outro CNPJ só depois do clique (a conferência da UG continua em usarContrato).
  function botaoOutroCnpj (contrato) {
    const botao = q.botao(`É este empenho, seguir mesmo assim (${contrato.cnpj})`, () => {
      logEmpenho('a pessoa confirmou o contrato', contrato.id, 'de outro CNPJ')
      usarContrato(contrato)
    })
    botao.style.cssText = 'background:#FFF1D6;border:1px solid #7A4B00;color:#7A4B00' // v0.43.0: amarelo da lista única
    return botao
  }
  async function mostrarEmpenho () {
    let temColuna = await mostrarColunaUg()
    // v0.54.6 (spec bugs-compras-ic-descentralizar, R3): a coluna da UG não apareceu = espera um pouco e confere mais uma vez antes de seguir (sem repetir o clique no menu: a lista demorava).
    if (!temColuna && !parado()) { logEmpenho('a coluna', TITULO_UG, 'não apareceu: tentando mais uma vez'); await esperar(1500); temColuna = titulos().includes(TITULO_UG) }
    if (parado()) return
    const daLista = linhas()
    const { doCampus, outros, semUg } = regras.separarPelaUg(regras.contratosDoEmpenhoNaLista(daLista, empenho, cnpj))
    const contratos = [...doCampus, ...semUg]
    logEmpenho('procurei', empenho, '· linhas na lista:', daLista.length, '· do empenho e do CNPJ: da UG', regras.UG_CAMPUS, doCampus.length, '· de outras unidades', outros.length, outros.map(c => c.ug).join(', ') || '', '· sem unidade lida', semUg.length, '· coluna da UG:', temColuna ? 'sim' : 'não', '· UASG do site:', uasgAtual() || '(não lida)')
    const extra = outros.length ? [botaoOutras(outros)] : []
    // v0.43.0 (usuário, 03/12/2026): um só contrato do empenho, do CNPJ e da UG 158336 = abre o cadastro do IC sozinho
    // (contrato do tipo Empenho não é salvo, então não há o que a pessoa escolher). UG não lida = a pessoa confere e clica.
    if (doCampus.length === 1 && !semUg.length) {
      logEmpenho('um só contrato da UG', regras.UG_CAMPUS, '(' + doCampus[0].id + '): abrindo o cadastro do IC sem esperar o clique')
      usarContrato(doCampus[0])
      return
    }
    // 4d1 (F15): achou = a pessoa confere e clica; o contrato não é salvo no processo.
    if (contratos.length) {
      mostrar(
        criar('h2', { textContent: contratos.length === 1 ? 'Contrato do tipo Empenho encontrado' : 'Escolha o contrato do tipo Empenho' }),
        criar('p', { textContent: doCampus.length ? `Contrato da UG ${regras.UG_CAMPUS} (Campus Palmas). Confira e clique: a extensão abre o cadastro do Instrumento de Cobrança, já preenchido com a nota. O contrato não fica salvo no processo.` : 'Confira e clique no contrato: a extensão abre o cadastro do Instrumento de Cobrança, já preenchido com a nota. O contrato não fica salvo no processo.' }),
        ...(semUg.length ? [aviso(`Não consegui ver a unidade de origem${semUg.length > 1 ? ' destes contratos' : ' deste contrato'}. Confira na coluna "${TITULO_UG}" se é da UG ${regras.UG_CAMPUS}.`)] : []),
        // v0.54.6 (R1, usuário, 07/12/2026): nenhum contrato claramente da UG do campus = sempre há um caminho (trocar a UASG, abrir as minutas).
        q.botoes([...contratos.map(contrato => botaoContrato(contrato, contratos.length === 1)), ...extra, ...(doCampus.length ? [] : [q.botao('Abrir Minutas de empenho', abrirMinutas), botaoTrocar(), botaoDeNovo()])])
      )
      return
    }
    // v0.43.0 (usuário, 04/12/2026): o empenho da UG 158336 já é contrato, mas de outro CNPJ: a pessoa decide.
    const outroCnpj = regras.separarPelaUg(regras.contratosDoEmpenhoOutroCnpj(daLista, empenho, cnpj)).doCampus
    if (outroCnpj.length) {
      logEmpenho('o empenho', empenho, 'da UG', regras.UG_CAMPUS, 'é contrato de outro CNPJ:', outroCnpj.map(c => `${c.id} (${c.cnpj.slice(0, 10)}…)`).join(', '), '· CNPJ da nota:', cnpjFormatado.slice(0, 10) + '…', '· nome da empresa da nota:', empresaDaNota ? 'recebido do SEI' : 'não veio do SEI')
      mostrar(
        criar('h2', { textContent: 'O empenho é de outra empresa' }),
        ...outroCnpj.map(contrato => aviso(`O contrato do tipo Empenho ${contrato.contrato} da UG ${regras.UG_CAMPUS} existe, mas é de outra empresa: ${contrato.cnpj} – ${contrato.fornecedor}. A nota é do CNPJ ${cnpjFormatado}${empresaDaNota ? ' – ' + empresaDaNota : ''}.`)),
        criar('p', { textContent: 'Isso acontece quando a empresa foi comprada (incorporada) por outra ou mudou de CNPJ, ou quando o empenho informado no ateste está errado. Confira os documentos do processo antes de seguir.' }),
        q.botoes([...outroCnpj.map(contrato => botaoOutroCnpj(contrato)), botaoDeNovo()])
      )
      return
    }
    // 4d2 (F22): ainda não é contrato, mas está na janela "Minutas de Empenho Substitutivas de Contrato".
    const doModal = linhasDoModal()
    const minuta = regras.minutaNoModal(doModal, empenho, cnpj)
    logEmpenho('janela de minutas substitutivas:', doModal.length, 'linhas · o empenho', minuta ? 'está nela' : 'não está nela', '· CNPJ da nota:', cnpj.slice(0, 8) + '…', '· empenhos da janela:', doModal.map(linha => linha.numero + ' (' + soDigitosCnpj(linha.cnpj).slice(0, 8) + '…)').join(', ') || 'nenhum', '· janela na página:', Boolean(document.getElementById('modal-lista-minutas-empenho-forca-contrato')))
    if (minuta) { await prepararModal(minuta); return }
    // 4d3: nem na lista nem na janela: a página "Minutas de empenho" mostra o passo que falta.
    mostrar(
      criar('h2', { textContent: 'O empenho ainda não é contrato' }),
      aviso(`O empenho ${empenho} desta empresa não está na lista de contratos nem na janela "Minutas de Empenho Substitutivas de Contrato"${uasgAtual() ? ' da UASG ' + uasgAtual() : ''}.`),
      criar('p', { textContent: 'Na página "Minutas de empenho", a extensão procura o empenho e mostra o passo que falta. Se o contrato for de outra UASG, use "Trocar UASG".' }),
      q.botoes([q.botao('Abrir Minutas de empenho', abrirMinutas, true), botaoTrocar(), botaoDeNovo(), ...extra])
    )
  }
  const soDigitosCnpj = texto => String(texto || '').replace(/\D/g, '')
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
    logEmpenho('contrato', contrato.id, '· UASG', regras.UG_CAMPUS, 'na lista Unidade:', conferido.tem === null ? 'não consegui conferir (sigo para o cadastro)' : conferido.tem ? 'está' : 'NÃO está (mostro o botão que a cadastra)')
    if (conferido.tem === false) {
      mostrar(criar('h2', { textContent: 'Falta a UG no contrato' }), ...unidade.avisoComBotao({ criar, contratoId: contrato.id, classeAviso: 'aviso', aoAdicionar: () => { if (!q.parado) abrirCadastro(contrato) } }))
      return
    }
    abrirCadastro(contrato)
  }
  async function abrirCadastro (contrato) {
    mostrar(criar('h2', { textContent: 'Abrindo o cadastro…' }), criar('p', { textContent: 'A aba do SEI está preparando os dados da nota.' }))
    const resposta = await globalThis.ExtensaoIFTO.recadoFundo.pedir({ tipo: 'icContratoEmpenho', processo: icProcessoPendente.processo, empenho, contrato }) // v0.44.0: comum/recado-fundo.js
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
