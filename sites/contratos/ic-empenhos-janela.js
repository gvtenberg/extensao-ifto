// v0.57.0 (spec consulta-direta-saldo-empenho, etapas 2 e 3): bloco "Empenhos do campus" da janela do cadastro do
// Instrumento de Cobrança: lista os empenhos do contrato com o saldo e, com uma só linha de empenho, troca o empenho
// por clique. A leitura e a troca rodam na página (sites/contratos/ic-pagina.js, pelo fundo). Nunca salva nada.
(function (raiz) {
  const SELETOR_LINHAS = 'select[name^="contratofaturasempenhos["][name$="][empenho]"]'
  const NOME_EMPENHO = 'contratofaturasempenhos[0][empenho]'
  const NOME_SUBELEMENTO = 'contratofaturasempenhos[0][subelemento]'

  // Linhas de empenho do cadastro (sem a linha modelo do site, "[-1]").
  const linhasDeEmpenho = () => [...document.querySelectorAll(SELETOR_LINHAS)].filter(el => !el.name.includes('[-1]')).length
  // O select2 do site não avisa a extensão: o empenho em uso é o valor do campo, lido pelo id.
  const empenhoEmUso = () => { const el = document.querySelector(`[name="${NOME_EMPENHO}"]`); return el && el.value ? String(el.value) : '' }

  // criar(tag, props, filhos) = ajudas.criarElemento; comAcordado(tarefa) mantém o fundo ligado enquanto espera;
  // aoTrocar(itens) recebe as linhas novas do quadro depois de uma troca.
  function criarBloco ({ criarEl, comAcordado, pedir, regras, valorDaNota, aoTrocar }) {
    const log = raiz.ExtensaoIFTO.registro.criar('empenhos do Instrumento de Cobrança')
    const elemento = criarEl('div', { className: 'empenhos' })
    const estado = { fase: 'lendo', empenhos: [], emUso: empenhoEmUso(), linhas: linhasDeEmpenho(), trocando: false, aviso: '' }
    let parou = false
    let relogio = null

    const textoDaLinha = empenho => `${empenho.numero} · ${empenho.saldo == null ? 'saldo não lido' : 'R$ ' + regras.valorDeCentavos(empenho.saldo)}${empenho.id === estado.emUso ? ' · em uso' : ''}`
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
        const podeTrocar = estado.linhas === 1
        filhos.push(estado.empenhos.length
          ? criarEl('ul', { className: 'lista-empenhos' }, estado.empenhos.map(empenho => linhaDaLista(empenho, podeTrocar && empenho.id !== estado.emUso)))
          : criarEl('p', { className: 'apoio', textContent: 'Não achei empenho do campus neste contrato.' }))
      }
      if (estado.trocando) filhos.push(criarEl('p', { className: 'apoio', textContent: 'Trocando o empenho…' }))
      if (estado.aviso) filhos.push(criarEl('p', { className: 'confira', textContent: estado.aviso }))
      elemento.replaceChildren(...filhos)
    }

    async function iniciar () {
      desenhar()
      relogio = setInterval(() => {
        const agora = empenhoEmUso()
        const linhas = linhasDeEmpenho()
        if (agora === estado.emUso && linhas === estado.linhas) return
        estado.emUso = agora
        estado.linhas = linhas
        desenhar()
      }, 1000)
      setTimeout(() => clearInterval(relogio), 30 * 60 * 1000)
      const resposta = await comAcordado(() => pedir({ tipo: 'icEmpenhos' }))
      if (parou) return
      estado.fase = resposta && resposta.ok ? 'pronta' : 'falhou'
      estado.empenhos = resposta && resposta.ok ? resposta.empenhos : []
      if (estado.fase === 'falhou') log.erro('empenhos do contrato:', (resposta && resposta.erro) || 'sem resposta')
      desenhar()
    }

    // Um empenho por vez: a lista fica desligada até a troca terminar (o site não confere se uma resposta atrasada ainda
    // é do empenho escolhido, e duas trocas seguidas poderiam misturar subelemento e saldo).
    async function trocar (empenho) {
      if (estado.trocando || parou || linhasDeEmpenho() !== 1) return
      estado.trocando = true
      estado.aviso = ''
      desenhar()
      const resposta = await comAcordado(() => pedir({ tipo: 'icTrocarEmpenho', numero: empenho.numero, valor: valorDaNota }))
      estado.trocando = false
      if (parou) return
      if (resposta && resposta.ok) {
        log('troca de empenho pela lista:', empenho.numero)
        aoTrocar(resposta.itens)
        const subelemento = resposta.itens.find(item => item.nome === NOME_SUBELEMENTO)
        estado.aviso = subelemento && !subelemento.ok ? 'Escolha o subelemento.' : ''
      } else {
        log.erro('troca de empenho pela lista:', empenho.numero, '-', (resposta && resposta.erro) || 'sem resposta')
        estado.aviso = 'Não consegui trocar o empenho. Escolha no site.'
      }
      estado.emUso = empenhoEmUso()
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
