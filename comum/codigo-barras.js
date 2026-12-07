// v0.54.0 (spec nota-imagem, etapa 1): acha, numa imagem em tons de cinza, as faixas que parecem código de barras
// (muitas barras verticais juntas). O ZXing falha quando a imagem traz linhas da moldura da nota ao lado das barras
// (DANFE da AA Rocha); por isso ele lê só o recorte de cada faixa, com margem branca. Só regras, sem página.
(function (raiz) {
  // Colunas "escuras" de uma faixa de linhas: a maioria das linhas da faixa é escura na coluna (barra vertical).
  function colunasEscuras (cinza, largura, y0, faixa, escuro) {
    const colunas = new Uint8Array(largura)
    const minimo = faixa * 0.8
    for (let x = 0; x < largura; x++) {
      let escuras = 0
      for (let y = y0; y < y0 + faixa; y++) if (cinza[y * largura + x] < escuro) escuras++
      colunas[x] = escuras >= minimo ? 1 : 0
    }
    return colunas
  }
  // Barras = sequências de colunas escuras. Grupo = barras separadas por pouco espaço (vão de até 6 vezes a barra
  // mais comum): a linha da moldura, mais longe, fica de fora.
  function gruposDeBarras (colunas, minimoDeBarras) {
    const barras = []
    for (let x = 0; x < colunas.length; x++) {
      if (!colunas[x]) continue
      const inicio = x
      while (x + 1 < colunas.length && colunas[x + 1]) x++
      barras.push({ de: inicio, ate: x })
    }
    if (barras.length < minimoDeBarras) return []
    const larguras = barras.map(b => b.ate - b.de + 1).sort((a, b) => a - b)
    const vao = Math.max(6, 6 * larguras[Math.floor(larguras.length / 2)])
    const grupos = []
    let atual = [barras[0]]
    for (const barra of barras.slice(1)) {
      if (barra.de - atual[atual.length - 1].ate <= vao) atual.push(barra)
      else { grupos.push(atual); atual = [barra] }
    }
    grupos.push(atual)
    return grupos.filter(g => g.length >= minimoDeBarras).map(g => ({ de: g[0].de, ate: g[g.length - 1].ate, barras: g.length }))
  }
  // Devolve as faixas { x0, x1, y0, y1 } (x1 e y1 exclusivos) onde há barras, da mais cheia para a menos cheia.
  function acharBarras (cinza, largura, altura, { faixa = 40, passo = 20, escuro = 128, minimoDeBarras = 25, maximo = 12 } = {}) {
    const achados = []
    for (let y0 = 0; y0 + faixa <= altura; y0 += passo) {
      for (const grupo of gruposDeBarras(colunasEscuras(cinza, largura, y0, faixa, escuro), minimoDeBarras)) {
        const repetido = achados.find(a => Math.abs(a.x0 - grupo.de) <= 10 && Math.abs(a.x1 - (grupo.ate + 1)) <= 10 && y0 <= a.y1)
        if (repetido) { repetido.y1 = y0 + faixa; continue }
        achados.push({ x0: grupo.de, x1: grupo.ate + 1, y0, y1: y0 + faixa, barras: grupo.barras })
      }
    }
    return achados.sort((a, b) => b.barras - a.barras).slice(0, maximo)
  }
  // Recorte da faixa com margem branca em volta (zona de silêncio que o leitor exige). A altura lida é a do meio da faixa.
  function recortar (cinza, largura, faixa, margem = 40) {
    const w = faixa.x1 - faixa.x0 + 2 * margem
    const meio = Math.max(1, Math.min(faixa.y1 - faixa.y0, 60))
    const y0 = faixa.y0 + Math.floor(((faixa.y1 - faixa.y0) - meio) / 2)
    const h = meio + 2 * margem
    const saida = new Uint8ClampedArray(w * h).fill(255)
    for (let y = 0; y < meio; y++) for (let x = faixa.x0; x < faixa.x1; x++) saida[(y + margem) * w + (x - faixa.x0 + margem)] = cinza[(y0 + y) * largura + x]
    return { cinza: saida, largura: w, altura: h }
  }

  // Pedaços da página onde um QR costuma estar (o ZXing às vezes só o acha com a página cortada). Frações [x, y, largura, altura].
  const REGIOES_DO_QR = Object.freeze([[0, 0, 1, 0.4], [0, 0.6, 1, 0.4], [0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5], [0.25, 0.25, 0.5, 0.5]])
  function regiao (cinza, largura, altura, [fx, fy, fw, fh]) {
    const x0 = Math.floor(largura * fx)
    const y0 = Math.floor(altura * fy)
    const w = Math.min(largura - x0, Math.floor(largura * fw))
    const h = Math.min(altura - y0, Math.floor(altura * fh))
    const saida = new Uint8ClampedArray(w * h)
    for (let y = 0; y < h; y++) saida.set(cinza.subarray((y0 + y) * largura + x0, (y0 + y) * largura + x0 + w), y * w)
    return { cinza: saida, largura: w, altura: h }
  }

  const api = { acharBarras, recortar, regiao, REGIOES_DO_QR }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { codigoBarras: api })
})(globalThis)
