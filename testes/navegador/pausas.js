// Pausas da extensão encurtadas na cópia usada pelos testes: a extensão espera o site de verdade, que nos testes responde na
// hora. Só entram pausas soltas. Ficam de fora as de dentro de laço contado (são também limite de tempo) e as seguidas de uma
// conferência de "o aviso apareceu ou não". Teste que clica em ×, "Parar" ou "Cancelar" no meio de uma pausa, ou que confere um
// limite de tempo: abrirNavegador({ pausasReais: true }). Rodada inteira com as pausas de verdade: PAUSAS_REAIS=1.
// [arquivo, trecho exato, trecho novo, quantas vezes aparece] e o que a pausa espera.
// As do editor do SEI e a da árvore nova ficam de verdade: encurtadas, os passos da extensão trocam de ordem e testes falham (26/12/2026).
const PAUSAS = [
  // A tela do Contratos.gov.br terminar de se montar depois de carregada.
  ['sites/contratos/instrumento-cobranca-preencher.js', 'await esperar(3000)', 'await esperar(300)', 1],
  // A lista do site começar a buscar depois de tirar o filtro, apagar ou digitar a pesquisa.
  ['sites/contratos/quadro-contratos.js', 'await esperar(1500)', 'await esperar(300)', 3],
  // A página do SICAF aceitar o preenchimento depois do login.
  ['sites/sicaf/consulta.js', 'await esperar(1000)', 'await esperar(200)', 2]
]

module.exports = { PAUSAS }
