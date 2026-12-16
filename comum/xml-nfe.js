// v0.54.1 (spec nota-imagem, etapa 4, D3, D4): lê o XML da NF-e baixado do meudanfe (plano B quando o Portal da NF-e falha).
// Devolve os mesmos campos de `portalNfe.lerPortal`, para a conferência usar um só formato. O XML não diz se a nota foi
// cancelada depois (D5a): `cancelada` fica falso e quem usa mostra o aviso vermelho de que o cancelamento não foi conferido.
// Só regras, sem página (navegador e Node).
(function (raiz) {
  const marca = (xml, tag) => { const m = new RegExp(`<${tag}(?:\\s[^>]*)?>([^<]*)</${tag}>`).exec(xml); return m ? m[1].trim() : '' }
  const bloco = (xml, tag) => { const m = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(xml); return m ? m[1] : '' }
  const { tirarZeros } = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const valorBr = v => { const [inteiro, centavos = '00'] = String(v || '').split('.'); return inteiro ? inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + (centavos + '00').slice(0, 2) : '' }
  const dataBr = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : '' }

  // Dados da NF-e do XML ou null (o texto não é o XML de uma NF-e autorizada).
  function lerXmlNfe (xml) {
    const t = String(xml || '')
    const chave = marca(t, 'chNFe') || (/<infNFe[^>]*\sId="NFe(\d{44})"/.exec(t) || [])[1] || ''
    const ide = bloco(t, 'ide')
    if (!/^\d{44}$/.test(chave) || !ide) return null
    const emitente = bloco(t, 'emit')
    const destinatario = bloco(t, 'dest')
    const total = bloco(t, 'ICMSTot')
    return {
      chave, modelo: marca(ide, 'mod'), serie: tirarZeros(marca(ide, 'serie')), numero: tirarZeros(marca(ide, 'nNF')),
      emissao: dataBr(marca(ide, 'dhEmi')), valor: valorBr(marca(total, 'vNF')),
      cnpjEmitente: marca(emitente, 'CNPJ') || marca(emitente, 'CPF'), documentoDestinatario: marca(destinatario, 'CNPJ') || marca(destinatario, 'CPF'),
      situacao: marca(t, 'cStat') === '100' ? 'AUTORIZADA' : marca(t, 'xMotivo'), cancelada: false, canceladaEm: '', cartas: [],
      informacoes: marca(t, 'infCpl'), origem: 'meudanfe'
    }
  }

  const api = { lerXmlNfe }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { xmlNfe: api })
})(globalThis)
