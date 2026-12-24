// v0.59.1: o básico da página do cadastro do Instrumento de Cobrança (world MAIN): esperar, escrever nos campos, escolher
// nas listas com pesquisa e criar linhas. Antes em ic-pagina.js. NUNCA salva.
(function (raiz) {
  const regras = raiz.ExtensaoIFTO.instrumentoCobranca
  // v0.43.0 (revisão): fechar a janela da extensão para o preenchimento. O script da extensão (outro "mundo") avisa por
  // um evento do documento; toda espera confere o aviso e interrompe o preenchimento.
  let parado = false
  document.addEventListener('extensao-ifto-ic-parar', () => { parado = true })
  // Cada pedido novo (preencher, listar, trocar) recomeça sem "parado".
  const reiniciar = () => { parado = false }
  const foiParado = () => parado
  const conferirParado = () => { if (parado) throw new Error('preenchimento parado pela pessoa') }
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
  const novoItem = (campoDoItem, nome, ok, motivo = '', nivel = ok ? 'verde' : 'vermelho') => ({ campo: campoDoItem, nome, ok, nivel, motivo })
  function linhaDe (grupo, indice, subcampo) { return campo(`${grupo}[${indice}][${subcampo}]`) }
  // Linha "indice" do grupo: já existe, ou o botão do site a cria (uma de cada vez, na ordem).
  async function garantirLinha (grupo, subcampo, indice = 0) {
    if (linhaDe(grupo, indice, subcampo)) return true
    const botao = document.querySelector(`[bp-field-name="${grupo}"] .add-repeatable-element-button`)
    if (!botao) return false
    botao.click()
    return Boolean(await ate(() => linhaDe(grupo, indice, subcampo), 15000))
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { icCampos: { reiniciar, foiParado, conferirParado, esperarOuParar, ate, campo, jq, avisarMudanca, opcoesDe, escreverTexto, escreverValor, escreverValorFirme, escreverData, escolherNaLista, escolherNaBusca, novoItem, linhaDe, garantirLinha } })
})(globalThis)
