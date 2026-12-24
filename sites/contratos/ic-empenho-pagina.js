// v0.59.1 (spec empenho-mais-antigo-com-saldo): o empenho no cadastro do Instrumento de Cobrança, dentro da página
// (world MAIN): lê a lista e os saldos, escolhe o mais antigo com saldo, divide a nota entre empenhos e subelementos e
// troca o empenho por clique. As regras puras estão em comum/saldo-empenho.js. NUNCA salva.
(function (raiz) {
  const regras = raiz.ExtensaoIFTO.instrumentoCobranca
  const saldos = () => raiz.ExtensaoIFTO.saldoEmpenho
  const { reiniciar, foiParado, conferirParado, esperarOuParar, ate, campo, jq, opcoesDe, escreverValorFirme, escolherNaLista, escolherNaBusca, novoItem, linhaDe, garantirLinha } = raiz.ExtensaoIFTO.icCampos
  const { nomeDoCampoDoEmpenho: nomeDe, linhasDeEmpenho } = regras
  const GRUPO = 'contratofaturasempenhos'
  const valorDe = centavos => regras.valorDeCentavos(centavos)
  const numeroDe = texto => regras.normalizarEmpenho(texto)
  // O que a extensão escreveu em cada campo de valor: um valor diferente disso foi digitado pela pessoa.
  const escritos = new Map()
  // v0.60.15: { '2026NE172': [{ codigo, valor }] } das notas de empenho (PDF) lidas no SEI, para quando o SIAFI não responde.
  let doPdf = {}
  const variosSubs = info => Boolean(info && info.subs && info.subs.length > 1)
  const semSiafi = info => saldos().semRespostaDoSiafi(info)
  const digitado = nome => { const el = campo(nome); const texto = el ? el.value.trim() : ''; return Boolean(texto) && !(escritos.has(nome) && regras.mesmoValor(texto, escritos.get(nome))) }
  async function escreverValorDaLinha (linha, valor) {
    const nome = nomeDe(linha, 'valorref')
    const ok = await escreverValorFirme(nome, valor)
    if (ok) escritos.set(nome, valor)
    return ok
  }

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
  async function saldoDireto (id, numero, subelemento = 0) {
    const endereco = saldos().enderecoDoSaldo(id, subelemento)
    const inicio = Date.now()
    const deQue = `empenho ${numero} (id ${id})${String(subelemento) === '0' ? '' : `, subelemento ${subelemento}`}`
    if (!endereco) { console.log(`Extensão IFTO: saldo direto do ${deQue}: não li, id inválido`); return null }
    try {
      const saldo = saldos().lerSaldo(await pedirAoSite({ url: endereco, method: 'GET', dataType: 'text' }))
      console.log(`Extensão IFTO: saldo direto do ${deQue}: ${saldo == null ? 'não li, resposta fora do formato' : valorDe(saldo)}, ${Date.now() - inicio} ms`)
      return saldo
    } catch (erro) {
      console.log(`Extensão IFTO: saldo direto do ${deQue}: não li (${erro.message}), ${Date.now() - inicio} ms`)
      return null
    }
  }
  // v0.57.0: a lista de um campo com pesquisa do site, no mesmo endereço e do mesmo jeito, página por página (até 20).
  async function paginasDaLista (origem, dados) {
    const url = origem && origem.getAttribute('data-data-source')
    if (!url) throw new Error('o campo não tem o endereço da lista')
    const achados = []
    for (let pagina = 1; pagina <= 20; pagina++) {
      const resposta = await pedirAoSite({ url, method: origem.getAttribute('data-method') || 'POST', dataType: 'json', data: { ...dados, page: pagina } })
      const lote = Array.isArray(resposta) ? resposta : resposta && resposta.data
      if (!Array.isArray(lote)) throw new Error('a lista veio num formato inesperado')
      achados.push(...lote.filter(item => item && item.id != null))
      if (Array.isArray(resposta) || !(resposta.last_page > pagina)) break
      conferirParado()
    }
    return achados
  }
  const campoModelo = nome => campo(nomeDe(0, nome)) || campo(nomeDe(-1, nome))
  async function empenhosDoCampus (anos) {
    const todos = []
    for (const ano of anos) todos.push(...(await paginasDaLista(campoModelo('empenho'), { q: ano + 'NE' })).filter(item => item.descricao))
    return saldos().doCampusDosAnos(todos, anos)
  }
  // Subelementos do empenho pela lista do site: [{ id, texto }], ou null quando não li (ou veio vazia).
  async function subelementosDoEmpenho (id) {
    try {
      const itens = await paginasDaLista(campoModelo('subelemento'), { empenho_id: id })
      return itens.length ? itens.map(item => ({ id: String(item.id), texto: String(item.descricao_subelemento || '').trim() })) : null
    } catch (erro) {
      if (foiParado()) throw erro
      console.log(`Extensão IFTO: subelementos do empenho (id ${id}): não li (${erro.message})`)
      return null
    }
  }

  // v0.60.1: o saldo do empenho é a soma dos subelementos (ordem da leitura em saldoEmpenho.lerSubelementos).
  async function lerSaldos ({ id, numero }) {
    const subs = await subelementosDoEmpenho(id)
    if (!subs) return { subs: null, saldo: null }
    const lido = await saldos().lerSubelementos({ subs, lerTotal: () => saldoDireto(id, numero), lerSub: sub => saldoDireto(id, numero, sub.id), conferirParado })
    if (semSiafi(lido)) console.log(`Extensão IFTO: saldo do empenho ${numero}: o site repetiu o total gravado num subelemento (o SIAFI pode estar fora do ar); não uso`)
    return lido
  }
  // Não li: mais uma vez em 3 s.
  async function confirmarSaldo (item) {
    let lido = await lerSaldos(item)
    if (lido.saldo == null) {
      console.log(`Extensão IFTO: saldo do empenho ${item.numero} não lido; leio de novo em 3 s`)
      await esperarOuParar(3000)
      lido = await lerSaldos(item)
    }
    console.log(`Extensão IFTO: saldo do empenho ${item.numero}: ${lido.saldo == null ? 'não conferido (tratado como não lido)' : 'conferido ' + valorDe(lido.saldo)}${lido.subs ? ' · subelementos: ' + lido.subs.map(sub => `${sub.texto || sub.id} ${sub.saldo == null ? '?' : valorDe(sub.saldo)}`).join(' | ') : ''}`)
    return lido
  }

  // A resposta que o PRÓPRIO site recebe (/<id>/<subelemento>): os nossos pedidos vão com global: false e não aparecem.
  // O texto do campo pode ser de uma escolha anterior, por isso vale só o endereço exato.
  const respostasDoSite = new Map()
  let escutando = false
  function escutarSite () {
    if (escutando || !jq()) return
    escutando = true
    jq()(document).ajaxSuccess((evento, xhr, pedido) => {
      const caminho = new URL(pedido.url, location.href).pathname
      respostasDoSite.set(caminho, saldos().lerSaldo(String(xhr.responseText || '')))
    })
  }
  async function respostaDoSite (id, subelemento) {
    const caminho = saldos().enderecoDoSaldo(id, subelemento)
    if (!caminho || !(await ate(() => respostasDoSite.has(caminho) || null, 15000))) return null
    return respostasDoSite.get(caminho)
  }

  const escolherPorNumero = (linha, numero) => escolherNaBusca(nomeDe(linha, 'empenho'), opcao => regras.empenhoCombina(opcao, numero) && regras.empenhoDoCampus(opcao), regras.empenhoLongo(numero))
  // O subelemento só vem do site depois de escolher o empenho e demora. Com um só, escolhe; devolve as opções.
  async function escolherSubelemento (linha, limite) {
    const sub = linhaDe(GRUPO, linha, 'subelemento')
    const opcoesSub = await ate(() => { const feitas = sub ? opcoesDe(sub).filter(opcao => opcao.valor !== '') : []; return feitas.length ? feitas : null }, limite)
    console.log('Extensão IFTO: subelementos do empenho na linha:', opcoesSub ? opcoesSub.length : 'não vieram')
    if (opcoesSub && opcoesSub.length === 1) escolherNaLista(nomeDe(linha, 'subelemento'), opcoesSub[0])
    return opcoesSub
  }

  const codigoDoSub = sub => saldos().codigoDoSubelemento(sub)

  // Uma linha do empenho já escolhido na linha "linha": subelemento, valor e a conferência com a resposta do site.
  // Devolve { opcoesSub, valorOk, saldo (para o aviso), mudouPara (saldo novo), diferente: [a, b] }.
  async function completarUma ({ linha, id, numero, valor, info, limiteSub = 60000 }) {
    const varios = variosSubs(info)
    const opcoesSub = varios ? info.subs.map(sub => ({ valor: sub.id, texto: sub.texto })) : await escolherSubelemento(linha, limiteSub)
    const valorOk = valor == null ? false : digitado(nomeDe(linha, 'valorref')) ? true : await escreverValorDaLinha(linha, valorDe(valor))
    const resultado = { opcoesSub, valorOk, saldo: info ? info.saldo : null }
    if (varios || !opcoesSub || opcoesSub.length !== 1) return resultado
    const doSite = await respostaDoSite(id, opcoesSub[0].valor)
    conferirParado()
    if (doSite == null) return resultado // sem resposta do site, basta o saldo conferido
    if (resultado.saldo == null) return { ...resultado, saldo: doSite }
    if (doSite === resultado.saldo) return resultado
    const deNovo = await saldoDireto(id, numero, opcoesSub[0].valor)
    console.log(`Extensão IFTO: saldo do empenho ${numero} diferente no site: conferido ${valorDe(resultado.saldo)}, site ${valorDe(doSite)}; li de novo: ${deNovo == null ? 'não li' : valorDe(deNovo)}`)
    if (deNovo === doSite) return { ...resultado, saldo: doSite, mudouPara: doSite }
    return { ...resultado, saldo: null, diferente: [deNovo == null ? resultado.saldo : deNovo, doSite] }
  }
  // D10 e D11: uma linha por subelemento, cada uma com o saldo dele. Devolve { usadas, opcoesSub, valorOk, subMudou, semLinha }.
  async function completarSubelementos ({ linha, id, numero, partes }) {
    let valorOk = true
    for (const [posicao, parte] of partes.entries()) {
      const onde = linha + posicao
      conferirParado()
      if (posicao) {
        if (!(await garantirLinha(GRUPO, 'empenho', onde))) return { usadas: posicao, semLinha: partes.slice(posicao).reduce((soma, outra) => soma + outra.valor, 0), valorOk }
        if (!(await escolherPorNumero(onde, numero)).achou) return { usadas: posicao, semLinha: partes.slice(posicao).reduce((soma, outra) => soma + outra.valor, 0), valorOk }
      }
      const escolhido = await escolherNaBusca(nomeDe(onde, 'subelemento'), texto => texto === parte.texto)
      valorOk = (await escreverValorDaLinha(onde, valorDe(parte.valor))) && valorOk
      if (!escolhido.achou) return { usadas: posicao + 1, semSub: codigoDoSub(parte), valorOk }
      const doSite = await respostaDoSite(id, parte.id)
      conferirParado()
      if (parte.saldo != null && doSite != null && doSite !== parte.saldo) {
        console.log(`Extensão IFTO: saldo do subelemento ${parte.texto} do empenho ${numero}: conferido ${valorDe(parte.saldo)}, site ${valorDe(doSite)}: paro aqui`)
        return { usadas: posicao + 1, subMudou: codigoDoSub(parte), valorOk }
      }
    }
    return { usadas: partes.length, valorOk }
  }
  // As linhas por subelemento deste valor, ou null (a pessoa escolhe). Nunca com outra linha já na tela ou valor digitado.
  // v0.60.15: sem os saldos, pelos valores da nota de empenho (PDF).
  function partesPorSubelemento (linha, numero, info, valor, semNovasLinhas) {
    if (!info || !info.subs || semNovasLinhas || digitado(nomeDe(linha, 'valorref'))) return null
    return info.saldo != null ? saldos().linhasPorSubelemento(info.subs, valor) : saldos().linhasPeloPdf(info.subs, doPdf[numero], valor)
  }

  // Linhas do quadro sobre o empenho de uma linha (empenho, saldo, subelemento e valor).
  function itensDaLinha ({ linha, numero, anoAtual, saldo, alvo, semSaldo, trocado, opcoesSub, subOk, valorOk, temValor }) {
    const atual = numero.slice(0, 4) === anoAtual
    const qual = linha ? ` (linha ${linha + 1})` : ''
    const itens = [novoItem(`Empenho ${numero}${atual ? '' : ' (restos a pagar)'}${qual}`, nomeDe(linha, 'empenho'), true, atual ? '' : `não é do ano atual (${anoAtual}): confira se é o empenho certo`, atual ? 'verde' : 'amarelo')]
    // v0.41.2 (usuário, 03/12/2026): o saldo do site nem sempre é confiável; com saldo abaixo da nota, só avisa.
    if (trocado) itens.push(novoItem('Saldo do empenho', nomeDe(linha, 'empenho'), true, `O ${semSaldo} está sem saldo: usei o ${numero} (saldo R$ ${valorDe(saldo)}). Confira.`, 'amarelo'))
    else if (semSaldo) itens.push(novoItem('Saldo do empenho', nomeDe(linha, 'empenho'), true, `O ${semSaldo} está sem saldo: escolha o empenho certo`, 'amarelo'))
    else if (saldo != null && alvo != null && saldo < alvo) itens.push(novoItem('Saldo do empenho', nomeDe(linha, 'empenho'), true, `saldo do empenho no sistema (R$ ${valorDe(saldo)}) menor que o valor da nota (R$ ${valorDe(alvo)}): confira o saldo real`, 'amarelo'))
    const umSub = subOk || (Boolean(opcoesSub) && opcoesSub.length === 1)
    itens.push(novoItem(`Subelemento${qual}`, nomeDe(linha, 'subelemento'), umSub, opcoesSub && opcoesSub.length > 1 ? 'há mais de um subelemento: escolha o certo' : 'o site não mostrou o subelemento'))
    itens.push(novoItem(`Empenho (valor)${qual}`, nomeDe(linha, 'valorref'), Boolean(valorOk), temValor ? 'o site não aceitou o valor' : 'não tenho o valor da nota: preencha à mão'))
    return itens
  }
  const avisoDeEscolha = (aviso, semEmpenho) => novoItem('Escolha do empenho', nomeDe(0, 'empenho'), !(semEmpenho && aviso.nivel === 'vermelho'), aviso.texto, aviso.nivel)

  // ---------- escolha ----------
  // Lê os saldos e aplica a regra. Devolve a decisão de saldoEmpenho.escolherEmpenhos, mais infos (id → saldo conferido e
  // subelementos) e os candidatos.
  async function escolherPelosSaldos (plano) {
    const citado = plano.citado || { numero: plano.empenho || '', tambem: [], deFora: false }
    const excecao = plano.excecao || false
    const valor = regras.centavos(plano.valor)
    const infos = new Map()
    let lista = null
    try { lista = await empenhosDoCampus(regras.anosDoEmpenho()) } catch (erro) {
      if (foiParado()) throw erro
      console.log('Extensão IFTO: empenho: não li a lista de empenhos do contrato:', erro.message)
    }
    const candidatos = lista && lista.map(item => ({ id: String(item.id), numero: numeroDe(item.descricao) }))
    // Citado que a lista não tem (outra unidade, ano mais antigo): o jeito de antes, com o aviso vermelho dele.
    if (candidatos && citado.numero && !candidatos.some(item => item.numero === citado.numero)) return { hoje: true, avisos: [], linhas: [{ numero: citado.numero }], infos }
    // Também usada para escolher de novo quando o site mostra outro saldo: os já conferidos vêm de "infos".
    const escolher = async () => {
      let conferidos = candidatos
      if (candidatos) {
        conferidos = await saldos().conferirCandidatos({
          empenhos: candidatos,
          valor,
          citado: citado.numero,
          soCitado: Boolean(excecao),
          confirmar: async item => { if (!infos.has(item.id)) infos.set(item.id, await confirmarSaldo(item)); return infos.get(item.id).saldo }
        })
      }
      const decisao = saldos().escolherEmpenhos({ empenhos: conferidos, valor, citado, excecao })
      console.log('Extensão IFTO: empenho:', decisao.motivo, '·', decisao.linhas.map(linha => `${linha.numero} ${linha.valor == null ? '(sem valor)' : valorDe(linha.valor)}`).join(' · ') || 'nenhum', '· citado:', citado.numero || 'nenhum', excecao ? `· exceção: ${excecao}` : '')
      return { ...decisao, infos, citado, excecao, valor, escolher }
    }
    return escolher()
  }

  // ---------- jeito de antes (lista não lida, citado fora da lista, contrato do tipo Empenho) ----------
  // v0.55.7 (usuário, 17/12/2026): só com saldo 0,00, procura nos outros empenhos do campus do mesmo ano (e do atual);
  // um só que cubra a nota = troca; nenhum ou vários = fica o dos documentos e a pessoa escolhe.
  async function esperarSaldoDoSite () {
    const empenho = campo(nomeDe(0, 'empenho'))
    const achado = await ate(() => { const lido = regras.saldoDoEmpenho(empenho.selectedOptions[0] && empenho.selectedOptions[0].textContent); return lido == null ? null : { lido } }, 15000)
    return achado ? achado.lido : null
  }
  async function lerSaldoPeloSite () {
    const opcoesSub = await escolherSubelemento(0, 60000)
    return { opcoesSub, saldo: opcoesSub && opcoesSub.length === 1 ? await esperarSaldoDoSite() : null }
  }
  async function conferirSaldoDoEmpenho (texto, alvo, id) {
    const semSaldo = numeroDe(texto)
    const info = await confirmarSaldo({ id, numero: semSaldo })
    // v0.60.15: com vários subelementos o site só mostra o saldo depois da escolha da pessoa: esperar não adianta (era 1 minuto).
    const saldo = info.saldo == null && !variosSubs(info) ? (await lerSaldoPeloSite()).saldo : info.saldo
    if (saldo !== 0) return { texto, id, saldo, info }
    const anos = [...new Set([semSaldo.slice(0, 4), regras.anosDoEmpenho()[0]])]
    let outros = null
    try { outros = (await empenhosDoCampus(anos)).filter(item => numeroDe(item.descricao) !== semSaldo) } catch (erro) {
      if (foiParado()) throw erro
      console.log(`Extensão IFTO: empenho sem saldo ${semSaldo}: não li a lista (${erro.message}); procuro escolhendo um por um`)
    }
    if (!outros) return trocarEscolhendoUmPorUm(texto, alvo, semSaldo, anos)
    const lidos = await comLimite(outros, async item => { const info = await lerSaldos({ id: item.id, numero: numeroDe(item.descricao) }); return { item, info, saldo: info.saldo } })
    conferirParado()
    const servem = lidos.filter(lido => regras.cobreANota(lido.saldo, alvo))
    console.log('Extensão IFTO: empenho sem saldo:', semSaldo, '· outros com saldo que cobre a nota:', servem.map(lido => numeroDe(lido.item.descricao)).join(', ') || 'nenhum')
    if (servem.length !== 1) return { texto, id, saldo, info, semSaldo, trocado: false }
    const escolhido = await escolherPorNumero(0, numeroDe(servem[0].item.descricao))
    if (!escolhido.achou) return { texto, id, saldo, info, semSaldo, trocado: false }
    return { texto: escolhido.texto, id: escolhido.valor, saldo: servem[0].saldo, info: servem[0].info, semSaldo, trocado: true }
  }
  // O laço de antes (v0.55.7), só quando a lista de empenhos do site não pôde ser lida.
  async function trocarEscolhendoUmPorUm (texto, alvo, semSaldo, anos) {
    const servem = []
    for (const ano of anos) {
      const lista = await escolherNaBusca(nomeDe(0, 'empenho'), () => false, ano + 'NE')
      for (const numero of regras.empenhosDoAno(lista.textos, ano).map(numeroDe).filter(numero => numero !== semSaldo)) {
        if (!(await escolherPorNumero(0, numero)).achou) continue
        const { saldo } = await lerSaldoPeloSite()
        if (regras.cobreANota(saldo, alvo)) servem.push(numero)
      }
    }
    const fica = servem.length === 1 ? servem[0] : semSaldo
    const volta = await escolherPorNumero(0, fica)
    const lido = await lerSaldoPeloSite()
    console.log('Extensão IFTO: empenho sem saldo:', semSaldo, '· outros com saldo que cobre a nota:', servem.join(', ') || 'nenhum', '· ficou:', fica)
    return { texto: volta.achou ? volta.texto : texto, id: (campo(nomeDe(0, 'empenho')) || {}).value, saldo: lido.saldo, semSaldo, trocado: fica !== semSaldo }
  }

  const naoHaEmpenho = anos => `não há empenho de ${anos.join(', ').replace(/, (?=[^,]*$)/, ' nem ')} do campus (UG ${regras.UG_CAMPUS}) neste contrato: escolha o empenho certo`

  async function jeitoDeAntes (plano, anotar, pedido) {
    // v0.41.2 (usuário, 03/12/2026): só da UG do campus; sem o empenho, procura no ano atual e depois nos dois anteriores.
    const anos = regras.anosDoEmpenho()
    const doCampus = 'do campus (UG ' + regras.UG_CAMPUS + ')'
    const nome = nomeDe(0, 'empenho')
    let busca = { achou: false, textos: [] }
    let motivo = naoHaEmpenho(anos)
    if (pedido) {
      // v0.41.2 (usuário, 03/12/2026): JAMAIS escolher sozinha empenho de outra UG, nem o escrito na nota.
      busca = await escolherPorNumero(0, pedido)
      motivo = busca.textos.some(texto => regras.empenhoCombina(texto, pedido)) ? `o empenho ${pedido} da nota não é ${doCampus}: escolha o empenho certo` : `o empenho ${pedido} não está na lista do site`
    } else {
      for (const ano of anos) {
        busca = await escolherNaBusca(nome, (texto, quantos, textos) => { const servem = regras.empenhosDoAno(textos, ano); return servem.length === 1 && servem[0] === texto }, ano + 'NE')
        if (busca.achou) break
        if (regras.empenhosDoAno(busca.textos, ano).length > 1) { motivo = `há mais de um empenho de ${ano} ${doCampus}: escolha o da nota`; break }
      }
    }
    if (!busca.achou) { anotar('Empenho', nome, false, motivo); return {} }
    const alvo = regras.centavos(plano.valor)
    const conferido = plano.excecao ? { texto: busca.texto, id: busca.valor } : await conferirSaldoDoEmpenho(busca.texto, alvo, busca.valor)
    const numero = numeroDe(conferido.texto)
    // O subelemento segue a mesma regra (D10), com o saldo conferido deste empenho.
    const info = conferido.info || await confirmarSaldo({ id: conferido.id, numero })
    const feito = await preencherUm({ linha: 0, id: conferido.id, numero, valor: alvo, info, semNovasLinhas: linhasDeEmpenho(document).length > 1 })
    const saldo = feito.saldo != null ? feito.saldo : conferido.saldo
    for (const item of feito.itens({ numero, anoAtual: anos[0], saldo, alvo, semSaldo: conferido.semSaldo, trocado: conferido.trocado })) anotar(item.campo, item.nome, item.ok, item.motivo, item.nivel)
    for (const item of feito.avisos) anotar(item.campo, item.nome, item.ok, item.motivo, item.nivel)
    if (semSiafi(info) && !feito.avisos.length) anotar('Saldo do empenho', nome, true, 'o SIAFI não respondeu: não li o saldo', 'amarelo')
    return saldo != null ? { [numero]: saldo } : {}
  }

  // Um empenho a partir da linha "linha": uma linha, ou uma por subelemento. Devolve o que o quadro precisa:
  // { usadas, saldo, mudouPara, diferente, parar, avisos: [itens do quadro], itens(base) → itens das linhas }.
  async function preencherUm ({ linha, id, numero, valor, info, semNovasLinhas }) {
    const partes = partesPorSubelemento(linha, numero, info, valor, semNovasLinhas)
    const avisos = []
    const aviso = (nivel, texto, ok = true) => avisos.push(novoItem('Subelemento', nomeDe(linha, 'subelemento'), ok, texto, nivel))
    if (!partes) {
      const uma = await completarUma({ linha, id, numero, valor, info })
      return { usadas: 1, saldo: uma.saldo, mudouPara: uma.mudouPara, diferente: uma.diferente, avisos, itens: base => itensDaLinha({ linha, ...base, saldo: base.saldo, opcoesSub: uma.opcoesSub, valorOk: uma.valorOk, temValor: valor != null }) }
    }
    const feito = await completarSubelementos({ linha, id, numero, partes })
    const peloPdf = info.saldo == null
    console.log(`Extensão IFTO: ${numero} dividido em ${partes.length} subelementos ${peloPdf ? 'pela nota de empenho (PDF)' : 'pelos saldos'}`)
    aviso('amarelo', peloPdf ? `${semSiafi(info) ? 'O SIAFI não respondeu' : 'Não li os saldos'}: dividi o ${numero} pela nota de empenho. Confira.` : `${numero} dividido em ${partes.length} subelementos: confira.`)
    if (feito.subMudou) aviso('vermelho', `O saldo do subelemento ${feito.subMudou} mudou: confira os valores.`)
    if (feito.semSub) aviso('vermelho', `O site não mostrou o subelemento ${feito.semSub}: escolha à mão e confira os valores.`)
    if (feito.semLinha) aviso('vermelho', `O site não criou a linha do empenho: faltam R$ ${valorDe(feito.semLinha)}.`, false)
    const parar = Boolean(feito.subMudou || feito.semSub || feito.semLinha)
    return { usadas: feito.usadas, saldo: info.saldo, parar, avisos, itens: base => Array.from({ length: feito.usadas }, (_, posicao) => itensDaLinha({ linha: linha + posicao, ...base, saldo: null, subOk: true, valorOk: feito.valorOk, temValor: true })).flat() }
  }

  // ---------- preencher ----------
  // O empenho do cadastro. Devolve o saldo usado de cada empenho, para a janela avisar se mudar.
  async function preencherEmpenho (plano, anotar) {
    escutarSite()
    respostasDoSite.clear()
    escritos.clear()
    doPdf = plano.subelementosDosPdfs || {}
    if (plano.tipoEmpenho) return jeitoDeAntes({ ...plano, excecao: false }, anotar, plano.empenho)
    const decisao = await escolherPelosSaldos(plano)
    const mostrarAvisos = (lista, semEmpenho) => { for (const aviso of lista) { const item = avisoDeEscolha(aviso, semEmpenho); anotar(item.campo, item.nome, item.ok, item.motivo, item.nivel) } }
    if (decisao.hoje) {
      mostrarAvisos(decisao.avisos, false)
      return jeitoDeAntes(plano, anotar, decisao.linhas.length ? decisao.linhas[0].numero : plano.empenho)
    }
    if (!decisao.linhas.length) {
      if (decisao.avisos.length) mostrarAvisos(decisao.avisos, true)
      else anotar('Empenho', nomeDe(0, 'empenho'), false, naoHaEmpenho(regras.anosDoEmpenho()))
      return {}
    }
    return preencherLinhas(plano, decisao, anotar)
  }

  // Uma linha por empenho (ou por subelemento), do mais antigo em diante, cada uma conferida antes da próxima.
  async function preencherLinhas (plano, primeira, anotar) {
    const anoAtual = regras.anosDoEmpenho()[0]
    const jaTinha = linhasDeEmpenho(document).length > 1
    let decisao = primeira
    let linhas = jaTinha ? [{ ...decisao.linhas[0], valor: decisao.valor }] : decisao.linhas
    const { infos, valor: total } = decisao
    const usados = {}
    const feitas = [] // { numero, valor } de cada empenho que entrou
    let falta = total
    let refeito = false
    let linha = 0
    let ultimoSaldo = null
    for (let posicao = 0; posicao < linhas.length; posicao++) {
      conferirParado()
      const { numero } = linhas[posicao]
      if (linha && !(await garantirLinha(GRUPO, 'empenho', linha))) { anotar('Empenho', nomeDe(0, 'empenho'), false, `o site não criou a linha ${linha + 1} do empenho: faltam R$ ${valorDe(falta)}`); break }
      const busca = await escolherPorNumero(linha, numero)
      if (!busca.achou) { anotar('Empenho', nomeDe(linha, 'empenho'), false, linha ? `o site não mostrou o ${numero}: faltam R$ ${valorDe(falta)}` : `o empenho ${numero} não está na lista do site`); break }
      const id = String(busca.valor)
      const info = infos.get(id) || null
      const ultima = posicao === linhas.length - 1
      // Sem saldo conferido, esta linha é a última e leva o que falta.
      const semSaldoLido = !info || info.saldo == null
      const parte = total == null ? null : ultima || semSaldoLido ? falta : Math.min(info.saldo, falta)
      let feito = await preencherUm({ linha, id, numero, valor: parte, info, semNovasLinhas: jaTinha })
      // O site mostrou outro saldo: na primeira linha, escolhe de novo (uma vez); nas outras, muda só o valor dela.
      if (feito.mudouPara != null && total != null && posicao === 0 && linha === 0 && !refeito) {
        refeito = true
        infos.set(id, { ...info, saldo: feito.mudouPara })
        decisao = await decisao.escolher()
        linhas = jaTinha ? [{ ...decisao.linhas[0], valor: total }] : decisao.linhas
        if (linhas.length) { posicao = -1; continue }
      }
      if (feito.mudouPara != null && total != null && !ultima && Math.min(feito.mudouPara, falta) !== parte) {
        const nome = nomeDe(linha, 'valorref')
        const novo = Math.min(feito.mudouPara, falta)
        if (!digitado(nome)) await escreverValorDaLinha(linha, valorDe(novo))
      }
      const entrou = total == null ? null : feito.mudouPara != null && !ultima ? Math.min(feito.mudouPara, falta) : parte
      const saldo = feito.saldo != null ? feito.saldo : semSaldoLido ? null : info.saldo
      // "Sem saldo" do citado já foi dito pela regra; com nota dividida, o "menor que" não serve.
      const semCobrir = linhas.length === 1 && !(saldo === 0 && numero === decisao.citado.numero) ? saldo : null
      for (const item of feito.itens({ numero, anoAtual, saldo: semCobrir, alvo: total })) anotar(item.campo, item.nome, item.ok, item.motivo, item.nivel)
      for (const item of feito.avisos) anotar(item.campo, item.nome, item.ok, item.motivo, item.nivel)
      if (feito.diferente) anotar('Saldo do empenho', nomeDe(linha, 'empenho'), true, `O saldo do ${numero} veio diferente (R$ ${valorDe(feito.diferente[0])} e R$ ${valorDe(feito.diferente[1])}): confira.`, 'amarelo')
      if (saldo != null) usados[numero] = saldo
      feitas.push({ numero, valor: entrou })
      ultimoSaldo = saldo
      if (falta != null) falta -= entrou
      linha += feito.usadas
      if (feito.parar || (falta != null && !falta) || total == null) break
      if (feito.diferente && !ultima) {
        const nome = nomeDe(linha - 1, 'valorref')
        const resto = entrou + falta
        if (!digitado(nome)) await escreverValorDaLinha(linha - 1, valorDe(resto))
        feitas[feitas.length - 1].valor = resto
        break
      }
    }
    const excesso = feitas.length > 1 && ultimoSaldo != null ? feitas[feitas.length - 1].valor - ultimoSaldo : 0
    const avisos = [...decisao.avisos.filter(aviso => !aviso.divisao), ...saldos().avisosDaDivisao(feitas, excesso)]
    for (const aviso of avisos) { const item = avisoDeEscolha(aviso, false); anotar(item.campo, item.nome, item.ok, item.motivo, item.nivel) }
    return usados
  }

  // ---------- janela: lista, troca por clique e saldo do subelemento ----------
  // v0.57.0 (etapa 2): empenhos do campus do contrato com o saldo da consulta direta, na ordem da janela. Os que estão nas
  // linhas entram sempre, mesmo de ano mais antigo. Cada pedido recomeça sem "parado".
  async function listarEmpenhos () {
    reiniciar()
    let lista
    try { lista = await empenhosDoCampus(regras.anosDoEmpenho()) } catch (erro) {
      if (foiParado()) throw erro
      console.log('Extensão IFTO: lista de empenhos do contrato não lida:', erro.message)
      return { ok: false, erro: 'a lista de empenhos não foi lida' }
    }
    for (const linha of linhasDeEmpenho(document)) {
      const emUso = campo(nomeDe(linha, 'empenho'))
      if (emUso && emUso.value && !lista.some(item => String(item.id) === String(emUso.value))) lista.push({ id: emUso.value, descricao: (emUso.selectedOptions[0] || {}).textContent || '' })
    }
    const lidos = await comLimite(lista, async item => { const numero = numeroDe(item.descricao); return { id: String(item.id), numero, saldo: (await lerSaldos({ id: item.id, numero })).saldo } })
    conferirParado()
    console.log('Extensão IFTO: empenhos do campus no contrato:', lidos.map(lido => `${lido.numero} ${raiz.ExtensaoIFTO.ajudas.saldoEmTexto(lido.saldo)}`).join(' · ') || 'nenhum')
    return { ok: true, empenhos: saldos().ordenarEmpenhos(lidos) }
  }
  // v0.57.0 (etapa 3): troca o empenho da linha pelo que a pessoa clicou na lista da janela. Não grava nada: ela ainda
  // clica no botão de salvar do site. Devolve as linhas novas do quadro. D13: a mesma regra do subelemento.
  async function trocarEmpenho (numero, valor) {
    reiniciar()
    escutarSite()
    respostasDoSite.clear()
    const busca = await escolherPorNumero(0, numero)
    if (!busca.achou) { console.log(`Extensão IFTO: troca de empenho: o site não mostrou o ${numero}`); return { ok: false, erro: 'o site não mostrou esse empenho' } }
    const curto = numeroDe(busca.texto)
    const id = String(busca.valor)
    // O valor que a extensão escreveu (mesmo parte de uma divisão) vira a nota inteira; o digitado fica.
    const nome = nomeDe(0, 'valorref')
    const digitouAntes = digitado(nome)
    const alvo = regras.centavos(digitouAntes ? campo(nome).value : valor)
    const info = await confirmarSaldo({ id, numero: curto })
    const feito = await preencherUm({ linha: 0, id, numero: curto, valor: alvo, info, semNovasLinhas: digitouAntes || linhasDeEmpenho(document).length > 1 })
    conferirParado()
    const saldo = feito.saldo
    console.log(`Extensão IFTO: troca de empenho: ${curto} (id ${id}), saldo ${saldo == null ? 'não lido' : valorDe(saldo)}, linhas ${feito.usadas}`)
    const itens = [...feito.itens({ numero: curto, anoAtual: regras.anosDoEmpenho()[0], saldo, alvo }), ...feito.avisos]
    return { ok: true, itens, saldo }
  }
  // D10: o saldo do subelemento que a pessoa escolheu numa linha.
  async function saldoDoSubelemento (id, subelemento) {
    const saldo = await saldoDireto(id, 'da linha', subelemento)
    return saldo == null ? { ok: false, erro: 'não li o saldo do subelemento' } : { ok: true, saldo }
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { icEmpenhoPagina: { preencherEmpenho, listarEmpenhos, trocarEmpenho, saldoDoSubelemento } })
})(globalThis)
