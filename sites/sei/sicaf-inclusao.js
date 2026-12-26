// v0.44.0 (spec dividir-sicaf-sei, etapa 3): parte de sites/sei/sicaf.js, só movida (mesmo comportamento).
// Janela do resultado da busca (SICAF, Simples, TCU, Instrumento de Cobrança), matriz de uma filial sem SICAF e
// inclusão dos documentos no SEI. sicaf.js chama criar() com os nomes que esta parte usa; partes.ic é lida só na
// hora da chamada; quem está fora lê a janela aberta por janelaDoResultado().
globalThis.ExtensaoIFTO.sicafInclusao = {
  criar ({ regras, seiPedidos, janela, unidade, criar, comIc, opcoes, partes, TITULOS, pedirAoFundo, buscarNoSicaf, linkDoPdf, buscarTcu, arvoreDoTrecho, jaNoProcesso, analisar }) {
    const log = globalThis.ExtensaoIFTO.registro.criar('inclusão no SEI (SICAF)') // v0.49.0 (spec mensagens-console, etapa 5)
    // ---------- Matriz de uma filial sem SICAF (v0.40.0, spec documentos-do-cnpj, D15) ----------
    // Em toda busca do SICAF (janela do CNPJ e janela das notas): a filial que o SICAF não achou ganha o botão
    // "Buscar a matriz"; o SICAF da matriz volta para a mesma janela, no lugar do que faltou.
    let janelaDoResultado = null
    function botaoDaMatriz (fornecedor, fornecedores, pedido) {
      const matriz = fornecedor.pediuSicaf && fornecedor.erro && !fornecedor.bytes && !fornecedor.matrizBuscada ? regras.matrizDaFilial(fornecedor.cnpj) : null
      if (!matriz) return null
      const botao = criar('button', { type: 'button', className: 'acao', textContent: 'Buscar a matriz ' + regras.formatarCnpj(matriz) })
      botao.addEventListener('click', () => {
        if (janelaDoResultado) janelaDoResultado.fechar()
        const aberta = janela.abrir({ titulo: 'Buscar a matriz', conteudo: [criar('p', { textContent: 'Conferindo a matriz da empresa…' })], botoes: [] })
        const grupo = { cnpj: matriz, nome: fornecedor.nomeNoSicaf || fornecedor.nome || '', notas: [], precisaSicaf: true, precisaSimples: false }
        const voltar = () => mostrarResultadoDoSicaf(fornecedores, { ...(pedido || {}), jaBuscado: true })
        buscarNoSicaf([grupo], null, aberta, 'sicaf', voltar, null, { matrizDe: { fornecedor, fornecedores, pedido } })
      })
      return criar('p', { className: 'apoio' }, ['A filial pode não ter SICAF próprio. ', botao])
    }

    // v0.66.2: TCU que falhou ou foi pulado: consulta de novo só essas empresas e volta para a mesma janela.
    function botaoDoTcu (fornecedores, pedido) {
      const conferir = () => { if (janelaDoResultado) janelaDoResultado.fechar(); mostrarResultadoDoSicaf(fornecedores, { ...(pedido || {}), jaBuscado: true, repetirTcu: true }) }
      return criar('p', {}, [criar('button', { type: 'button', className: 'acao', textContent: 'Consultar o TCU novamente', onclick: conferir })])
    }

    // v0.60.0 (spec certidoes-sicaf): certidões vencidas do PDF recém-baixado. Fica fora de fornecedor.avisos para
    // não pedir o segundo clique nem desmarcar nada.
    function conferirCertidoes (fornecedor) {
      if (!opcoes().avisarCertidaoVencida || !fornecedor.certidoes) return null
      const { sicafCertidoes, documentoExterno } = globalThis.ExtensaoIFTO
      const conferidas = sicafCertidoes.certidoesVencidas(fornecedor.certidoes.certidoes, documentoExterno.dataDeHoje())
      log('certidões lidas:', fornecedor.certidoes.certidoes.length, '· vencidas:', conferidas.vencidas.map(certidao => certidao.nome).join(', ') || 'nenhuma', '· sem data:', conferidas.semData.join(', ') || 'nenhuma')
      return conferidas
    }
    function linhasDasCertidoes (conferidas) {
      if (!conferidas) return []
      const { sicafCertidoes } = globalThis.ExtensaoIFTO
      const { vermelho, amarelo } = sicafCertidoes.avisosDeCertidoes(conferidas)
      return [
        vermelho ? criar('p', { className: 'aviso vermelho', textContent: vermelho }) : null,
        vermelho ? criar('p', { className: 'apoio', textContent: sicafCertidoes.O_QUE_FAZER }) : null,
        amarelo ? criar('p', { className: 'aviso amarelo', textContent: amarelo }) : null
      ]
    }

    // ---------- Confirmação e inclusão no SEI (v0.14.0) ----------
    // Na CGOC: por fornecedor Sicaf (com o PDF) e Consulta, por nota um Anexo; nas outras unidades, só o
    // Sicaf (etapa 6). Nada é escrito no SEI antes do clique em "Incluir no processo".
    async function mostrarResultadoDoSicaf (fornecedores, pedido) {
      const quais = (pedido && pedido.quais) || (regras.ehCgoc(unidade) ? 'tudo' : 'sicaf')
      log('resultado da busca:', fornecedores.length, 'fornecedor(es); parte:', quais)
      const lida = await arvoreDoTrecho()
      // CNPJ escolhido: as notas pendentes desse fornecedor ganham o Anexo. v0.40.0 (spec documentos-do-cnpj): só
      // com "Instrumento de Cobrança" marcado; as notas são lidas antes da busca do Instrumento no site.
      const querAnexo = pedido && pedido.oQue ? pedido.oQue.anexo : quais === 'tudo'
      // v0.40.0 (etapa 3): de volta da busca da matriz, nada é buscado de novo (notas, Instrumento, TCU).
      const jaBuscado = Boolean(pedido && pedido.jaBuscado)
      const tcuJunto = (pedido && pedido.tcuJunto) || null
      if (querAnexo && !jaBuscado && lida && !(pedido && pedido.resultado) && !(pedido && pedido.oQue && pedido.oQue.notasEscolhidas)) {
        try {
          const analise = await analisar()
          for (const fornecedor of fornecedores) {
            if (!fornecedor.notas.length && analise) fornecedor.notas = analise.situacao.notas.filter(nota => nota.cnpj === fornecedor.cnpj && !nota.anexoFeito)
          }
        } catch (erro) {
          log.erro('não consegui ler as notas do processo:', erro.message)
        }
      }
      if (!jaBuscado && pedido && pedido.oQue && pedido.oQue.anexo && comIc() && lida && await partes.ic.buscarIcs(fornecedores, lida.numero) === 'cancelado') {
        if (tcuJunto) tcuJunto.parar()
        return
      }
      // v0.18.2: última conferência, com a árvore de agora: Sicaf ou Consulta que já está no processo com o
      // CNPJ deste fornecedor não é incluído de novo.
      const existentes = lida ? await jaNoProcesso(lida) : null
      for (const fornecedor of fornecedores) {
        fornecedor.jaTemSicaf = Boolean(existentes && existentes.cnpjsComSicaf.has(fornecedor.cnpj))
        fornecedor.jaTemConsulta = Boolean(existentes && existentes.raizesComConsulta.has(regras.raizDoCnpj(fornecedor.cnpj)))
        // v0.37.0: Sicaf/Consulta cujo PDF não abriu, com o nome deste fornecedor na árvore, também conta.
        if (existentes && existentes.naoLidos.length) {
          const nomes = regras.nomesDoFornecedor(fornecedor)
          const doNome = docs => docs.filter(doc => nomes.some(nome => regras.nomesParecidos(nome, regras.nomeDoDocumento(doc.rotulo))))
          const sicafs = doNome(existentes.naoLidos.filter(doc => existentes.inicial.sicafs.includes(doc)))
          const consultas = doNome(existentes.naoLidos.filter(doc => existentes.inicial.consultas.includes(doc)))
          if (sicafs.length) fornecedor.jaTemSicaf = true
          if (consultas.length) fornecedor.jaTemConsulta = true
          for (const doc of [...sicafs, ...consultas]) existentes.peloNome.add(doc.id)
        }
        // v0.40.0 (D44): caixa que começou desmarcada (o documento já estava no processo) e a pessoa marcou: busca e
        // inclui de novo (ex.: processo parado muito tempo, certidões do SICAF vencidas).
        if (pedido && pedido.oQue && pedido.oQue.forcarSicaf) fornecedor.jaTemSicaf = false
        if (pedido && pedido.oQue && pedido.oQue.forcarSimples) fornecedor.jaTemConsulta = false
        fornecedor.temPdf = Boolean(fornecedor.bytes) && !fornecedor.jaTemSicaf
        fornecedor.temSimples = Boolean(fornecedor.simplesBytes) && !fornecedor.jaTemConsulta
        // v0.18.6 (spec sicaf-em-branco): Sicaf/Consulta sem PDF já no processo, deste fornecedor.
        // v0.53.0 (spec documentos-vazios-ic, R2): "Criar documento novo" marcado = o vazio fica como está.
        const novos = (pedido && pedido.oQue && pedido.oQue.novos) || {}
        fornecedor.sicafSemPdf = existentes && !novos.sicaf ? regras.doFornecedor(existentes.nomeados, 'sicaf', fornecedor, existentes.cnpjsDosVizinhos) : null
        fornecedor.consultaSemPdf = existentes && !novos.simples ? regras.doFornecedor(existentes.nomeados, 'consulta', fornecedor, existentes.cnpjsDosVizinhos) : null
        fornecedor.outraUnidade = [fornecedor.sicafSemPdf, fornecedor.consultaSemPdf].some(achado => achado && achado.outraUnidade)
        // v0.38.0: Consulta Consolidada TCU deste fornecedor já no trecho do processo (pelo nome na árvore).
        const tcuDoProcesso = lida ? regras.tcuNoTrecho(lida.documentos, regras.nomesDoFornecedor(fornecedor)) : null
        fornecedor.jaTemTcu = Boolean(tcuDoProcesso)
        if (tcuDoProcesso) log('TCU já no processo:', tcuDoProcesso.rotulo)
      }
      // v0.40.0 (etapa 2b do Instrumento de Cobrança, D43): Consulta Consolidada do TCU buscada no site (v0.55.3: numa aba do TCU).
      // v0.55.3: a consulta do TCU que não sai agora diz o motivo no console (marcada, já buscada, já no processo, outra unidade).
      const repetirTcu = Boolean(pedido && pedido.repetirTcu)
      if (repetirTcu) pedido = { ...pedido, repetirTcu: false } // a busca da matriz reaproveita o pedido
      const paraTcu = repetirTcu ? fornecedores.filter(fornecedor => fornecedor.tcuErro) : pedido && pedido.oQue && pedido.oQue.tcu && !jaBuscado ? fornecedores.filter(fornecedor => !fornecedor.outraUnidade && (!fornecedor.jaTemTcu || pedido.oQue.forcarTcu)) : []
      log('TCU:', pedido && pedido.oQue && pedido.oQue.tcu ? 'marcado' : 'não marcado', '· já buscado:', jaBuscado, '· a consultar:', paraTcu.length, '· já no processo:', fornecedores.filter(fornecedor => fornecedor.jaTemTcu).length, '· outra unidade:', fornecedores.filter(fornecedor => fornecedor.outraUnidade).length)
      // v0.66.5 (R13, R14): aproveita a consulta que correu junto com o SICAF; "novamente" sempre pede outra.
      if (await buscarTcu(paraTcu, repetirTcu ? null : tcuJunto) === 'cancelado') return
      const naoLidos = existentes ? existentes.naoLidos : []
      // v0.16.0: Sicaf, Consulta e Anexo em branco depois da última Folha são preenchidos em vez de criar outros.
      // v0.38.0: janela das notas: o que a pessoa marcou nas caixas.
      const oQue = (pedido && pedido.oQue) ? { ...pedido.oQue, ordem: true } : { sicaf: quais !== 'simples', simples: quais !== 'sicaf', anexo: quais === 'tudo' }
      const novos = oQue.novos || {}
      for (const fornecedor of fornecedores) fornecedor.notas = regras.notasSemVazio(fornecedor.notas, novos)
      const paraIncluir = regras.marcarNovos(regras.documentosParaIncluir(fornecedores, oQue), novos)
      for (const item of paraIncluir) if (item.novo) log('documento novo escolhido pela pessoa:', regras.nomeDoItem(item))
      for (const item of paraIncluir) {
        const fornecedor = fornecedores.find(outro => outro.cnpj === item.cnpj)
        item.semPdfDoProcesso = null
        if (item.novo) continue
        if (item.tipo === 'Sicaf') item.semPdfDoProcesso = fornecedor.sicafSemPdf
        // v0.55.3: a Consulta do TCU não ocupa o documento vazio do Simples.
        if (item.tipo === 'Consulta' && !item.tcu) item.semPdfDoProcesso = fornecedor.consultaSemPdf
      }
      const itens = regras.aproveitarEmBranco(paraIncluir, lida ? lida.documentos : [])
      for (const item of itens) {
        const fornecedor = fornecedores.find(outro => outro.cnpj === item.cnpj)
        if (item.semPdf) continue
        if (item.tipo === 'Sicaf') item.arquivo = { bytes: fornecedor.bytes, nome: fornecedor.nomeDoArquivo || regras.nomeDoPdfSicaf(fornecedor.cnpj) }
        if (item.tipo === 'Consulta' && !item.tcu) item.arquivo = { bytes: fornecedor.simplesBytes, nome: fornecedor.simplesArquivo }
        if (item.tcu && fornecedor.tcuBytes) item.arquivo = { bytes: fornecedor.tcuBytes, nome: fornecedor.tcuArquivo }
        // v0.40.0 (etapa 2): PDF do Instrumento de Cobrança já cadastrado no Contratos.gov.br.
        const nota = item.tipo === 'Anexo' ? (fornecedor.notas || []).find(outra => outra.id === item.notaId) : null
        if (nota && nota.ic) item.arquivo = { bytes: nota.ic.bytes, nome: nota.ic.nomeDoArquivo }
      }
      const { nomeDoItem } = regras
      const linhaDaBusca = (site, erro, salvo, bytes) => {
        if (erro) return criar('p', { className: 'aviso vermelho', textContent: `${site}: ${erro}` })
        return criar('p', {}, [`PDF do ${site} obtido agora` + (salvo ? ' (cópia na pasta Downloads). ' : '. '), linkDoPdf(bytes)])
      }
      const doEmBranco = item => {
        if (!item.emBranco) return ''
        if (item.anexoDoProcesso) return ` – no documento que já está no processo (${item.emBranco.sei})`
        return item.nomeArvore || item.arquivo ? ` – no ${item.tipo} em branco ${item.emBranco.sei}` : ` – já existe em branco (${item.emBranco.sei})`
      }
      const textoDoItem = item => nomeDoItem(item) + (item.arquivo ? ' (com o PDF)' : '') +
        (item.tcu && item.semPdf ? ' – em branco (a consulta do TCU não veio)' : item.semPdf ? ' – sem PDF (complete depois, para manter a ordem)' : '') + doEmBranco(item)
      const linhasDosItens = new Map()
      for (const fornecedor of fornecedores) fornecedor.certidoesConferidas = conferirCertidoes(fornecedor)
      const cartoes = fornecedores.map(fornecedor => {
        const doFornecedor = itens.filter(item => item.cnpj === fornecedor.cnpj)
        return criar('div', { className: 'cartao' }, [
          criar('h2', { textContent: regras.formatarCnpj(fornecedor.cnpj) + (fornecedor.nomeNoSicaf ? ' – ' + fornecedor.nomeNoSicaf : '') }),
          fornecedor.pediuSicaf ? linhaDaBusca('SICAF', fornecedor.erro, fornecedor.salvo, fornecedor.bytes) : null,
          botaoDaMatriz(fornecedor, fornecedores, pedido),
          fornecedor.pediuSimples ? linhaDaBusca('Simples Nacional', fornecedor.simplesErro, fornecedor.simplesSalvo, fornecedor.simplesBytes) : null,
          fornecedor.pediuTcu ? linhaDaBusca('TCU', fornecedor.tcuErro, false, fornecedor.tcuBytes) : null,
          ...(fornecedor.tcuAvisos || []).map(aviso => criar('p', { className: 'aviso ' + aviso.nivel }, [aviso.texto + ' ', ...(aviso.link ? [criar('a', { href: aviso.link, target: '_blank', rel: 'noopener', textContent: 'Consultar à mão' })] : [])])),
          fornecedor.jaTemSicaf ? criar('p', { className: 'aviso verde', textContent: 'O Sicaf deste fornecedor já está no processo: não será incluído de novo.' }) : null,
          fornecedor.jaTemConsulta ? criar('p', { className: 'aviso verde', textContent: 'A Consulta do Simples Nacional deste fornecedor já está no processo: não será incluída de novo.' }) : null,
          ...linhasDasCertidoes(fornecedor.certidoesConferidas),
          fornecedor.outraUnidade ? criar('p', { className: 'aviso vermelho', textContent: `O ${fornecedor.sicafSemPdf && fornecedor.sicafSemPdf.outraUnidade ? 'Sicaf' : 'Consulta do Simples Nacional'} sem PDF desta empresa foi criado por outra unidade; só ela pode anexar o PDF. Nada será incluído para esta empresa.` }) : null,
          ...fornecedor.avisos.map(aviso => criar('p', { className: 'aviso ' + aviso.nivel, textContent: aviso.texto })),
          ...partes.ic.linhasDoIc(fornecedor),
          doFornecedor.length ? criar('p', { className: 'apoio', textContent: 'Será incluído:' }) : null,
          doFornecedor.length ? criar('ul', {}, doFornecedor.map(item => { const li = criar('li', { textContent: textoDoItem(item) }); linhasDosItens.set(item, li); return li })) : null
        ])
      })
      if (fornecedores.some(fornecedor => fornecedor.tcuErro)) cartoes.push(botaoDoTcu(fornecedores, pedido))
      // Sicaf ou Consulta do processo que não abriu: não dá para saber de quem é; a pessoa confere.
      // v0.37.0: o que foi contado pelo nome ganha um aviso próprio.
      const contados = naoLidos.filter(doc => existentes.peloNome.has(doc.id))
      const semDono = naoLidos.filter(doc => !existentes.peloNome.has(doc.id))
      if (contados.length) cartoes.push(criar('p', { className: 'aviso amarelo', textContent: 'Não consegui abrir ' + contados.map(doc => doc.rotulo).join(', ') + '. Pelo nome na árvore, contei como já incluído para este fornecedor. Confira na árvore.' }))
      if (semDono.length) cartoes.push(criar('p', { className: 'aviso amarelo', textContent: 'Não consegui abrir ' + semDono.map(doc => doc.rotulo).join(', ') + ' para ver de qual fornecedor é. Confira na árvore antes de incluir.' }))
      const botoesDeFechar = [{ texto: 'Fechar', tipo: 'principal', aoClicar: j => j.cancelar() }]
      const querFolha = Boolean(pedido && pedido.oQue && pedido.oQue.folha)
      if (querFolha && lida && !itens.length) botoesDeFechar.push({ texto: 'Criar Folha de Encaminhamento', aoClicar: j => { j.cancelar(); globalThis.ExtensaoIFTO.folhaEncaminhamentoPasso.abrir() } })
      // v0.41.2 (usuário, 03/12/2026): fechar a janela (×, Esc, Fechar ou Cancelar) para o Instrumento de Cobrança que ela abriu.
      const aoCancelar = () => { partes.ic.limparFila(); pedirAoFundo({ tipo: 'icCancelar' }) } // v0.53.0 (R6): a fila de cadastros acaba junto
      if (!lida) {
        janelaDoResultado = janela.abrir({ titulo: TITULOS[quais], conteudo: [...cartoes, criar('p', { className: 'apoio', textContent: 'Para incluir no SEI, abra o processo e clique de novo.' })], botoes: botoesDeFechar, aoCancelar })
        return
      }
      if (!itens.length) {
        janelaDoResultado = janela.abrir({ titulo: TITULOS[quais], conteudo: cartoes, botoes: botoesDeFechar, aoCancelar })
        return
      }
      const temVermelho = fornecedores.some(fornecedor => fornecedor.temPdf && fornecedor.avisos.some(aviso => aviso.nivel === 'vermelho'))
      const alerta = criar('p', { className: 'aviso vermelho', hidden: true, textContent: 'Há avisos em vermelho. Confira antes de incluir.' })
      let confirmouVermelho = false
      const anexosExistentes = itens.filter(item => item.anexoDoProcesso)
      const precisaConfirmarAnexo = Boolean(pedido && pedido.oQue && pedido.oQue.confirmarAnexo && anexosExistentes.length)
      const perguntaAnexo = criar('p', { className: 'aviso amarelo', hidden: true, textContent: anexosExistentes.map(item => `Colocar o PDF no ${String(item.anexoDoProcesso.rotulo || 'Anexo').trim()}?`).join(' ') })
      let confirmouAnexo = false
      janelaDoResultado = janela.abrir({
        titulo: 'Incluir no processo ' + (lida.numero || ''),
        conteudo: [...cartoes, alerta, perguntaAnexo],
        aoCancelar,
        botoes: [
          { texto: 'Cancelar', aoClicar: j => j.cancelar() },
          // v0.18.5: volta à janela das notas (ou do CNPJ) com as escolhas feitas.
          ...(pedido && pedido.voltar ? [{ texto: 'Voltar', aoClicar: j => { j.fechar(); pedido.voltar() } }] : []),
          {
            texto: `Incluir no processo (${itens.length})`,
            tipo: 'principal',
            aoClicar: j => {
              if (temVermelho && !confirmouVermelho) {
                confirmouVermelho = true
                alerta.hidden = false
                const incluir = j.botoes[j.botoes.length - 1]
                incluir.textContent = 'Incluir mesmo assim'
                incluir.className = 'acao perigo'
                return
              }
              // v0.40.0 (spec documentos-do-cnpj, D11): PDF num Anexo que já está no processo pergunta antes.
              if (precisaConfirmarAnexo && !confirmouAnexo) {
                confirmouAnexo = true
                perguntaAnexo.hidden = false
                j.botoes[j.botoes.length - 1].textContent = 'Sim, incluir'
                return
              }
              j.incluindo = true
              // v0.60.0: o Sicaf que já estava no processo fica só com o aviso.
              const vencidas = fornecedores.filter(fornecedor => fornecedor.certidoesConferidas && fornecedor.certidoesConferidas.vencidas.length).map(fornecedor => ({
                cnpj: fornecedor.cnpjDoPdf,
                nome: fornecedor.nomeDoPdf || fornecedor.nomeNoSicaf,
                emitidoEm: fornecedor.certidoes.emitidoEm,
                vencidas: fornecedor.certidoesConferidas.vencidas,
                item: itens.find(item => item.cnpj === fornecedor.cnpj && item.tipo === 'Sicaf' && item.arquivo)
              })).filter(empresa => empresa.item)
              seiPedidos.incluirNaJanela(itens, j, nomeDoItem, { abrirFolha: querFolha, vencidas })
            }
          }
        ]
      })
      // v0.41.1: tem documentos para incluir (o botão "Abrir Contratos.gov.br" não fecha esta janela).
      janelaDoResultado.temItens = true
      // v0.41.2 (usuário, 03/12/2026, processo 23236.003685/2025-44): Instrumento de Cobrança salvo no site com esta
      // janela ainda esperando o clique: o PDF entra no Anexo da nota aqui. Antes abria outra janela, e cada uma
      // criava o seu Anexo (um vazio e outro com o PDF).
      const estaJanela = janelaDoResultado
      estaJanela.receberIc = (numeroIc, ic, situacao) => {
        if (estaJanela.incluindo || !estaJanela.corpo.isConnected) return false
        const daNota = item => fornecedores.flatMap(fornecedor => fornecedor.notas || []).find(nota => nota.id === item.notaId)
        const item = itens.find(item => item.tipo === 'Anexo' && !item.arquivo && daNota(item) && daNota(item).numeroIc === numeroIc)
        if (!item) return false
        daNota(item).ic = ic
        item.arquivo = { bytes: ic.bytes, nome: ic.nomeDoArquivo }
        const linha = linhasDosItens.get(item)
        if (linha) linha.textContent = textoDoItem(item)
        estaJanela.corpo.insertBefore(criar('p', { className: 'aviso verde' }, [`Nota ${numeroIc}: Instrumento de Cobrança nº ${ic.numero || '?'} ${situacao} no Contratos.gov.br; o PDF vai para o Anexo desta nota. `, linkDoPdf(ic.bytes)]), alerta)
        return true
      }
    }

    return { mostrarResultadoDoSicaf, janelaDoResultado: () => janelaDoResultado }
  }
}
