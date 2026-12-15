// v0.44.0 (spec mensagens-console, etapa 1): linhas "Extensão IFTO: …" de cada função, num lugar só.
// const log = ExtensaoIFTO.registro.criar('Ordens Bancárias') → log('passo', dado) e log.erro('motivo', erro).
// Escreve no console (R1) e guarda as últimas 200 linhas na memória da sessão do navegador (R5), apagada quando
// ele fecha: as páginas mandam a linha ao fundo; as páginas da extensão (fundo, janela do ícone) gravam direto.
// "Copiar diagnóstico" (janela do ícone, R6, R7) junta a versão, o navegador e essas linhas.
(function (raiz) {
  const LIMITE = 200
  const CHAVE = 'diagnostico'
  const navegador = raiz.browser || raiz.chrome
  const naExtensao = () => Boolean(raiz.location && /-extension:$/.test(raiz.location.protocol))
  const doisDigitos = numero => String(numero).padStart(2, '0')

  // v0.55.1: CPF inteiro nunca fica guardado nem vai para "Copiar diagnóstico".
  const semCpf = texto => texto.replace(/(\d{3})\.\d{3}\.\d{3}-(\d{2})/g, '$1.***.***-$2')

  function emTexto (parte) {
    if (parte instanceof Error) return parte.message
    if (parte && typeof parte === 'object') { try { return JSON.stringify(parte) } catch (erro) { return String(parte) } }
    return String(parte)
  }

  function novaLinha (assunto, partes, data = new Date()) {
    return {
      hora: [data.getHours(), data.getMinutes(), data.getSeconds()].map(doisDigitos).join(':'),
      site: naExtensao() ? 'extensão' : (raiz.location && raiz.location.hostname) || '',
      texto: semCpf(assunto + ': ' + partes.map(emTexto).join(' ')).slice(0, 500)
    }
  }

  // Uma gravação de cada vez, para duas linhas que chegam juntas não se apagarem.
  let fila = Promise.resolve()
  function guardar (linha) {
    if (!navegador || !navegador.storage || !navegador.storage.session) return fila
    fila = fila.then(async () => {
      const { [CHAVE]: linhas = [] } = await navegador.storage.session.get(CHAVE)
      await navegador.storage.session.set({ [CHAVE]: [...linhas, linha].slice(-LIMITE) })
    }).catch(() => {})
    return fila
  }

  // Falha ao mandar (extensão recarregada, fundo dormindo) não vira outra linha: fica só o console.
  function enviar (linha) {
    if (!navegador || !navegador.runtime) return
    if (naExtensao()) { guardar(linha); return }
    try {
      const envio = navegador.runtime.sendMessage({ tipo: 'registroLinha', linha })
      if (envio && envio.catch) envio.catch(() => {})
    } catch (erro) { /* só o console */ }
  }

  // v0.55.1: os console.* escritos direto com "Extensão IFTO: …" também vão para o diagnóstico.
  const originais = {}
  if (navegador && !console.extensaoIftoRegistro) {
    console.extensaoIftoRegistro = originais
    for (const metodo of ['log', 'info', 'warn', 'error']) {
      const original = originais[metodo] = console[metodo].bind(console)
      console[metodo] = (...partes) => {
        original(...partes)
        const achado = typeof partes[0] === 'string' && /^Extensão IFTO:\s*(.*?):?\s*$/.exec(partes[0])
        if (achado) enviar(novaLinha(achado[1] || 'aviso', partes.slice(1)))
      }
    }
  }

  function criar (assunto) {
    const escrever = (metodo, partes) => {
      const semRepetir = console.extensaoIftoRegistro && console.extensaoIftoRegistro[metodo]
      ;(semRepetir || console[metodo].bind(console))('Extensão IFTO: ' + assunto + ':', ...partes)
      enviar(novaLinha(assunto, partes))
    }
    const log = (...partes) => escrever('log', partes)
    log.erro = (...partes) => escrever('warn', partes)
    return log
  }

  function textoDoDiagnostico (linhas, versao, nomeDoNavegador) {
    return [`Extensão IFTO ${versao} – ${nomeDoNavegador}`, ...linhas.map(linha => `${linha.hora} ${linha.site} ${linha.texto}`)].join('\n')
  }

  const api = { criar, guardar, novaLinha, textoDoDiagnostico, CHAVE }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { registro: api })
})(globalThis)
