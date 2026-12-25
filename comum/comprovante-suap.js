// v0.64.0 (spec dados-da-nota, etapa 1): o relatório de entrada do SUAP ("Detalhamento de Entrada", "Inventários da
// Entrada" ou as duas páginas). Regras puras sobre o texto do PDF; o relatório só é conferido, nunca é fonte da nota (D4).
(function (raiz) {
  const ajudas = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas

  const DINHEIRO = '(?:\\d{1,3}(?:\\.\\d{3})+|\\d+),\\d{2,4}'
  // Fim de linha de um item: "ED Conta Quantidade Unitário Total" ("26 11561.01.00 4 160,0000 640,0000"). A descrição
  // pode trazer valores ("CORRENTE 640,00"), por isso só vale o que vem depois da conta contábil.
  const CONTA = '\\d{2}\\.?\\d{3}\\.\\d{2}\\.\\d ?\\d'
  const ITEM = new RegExp(`(?<![\\d.,])\\d{1,2} ${CONTA} (\\d{1,3}(?:\\.\\d{3})*(?:,\\d+)?) (${DINHEIRO}) (${DINHEIRO})(?!\\d)`, 'g')
  // Linha de um bem na página de inventários: "ED Conta Valor", sem quantidade.
  const BEM = new RegExp(`(?<![\\d.,])\\d{1,2} ${CONTA} (${DINHEIRO})(?!\\d)`, 'g')

  // D9: o SUAP pode ter 4 casas: arredonda ao centavo.
  const emCentavos = texto => Math.round(ajudas.numeroBr(texto) * 100)

  // Devolve null quando o texto não é um relatório. total e valores em centavos.
  function lerComprovanteSuap (texto) {
    const t = String(texto || '').replace(/\s+/g, ' ')
    if (!/Dados da Entrada/i.test(t)) return null
    const detalhamento = t.search(/Detalhamento de Entrada/i)
    const inventario = t.search(/Invent[áa]rios da Entrada/i)
    if (detalhamento < 0 && inventario < 0) return null
    const campo = expressao => (expressao.exec(t) || [])[1] || ''
    // Com as duas páginas, os itens e o total são os do detalhamento: somar o inventário contaria duas vezes.
    const paginaDosItens = detalhamento < 0 ? '' : t.slice(detalhamento, inventario > detalhamento ? inventario : t.length)
    const itens = [...paginaDosItens.matchAll(ITEM)].map(achado => ({ quantidade: ajudas.numeroBr(achado[1]), unitario: emCentavos(achado[2]), total: emCentavos(achado[3]) }))
    const escrito = campo(new RegExp(`Valor Total: (${DINHEIRO})`, 'i'))
    const bens = [...t.slice(Math.max(inventario, 0)).matchAll(BEM)].map(achado => emCentavos(achado[1]))
    const soma = lista => lista.length ? lista.reduce((total, valor) => total + valor, 0) : null
    return {
      paginas: detalhamento >= 0 && inventario >= 0 ? 'ambas' : detalhamento >= 0 ? 'detalhamento' : 'inventario',
      numero: ajudas.semZeros(campo(/N[úu]mero Nota Fiscal: ([\d.]+)/i)),
      data: campo(/Data Nota Fiscal: (\d{2}\/\d{2}\/\d{4})/i),
      cnpj: ajudas.soDigitos(campo(/CPF\/CNPJ Fornecedor: (\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/i)),
      empresa: campo(/(?:^| )Fornecedor: (.*?) CPF\/CNPJ Fornecedor:/i).trim(),
      empenho: ajudas.empenhoCurto(campo(/Empenho: (\d{4} ?NE ?\d+)/i)),
      campus: campo(/Campus de Entrada: (.*?) Data de Entrada/i).trim(),
      entrada: campo(/Data de Entrada ?: (\d{2}\/\d{2}\/\d{4})/i),
      tipoDeEntrada: campo(/Tipo de Entrada: Compra - (Consumo|Permanente)/i).toLowerCase(),
      itens,
      total: escrito && paginaDosItens ? emCentavos(escrito) : soma(paginaDosItens ? itens.map(item => item.total) : bens)
    }
  }

  const api = { lerComprovanteSuap }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { comprovanteSuap: api })
})(globalThis)
