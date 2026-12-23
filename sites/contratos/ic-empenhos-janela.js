// v0.57.0 (spec consulta-direta-saldo-empenho, etapas 2 e 3): bloco "Empenhos do campus" da janela do cadastro do
// Instrumento de Cobrança: lista os empenhos do contrato com o saldo e, com uma só linha de empenho, troca o empenho
// por clique. A leitura e a troca rodam na página (sites/contratos/ic-pagina.js, pelo fundo). Nunca salva nada.
(function (raiz) {
  const { linhasDeEmpenho, nomeDoCampoDoEmpenho: nomeDe } = raiz.ExtensaoIFTO.instrumentoCobranca
  const NOME_SUBELEMENTO = raiz.ExtensaoIFTO.instrumentoCobranca.NOME_SUBELEMENTO

  const valorDoCampo = (linha, campo) => (document.querySelector(`[name="${nomeDe(linha, campo)}"]`) || {}).value || ''
  // O select2 do site não avisa a extensão: os empenhos em uso são os valores dos campos, lidos pelo id.
  const empenhosEmUso = () => linhasDeEmpenho(document).map(linha => String(valorDoCampo(linha, 'empenho'))).filter(Boolean)

  // criar(tag, props, filhos) = ajudas.criarElemento; comAcordado(tarefa) mantém o fundo ligado enquanto espera;
  // aoTrocar(itens) recebe as linhas novas do quadro depois de uma troca.
  function criarBloco ({ criarEl, comAcordado, pedir, regras, valorDaNota, saldosUsados = {}, aoTrocar, aoRemover }) {
    const log = raiz.ExtensaoIFTO.registro.criar('empenhos do Instrumento de Cobrança')
    const elemento = criarEl('div', { className: 'empenhos' })
    const estado = { fase: 'lendo', empenhos: [], emUso: empenhosEmUso(), linhas: linhasDeEmpenho(document), trocando: false, aviso: '', mudaram: [], avisosDosSubs: new Map() }
    // Subelementos que a extensão escolheu: só os que a pessoa escolhe depois ganham o aviso (D10).
    let daExtensao = new Map()
    const anotarSubs = () => { daExtensao = new Map(linhasDeEmpenho(document).map(linha => [linha, valorDoCampo(linha, 'subelemento')])) }
    const saldosDosSubs = new Map() // "id/subelemento" → saldo (ou null)
    const usado = new Map(Object.entries(saldosUsados))
    let parou = false
    let relogio = null

    const textoDaLinha = empenho => `${empenho.numero} · ${empenho.saldo == null ? 'saldo não lido' : 'R$ ' + regras.valorDeCentavos(empenho.saldo)}${estado.emUso.includes(empenho.id) ? ' · em uso' : ''}`
    const linhaDaLista = (empenho, clicavel) => {
      const classe = empenho.saldo === 0 ? 'zero' : ''
      const conteudo = clicavel
        ? criarEl('button', { type: 'button', className: 'empenho ' + classe, textContent: textoDaLinha(empenho), disabled: estado.trocando, onclick: () => trocar(empenho) })
        : criarEl('span', { className: classe, textContent: textoDaLinha(empenho) })
      return criarEl('li', {}, [conteudo])
    }
    function desenhar () {
      const filhos = [criarEl('p', { className: 'apoio', textContent: 'Empenhos do campus' })]
      if (estado.fase === 'lendo') filhos.push(criarEl('p', { className: 'apoio', textContent: 'Lendo os saldos…' }))
      if (estado.fase === 'falhou') filhos.push(criarEl('p', { className: 'confira', textContent: 'Não consegui ler os empenhos do contrato.' }))
      if (estado.fase === 'pronta') {
        // D8: só com uma linha de empenho o clique troca; com duas ou mais a lista só mostra os saldos.
        const podeTrocar = estado.linhas.length === 1
        filhos.push(estado.empenhos.length
          ? criarEl('ul', { className: 'lista-empenhos' }, estado.empenhos.map(empenho => linhaDaLista(empenho, podeTrocar && !estado.emUso.includes(empenho.id))))
          : criarEl('p', { className: 'apoio', textContent: 'Não achei empenho do campus neste contrato.' }))
      }
      if (estado.trocando) filhos.push(criarEl('p', { className: 'apoio', textContent: 'Trocando o empenho…' }))
      for (const texto of [estado.aviso, ...estado.mudaram, ...estado.avisosDosSubs.values()].filter(Boolean)) filhos.push(criarEl('p', { className: 'confira', textContent: texto }))
      elemento.replaceChildren(...filhos)
    }

    // D10: saldo do subelemento que a pessoa escolheu, em qualquer linha, menor que o valor dela.
    async function conferirSubelementos () {
      let mudou = false
      for (const linha of linhasDeEmpenho(document)) {
        const id = valorDoCampo(linha, 'empenho')
        const sub = valorDoCampo(linha, 'subelemento')
        const chave = `${id}/${sub}`
        let texto = ''
        if (id && sub && daExtensao.get(linha) !== sub) {
          if (!saldosDosSubs.has(chave)) {
            saldosDosSubs.set(chave, null) // uma pergunta só por escolha
            const resposta = await comAcordado(() => pedir({ tipo: 'icSaldoSubelemento', id, subelemento: sub }))
            saldosDosSubs.set(chave, resposta && resposta.ok ? resposta.saldo : null)
            // Outra escolha enquanto a resposta vinha: ignora.
            if (parou || `${valorDoCampo(linha, 'empenho')}/${valorDoCampo(linha, 'subelemento')}` !== chave) continue
          }
          const saldo = saldosDosSubs.get(chave)
          const valor = regras.centavos(valorDoCampo(linha, 'valorref'))
          if (saldo != null && valor != null && saldo < valor) texto = `Saldo do subelemento (R$ ${regras.valorDeCentavos(saldo)}) menor que o valor (R$ ${regras.valorDeCentavos(valor)}): confira.`
        }
        if ((estado.avisosDosSubs.get(linha) || '') !== texto) { texto ? estado.avisosDosSubs.set(linha, texto) : estado.avisosDosSubs.delete(linha); mudou = true }
      }
      if (mudou) desenhar()
    }
    function vigiar () {
      const agora = empenhosEmUso()
      const linhas = linhasDeEmpenho(document)
      const sumiram = estado.linhas.filter(linha => !linhas.includes(linha))
      if (agora.join() !== estado.emUso.join() || linhas.join() !== estado.linhas.join()) {
        estado.emUso = agora
        estado.linhas = linhas
        for (const linha of sumiram) estado.avisosDosSubs.delete(linha)
        desenhar()
        if (sumiram.length && aoRemover) aoRemover(sumiram)
      }
      conferirSubelementos().catch(erro => log.erro('saldo do subelemento:', erro && erro.message))
    }

    async function iniciar () {
      anotarSubs()
      desenhar()
      relogio = setInterval(vigiar, 1000)
      setTimeout(() => clearInterval(relogio), 30 * 60 * 1000)
      const resposta = await comAcordado(() => pedir({ tipo: 'icEmpenhos' }))
      if (parou) return
      estado.fase = resposta && resposta.ok ? 'pronta' : 'falhou'
      estado.empenhos = resposta && resposta.ok ? resposta.empenhos : []
      if (estado.fase === 'falhou') log.erro('empenhos do contrato:', (resposta && resposta.erro) || 'sem resposta')
      // v0.59.1: o saldo lido agora diferente do usado no preenchimento: só avisa, nada muda sozinho.
      estado.mudaram = estado.empenhos.filter(empenho => usado.has(empenho.numero) && empenho.saldo != null && empenho.saldo !== usado.get(empenho.numero)).map(empenho => `O saldo do ${empenho.numero} mudou: confira.`)
      desenhar()
    }

    // Um empenho por vez: a lista fica desligada até a troca terminar (o site não confere se uma resposta atrasada ainda
    // é do empenho escolhido, e duas trocas seguidas poderiam misturar subelemento e saldo).
    async function trocar (empenho) {
      if (estado.trocando || parou || linhasDeEmpenho(document).length !== 1) return
      estado.trocando = true
      estado.aviso = ''
      desenhar()
      const resposta = await comAcordado(() => pedir({ tipo: 'icTrocarEmpenho', numero: empenho.numero, valor: valorDaNota }))
      estado.trocando = false
      if (parou) return
      if (resposta && resposta.ok) {
        log('troca de empenho pela lista:', empenho.numero)
        aoTrocar(resposta.itens)
        anotarSubs()
        if (resposta.saldo != null) usado.set(empenho.numero, resposta.saldo)
        const subelemento = resposta.itens.find(item => item.nome === NOME_SUBELEMENTO)
        estado.aviso = subelemento && !subelemento.ok ? 'Escolha o subelemento.' : ''
      } else {
        log.erro('troca de empenho pela lista:', empenho.numero, '-', (resposta && resposta.erro) || 'sem resposta')
        estado.aviso = 'Não consegui trocar o empenho. Escolha no site.'
      }
      estado.emUso = empenhosEmUso()
      estado.linhas = linhasDeEmpenho(document)
      desenhar()
    }

    // Fechar a janela para a leitura e a troca. SÓ o evento de parar: o "icCancelar" apagaria o recado de espera
    // (icEsperaSalvar) e o PDF não iria ao SEI depois de salvar.
    function parar () {
      parou = true
      clearInterval(relogio)
      document.dispatchEvent(new CustomEvent('extensao-ifto-ic-parar'))
      log('janela fechada pela pessoa; leitura e troca de empenho paradas.')
    }
    return { elemento, iniciar, parar }
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { icEmpenhosJanela: { criarBloco } })
})(globalThis)
