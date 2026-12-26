// v0.41.0 (spec instrumento-cobranca-preencher, etapas 4b e 4c): preenche o cadastro do Instrumento de Cobrança
// dentro da página do Contratos.gov.br (world MAIN, posto pelo fundo com scripting.executeScript, junto com
// comum/conferir-documento.js e comum/instrumento-cobranca.js). Só no MAIN dá para falar com o jQuery, o select2 e
// o flatpickr do site. NUNCA salva: só preenche; a pessoa confere e clica no botão de criar do site.
// Devolve { itens: [{ campo, nome, ok, nivel, motivo }], escolhidos: { item } }.
(function (raiz) {
  const regras = raiz.ExtensaoIFTO.instrumentoCobranca
  // v0.59.1: os campos ficam em ic-campos.js e o empenho em ic-empenho-pagina.js.
  const empenho = () => raiz.ExtensaoIFTO.icEmpenhoPagina
  const { reiniciar, esperarOuParar, ate, campo, jq, avisarMudanca, opcoesDe, escreverTexto, escreverValor, escreverData, escolherNaLista, escolherNaBusca, novoItem, linhaDe, garantirLinha } = raiz.ExtensaoIFTO.icCampos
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

  // v0.60.4: diz à janela da extensão (outro "mundo") em que passo está.
  const avisarPasso = nome => document.dispatchEvent(new CustomEvent('extensao-ifto-ic-passo', { detail: nome }))

  // v0.66.7: o site põe o item na tabela e limpa a escolha na hora: só o aviso do select2 diz qual a pessoa escolheu.
  function avisarItemEscolhido () {
    jq()(campo('contratoitem_id')).off('select2:select.extensaoIfto').on('select2:select.extensaoIfto', evento => {
      const item = String(evento.params.data.text || '').trim()
      if (item && !regras.ehOpcaoTodos(item)) document.dispatchEvent(new CustomEvent('extensao-ifto-ic-item', { detail: item }))
    })
  }

  async function preencher (plano, arquivo) {
    reiniciar()
    avisarPasso('dados básicos')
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
    avisarPasso('item')
    for (const nome of ['glosa', 'juros', 'multa']) texto(nome[0].toUpperCase() + nome.slice(1), nome, '0,00')
    const historico = campo('contratohistorico_id')
    const termo = historico ? regras.historicoMaisRecente(opcoesDe(historico)) : null
    anotar('Histórico do contrato', 'contratohistorico_id', Boolean(termo) && escolherNaLista('contratohistorico_id', termo), 'escolha na tela')
    if (!termo) avisarItemEscolhido() // a pessoa escolhe o histórico e o item na tela
    if (termo) {
      await esperarOuParar(1500)
      const busca = await escolherNaBusca('contratoitem_id', (textoItem, quantos) => quantos === 1 || (plano.itemSalvo && textoItem === plano.itemSalvo))
      if (busca.achou) escolhidos.item = busca.texto
      avisarItemEscolhido()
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
    avisarPasso('referência')
    const nao = document.getElementById('repactuacao_0')
    if (nao) { nao.click(); anotar('Repactuação', 'repactuacao', nao.checked, '') }
    const temReferencia = await garantirLinha('contratofaturasmesano', 'mesref')
    if (temReferencia && plano.referencia) {
      const mes = regras.opcaoDoMes(opcoesDe(linhaDe('contratofaturasmesano', 0, 'mesref')), plano.referencia.mes)
      const ano = regras.opcaoDoAno(opcoesDe(linhaDe('contratofaturasmesano', 0, 'anoref')), plano.referencia.ano)
      anotar('Referência (mês e ano)', 'contratofaturasmesano[0][mesref]', Boolean(mes && ano) && escolherNaLista('contratofaturasmesano[0][mesref]', mes) && escolherNaLista('contratofaturasmesano[0][anoref]', ano), 'o mês ou o ano não estão na lista do site')
      anotar('Referência (valor)', 'contratofaturasmesano[0][valorref]', escreverValor('contratofaturasmesano[0][valorref]', plano.valor), 'o site não aceitou o valor')
    } else anotar('Referência', 'contratofaturasmesano[0][mesref]', false, 'não consegui ler o mês da nota')
    let saldosUsados = {}
    avisarPasso('empenho e saldo')
    if (await garantirLinha('contratofaturasempenhos', 'empenho')) saldosUsados = await empenho().preencherEmpenho(plano, anotar)
    else anotar('Empenho', regras.NOME_EMPENHO, false, 'a linha do empenho não apareceu')

    // Tributações e Liquidação
    avisarPasso('tributações e liquidação')
    lista('Optante pelo Simples', 'optante_simples', plano.optante)
    anotar('Dt. Recebimento', 'protocolo', plano.recebimento ? escreverData('protocolo', plano.recebimento) : false, 'não encontrei a data do ateste')
    anotar('Dt. Liquidação de Despesa', 'ateste', plano.liquidacao ? escreverData('ateste', plano.liquidacao) : false, 'não encontrei a data do ateste')
    return { itens, escolhidos, saldosUsados }
  }

  // v0.46.1 (usuário, 03/12/2026): se o preenchimento parar no meio, o console da página mostra onde (linha do erro).
  async function preencherComAviso (plano, arquivo) {
    try { return await preencher(plano, arquivo) } catch (erro) {
      console.error('Extensão IFTO: cadastro do Instrumento de Cobrança parou no meio:', erro && erro.stack ? erro.stack : erro)
      throw erro
    }
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { icPagina: { preencher: preencherComAviso, listarEmpenhos: () => empenho().listarEmpenhos(), trocarEmpenho: (...args) => empenho().trocarEmpenho(...args), saldoDoSubelemento: (...args) => empenho().saldoDoSubelemento(...args) } })
})(globalThis)
