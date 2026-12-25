// v0.43.0 (revisão visual): aviso de andamento que a extensão mostra em sites de fora do SEI (SICAF, Simples Nacional,
// Contratos.gov.br). Um só desenho para todos: à direita, com a marca IFTO, movível (regra das janelas) e com × e Esc que
// PARAM a busca (regra "fechar para o fluxo"). Devolve o elemento do texto: quem usa troca o textContent dele.
// v0.43.0 (spec quadro-unico-e-cores, etapa 5): o quadro vem de comum/quadro.js (igual às janelas do SEI); o
// destaque é a faixa amarela dentro dele (antes: fundo amarelo e borda laranja).
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO = globalThis.ExtensaoIFTO || {}
  const ESTILO = `
    .janela { top: 70px; right: 16px; width: min(380px, calc(100vw - 32px)); }
  `
  // v0.43.2 (usuário, 05/12/2026): no Contratos.gov.br o aviso do IC fica no topo, centralizado (como era no SICAF).
  const ESTILO_TOPO = `
    .janela { top: 8px; left: max(16px, calc(50vw - 190px)); width: min(380px, calc(100vw - 32px)); }
  `
  // nome: data-extensao-ifto; tipoParar: recado ao fundo que cancela a busca ('sicafCancelar' ou 'icCancelar'); sem
  // ele, fechar só fecha. v0.57.2: estilo (opcional) troca o lugar e o tamanho; aoParar (opcional) roda quando a pessoa
  // fecha o aviso. v0.64.1: botao (um botão pronto, de classe "acao"), recolher (o "–") e focar (false: o cursor fica na página).
  function criarAviso ({ nome, tipoParar, destaque = false, titulo = 'Busca da extensão', topo = false, estilo, aoParar, botao, recolher = false, focar = true }) {
    const existente = document.querySelector(`[data-extensao-ifto="${nome}"]`)
    if (existente) {
      const texto = existente.shadowRoot.querySelector('.texto')
      texto.className = 'texto' + (destaque ? ' aviso amarelo' : '')
      return texto
    }
    const parar = () => {
      if (aoParar) aoParar()
      if (tipoParar) ExtensaoIFTO.recadoFundo.avisar({ tipo: tipoParar }) // v0.44.0: comum/recado-fundo.js
      console.log('Extensão IFTO: aviso', nome, 'fechado pela pessoa' + (tipoParar ? '; busca parada.' : '.'))
    }
    const quadro = ExtensaoIFTO.quadro.criarQuadro({ titulo, recolher, aoCancelar: parar, estilo: estilo || (topo ? ESTILO_TOPO : ESTILO), pai: null })
    quadro.hospedeiro.dataset.extensaoIfto = nome
    const texto = Object.assign(document.createElement('div'), { className: 'texto' + (destaque ? ' aviso amarelo' : '') })
    quadro.corpo.append(texto)
    if (botao) quadro.barra.append(botao)
    document.documentElement.append(quadro.hospedeiro)
    if (focar) quadro.focar()
    return texto
  }
  ExtensaoIFTO.avisoDoSite = { criarAviso }
  if (typeof module !== 'undefined') module.exports = { criarAviso }
})()
