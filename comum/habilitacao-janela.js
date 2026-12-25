// v0.55.0 (spec consulta-habilitacao-licitacao, D3 a D5, D18, D19): a janela "Consultar habilitação", a mesma no SEI e
// na página do pregão do Compras.gov.br. Quem a usa traz "abrir" (a janela do site: janela.abrir do SEI) e "criar" (monta
// elementos); as consultas rodam no fundo (fundo/busca-habilitacao.js) e a janela só mostra o andamento (pergunta de
// 1,5 em 1,5 segundo), salva no fim e, no SEI, inclui os PDFs no processo depois que a pessoa confere a lista.
(function (raiz) {
  const ExtensaoIFTO = raiz.ExtensaoIFTO = raiz.ExtensaoIFTO || {}
  const TITULO = 'Consultar habilitação'
  const INTERVALO_MS = 1500
  const ESTILO = `
    .corpo > p { margin: 0; }
    .campo-cnpj { display: grid; gap: 4px; font-size: 13px; }
    .campo-cnpj input { font: inherit; padding: 6px 8px; border: 1px solid var(--borda-forte); border-radius: 6px; background: var(--cartao); color: var(--texto); }
    .nome-da-empresa { font-size: 13px; color: var(--texto-2); }
    .linha-da-consulta { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 10px; padding: 5px 0; font-size: 13px; }
    .linha-da-consulta + .linha-da-consulta { border-top: 1px solid var(--linha); }
    .linha-da-consulta .situacao { white-space: nowrap; color: var(--texto-2); }
    .linha-da-consulta .situacao.pronto { color: var(--ok); }
    .linha-da-consulta .situacao.erro { color: var(--erro); }
    .linha-da-consulta .motivo { grid-column: 1 / -1; font-size: 12px; color: var(--erro); }
    .apoio { font-size: 12px; color: var(--texto-2); }
    .marcar-todas { display: flex; gap: 12px; }
    .marcar-todas button { border: 0; background: none; padding: 0; font: inherit; font-size: 12px; color: var(--texto-2); text-decoration: underline; cursor: pointer; }
  `

  // ctx: { abrir, criar, pedir, cnpj, nome, comProcesso, incluir(itens, aberta), vazioPara(item, usados), aoFechar }
  function abrirConsulta (ctx) {
    const { abrir, criar, pedir } = ctx
    const { habilitacao: regras, sicaf, regrasSicafCnpj: cnpjs } = ExtensaoIFTO
    const escolhas = { cnpj: '', ids: [], salvar: true, incluir: false }
    let relogio = null
    let janela = null
    const parar = () => { clearInterval(relogio); relogio = null }
    let numero = '' // só a janela que começou a consulta mexe nela (a outra não derruba a consulta em andamento)
    // v0.65.1: antes do "return janela"; declarados depois dele, a tela final falhava e não aparecia.
    // v0.55.3: especies e empresas servem para achar o documento vazio do processo (sicafInclusao.vazioDoItem).
    const vazios = new Map() // nome do arquivo → documento vazio mostrado na lista, o mesmo usado ao incluir
    const itemDoArquivo = (nome, empresa) => ({
      tipo: regras.tipoNoSei(nome),
      nomeArvore: ExtensaoIFTO.sei.nomeNaArvore(regras.nomeParaArvore(nome, empresa)),
      especies: [regras.nomeParaArvore(nome, '')],
      empresas: [empresa].filter(Boolean)
    })
    const fim = () => { parar(); if (numero) pedir({ tipo: 'habilitacaoCancelar', numero }) } // D19: fechar para a fila e joga fora os PDFs
    // v0.55.1: recarregar a página também fecha a janela, então a consulta para.
    raiz.addEventListener('pagehide', fim)

    janela = abrir({ titulo: TITULO, conteudo: [], botoes: [], aoCancelar: () => {}, aoFechar: fim, estilo: ESTILO })
    telaInicial()
    return janela

    // ---------- 1. O que consultar ----------
    function telaInicial (mensagem) {
      const campo = criar('input', { type: 'text', value: ctx.cnpj ? cnpjs.formatarCnpj(ctx.cnpj) : '', placeholder: '00.000.000/0000-00' })
      campo.addEventListener('input', () => { const posicao = campo.value; campo.value = cnpjs.mascaraCnpj(posicao) })
      const caixas = regras.VERIFICACOES.map(item => {
        const caixa = criar('input', { type: 'checkbox', checked: escolhas.ids.length ? escolhas.ids.includes(item.id) : item.marcada })
        caixa.dataset.id = item.id
        return { item, caixa, linha: criar('label', { className: 'escolha' }, [caixa, criar('span', { textContent: item.rotulo })]) }
      })
      const salvar = criar('input', { type: 'checkbox', checked: escolhas.salvar })
      const incluir = criar('input', { type: 'checkbox', checked: escolhas.incluir })
      const aviso = criar('p', { className: 'aviso vermelho', hidden: !mensagem, textContent: mensagem || '' })
      const conteudo = [
        criar('label', { className: 'campo-cnpj' }, [criar('span', { textContent: 'CNPJ da empresa' }), campo]),
        ctx.nome ? criar('p', { className: 'nome-da-empresa', textContent: ctx.nome }) : null,
        criar('div', { className: 'marcar-todas' }, [['Marcar todas', true], ['Desmarcar todas', false]].map(([texto, marcar]) => {
          const botao = criar('button', { type: 'button', textContent: texto })
          botao.addEventListener('click', () => { for (const { caixa } of caixas) caixa.checked = marcar })
          return botao
        })),
        criar('div', {}, caixas.map(achado => achado.linha)),
        criar('label', { className: 'escolha' }, [salvar, criar('span', { textContent: 'Salvar no computador' })]),
        ctx.comProcesso ? criar('label', { className: 'escolha' }, [incluir, criar('span', { textContent: 'Incluir no processo' })]) : null,
        aviso
      ]
      janela.trocarConteudo(conteudo)
      janela.trocarBotoes([
        { texto: 'Fechar', aoClicar: j => j.fechar() },
        {
          texto: 'Consultar',
          tipo: 'principal',
          aoClicar: () => {
            const lido = regras.validar(campo.value)
            const ids = caixas.filter(achado => achado.caixa.checked).map(achado => achado.item.id)
            Object.assign(escolhas, { cnpj: lido.cnpj, ids, salvar: salvar.checked, incluir: incluir.checked })
            if (!lido.valido) { aviso.hidden = false; aviso.textContent = 'CNPJ inválido.'; return }
            if (!ids.length) { aviso.hidden = false; aviso.textContent = 'Marque ao menos uma consulta.'; return }
            comecar()
          }
        }
      ])
      campo.focus()
    }

    // ---------- 2. Consultando ----------
    async function comecar () {
      janela.trocarConteudo([criar('p', { textContent: 'Começando…' })])
      janela.trocarBotoes([])
      const resposta = await pedir({ tipo: 'habilitacaoIniciar', cnpj: escolhas.cnpj, ids: escolhas.ids })
      if (janela.cancelada) return
      if (!resposta || resposta.recadoFalhou) return telaInicial('A extensão não respondeu. Tente de novo.')
      if (resposta.semPermissao) return semPermissao()
      if (resposta.ocupado) return telaInicial('Já há uma consulta em andamento. Feche a outra janela e tente de novo.')
      if (resposta.erro) return telaInicial(resposta.erro)
      numero = resposta.numero
      acompanhar()
    }
    function semPermissao () {
      janela.trocarConteudo([criar('p', { className: 'aviso vermelho', textContent: 'Falta permitir o acesso aos sites da consulta. Abra as configurações, em "Licitação", e clique em "Permitir acesso para a consulta de habilitação".' })])
      janela.trocarBotoes([
        { texto: 'Voltar', aoClicar: () => telaInicial() },
        { texto: 'Abrir configurações', tipo: 'principal', aoClicar: () => pedir({ tipo: 'abrirConfiguracoes', grupo: 'compras' }) }
      ])
    }
    function acompanhar () {
      parar()
      janela.trocarBotoes([{ texto: 'Cancelar', aoClicar: j => j.fechar() }])
      const olhar = async () => {
        const estado = await pedir({ tipo: 'habilitacaoEstado', numero })
        if (janela.cancelada || !relogio) return
        if (!estado || !estado.ativo) { parar(); return interrompida() }
        desenhar(estado)
        if (estado.fim) { parar(); concluir(estado) }
      }
      relogio = setInterval(olhar, INTERVALO_MS)
      olhar()
    }
    function interrompida () {
      janela.trocarConteudo([criar('p', { className: 'aviso vermelho', textContent: 'A consulta foi interrompida. Tente de novo.' })])
      janela.trocarBotoes([{ texto: 'Voltar', aoClicar: () => telaInicial() }, { texto: 'Fechar', tipo: 'principal', aoClicar: j => j.fechar() }])
    }

    // Texto de cada linha: "Consultando…", "Pronto" (ou "Salvo", já na pasta), "Não feito" com o motivo (D18).
    function situacaoDaLinha (linha, arquivos) {
      if (linha.estado !== 'salvo') return regras.TEXTO_DO_ESTADO[linha.estado] || ''
      const salvos = linha.arquivos.length && linha.arquivos.every(nome => (arquivos.find(achado => achado.nome === nome) || {}).salvo)
      return salvos ? 'Salvo' : 'Pronto'
    }
    function listaDeLinhas (estado) {
      return estado.linhas.map(linha => {
        const texto = situacaoDaLinha(linha, estado.arquivos || [])
        const filhos = [
          criar('span', { textContent: linha.rotulo }),
          criar('span', { className: 'situacao ' + (linha.estado === 'erro' ? 'erro' : ['Pronto', 'Salvo'].includes(texto) ? 'pronto' : ''), textContent: texto })
        ]
        const link = linha.link ? criar('a', { href: linha.link, target: '_blank', rel: 'noopener', textContent: 'Abrir o site' }) : null
        if (linha.motivo) filhos.push(criar('span', { className: 'motivo' }, [linha.motivo + ' ', link]))
        return criar('div', { className: 'linha-da-consulta' }, filhos)
      })
    }
    function desenhar (estado) {
      const esperaCaptcha = estado.linhas.some(linha => linha.estado === 'andando' && /^(cgu|receita)/.test(linha.id))
      janela.trocarConteudo([
        estado.empresa ? criar('p', { className: 'nome-da-empresa', textContent: estado.empresa }) : null,
        ...listaDeLinhas(estado),
        esperaCaptcha ? criar('p', { className: 'aviso amarelo', textContent: 'Na aba que abriu, se aparecer um desafio (captcha), resolva-o. Na Receita, clique em "Consultar".' }) : null
      ])
    }

    // ---------- 3. Fim: salvar, mostrar o que deu certo e o que falhou ----------
    async function concluir (estado) {
      let salvou = null
      if (escolhas.salvar && estado.arquivos.some(arquivo => !arquivo.salvo)) salvou = await salvar()
      if (janela.cancelada) return
      const atual = await pedir({ tipo: 'habilitacaoEstado', numero })
      telaFinal(atual && atual.ativo ? atual : estado, salvou)
    }
    // D8: arquivo igual já salvo pela extensão: a pessoa escolhe entre substituir e manter os dois.
    async function salvar (acao) {
      const resposta = await pedir({ tipo: 'habilitacaoSalvar', acao, numero })
      if (!resposta || resposta.erro || !resposta.conflitos) return resposta
      return new Promise(resolver => {
        janela.trocarConteudo([
          criar('p', { textContent: 'Estes arquivos já estão na pasta da empresa:' }),
          criar('ul', {}, resposta.conflitos.map(nome => criar('li', { textContent: nome })))
        ])
        const escolher = tipo => j => { j.trocarConteudo([criar('p', { textContent: 'Salvando…' })]); j.trocarBotoes([]); salvar(tipo).then(resolver) }
        janela.trocarBotoes([{ texto: 'Manter os dois', aoClicar: escolher('manter') }, { texto: 'Substituir', tipo: 'principal', aoClicar: escolher('substituir') }])
      })
    }
    function telaFinal (estado, salvou) {
      const { prontas, falhas } = regras.resumoDaConsulta(estado.linhas)
      const pasta = salvou && salvou.pasta
      const mensagens = []
      if (salvou && salvou.erro) mensagens.push(criar('p', { className: 'aviso vermelho', textContent: salvou.erro }))
      else if (salvou && salvou.falhas && salvou.falhas.length) mensagens.push(criar('p', { className: 'aviso vermelho', textContent: 'Não consegui salvar: ' + salvou.falhas.join(', ') + '.' }))
      else if (pasta && prontas) mensagens.push(criar('p', { className: 'aviso verde', textContent: salvou.onde ? `Salvo em ${salvou.onde}.` : `Salvo na pasta ${pasta}.` }))
      for (const aviso of estado.avisos || []) mensagens.push(criar('p', { className: 'aviso amarelo' }, [aviso.texto + ' ', aviso.link ? criar('a', { href: aviso.link, target: '_blank', rel: 'noopener', textContent: 'Abrir' }) : null]))
      const incluir = ctx.comProcesso && escolhas.incluir && prontas
      const marcados = new Set(estado.arquivos.map(arquivo => arquivo.nome))
      vazios.clear()
      const caixas = incluir ? estado.arquivos.map(arquivo => {
        const caixa = criar('input', { type: 'checkbox', checked: true })
        caixa.addEventListener('change', () => { if (caixa.checked) marcados.add(arquivo.nome); else marcados.delete(arquivo.nome) })
        const vazio = ctx.vazioPara && ctx.vazioPara(itemDoArquivo(arquivo.nome, estado.empresa), [...vazios.values()].map(usado => usado.id))
        if (vazio) vazios.set(arquivo.nome, vazio)
        return criar('label', { className: 'escolha' }, [caixa, criar('span', { textContent: arquivo.nome + (vazio ? ` (documento vazio ${vazio.sei})` : '') })])
      }) : []
      const avisoIncluir = criar('p', { className: 'aviso vermelho', hidden: true })
      janela.trocarConteudo([
        estado.empresa ? criar('p', { className: 'nome-da-empresa', textContent: estado.empresa }) : null,
        ...listaDeLinhas(estado),
        ...mensagens,
        incluir ? criar('p', { className: 'apoio', textContent: 'Arquivos para incluir no processo:' }) : null,
        ...caixas,
        avisoIncluir
      ])
      const botoes = [{ texto: 'Fechar', aoClicar: j => j.fechar() }]
      if (falhas) botoes.push({ texto: 'Tentar novamente', aoClicar: () => repetir(regras.idsComFalha(estado.linhas)) })
      if (incluir) botoes.push({ texto: 'Incluir no processo', tipo: 'principal', aoClicar: () => incluirNoProcesso([...marcados], estado.empresa, avisoIncluir) })
      janela.trocarBotoes(botoes)
    }
    async function repetir (ids) {
      const resposta = await pedir({ tipo: 'habilitacaoRepetir', ids, numero })
      if (resposta && resposta.ok) acompanhar()
    }

    // ---------- 4. Incluir no processo (D5): só aqui o SEI recebe alguma coisa ----------
    async function incluirNoProcesso (nomes, empresa, aviso) {
      const mostrarAviso = texto => { aviso.textContent = texto; aviso.hidden = false }
      if (!nomes.length) return mostrarAviso('Marque ao menos um arquivo.')
      const resposta = await pedir({ tipo: 'habilitacaoArquivos', nomes, numero })
      if (resposta && resposta.substituida) return mostrarAviso('Esta consulta foi substituída por outra. Faça a consulta de novo.')
      const itens = ((resposta && resposta.arquivos) || []).map(arquivo => ({
        ...itemDoArquivo(arquivo.nome, empresa),
        emBranco: vazios.get(arquivo.nome),
        arquivo: { bytes: sicaf.deBase64(arquivo.base64), nome: arquivo.nome }
      }))
      ctx.incluir(itens, janela)
    }
  }

  ExtensaoIFTO.habilitacaoJanela = { abrirConsulta, TITULO }
})(globalThis)
