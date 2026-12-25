// v0.65.0 (spec folha-encaminhamento-material): as regras de cada nota na Folha de Encaminhamento (coluna do
// comprovante do SUAP, competência e datas de envio). Regras puras: a janela e o editor usam as mesmas.
(function (raiz) {
  const ajudas = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas

  // F1 a F4 e S8: o que vai em "Comprovante SUAP". nota: { material, permanente, consumoImediato, suap: { id, numero } }.
  // Com relatório, vai o relatório (também com consumo imediato); permanente nunca é de consumo imediato.
  function comprovanteDaNota ({ material = false, permanente = false, consumoImediato = false, suap = null } = {}) {
    if (!material) return { ref: null, consumoImediato: false }
    if (suap) return { ref: suap, consumoImediato: false }
    return { ref: null, consumoImediato: Boolean(consumoImediato && !permanente) }
  }

  const mesEAno = data => data ? { mes: data.mes, ano: data.ano } : null

  // F10: a competência do material: com relatório, o mês da entrada no SUAP; consumo imediato sem relatório, o da
  // assinatura do ateste. null = falta a data (fica vazia); undefined = serviço (vale a regra de antes).
  function competenciaDoMaterial (nota) {
    if (!nota.material) return undefined
    const coluna = comprovanteDaNota(nota)
    if (coluna.ref) return mesEAno(ajudas.partesDaData(nota.entrada))
    return coluna.consumoImediato ? mesEAno(ajudas.partesDaData(nota.assinatura)) : null
  }

  // F11, F12 e S10: o aviso da data de envio de uma nota, comparada com hoje; null = nada a avisar.
  function avisoDeEnvio (nota, hoje = new Date(), { datasConsumo = true, datasPermanente = false } = {}) {
    const referencia = ajudas.partesDaData(nota.material ? nota.suap && nota.entrada : nota.emissao)
    if (!referencia) return null
    if (nota.material && !(nota.permanente ? datasPermanente : datasConsumo)) return null
    const meses = (hoje.getFullYear() - referencia.ano) * 12 + hoje.getMonth() + 1 - referencia.mes
    if (meses < 0) return null
    const aviso = (nivel, texto) => ({ nivel, texto: `Nota ${nota.numero}: ${texto}`, desmarca: nivel === 'vermelho' })
    if (!nota.material) {
      if (meses || hoje.getDate() > 25) return aviso('vermelho', 'passou do dia 25 do mês de emissão.')
      return hoje.getDate() >= 21 ? aviso('amarelo', 'envie até o dia 25.') : null
    }
    const entrou = `entrou no SUAP em ${ajudas.doisDigitos(referencia.mes)}/${referencia.ano}`
    if (hoje.getFullYear() > referencia.ano) return aviso('vermelho', `${entrou}, e o ano já virou.`)
    if (meses) return aviso('vermelho', `${entrou}, e o mês já virou.`)
    return hoje.getDate() > 25 ? aviso('amarelo', `${entrou}. Envie ainda neste mês.`) : null
  }

  const api = { comprovanteDaNota, competenciaDoMaterial, avisoDeEnvio }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { folhaRegras: api })
})(globalThis)
