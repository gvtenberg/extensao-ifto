// v0.41.0 (spec instrumento-cobranca-preencher, etapas 4b e 4c): preenche o cadastro do Instrumento de Cobrança
// dentro da página do Contratos.gov.br (world MAIN, posto pelo fundo com scripting.executeScript, junto com
// comum/conferir-documento.js e comum/instrumento-cobranca.js). Só no MAIN dá para falar com o jQuery, o select2 e
// o flatpickr do site. NUNCA salva: só preenche; a pessoa confere e clica no botão de criar do site.
// Devolve { itens: [{ campo, nome, ok, nivel, motivo }], escolhidos: { item } }.
(function (raiz) {
  const regras = raiz.ExtensaoIFTO.instrumentoCobranca
  // v0.43.0 (revisão): fechar a janela da extensão para o preenchimento. O script da extensão (outro "mundo") avisa por
  // um evento do documento; toda espera confere o aviso e interrompe o preenchimento.
  let parado = false
  document.addEventListener('extensao-ifto-ic-parar', () => { parado = true })
  const esperarOuParar = ms => new Promise((resolver, rejeitar) => setTimeout(() => parado ? rejeitar(new Error('preenchimento parado pela pessoa')) : resolver(), ms))
  async function ate (teste, limite = 8000, passo = 150) {
    const fim = Date.now() + limite
    while (Date.now() < fim) {
      const valor = teste()
      if (valor) return valor
      await esperarOuParar(passo)
    }
    return null
  }
  const campo = nome => document.querySelector(`[name="${nome}"]`)
  const jq = () => raiz.jQuery || raiz.$ || null
  const avisarMudanca = el => { for (const tipo of ['input', 'change']) el.dispatchEvent(new Event(tipo, { bubbles: true })) }
  const opcoesDe = seletor => [...seletor.options].map(opcao => ({ valor: opcao.value, texto: opcao.textContent.trim() }))

  function escreverTexto (nome, valor) {
    const el = campo(nome)
    if (!el) return false
    el.value = valor
    avisarMudanca(el)
    el.dispatchEvent(new Event('blur', { bubbles: true }))
    // v0.46.1 (usuário, 03/12/2026): o campo "Série" do site chama no keyup uma função que não existe
    // (serieNotaFiscal) e o erro parava todo o preenchimento; erro do próprio site só vai ao console.
    for (const tipo of ['keyup', 'blur']) {
      try { if (jq()) jq()(el).trigger(tipo) } catch (erro) { console.warn(`Extensão IFTO: o site deu erro no campo ${nome} (${tipo}); sigo o preenchimento:`, erro && erro.message) }
    }
    return el.value === valor
  }
  // v0.41.2 (F19–F21): campo de dinheiro com máscara do site: vale se o valor lido, em centavos, é o pedido.
  function escreverValor (nome, valor) {
    const el = campo(nome)
    if (!el) return false
    escreverTexto(nome, valor)
    return regras.mesmoValor(el.value, valor)
  }
  // v0.43.0 (usuário, 04/12/2026): o site às vezes reescreve o campo até 1 s depois (itens e empenho): confere e
  // escreve de novo uma vez.
  async function escreverValorFirme (nome, valor) {
    if (!valor) return false
    escreverValor(nome, valor)
    await esperarOuParar(1200)
    const el = campo(nome)
    if (el && regras.mesmoValor(el.value, valor)) return true
    console.log(`Extensão IFTO: o site trocou o valor de ${nome} para "${el ? el.value : '(campo sumiu)'}"; escrevo de novo`)
    return escreverValor(nome, valor)
  }
  // flatpickr: a instância fica no campo ou num elemento em volta; sem ela, o valor vai direto no campo.
  function escreverData (nome, valor) {
    const el = campo(nome)
    if (!el) return false
    let instancia = null
    for (let no = el, nivel = 0; no && nivel < 4 && !instancia; no = no.parentElement, nivel++) instancia = no._flatpickr || null
    if (instancia) instancia.setDate(valor, true, 'd/m/Y')
    else el.value = valor
    avisarMudanca(el)
    return el.value === valor
  }
  function escolherNaLista (nome, opcao) {
    const seletor = campo(nome)
    if (!seletor || !opcao) return false
    seletor.value = opcao.valor
    if (jq()) jq()(seletor).val(opcao.valor).trigger('change')
    seletor.dispatchEvent(new Event('change', { bubbles: true }))
    return seletor.value === opcao.valor
  }
  // select2 que busca no site (Itens do histórico, Empenho): abre, espera as opções e devolve os elementos.
  // termo: texto digitado na caixa de pesquisa da lista (o site só mostra parte das opções sem pesquisar).
  async function abrirBusca (seletor, termo = '') {
    if (!jq() || !jq().fn || !jq().fn.select2) return []
    // v0.58.0 (usuário, 22/12/2026): só a lista DESTE campo; com um clique em outro campo, a extensão lia a lista
    // dele (países) e dizia que o empenho não estava no site. O site monta a lista um pouco depois de criar a linha.
    const lista = await ate(() => jq()(seletor).data('select2'), 15000)
    if (!lista) { console.log('Extensão IFTO: lista com pesquisa: o site não montou a lista do campo', seletor.name); return [] }
    jq()(seletor).select2('open')
    const pesquisa = termo && await ate(() => lista.$dropdown.add(lista.$container).find('.select2-search__field')[0], 5000)
    if (pesquisa) {
      pesquisa.value = termo
      for (const tipo of ['input', 'keyup']) pesquisa.dispatchEvent(new Event(tipo, { bubbles: true }))
      await esperarOuParar(1000)
    }
    return (await ate(() => opcoesValidas(seletor), 30000)) || []
  }
  // Opções da lista do campo (sem os avisos do site), ou null enquanto o site ainda pesquisa ou não há nenhuma.
  function opcoesValidas (seletor) {
    const lista = jq()(seletor).data('select2')
    const todos = lista ? lista.$results.find('.select2-results__option').toArray() : []
    if (!todos.length || todos.some(el => el.classList.contains('loading-results'))) return null
    return todos.filter(el => el.getAttribute('role') !== 'alert' && !el.classList.contains('select2-results__message'))
  }
  async function fecharBusca (seletor) { try { jq()(seletor).select2('close') } catch (erro) { /* já fechou */ } }
  // aceita(texto, quantos, textos). "Todos" não conta como opção. Pesquisa sem resultado: abre de novo sem o termo.
  async function escolherNaBusca (nome, aceita, termo = '') {
    const seletor = campo(nome)
    if (!seletor) return { achou: false, textos: [], erro: 'campo não encontrado' }
    let elementos = (await abrirBusca(seletor, termo)).filter(el => !regras.ehOpcaoTodos(el.textContent))
    if (termo && !elementos.length) {
      await fecharBusca(seletor)
      elementos = (await abrirBusca(seletor)).filter(el => !regras.ehOpcaoTodos(el.textContent))
    }
    let textos = elementos.map(el => el.textContent.trim())
    let alvo = elementos.find(el => aceita(el.textContent.trim(), textos.length, textos)) || null
    // v0.43.0 (usuário, 04/12/2026: "o empenho 2026NE104 não está na lista do site", mas estava): a resposta da
    // pesquisa pode chegar depois da leitura; antes de desistir, olha a lista aberta de novo por até 6 s.
    if (!alvo) {
      alvo = await ate(() => {
        const agora = (opcoesValidas(seletor) || []).filter(el => !regras.ehOpcaoTodos(el.textContent))
        if (!agora.length) return null
        textos = agora.map(el => el.textContent.trim())
        return agora.find(el => aceita(el.textContent.trim(), textos.length, textos)) || null
      }, 6000, 500)
      console.log('Extensão IFTO: lista com pesquisa:', JSON.stringify({ campo: nome, termo, achouDepoisDeEsperar: Boolean(alvo), opcoes: textos.slice(0, 10) }))
    }
    if (!alvo) { await fecharBusca(seletor); return { achou: false, textos } }
    jq()(alvo).trigger('mouseup')
    await esperarOuParar(400)
    await fecharBusca(seletor)
    return { achou: true, textos, texto: alvo.textContent.trim(), valor: seletor.value }
  }
  const { NOME_EMPENHO, NOME_SUBELEMENTO } = regras
  const NOME_VALOR_EMPENHO = 'contratofaturasempenhos[0][valorref]'
  const saldos = () => raiz.ExtensaoIFTO.saldoEmpenho
  const valorDe = centavos => regras.valorDeCentavos(centavos)
  const conferirParado = () => { if (parado) throw new Error('preenchimento parado pela pessoa') }
  // v0.57.0 (spec consulta-direta-saldo-empenho): todo pedido ao site passa pelo jQuery dele (leva o CSRF), sem acender a
  // barra de progresso do site (global: false) e com limite de 15 s.
  const pedirAoSite = opcoes => new Promise((resolver, rejeitar) => {
    if (!jq()) { rejeitar(new Error('a página não tem jQuery')); return }
    jq().ajax({ global: false, timeout: 15000, ...opcoes }).then(resolver, (xhr, estado, erro) => rejeitar(new Error(`${estado || 'erro'}${erro ? ' ' + erro : ''}, status ${xhr && xhr.status}`)))
  })
  // No máximo 4 pedidos ao mesmo tempo, na ordem da lista.
  async function comLimite (itens, funcao, limite = 4) {
    const resultados = new Array(itens.length)
    let proximo = 0
    const trabalhador = async () => { while (proximo < itens.length) { const posicao = proximo++; resultados[posicao] = await funcao(itens[posicao]) } }
    await Promise.all(Array.from({ length: Math.min(limite, itens.length) }, trabalhador))
    return resultados
  }
  // Saldo em centavos pela consulta direta, ou null (= não li, nunca zero) com o motivo no console.
  async function saldoDireto (id, numero) {
    const endereco = saldos().enderecoDoSaldo(id)
    const inicio = Date.now()
    if (!endereco) { console.log(`Extensão IFTO: saldo direto do empenho ${numero}: não li, id inválido (${id})`); return null }
    try {
      const saldo = saldos().lerSaldo(await pedirAoSite({ url: endereco, method: 'GET', dataType: 'text' }))
      console.log(`Extensão IFTO: saldo direto do empenho ${numero} (id ${id}): ${saldo == null ? 'não li, resposta fora do formato' : valorDe(saldo)}, ${Date.now() - inicio} ms`)
      return saldo
    } catch (erro) {
      console.log(`Extensão IFTO: saldo direto do empenho ${numero} (id ${id}): não li (${erro.message}), ${Date.now() - inicio} ms`)
      return null
    }
  }
  // v0.57.0: lista do empenho do site: mesmo endereço e mesma pesquisa do campo, página por página (até 20 por ano).
  async function listaDoAno (ano) {
    const origem = campo(NOME_EMPENHO) || campo('contratofaturasempenhos[-1][empenho]')
    const url = origem && origem.getAttribute('data-data-source')
    if (!url) throw new Error('o campo do empenho não tem o endereço da lista')
    const achados = []
    for (let pagina = 1; pagina <= 20; pagina++) {
      const resposta = await pedirAoSite({ url, method: origem.getAttribute('data-method') || 'POST', dataType: 'json', data: { q: ano + 'NE', page: pagina } })
      const lote = Array.isArray(resposta) ? resposta : resposta && resposta.data
      if (!Array.isArray(lote)) throw new Error('a lista veio num formato inesperado')
      achados.push(...lote.filter(item => item && item.id != null && item.descricao))
      if (Array.isArray(resposta) || !(resposta.last_page > pagina)) break
      conferirParado()
    }
    return achados
  }
  const empenhosDoCampus = async anos => {
    const todos = []
    for (const ano of anos) todos.push(...await listaDoAno(ano))
    return saldos().doCampusDosAnos(todos, anos)
  }
  // O subelemento só vem do site depois de escolher o empenho e demora. Com um só, escolhe; devolve as opções.
  async function escolherSubelemento (limite) {
    const sub = linhaDe('contratofaturasempenhos', 0, 'subelemento')
    const opcoesSub = await ate(() => { const feitas = sub ? opcoesDe(sub).filter(opcao => opcao.valor !== '') : []; return feitas.length ? feitas : null }, limite)
    console.log('Extensão IFTO: subelementos do empenho na linha:', opcoesSub ? opcoesSub.length : 'não vieram')
    if (opcoesSub && opcoesSub.length === 1) escolherNaLista(NOME_SUBELEMENTO, opcoesSub[0])
    return opcoesSub
  }
  // v0.55.7: o site escreve o saldo no nome do empenho só depois do subelemento (o jeito de antes, hoje o plano B).
  async function esperarSaldoDoSite () {
    const empenho = campo(NOME_EMPENHO)
    const achado = await ate(() => { const lido = regras.saldoDoEmpenho(empenho.selectedOptions[0] && empenho.selectedOptions[0].textContent); return lido == null ? null : { lido } }, 15000)
    return achado ? achado.lido : null
  }
  async function lerSaldoPeloSite () {
    const opcoesSub = await escolherSubelemento(60000)
    return { opcoesSub, saldo: opcoesSub && opcoesSub.length === 1 ? await esperarSaldoDoSite() : null }
  }
  // Saldo da linha: consulta direta; se não ler (D3), o jeito de antes, com o subelemento de verdade.
  async function saldoDaLinha (id, numero, limiteSub) {
    const direto = await saldoDireto(id, numero)
    conferirParado()
    if (direto != null) return direto
    const opcoesSub = await escolherSubelemento(limiteSub)
    return opcoesSub && opcoesSub.length === 1 ? esperarSaldoDoSite() : null
  }
  const escolherPorNumero = numero => escolherNaBusca(NOME_EMPENHO, opcao => regras.empenhoCombina(opcao, numero) && regras.empenhoDoCampus(opcao), regras.empenhoLongo(numero))

  // v0.55.7 (usuário, 17/12/2026): só com saldo 0,00, procura nos outros empenhos do campus do mesmo ano; um só que
  // cubra a nota = troca; nenhum ou vários = fica o dos documentos e a pessoa escolhe.
  // v0.57.0: lê o saldo dos outros pela consulta direta, sem escolher cada um no campo; sem a lista, o laço de antes.
  async function conferirSaldoDoEmpenho (texto, alvo, id) {
    const semSaldo = regras.normalizarEmpenho(texto)
    const saldo = await saldoDaLinha(id, semSaldo, 60000)
    if (saldo !== 0) return { texto, id, saldo }
    const ano = semSaldo.slice(0, 4)
    let outros = null
    // v0.57.1 (usuário, 21/12/2026): o 2025NE9 zerado ficou, com o 2026NE13 cobrindo a nota; agora procura também no ano atual.
    const anosDaBusca = [...new Set([ano, regras.anosDoEmpenho()[0]])]
    try { outros = (await empenhosDoCampus(anosDaBusca)).filter(item => regras.normalizarEmpenho(item.descricao) !== semSaldo) } catch (erro) {
      if (parado) throw erro
      console.log(`Extensão IFTO: empenho sem saldo ${semSaldo}: não li a lista de ${ano} (${erro.message}); procuro escolhendo um por um`)
    }
    if (!outros) return trocarEscolhendoUmPorUm(texto, alvo, semSaldo, anosDaBusca)
    const lidos = await comLimite(outros, async item => ({ item, saldo: await saldoDireto(item.id, regras.normalizarEmpenho(item.descricao)) }))
    conferirParado()
    const servem = lidos.filter(lido => regras.cobreANota(lido.saldo, alvo))
    console.log('Extensão IFTO: empenho sem saldo:', semSaldo, '· outros com saldo que cobre a nota:', servem.map(lido => regras.normalizarEmpenho(lido.item.descricao)).join(', ') || 'nenhum', '· não li o saldo de:', lidos.filter(lido => lido.saldo == null).map(lido => regras.normalizarEmpenho(lido.item.descricao)).join(', ') || 'nenhum')
    if (servem.length !== 1) return { texto, id, saldo, semSaldo, trocado: false }
    const escolhido = await escolherPorNumero(regras.normalizarEmpenho(servem[0].item.descricao))
    if (!escolhido.achou) return { texto, id, saldo, semSaldo, trocado: false }
    return { texto: escolhido.texto, id: escolhido.valor, saldo: servem[0].saldo, semSaldo, trocado: true }
  }
  // O laço de antes (v0.55.7), só quando a lista de empenhos do site não pôde ser lida.
  // v0.57.1: procura nos anos pedidos (o do empenho sem saldo e o atual), como o caminho com a lista.
  async function trocarEscolhendoUmPorUm (texto, alvo, semSaldo, anos) {
    const servem = []
    for (const ano of anos) {
      const lista = await escolherNaBusca(NOME_EMPENHO, () => false, ano + 'NE')
      for (const numero of regras.empenhosDoAno(lista.textos, ano).map(regras.normalizarEmpenho).filter(numero => numero !== semSaldo)) {
        if (!(await escolherPorNumero(numero)).achou) continue
        const { saldo } = await lerSaldoPeloSite()
        if (regras.cobreANota(saldo, alvo)) servem.push(numero)
      }
    }
    const fica = servem.length === 1 ? servem[0] : semSaldo
    const volta = await escolherPorNumero(fica)
    const lido = await lerSaldoPeloSite()
    console.log('Extensão IFTO: empenho sem saldo:', semSaldo, '· outros com saldo que cobre a nota:', servem.join(', ') || 'nenhum', '· ficou:', fica)
    return { texto: volta.achou ? volta.texto : texto, id: (campo(NOME_EMPENHO) || {}).value, saldo: lido.saldo, semSaldo, trocado: fica !== semSaldo }
  }
  // v0.57.0 (etapa 3): subelemento, saldo e valor da linha do empenho; usada no primeiro preenchimento e na troca por
  // clique. soSeVazio: o valor que já está no campo nunca é trocado.
  // v0.57.1 (usuário, 21/12/2026: o saldo direto veio 82,77 e o texto do site, depois do subelemento, 42.790,67): com o saldo
  // abaixo da nota, olha de novo pelo texto do site antes de avisar; sem o texto, lê direto outra vez.
  async function completarLinhaDoEmpenho ({ id, numero, valor, saldo, alvo, limiteSub, soSeVazio }) {
    const opcoesSub = await escolherSubelemento(limiteSub)
    let lido = saldo === undefined ? await saldoDaLinha(id, numero, limiteSub) : saldo
    if (lido != null && alvo != null && lido < alvo && opcoesSub && opcoesSub.length === 1) {
      const doSite = await esperarSaldoDoSite()
      const novo = doSite != null ? doSite : await saldoDireto(id, numero)
      console.log(`Extensão IFTO: saldo do empenho ${numero} abaixo da nota (${valorDe(lido)}); li de novo: ${novo == null ? 'não li' : valorDe(novo)} (${doSite != null ? 'texto do site' : 'consulta direta'})`)
      // v0.57.1: anota a hora e o empenho quando a primeira leitura veio diferente, para achar o padrão do valor velho.
      if (novo != null && novo !== lido) console.log(`Extensão IFTO: saldo velho do empenho ${numero} (id ${id}): primeira leitura ${valorDe(lido)}, depois ${valorDe(novo)}, às ${new Date().toLocaleTimeString('pt-BR')}`)
      if (novo != null) lido = novo
    }
    const el = campo(NOME_VALOR_EMPENHO)
    const jaTem = soSeVazio && el && el.value.trim() !== ''
    const valorOk = jaTem ? true : await escreverValorFirme(NOME_VALOR_EMPENHO, valor)
    return { opcoesSub, saldo: lido, valorOk }
  }
  const novoItem = (campoDoItem, nome, ok, motivo = '', nivel = ok ? 'verde' : 'vermelho') => ({ campo: campoDoItem, nome, ok, nivel, motivo })
  // Linhas do quadro sobre o empenho (empenho, saldo, subelemento e valor), as mesmas no preenchimento e na troca.
  function itensDoEmpenho ({ numero, anoAtual, saldo, alvo, semSaldo, trocado, opcoesSub, valorOk, temValor }) {
    const atual = numero.slice(0, 4) === anoAtual
    const itens = [novoItem(`Empenho ${numero}${atual ? '' : ' (restos a pagar)'}`, NOME_EMPENHO, true, atual ? '' : `não é do ano atual (${anoAtual}): confira se é o empenho certo`, atual ? 'verde' : 'amarelo')]
    // v0.41.2 (usuário, 03/12/2026): o saldo do site nem sempre é confiável; com saldo abaixo da nota, só avisa.
    if (trocado) itens.push(novoItem('Saldo do empenho', NOME_EMPENHO, true, `O ${semSaldo} está sem saldo: troquei pelo ${numero} (saldo R$ ${valorDe(saldo)}). Confira.`, 'amarelo'))
    else if (semSaldo) itens.push(novoItem('Saldo do empenho', NOME_EMPENHO, true, `O ${semSaldo} está sem saldo: escolha o empenho certo`, 'amarelo'))
    else if (saldo != null && alvo != null && saldo < alvo) itens.push(novoItem('Saldo do empenho', NOME_EMPENHO, true, `saldo do empenho no sistema (R$ ${valorDe(saldo)}) menor que o valor da nota (R$ ${valorDe(alvo)}): confira o saldo real`, 'amarelo'))
    itens.push(novoItem('Subelemento', NOME_SUBELEMENTO, Boolean(opcoesSub) && opcoesSub.length === 1, opcoesSub && opcoesSub.length > 1 ? 'há mais de um subelemento: escolha o certo' : 'o site não mostrou o subelemento'))
    itens.push(novoItem('Empenho (valor)', NOME_VALOR_EMPENHO, Boolean(valorOk), temValor ? 'o site não aceitou o valor' : 'não tenho o valor da nota: preencha à mão'))
    return itens
  }
  function linhaDe (grupo, indice, subcampo) { return campo(`${grupo}[${indice}][${subcampo}]`) }
  async function garantirLinha (grupo, subcampo) {
    if (linhaDe(grupo, 0, subcampo)) return true
    const botao = document.querySelector(`[bp-field-name="${grupo}"] .add-repeatable-element-button`)
    if (!botao) return false
    botao.click()
    return Boolean(await ate(() => linhaDe(grupo, 0, subcampo), 15000))
  }
  function arquivoDoPacote (arquivo) {
    const entrada = campo('arquivo_do_instrumento_de_cobranca')
    if (!entrada || !arquivo) return false
    const bytes = globalThis.ExtensaoIFTO.ajudas.deBase64(arquivo.base64)
    const lista = new DataTransfer()
    lista.items.add(new File([bytes], arquivo.nome, { type: 'application/pdf' }))
    entrada.files = lista.files
    avisarMudanca(entrada)
    return entrada.files.length === 1
  }

  // v0.43.0 (usuário, 04/12/2026): "Não se aplica" só para serviço; material tem país de fabricação (Brasil, China…).
  function paisDaLinha (linha, anotar, rotulo = 'Item: País de fabricação', material = false) {
    const nome = `${linha}[paisfabricacao_id]`
    if (material) return anotar(rotulo, nome, false, 'escolha o país de fabricação do material (veja na nota; normalmente Brasil ou China)')
    const pais = campo(nome)
    const opcaoPais = pais ? regras.acharOpcao(opcoesDe(pais), 'Não se aplica') : null
    anotar(rotulo, nome, Boolean(opcaoPais) && escolherNaLista(nome, opcaoPais), 'escolha "Não se aplica"')
  }
  // Linhas do item na ordem da tela: "contratofaturasitem[0]", "contratofaturasitem[1]"…
  const linhasDoItem = () => [...document.querySelectorAll('[name^="contratofaturasitem["][name$="[quantidade_faturado]"]')].map(el => el.name.replace(/\[quantidade_faturado\]$/, ''))
  const mesmaQuantidade = (lido, pedido) => Number(String(lido || '').trim().replace(',', '.')) === Number(String(pedido).replace(',', '.'))

  // v0.47.0 (spec ic-produtos-da-nota, etapa 3, D3–D8): nota de material de contrato comum com um item só: uma linha
  // do item por produto da nota (botão de copiar do site), com a quantidade e o valor unitário da nota; a soma das
  // linhas tem de dar o valor da nota. Qualquer problema: o item fica em branco e o aviso vermelho diz por quê.
  async function preencherProdutos (plano, anotar) {
    const primeira = linhasDoItem()[0] || 'contratofaturasitem[0]'
    const nomeUnitario = `${primeira}[valorunitario_faturado]`
    // Unitário do contrato: o campo escondido do site ("20.05"); sem ele, o que o site pôs no campo visível.
    const doContrato = (campo(`${primeira}[valorunitario]`) || {}).value || (campo(nomeUnitario) || {}).value || ''
    const itens = regras.planoDosItens(plano.produtos, plano.valor, doContrato)
    console.log('Extensão IFTO: Instrumento de Cobrança, item pelos produtos da nota:', { produtos: plano.produtos.length, unitarioDoContrato: doContrato, linhas: itens.linhas, motivo: itens.motivo || 'nenhum' })
    const emBranco = motivo => {
      for (const sub of ['valorunitario_faturado', 'quantidade_faturado']) escreverTexto(`${primeira}[${sub}]`, '')
      anotar('Item: valores', nomeUnitario, false, motivo)
    }
    if (itens.erro) return emBranco(itens.erro)
    // D8: uma cópia da linha por produto a mais; linha que não aparece em 15 s: nada mais é escrito no item.
    for (let quantas = linhasDoItem().length; quantas < itens.linhas.length; quantas = linhasDoItem().length) {
      const botao = document.querySelector('button.copy-item.btn-acao-item')
      if (!botao) return emBranco('não encontrei o botão de copiar a linha do item: preencha à mão, uma linha por produto da nota')
      botao.click()
      const apareceu = await ate(() => linhasDoItem().length > quantas, 15000)
      console.log(`Extensão IFTO: linha ${quantas + 1} do item ${apareceu ? 'criada com o botão de copiar' : 'não apareceu em 15 s'}`)
      if (!apareceu) return emBranco(`as linhas do item não apareceram (${quantas} de ${itens.linhas.length}): preencha à mão, uma linha por produto da nota`)
      await esperarOuParar(500)
    }
    const nomes = linhasDoItem()
    if (nomes.length > itens.linhas.length) return emBranco(`o item tem ${nomes.length} linhas e a nota ${itens.linhas.length} produtos: apague as linhas a mais e preencha à mão`)
    let aceitou = true
    for (const [posicao, linha] of itens.linhas.entries()) {
      const nome = nomes[posicao]
      const unitarioOk = escreverValor(`${nome}[valorunitario_faturado]`, linha.unitario)
      escreverTexto(`${nome}[quantidade_faturado]`, linha.quantidade)
      const quantidadeOk = mesmaQuantidade((campo(`${nome}[quantidade_faturado]`) || {}).value, linha.quantidade)
      escreverValor(`${nome}[valortotal_faturado]`, linha.total)
      if (!unitarioOk || !quantidadeOk) aceitou = false
      console.log(`Extensão IFTO: linha ${posicao + 1} do item: ${linha.quantidade} × ${linha.unitario} = ${linha.total}${unitarioOk && quantidadeOk ? '' : ' (o site não aceitou o valor unitário ou a quantidade)'}`)
      paisDaLinha(nome, anotar, `Item, linha ${posicao + 1}: País de fabricação`, true)
    }
    anotar(`Item: ${itens.linhas.length} linha(s), uma por produto da nota`, nomeUnitario, aceitou, 'o site não aceitou o valor unitário ou a quantidade de alguma linha: confira cada linha com a nota')
    for (const aviso of itens.avisos) anotar('Item: valor unitário', nomeUnitario, true, aviso, 'amarelo')
    // D6: a soma dos totais lidos de volta tem de dar o valor da nota (o site recalcula cada linha).
    await esperarOuParar(500)
    const totais = nomes.slice(0, itens.linhas.length).map(nome => (campo(`${nome}[valortotal_faturado]`) || {}).value || '')
    const soma = totais.reduce((total, valor) => total + (regras.centavos(valor) || 0), 0)
    console.log('Extensão IFTO: totais das linhas do item lidos do site:', totais, '; soma', regras.valorDeCentavos(soma), '; nota', plano.valor)
    if (soma !== regras.centavos(plano.valor)) anotar('Valor total do item', `${nomes[0]}[valortotal_faturado]`, false, `as linhas somam R$ ${regras.valorDeCentavos(soma)}, mas a nota é R$ ${plano.valor}: corrija`)
  }

  // v0.43.0 (usuário, 04/12/2026): material (contrato do tipo Empenho, uma linha): a quantidade é a da nota, nunca 1.
  // Um produto lido do DANFE: quantidade e unitário dele. Sem produtos: fica o que o site pôs, se der o valor da nota.
  async function itemDeMaterial (plano, anotar, doSite, { unitario, quantidade, total }) {
    const produtos = plano.produtosDaNota || []
    if (produtos.length === 1) {
      const unitarioOk = escreverValor(unitario, produtos[0].unitario)
      escreverTexto(quantidade, produtos[0].quantidade)
      const quantidadeOk = mesmaQuantidade(campo(quantidade).value, produtos[0].quantidade)
      escreverValor(total, produtos[0].total)
      anotar('Item: valores', unitario, unitarioOk && quantidadeOk, 'o site não aceitou o valor unitário ou a quantidade: preencha à mão como na nota')
    } else {
      anotar('Item: quantidade e valor unitário', quantidade, true, produtos.length ? `a nota tem ${produtos.length} produtos: confira a quantidade e o valor unitário com a nota` : `deixei o que o site pôs (${doSite.quantidade || '?'} × R$ ${doSite.unitario || '?'}): confira com a nota`, 'amarelo')
    }
    await esperarOuParar(1000)
    const totalLido = campo(total).value.trim()
    console.log('Extensão IFTO: item de material:', { produtos: produtos.length, quantidade: campo(quantidade).value, unitario: campo(unitario).value, total: totalLido, nota: plano.valor || '(sem valor)' })
    if (!plano.valor) anotar('Valor total do item', total, false, `não tenho o valor da nota: confira se R$ ${totalLido || '(em branco)'} é o valor da nota`)
    else if (!regras.mesmoValor(totalLido, plano.valor)) anotar('Valor total do item', total, false, `está R$ ${totalLido || 'em branco'}, mas a nota é R$ ${plano.valor}: corrija a quantidade ou o valor unitário como na nota`)
  }

  async function preencher (plano, arquivo) {
    parado = false
    const itens = []
    const escolhidos = { item: '' }
    const anotar = (nomeDoCampo, nome, ok, motivo = '', nivel = ok ? 'verde' : 'vermelho') => {
      itens.push(novoItem(nomeDoCampo, nome, ok, motivo, nivel))
      if (nivel !== 'verde') console.warn(`Extensão IFTO: cadastro do Instrumento de Cobrança, ${nomeDoCampo} (${nivel}): ${motivo}`)
    }
    const texto = (rotulo, nome, valor) => anotar(rotulo, nome, valor ? escreverTexto(nome, valor) : false, valor ? 'o site não aceitou o valor' : 'não consegui ler da nota')
    const lista = (rotulo, nome, procurado) => {
      const seletor = campo(nome)
      const opcao = seletor && procurado ? regras.acharOpcao(opcoesDe(seletor), procurado) : null
      anotar(rotulo, nome, Boolean(opcao) && escolherNaLista(nome, opcao), procurado ? `"${procurado}" não está na lista do site` : 'escolha na tela')
    }

    // Dados básicos
    // v0.41.2 (usuário, 03/12/2026, F18): só a UASG 158336; nunca outra unidade do IFTO (a Coordenação de Execução
    // Financeira só enxerga os instrumentos do Campus Palmas). Sem a opção: aviso vermelho com o que fazer.
    lista('Unidade', 'unidade_id', plano.unidade)
    const unidade = itens[itens.length - 1]
    if (!unidade.ok) unidade.motivo = `a UASG ${plano.unidade} não é unidade descentralizada deste contrato: cadastre-a no contrato, no Contratos.gov.br`
    texto('Número Processo SEI', 'processo', plano.processo)
    lista('Tipo Lista', 'tipolistafatura_id', plano.tipoLista)
    lista('Tipo de Instrumento de Cobrança', 'tipo_de_instrumento_de_cobranca_id', plano.tipoInstrumento)
    anotar('Dt. Emissão', 'emissao', plano.emissao ? escreverData('emissao', plano.emissao) : false, 'não consegui ler da nota')
    texto('Número', 'numero', plano.numero)
    if (plano.serie) texto('Série', 'serie', plano.serie)
    if (plano.chave) texto('Chave NFE', 'chave_nfe', plano.chave)
    anotar('Arquivo do Instrumento de Cobrança', 'arquivo_do_instrumento_de_cobranca', Boolean(arquivo) && arquivoDoPacote(arquivo), 'anexe o PDF da nota à mão')

    // Itens
    for (const nome of ['glosa', 'juros', 'multa']) texto(nome[0].toUpperCase() + nome.slice(1), nome, '0,00')
    const historico = campo('contratohistorico_id')
    const termo = historico ? regras.historicoMaisRecente(opcoesDe(historico)) : null
    anotar('Histórico do contrato', 'contratohistorico_id', Boolean(termo) && escolherNaLista('contratohistorico_id', termo), 'escolha na tela')
    if (termo) {
      await esperarOuParar(1500)
      const busca = await escolherNaBusca('contratoitem_id', (textoItem, quantos) => quantos === 1 || (plano.itemSalvo && textoItem === plano.itemSalvo))
      if (busca.achou) escolhidos.item = busca.texto
      anotar('Itens do histórico', 'contratoitem_id', busca.achou, busca.textos.length > 1 ? 'há mais de um item: escolha o certo (a extensão guarda a escolha)' : 'o site não mostrou item')
      // v0.47.0 (spec ic-produtos-da-nota, D4): contrato com mais de um item: como antes, com aviso para dividir à mão.
      if (plano.produtos && busca.textos.length > 1 && plano.produtos.length > 1) anotar('Item: produtos da nota', 'contratoitem_id', true, `a nota tem ${plano.produtos.length} produtos: divida o item à mão, uma linha por produto`, 'amarelo')
      if (busca.achou && plano.produtos && busca.textos.length === 1) {
        if (await ate(() => linhaDe('contratofaturasitem', 0, 'valorunitario_faturado'), 20000)) {
          await esperarOuParar(1500)
          await preencherProdutos(plano, anotar)
        } else anotar('Item: valores', 'contratofaturasitem[0][valorunitario_faturado]', false, 'a linha do item não apareceu: preencha à mão, uma linha por produto da nota')
      } else if (busca.achou) {
        const linha = await ate(() => linhaDe('contratofaturasitem', 0, 'valorunitario_faturado'), 20000)
        const unitario = 'contratofaturasitem[0][valorunitario_faturado]'
        const quantidade = 'contratofaturasitem[0][quantidade_faturado]'
        const total = 'contratofaturasitem[0][valortotal_faturado]'
        if (!linha) anotar('Item: valores', unitario, false, 'a linha do item não apareceu: preencha à mão (quantidade 1, valor = valor da nota)')
        else {
          // v0.41.2 (usuário, 03/12/2026, F19 e F20): o site às vezes preenche sozinho o valor e a quantidade do item.
          // v0.43.0 (usuário, 04/12/2026): o site pode levar mais de 1 s: espera o valor aparecer (até 5 s).
          await ate(() => campo(unitario) && campo(unitario).value.trim(), 5000)
          await esperarOuParar(500)
          const doSite = { unitario: campo(unitario).value.trim(), quantidade: campo(quantidade).value.trim() }
          console.log('Extensão IFTO: item preenchido pelo site:', doSite, '; nota', plano.valor || '(sem valor)', plano.material ? '(material)' : '')
          if (plano.material) await itemDeMaterial(plano, anotar, doSite, { unitario, quantidade, total })
          else {
          if (doSite.unitario && !regras.mesmoValor(doSite.unitario, plano.valor)) anotar('Valor unitário', unitario, true, `o site tinha preenchido R$ ${doSite.unitario}; troquei pelo valor da nota (R$ ${plano.valor})`, 'amarelo')
          if (!regras.quantidadeEhUm(doSite.quantidade)) anotar('Quantidade', quantidade, true, `o site tinha preenchido ${doSite.quantidade}; troquei por 1`, 'amarelo')
          const unitarioOk = escreverValor(unitario, plano.valor)
          escreverTexto(quantidade, '1')
          const quantidadeOk = Boolean(campo(quantidade).value.trim()) && regras.quantidadeEhUm(campo(quantidade).value)
          escreverValor(total, plano.valor)
          anotar('Item: valores', unitario, unitarioOk && quantidadeOk, 'o site não aceitou o valor unitário ou a quantidade: preencha à mão (quantidade 1, valor = valor da nota)')
          // F21: o valor total tem de ser o da nota; o site pode recalcular depois de escrever.
          await esperarOuParar(500)
          const totalLido = campo(total).value.trim()
          if (!regras.mesmoValor(totalLido, plano.valor)) anotar('Valor total do item', total, false, `está R$ ${totalLido || 'em branco'}, mas a nota é R$ ${plano.valor}: corrija`)
          }
        }
        paisDaLinha('contratofaturasitem[0]', anotar, undefined, plano.material)
      }
    }

    // Outras informações
    const nao = document.getElementById('repactuacao_0')
    if (nao) { nao.click(); anotar('Repactuação', 'repactuacao', nao.checked, '') }
    const temReferencia = await garantirLinha('contratofaturasmesano', 'mesref')
    if (temReferencia && plano.referencia) {
      const mes = regras.opcaoDoMes(opcoesDe(linhaDe('contratofaturasmesano', 0, 'mesref')), plano.referencia.mes)
      const ano = regras.opcaoDoAno(opcoesDe(linhaDe('contratofaturasmesano', 0, 'anoref')), plano.referencia.ano)
      anotar('Referência (mês e ano)', 'contratofaturasmesano[0][mesref]', Boolean(mes && ano) && escolherNaLista('contratofaturasmesano[0][mesref]', mes) && escolherNaLista('contratofaturasmesano[0][anoref]', ano), 'o mês ou o ano não estão na lista do site')
      anotar('Referência (valor)', 'contratofaturasmesano[0][valorref]', escreverValor('contratofaturasmesano[0][valorref]', plano.valor), 'o site não aceitou o valor')
    } else anotar('Referência', 'contratofaturasmesano[0][mesref]', false, 'não consegui ler o mês da nota')
    if (await garantirLinha('contratofaturasempenhos', 'empenho')) {
      // v0.41.1: com o empenho, pesquisa na forma longa (2026NE000025), a única que o site acha.
      // v0.41.0 (usuário, 02/12/2026): sem o empenho na nota, pesquisa "<ano>NE" e escolhe se só um é do ano e da UG.
      // v0.41.2 (usuário, 03/12/2026): só da UG do campus; sem empenho do ano atual, procura no anterior e depois dois anos antes.
      const anos = regras.anosDoEmpenho()
      const doCampus = 'do campus (UG ' + regras.UG_CAMPUS + ')'
      let busca = { achou: false, textos: [] }
      let motivo = `não há empenho de ${anos.join(', ').replace(/, (?=[^,]*$)/, ' nem ')} ${doCampus} neste contrato: escolha o empenho certo`
      if (plano.empenho) {
        // v0.41.2 (usuário, 03/12/2026): JAMAIS escolher sozinha empenho de outra UG, nem o escrito na nota.
        busca = await escolherNaBusca(NOME_EMPENHO, textoOpcao => regras.empenhoCombina(textoOpcao, plano.empenho) && regras.empenhoDoCampus(textoOpcao), regras.empenhoLongo(plano.empenho))
        motivo = busca.textos.some(textoOpcao => regras.empenhoCombina(textoOpcao, plano.empenho)) ? `o empenho ${plano.empenho} da nota não é ${doCampus}: escolha o empenho certo` : `o empenho ${plano.empenho} não está na lista do site`
      } else {
        for (const ano of anos) {
          busca = await escolherNaBusca(NOME_EMPENHO, (textoOpcao, quantos, textos) => { const servem = regras.empenhosDoAno(textos, ano); return servem.length === 1 && servem[0] === textoOpcao }, ano + 'NE')
          if (busca.achou) break
          if (regras.empenhosDoAno(busca.textos, ano).length > 1) { motivo = `há mais de um empenho de ${ano} ${doCampus}: escolha o da nota`; break }
        }
      }
      if (busca.achou) {
        const alvo = regras.centavos(plano.valor)
        const conferido = await conferirSaldoDoEmpenho(busca.texto, alvo, busca.valor)
        // v0.41.2 (usuário, 03/12/2026): o aviso mostra o empenho na forma curta (2026NE123; o site só pesquisa a longa,
        // 2026NE000123), que já diz o ano; de ano anterior (restos a pagar) pede conferência.
        const numero = regras.normalizarEmpenho(conferido.texto)
        const linha = await completarLinhaDoEmpenho({ id: conferido.id, numero, valor: plano.valor, saldo: conferido.saldo, alvo, limiteSub: 60000 })
        const { semSaldo, trocado } = conferido
        const saldo = linha.saldo
        for (const item of itensDoEmpenho({ numero, anoAtual: anos[0], saldo, alvo, semSaldo, trocado, opcoesSub: linha.opcoesSub, valorOk: linha.valorOk, temValor: Boolean(plano.valor) })) anotar(item.campo, item.nome, item.ok, item.motivo, item.nivel)
      } else anotar('Empenho', NOME_EMPENHO, false, motivo)
    } else anotar('Empenho', NOME_EMPENHO, false, 'a linha do empenho não apareceu')

    // Tributações e Liquidação
    lista('Optante pelo Simples', 'optante_simples', plano.optante)
    anotar('Dt. Recebimento', 'protocolo', plano.recebimento ? escreverData('protocolo', plano.recebimento) : false, 'não encontrei a data do ateste')
    anotar('Dt. Liquidação de Despesa', 'ateste', plano.liquidacao ? escreverData('ateste', plano.liquidacao) : false, 'não encontrei a data do ateste')
    return { itens, escolhidos }
  }

  // v0.46.1 (usuário, 03/12/2026): se o preenchimento parar no meio, o console da página mostra onde (linha do erro).
  async function preencherComAviso (plano, arquivo) {
    try { return await preencher(plano, arquivo) } catch (erro) {
      console.error('Extensão IFTO: cadastro do Instrumento de Cobrança parou no meio:', erro && erro.stack ? erro.stack : erro)
      throw erro
    }
  }

  // v0.57.0 (etapa 2): empenhos do campus do contrato (ano atual e os dois anteriores) com o saldo da consulta direta, na
  // ordem da janela. O empenho que está no campo entra sempre, mesmo de ano mais antigo. Cada pedido recomeça sem "parado".
  async function listarEmpenhos () {
    parado = false
    let lista
    try { lista = await empenhosDoCampus(regras.anosDoEmpenho()) } catch (erro) {
      if (parado) throw erro
      console.log('Extensão IFTO: lista de empenhos do contrato não lida:', erro.message)
      return { ok: false, erro: 'a lista de empenhos não foi lida' }
    }
    const emUso = campo(NOME_EMPENHO)
    if (emUso && emUso.value && !lista.some(item => String(item.id) === String(emUso.value))) lista.push({ id: emUso.value, descricao: (emUso.selectedOptions[0] || {}).textContent || '' })
    const lidos = await comLimite(lista, async item => { const numero = regras.normalizarEmpenho(item.descricao); return { id: String(item.id), numero, saldo: await saldoDireto(item.id, numero) } })
    conferirParado()
    console.log('Extensão IFTO: empenhos do campus no contrato:', lidos.map(lido => `${lido.numero} ${lido.saldo == null ? 'saldo não lido' : valorDe(lido.saldo)}`).join(' · ') || 'nenhum')
    return { ok: true, empenhos: saldos().ordenarEmpenhos(lidos) }
  }
  // v0.57.0 (etapa 3): troca o empenho da linha pelo que a pessoa clicou na lista da janela. Não grava nada: ela ainda
  // clica no botão de salvar do site. Devolve as linhas novas do quadro (empenho, saldo, subelemento, valor).
  async function trocarEmpenho (numero, valor) {
    parado = false
    const busca = await escolherPorNumero(numero)
    if (!busca.achou) { console.log(`Extensão IFTO: troca de empenho: o site não mostrou o ${numero}`); return { ok: false, erro: 'o site não mostrou esse empenho' } }
    const curto = regras.normalizarEmpenho(busca.texto)
    const alvo = regras.centavos((campo(NOME_VALOR_EMPENHO) || {}).value || valor)
    const linha = await completarLinhaDoEmpenho({ id: busca.valor, numero: curto, valor, alvo, limiteSub: 15000, soSeVazio: true })
    conferirParado()
    console.log(`Extensão IFTO: troca de empenho: ${curto} (id ${busca.valor}), saldo ${linha.saldo == null ? 'não lido' : valorDe(linha.saldo)}, subelementos ${linha.opcoesSub ? linha.opcoesSub.length : 0}`)
    return { ok: true, itens: itensDoEmpenho({ numero: curto, anoAtual: regras.anosDoEmpenho()[0], saldo: linha.saldo, alvo, opcoesSub: linha.opcoesSub, valorOk: linha.valorOk, temValor: Boolean(valor) }) }
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { icPagina: { preencher: preencherComAviso, listarEmpenhos, trocarEmpenho } })
})(globalThis)
