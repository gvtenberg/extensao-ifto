// v0.42.0 (spec trocar-uasg-contratos): botão "Trocar UG/UASG" das janelas da extensão no Contratos.gov.br.
// v0.58.0 (spec minutas-empenho-antes-de-trocar-ug, R3): saiu de lista-contratos.js para a página "Minutas de empenho"
// usar o mesmo. depoisDaTroca: o que a página faz depois da troca em segundo plano (a lista recarrega; as minutas
// voltam para a lista). antesDaTroca (v0.60.20): o que guardar com a UASG já escolhida. Nos dois casos, quem procura de novo é a lista, pela nota "trocaUasgPendente".
(function (raiz) {
  raiz.ExtensaoIFTO.trocarUasgJanela = function ({ q, botaoDeNovo, uasgAtual, antesDaTroca = async () => {}, depoisDaTroca, depois = 'Depois da troca, a procura recomeça na lista de contratos.', qualUasg = 'do contrato' }) {
    const log = raiz.ExtensaoIFTO.registro.criar('contratos, trocar UASG') // v0.44.0 (spec mensagens-console)
    const { trocarUasg: uasgs, configuracoes, ajudas: { criarElemento: criar, noLimite } } = raiz.ExtensaoIFTO
    const navegador = raiz.browser || raiz.chrome
    const { mostrar, aviso } = q

    const guardarNota = nota => navegador.storage.local.set({ trocaUasgPendente: nota })
    function botaoTrocar () {
      const botao = criar('button', { type: 'button', className: 'acao', textContent: 'Trocar UG/UASG' })
      botao.addEventListener('click', escolherUasg)
      return botao
    }

    // R6: lê a página "Mudar UG" do mesmo site (a lista está nele), com a sessão da pessoa.
    async function lerMudarUg () {
      const html = await noLimite('O Contratos.gov.br', async signal => {
        const resposta = await fetch(uasgs.enderecoMudarUg(location.origin), { credentials: 'include', signal })
        log('Mudar UG: resposta', resposta.status)
        if (!resposta.ok) throw new Error('Mudar UG respondeu ' + resposta.status)
        return resposta.text()
      })
      return { token: uasgs.lerTokenMudarUg(html), opcoes: uasgs.lerOpcoesMudarUg(html), atual: uasgs.uasgDoCabecalho(html) || uasgAtual() }
    }

    // v0.66.2: o site não respondeu no limite: a pessoa tenta outra vez ou volta.
    function mostrarSemResposta (tentar) {
      if (q.parado) return
      mostrar(criar('h2', { textContent: 'Trocar UG/UASG' }), aviso('O Contratos.gov.br não respondeu.'), criar('div', { className: 'botoes' }, [q.botao('Tentar novamente', tentar, true), botaoDeNovo()]))
    }

    // R4: uma só outra UASG: troca direto; várias: lista dentro da janela (as salvas primeiro).
    async function escolherUasg () {
      mostrar(criar('h2', { textContent: 'Trocar UG/UASG' }), criar('p', { textContent: 'Lendo as UASGs que o site oferece…' }))
      let pagina
      try { pagina = await lerMudarUg() } catch (erro) {
        log('não consegui ler a página Mudar UG:', erro.message)
        if (erro.demorou) return mostrarSemResposta(escolherUasg)
        return trocarPelaPagina(null, 'a leitura da página Mudar UG falhou')
      }
      const atual = pagina.atual
      const outras = uasgs.opcoesParaTrocar(pagina.opcoes, atual)
      const opcoes = await configuracoes.lerConfiguracoes()
      const { opcoes: ordenadas, ausentes } = uasgs.ordenarOpcoes(outras, uasgs.lerUasgs(opcoes.uasgsContratos))
      log('UASG em uso:', atual || '(não lida)', '· opções do site:', pagina.opcoes.map(o => o.uasg).join(', '), '· UASGs salvas que o site não oferece:', ausentes.join(', ') || 'nenhuma')
      if (!ordenadas.length) { mostrar(criar('h2', { textContent: 'Trocar UG/UASG' }), aviso('O site não oferece outra UASG para o seu usuário.'), criar('div', { className: 'botoes' }, [botaoDeNovo()])); return }
      if (ordenadas.length === 1) { await trocar(pagina, ordenadas[0], atual); return }
      const lista = criar('select', {}, [criar('option', { value: '', textContent: 'Escolha a UASG…' }), ...ordenadas.map(o => criar('option', { value: o.uasg, textContent: `${o.uasg} - ${o.nome}` }))])
      lista.addEventListener('change', () => { const escolhida = ordenadas.find(o => o.uasg === lista.value); if (escolhida) trocar(pagina, escolhida, atual) })
      mostrar(criar('h2', { textContent: 'Trocar UG/UASG' }), criar('p', { textContent: `O site está na UASG ${atual || '(não consegui ler)'}. Escolha a UASG ${qualUasg}:` }), lista, criar('div', { className: 'botoes' }, [botaoDeNovo()]))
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
      await antesDaTroca()
      mostrar(criar('h2', { textContent: `Trocando para a UASG ${opcao.uasg}…` }), criar('p', { textContent: depois }))
      log('UASG escolhida:', opcao.uasg, '(valor do site', opcao.valor + ') · antes:', atual || '(não lida)')
      await acrescentarNasConfiguracoes(opcao.uasg)
      if (!pagina.token) return trocarPelaPagina(opcao.uasg, 'o formulário do site não trouxe o código de segurança')
      await guardarNota(uasgs.notaDaTroca(opcao.uasg))
      try {
        const resposta = await noLimite('O Contratos.gov.br', signal => fetch(uasgs.enderecoTrocaUg(location.origin), { method: 'POST', credentials: 'include', signal, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: uasgs.corpoDaTroca(pagina.token, opcao.valor) }))
        log('troca em segundo plano: resposta', resposta.status)
        if (!resposta.ok) return trocarPelaPagina(opcao.uasg, 'o site recusou a troca (' + resposta.status + ')')
      } catch (erro) {
        if (!erro.demorou) return trocarPelaPagina(opcao.uasg, 'a troca falhou: ' + erro.message)
        log.erro('troca em segundo plano: o site não respondeu no limite')
        await navegador.storage.local.remove('trocaUasgPendente') // v0.66.7: quem desiste aqui não tem a UASG trocada depois
        return mostrarSemResposta(() => trocar(pagina, opcao, atual))
      }
      if (q.parado) return
      await depoisDaTroca()
    }

    // R6 (etapa 3): se a troca em segundo plano não deu certo, abre a página "Mudar UG" na mesma aba;
    // sites/contratos/mudar-ug.js escolhe a UASG, clica em "Alterar" e volta para a lista.
    async function trocarPelaPagina (uasg, motivo) {
      if (!uasg) {
        const botao = botaoDeNovo() // v0.60.3: o texto do botão muda com a janela ("Voltar" na do saldo)
        mostrar(aviso(`Não consegui ler as UASGs do site. Entre no site (gov.br), troque a UASG no menu "Mudar UG/UASG" e clique em "${botao.textContent}".`), criar('div', { className: 'botoes' }, [botao]))
        return
      }
      log('usando a página Mudar UG, porque', motivo)
      await guardarNota(uasgs.notaDaTroca(uasg, 'formulario'))
      location.href = uasgs.enderecoMudarUg(location.origin)
    }

    return { botaoTrocar, trocarPelaPagina }
  }
})(globalThis)
