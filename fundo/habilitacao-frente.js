// v0.66.5 (spec consultas-em-paralelo, R3): na consulta de habilitação as abas trabalham atrás, e uma por vez vem para a
// frente, só quando precisa da pessoa (login ou captcha). A que precisa e não está na vez espera, com a linha "Esperando".
const logFrente = globalThis.ExtensaoIFTO.registro.criar('abas da consulta de habilitação')
const SEM_RESULTADO_MS = 20000 // pedido feito e nada na tela: a aba aparece, mesmo sem captcha reconhecido

const novaFrente = () => ({ vez: null, fila: [] })
// aoChegar (opcional): roda quando a vez chega. linha: a do site que pede ('' = o SICAF, que tem várias). idAba muda se o site abrir em outra aba.
const novoPedido = linha => ({ linha, idAba: null, fechada: false, acabou: false, relogio: null, aoChegar: null })

async function abaNaTela (idDaAba) {
  try { return Boolean((await navegador.tabs.get(idDaAba)).active) } catch (erro) { return false }
}
async function darVez (t, pedido) {
  t.frente.vez = pedido
  if (pedido.linha) marcarLinha(t, pedido.linha, 'andando')
  logFrente('na frente:', pedido.linha || 'SICAF')
  if (pedido.aoChegar) await pedido.aoChegar()
  await trazerAbaParaFrente(pedido.idAba)
}
// primeiro: passa na frente dos que esperam (o login vem antes do próximo captcha).
function pedirPessoa (t, pedido, primeiro = false) {
  clearTimeout(pedido.relogio)
  const { frente } = t
  if (t.cancelado || pedido.acabou || frente.vez === pedido || frente.fila.includes(pedido)) return
  if (!frente.vez) return darVez(t, pedido)
  if (primeiro) frente.fila.unshift(pedido)
  else frente.fila.push(pedido)
  if (pedido.linha) marcarLinha(t, pedido.linha, 'espera')
}
// O site recebeu o pedido: aparece se nada vier em 20 segundos.
function mostrarSeDemorar (t, pedido) {
  clearTimeout(pedido.relogio)
  pedido.relogio = setTimeout(() => pedirPessoa(t, pedido), SEM_RESULTADO_MS)
}
// A parte da pessoa acabou (chamar antes de fechar a aba): vem a próxima; sem próxima, volta ao SEI só se a aba estava na
// tela. Aba que a pessoa fechou conta como a da tela.
async function largarPessoa (t, pedido) {
  clearTimeout(pedido.relogio)
  pedido.acabou = true
  const { frente } = t
  const eraAVez = frente.vez === pedido
  frente.fila = frente.fila.filter(outro => outro !== pedido)
  if (eraAVez) frente.vez = frente.fila.shift() || null
  const proxima = eraAVez && frente.vez
  const naTela = pedido.fechada || (pedido.idAba != null && await abaNaTela(pedido.idAba))
  if (proxima && frente.vez !== proxima) return // v0.66.7: ela acabou enquanto isso e já passou a vez
  if (proxima) await darVez(t, proxima)
  else if (naTela) await trazerAbaParaFrente(frente.vez ? frente.vez.idAba : t.idAbaSei)
}
