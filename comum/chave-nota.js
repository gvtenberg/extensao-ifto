// v0.54.0 (spec nota-imagem, etapa 1): chave de acesso da nota fiscal (NF-e de 44 números, NFS-e Nacional de 50):
// confere o dígito verificador, acha a chave num texto (código de barras, endereço do QR, texto do PDF) e tira os
// dados que ela já traz (D2): número, CNPJ, modelo, série, mês e ano. Só regras, sem página (navegador e Node).
(function (raiz) {
  const { soDigitos } = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const { semZeros } = typeof module !== 'undefined' && module.exports ? require('./ic-contratos.js') : raiz.ExtensaoIFTO.icContratos

  // Módulo 11, pesos de 2 a 9 da direita para a esquerda; resto 0 ou 1 dá dígito 0.
  function digitoVerificador (base) {
    let peso = 2
    let soma = 0
    for (let i = base.length - 1; i >= 0; i--) {
      soma += Number(base[i]) * peso
      peso = peso === 9 ? 2 : peso + 1
    }
    const resto = soma % 11
    return resto < 2 ? 0 : 11 - resto
  }
  function chaveValida (chave) {
    const c = String(chave || '')
    if (!/^\d{44}$|^\d{50}$/.test(c)) return false
    return digitoVerificador(c.slice(0, -1)) === Number(c.slice(-1))
  }
  // Chave de uma NF-e (44) ou NFS-e Nacional (50) dentro de um texto; só vale a que passa no dígito verificador.
  // Aceita grupos de 4 separados por espaço (como no DANFE) e o endereço do QR ("...?tpc=1&chave=1709...").
  function chaveNoTexto (texto) {
    const t = String(texto || '')
    const doEndereco = /chave=(\d{44}|\d{50})(?!\d)/i.exec(t)
    if (doEndereco && chaveValida(doEndereco[1])) return doEndereco[1]
    const corrido = /(?<!\d)(?:\d{50}|\d{44})(?!\d)/.exec(t)
    if (corrido && chaveValida(corrido[0])) return corrido[0]
    const emGrupos = /(?<!\d)(?:\d{4}\s{0,3}){10}\d{4}(?!\d)/.exec(t)
    if (emGrupos && chaveValida(soDigitos(emGrupos[0]))) return soDigitos(emGrupos[0])
    return ''
  }
  // Chave de acesso no texto do PDF: sem a conferência do dígito (o texto do PDF é de confiança; mudou de lugar de ic-nota.js).
  function chaveDaNota (texto, modelo) {
    if (modelo === 'nfse') return (/(?<!\d)\d{50}(?!\d)/.exec(String(texto || '')) || [''])[0]
    if (modelo !== 'nfe') return ''
    // v0.42.1 (correção, usuário 03/12/2026, DANFE 3.626 da HM): o pdf.js pode separar os grupos com até 3 espaços.
    const achado = /(?<!\d)(?:\d{4}\s{0,3}){10}\d{4}(?!\d)/.exec(String(texto || ''))
    return achado ? soDigitos(achado[0]) : ''
  }
  // Número da NFS-e nacional: posições 24 a 36 da chave (13 números). Palmas põe o ano antes ("2026000001238" = nº 1238).
  function numeroDaChaveNfse (chave) {
    const treze = String(chave || '').slice(23, 36)
    if (treze.length !== 13) return ''
    const comAno = /^20\d{2}(\d{9})$/.exec(treze)
    return semZeros(comAno ? comAno[1] : treze)
  }
  // O que a chave diz (D2). Não traz o dia da emissão nem o valor. NFS-e: CPF vem com zeros na frente (11 números).
  function camposDaChave (chave) {
    const c = String(chave || '')
    if (!chaveValida(c)) return null
    if (c.length === 44) {
      return { tipo: 'nfe', chave: c, uf: c.slice(0, 2), ano: 2000 + Number(c.slice(2, 4)), mes: Number(c.slice(4, 6)), cnpj: c.slice(6, 20), modelo: c.slice(20, 22), serie: semZeros(c.slice(22, 25)), numero: semZeros(c.slice(25, 34)) }
    }
    const cpf = c[8] === '1'
    return { tipo: 'nfse', chave: c, municipio: c.slice(0, 7), cnpj: cpf ? '' : c.slice(9, 23), cpf: cpf ? c.slice(12, 23) : '', ano: 2000 + Number(c.slice(36, 38)), mes: Number(c.slice(38, 40)), numero: numeroDaChaveNfse(c) }
  }

  // v0.60.18: o que foi lido das notas em imagem (sites/sei/nota-imagem.js), pelo número do documento no SEI, por até 24 h.
  const CHAVE_LIDAS = 'notasLidas'
  const daNota = numero => [String(numero), 'portal:' + numero]
  // Tira as notas que já foram para a Folha de Encaminhamento.
  function semAsNotas (lidas, numeros) {
    const fora = numeros.flatMap(daNota)
    return Object.fromEntries(Object.entries(lidas || {}).filter(([id]) => !fora.includes(id)))
  }

  const api = { CHAVE_LIDAS, semAsNotas, digitoVerificador, chaveValida, chaveNoTexto, chaveDaNota, numeroDaChaveNfse, camposDaChave }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { chaveNota: api })
})(globalThis)
