// v0.55.0 (spec consulta-habilitacao-licitacao, etapa 3, D13): monta um PDF de texto (selecionável) a partir de
// seções de dados lidas de uma página, com o endereço da página e a data e hora da consulta no alto de cada folha.
// O PDF que o próprio site gera sai cortado ou sobreposto; este não depende da impressão do navegador, então é
// igual no Firefox e no Chrome. Biblioteca: pdf-lib (bibliotecas/pdf-lib/, MIT, sem alteração).
(function (raiz) {
  const ehNode = typeof module !== 'undefined' && module.exports
  const biblioteca = () => ehNode ? require('../bibliotecas/pdf-lib/pdf-lib.min.js') : raiz.PDFLib
  const { doisDigitos } = ehNode ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas

  const FOLHA = Object.freeze({ largura: 595.28, altura: 841.89, margem: 42 })
  const TAMANHO = 10
  const ENTRELINHA = 13.5

  const dataEHora = (agora = new Date()) =>
    `${doisDigitos(agora.getDate())}/${doisDigitos(agora.getMonth() + 1)}/${agora.getFullYear()} ${doisDigitos(agora.getHours())}:${doisDigitos(agora.getMinutes())}:${doisDigitos(agora.getSeconds())}`

  // A fonte padrão do PDF só escreve o alfabeto latino (acentos do português entram); o resto vira "?".
  function textoEscrevivel (fonte, texto) {
    let saida = ''
    for (const letra of String(texto || '').replace(/[   ]/g, ' ').replace(/[\t\r\n]+/g, ' ')) {
      try { fonte.encodeText(letra); saida += letra } catch (erro) { saida += '?' }
    }
    return saida
  }

  // Quebra um texto em linhas que cabem na largura (por palavras; palavra maior que a linha é cortada).
  function quebrarEmLinhas (fonte, texto, tamanho, largura) {
    const linhas = []
    let atual = ''
    const cabe = parte => fonte.widthOfTextAtSize(parte, tamanho) <= largura
    for (const palavra of String(texto).split(' ').filter(Boolean)) {
      let resto = palavra
      while (!cabe(resto)) {
        let corte = resto.length
        while (corte > 1 && !cabe(resto.slice(0, corte))) corte--
        if (atual) { linhas.push(atual); atual = '' }
        linhas.push(resto.slice(0, corte))
        resto = resto.slice(corte)
      }
      const tentativa = atual ? atual + ' ' + resto : resto
      if (cabe(tentativa)) atual = tentativa
      else { linhas.push(atual); atual = resto }
    }
    if (atual) linhas.push(atual)
    return linhas
  }

  // { titulo, endereco, quando: Date, secoes: [{ titulo, linhas: [texto] }] } → bytes do PDF.
  async function montarPdf ({ titulo, endereco, quando = new Date(), secoes = [] }) {
    const { PDFDocument, StandardFonts, rgb } = biblioteca()
    const documento = await PDFDocument.create()
    const normal = await documento.embedFont(StandardFonts.Helvetica)
    const negrito = await documento.embedFont(StandardFonts.HelveticaBold)
    const largura = FOLHA.largura - 2 * FOLHA.margem
    const cinza = rgb(0.35, 0.35, 0.35)
    let pagina = null
    let y = 0

    function novaFolha () {
      pagina = documento.addPage([FOLHA.largura, FOLHA.altura])
      y = FOLHA.altura - FOLHA.margem
      const alto = [`Consulta feita em ${dataEHora(quando)}`, endereco]
      for (const linha of alto.flatMap(texto => quebrarEmLinhas(normal, textoEscrevivel(normal, texto), 8, largura))) {
        pagina.drawText(linha, { x: FOLHA.margem, y, size: 8, font: normal, color: cinza })
        y -= 10.5
      }
      pagina.drawLine({ start: { x: FOLHA.margem, y: y + 2 }, end: { x: FOLHA.largura - FOLHA.margem, y: y + 2 }, thickness: 0.5, color: cinza })
      y -= 16
    }
    function escrever (linhas, fonte, tamanho, recuo = 0) {
      for (const linha of linhas) {
        if (!pagina || y < FOLHA.margem + tamanho) novaFolha()
        pagina.drawText(linha, { x: FOLHA.margem + recuo, y, size: tamanho, font: fonte })
        y -= ENTRELINHA * tamanho / TAMANHO
      }
    }

    novaFolha()
    if (titulo) {
      escrever(quebrarEmLinhas(negrito, textoEscrevivel(negrito, titulo), 14, largura), negrito, 14)
      y -= 6
    }
    for (const secao of secoes) {
      if (secao.titulo) {
        y -= 4
        escrever(quebrarEmLinhas(negrito, textoEscrevivel(negrito, secao.titulo), TAMANHO, largura), negrito, TAMANHO)
      }
      for (const linha of secao.linhas || []) escrever(quebrarEmLinhas(normal, textoEscrevivel(normal, linha), TAMANHO, largura - 10), normal, TAMANHO, 10)
      y -= 4
    }
    return documento.save()
  }

  // Tabela (cabeçalhos + linhas de texto) → seções "Registro 1", "Registro 2"… com "Coluna: valor" em cada uma.
  // Linha sem texto em nenhuma coluna (ex.: coluna só de botão) é ignorada; coluna sem cabeçalho também.
  function secoesDeTabela (cabecalhos, linhas, nomeDoRegistro = 'Registro') {
    return (linhas || []).map((celulas, indice) => ({
      titulo: `${nomeDoRegistro} ${indice + 1}`,
      linhas: celulas.map((valor, coluna) => ({ nome: (cabecalhos || [])[coluna], valor: String(valor || '').replace(/\s+/g, ' ').trim() }))
        .filter(item => item.nome && item.valor).map(item => `${item.nome}: ${item.valor}`)
    })).filter(secao => secao.linhas.length)
  }

  const api = { FOLHA, dataEHora, textoEscrevivel, quebrarEmLinhas, montarPdf, secoesDeTabela }
  if (ehNode) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { pdfRelatorio: api })
})(globalThis)
