// v0.22.0 (spec minuta-edital): na janela do editor do SEI, em documento do tipo Edital que ainda tem a marca
// d'água MINUTA (veio da minuta usada como modelo), um aviso com o botão "Remover marca MINUTA". A extensão
// tira a marca do texto do editor; a pessoa confere e clica em Salvar (a extensão nunca salva aqui).
// Opção "automatica": só na Direção-geral.
(async function () {
  // v0.28.0 (spec aviso-versao-sei): a pessoa desativou a extensão nesta versão do SEI.
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const { minutaEdital: regras, configuracoes } = globalThis.ExtensaoIFTO
  if (!regras.ehEdital(document.title)) return

  const opcoes = await configuracoes.lerConfiguracoes()
  if (!globalThis.ExtensaoIFTO.sei.funcaoLigada(opcoes, 'minutaEdital', await globalThis.ExtensaoIFTO.caixaEditor.unidadeAberta())) return


  const log = globalThis.ExtensaoIFTO.registro.criar('marca MINUTA do edital') // v0.49.0 (spec mensagens-console, etapa 4)
  const { criarCaixa, pedirAoFundo: pedir, criar } = globalThis.ExtensaoIFTO.caixaEditor
  const caixaEditor = globalThis.ExtensaoIFTO.caixaEditor
  const verificado = await pedir('minutaVerificar')
  if (!verificado || !verificado.ok) { log.erro('não consegui conferir a marca MINUTA:', verificado && verificado.erro); return }
  if (!verificado.marcas) { log('edital sem marca MINUTA'); return }
  log('edital com marca MINUTA: aviso mostrado')

  const caixa = criarCaixa('minuta-edital', 'Este edital ainda tem a marca "MINUTA", que veio da minuta: no fundo da página e do PDF, ou nas linhas "* MINUTA DE DOCUMENTO".', 'Remover marca MINUTA')
  
  // v0.56.4: depois do clique, "✓ Marca MINUTA removida." com "Desfazer" e "Refazer"; os trechos que ainda têm a palavra ficam listados.
  caixaEditor.corrigirComDesfazer(caixa, {
    feito: '✓ Marca MINUTA removida.',
    desfeito: 'Marca MINUTA de volta.',
    corrigir: async () => {
      const resultado = await pedir('minutaRemover')
      if (!resultado || !resultado.ok) {
        log.erro('não consegui remover a marca MINUTA:', resultado && resultado.erro)
        return { ok: false, erro: ((resultado && resultado.erro) || '') + ' Nada foi salvo.' }
      }
      if (resultado.restou) {
        log.erro('a marca MINUTA continua no texto')
        return { ok: false, erro: 'Removi parte da marca, mas ela continua no texto. Não salve: feche o editor sem salvar e avise o responsável na CGOC.' }
      }
      log('marca MINUTA removida')
      const trechos = resultado.trechos || []
      if (trechos.length) {
        const lista = criar('ul')
        lista.append(...trechos.map(trecho => criar('li', { textContent: trecho })))
        caixa.botao.before(criar('p', { className: 'aviso', textContent: 'A palavra "minuta" continua nestes trechos (corrija à mão, se for o caso):' }), lista)
      }
      return { ok: true }
    }
  })
})()
