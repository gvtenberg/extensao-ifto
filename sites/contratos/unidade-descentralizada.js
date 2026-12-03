// v0.43.0 (spec unidade-descentralizada-ic, etapas 2 e 3): confere se a UASG 158336 está na lista "Unidade" do
// cadastro do Instrumento de Cobrança e, depois do clique da pessoa (D2), cadastra-a como unidade descentralizada do
// contrato. Os pedidos saem da própria página (mesma sessão do site, como "Trocar UASG"). Usado na tela de cadastro
// (sites/contratos/instrumento-cobranca-preencher.js) e na lista de contratos (sites/contratos/lista-contratos.js).
(function (raiz) {
  const regras = raiz.ExtensaoIFTO.instrumentoCobranca
  const UG = regras.UG_CAMPUS
  const log = (...partes) => console.log('Extensão IFTO: unidade descentralizada:', ...partes)
  const avisar = (...partes) => console.warn('Extensão IFTO: unidade descentralizada:', ...partes)
  const pediuEntrada = url => /\/login\b/.test(String(url || ''))
  async function ler (endereco, opcoes = {}) {
    const resposta = await fetch(endereco, { credentials: 'include', cache: 'no-store', ...opcoes })
    return { status: resposta.status, url: resposta.url, texto: await resposta.text() }
  }

  // D5 e D7: lê a tela de cadastro em segundo plano. tem: true/false; null = não consegui ver (motivo diz por quê).
  async function verificar (contratoId, origem = location.origin) {
    try {
      const pagina = await ler(regras.enderecoCadastroDireto(contratoId, origem))
      const tem = regras.unidadeNasOpcoes(pagina.texto)
      const motivo = tem !== null ? '' : pediuEntrada(pagina.url) ? 'o site pediu para entrar de novo' : `a tela de cadastro veio sem a lista Unidade (resposta ${pagina.status})`
      log(`contrato ${contratoId}: tela de cadastro lida (resposta ${pagina.status}); UASG ${UG} ${tem === null ? 'não conferida: ' + motivo : tem ? 'está na lista Unidade' : 'NÃO está na lista Unidade'}`)
      return { tem, motivo }
    } catch (erro) {
      avisar(`contrato ${contratoId}: não consegui ler a tela de cadastro:`, erro.message)
      return { tem: null, motivo: 'o site não respondeu (' + erro.message + ')' }
    }
  }

  // D3, D4 e D5: busca o código da UASG no site, envia o formulário "Adicionar unidades" e confere de novo.
  async function adicionar (contratoId, origem = location.origin) {
    try {
      const busca = await fetch(regras.enderecoBuscaUnidade(UG, origem), { credentials: 'include', cache: 'no-store', headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' } })
      let dados = null
      try { dados = await busca.json() } catch (erro) { /* resposta não é JSON (ex.: página de entrada) */ }
      const codigo = regras.codigoDaUnidade(dados, UG)
      log(`contrato ${contratoId}: busca da UASG ${UG} no site (resposta ${busca.status}); código do site: ${codigo || 'não encontrado'}`)
      if (!codigo) return { ok: false, erro: pediuEntrada(busca.url) ? 'o site pediu para entrar de novo' : `a busca de unidades do site não trouxe a UASG ${UG} (resposta ${busca.status}). Nada foi enviado` }
      const formulario = await ler(regras.enderecoNovaUnidade(contratoId, origem))
      const token = regras.tokenDoFormulario(formulario.texto)
      log(`contrato ${contratoId}: formulário "Adicionar unidades" lido (resposta ${formulario.status}); token ${token ? 'encontrado' : 'não encontrado'}`)
      if (!token) return { ok: false, erro: pediuEntrada(formulario.url) ? 'o site pediu para entrar de novo' : `não consegui abrir o formulário de unidades do contrato (resposta ${formulario.status}). Nada foi enviado` }
      const envio = await ler(regras.enderecoUnidades(contratoId, origem), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: regras.corpoNovaUnidade({ token, contratoId, codigo, origem }) })
      const erros = regras.errosDoFormulario(envio.texto)
      log(`contrato ${contratoId}: unidade ${codigo} enviada (resposta ${envio.status}, o site foi para ${envio.url}); erros do site: ${erros.length ? erros.join(' | ') : 'nenhum'}`)
      const conferido = await verificar(contratoId, origem)
      if (conferido.tem) return { ok: true }
      const doSite = erros.length ? erros.join(' ') : `resposta ${envio.status}`
      const erro = conferido.tem === false ? `o site respondeu (${doSite}), mas a UASG ${UG} ainda não aparece na lista Unidade` : `não consegui conferir se deu certo: ${conferido.motivo} (o site respondeu: ${doSite})`
      avisar(`contrato ${contratoId}: ${erro}`)
      return { ok: false, erro }
    } catch (erro) {
      avisar(`contrato ${contratoId}: o envio parou:`, erro.message)
      return { ok: false, erro: 'o site não respondeu (' + erro.message + ')' }
    }
  }

  // Aviso vermelho com o link e o botão (D1, D7). criar: a função de criar elementos da janela; classeAviso: a classe
  // do texto vermelho da janela; aoAdicionar: o que fazer depois de conferido (recarregar, seguir para o cadastro).
  function avisoComBotao ({ criar, contratoId, origem = location.origin, classeAviso, aoAdicionar, texto }) {
    const endereco = regras.enderecoUnidades(contratoId, origem)
    const situacao = criar('p', { className: classeAviso, textContent: '' })
    situacao.hidden = true
    const botao = criar('button', { type: 'button', className: 'principal', textContent: `Adicionar a UG ${UG} a este contrato` })
    botao.addEventListener('click', async () => {
      botao.disabled = true
      botao.textContent = 'Adicionando…'
      situacao.hidden = true
      const resposta = await adicionar(contratoId, origem)
      if (resposta.ok) {
        botao.textContent = `UG ${UG} adicionada e conferida`
        return aoAdicionar()
      }
      situacao.textContent = `Não consegui adicionar: ${resposta.erro}. Confira no link acima.`
      situacao.hidden = false
      botao.disabled = false
      botao.textContent = `Adicionar a UG ${UG} a este contrato`
    })
    return [
      criar('p', { className: classeAviso, textContent: texto || `A UASG ${UG} não é unidade descentralizada deste contrato, por isso não aparece na lista "Unidade" do cadastro.` }),
      criar('p', {}, [criar('a', { href: endereco, target: '_blank', rel: 'noopener', textContent: 'Ver as unidades descentralizadas do contrato' })]),
      criar('p', { textContent: `O botão abaixo cadastra a UG ${UG} no contrato, no Contratos.gov.br, e confere se deu certo.` }),
      botao,
      situacao
    ]
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { unidadeDescentralizada: { verificar, adicionar, avisoComBotao } })
})(globalThis)
