// v0.64.1 (spec serproid-sempre): o botão "SerproID" do login do Gov.br, para as buscas da extensão
// (sites/compras/aviso.js) e para o login que a própria pessoa abre (sites/govbr/serproid-sempre.js).
// O botão fica na janela "Provedores de Certificados em Nuvem"; o clique funciona com a janela fechada.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO = globalThis.ExtensaoIFTO || {}
  const { esperar, esperarAte } = ExtensaoIFTO.ajudas
  const log = ExtensaoIFTO.registro.criar('login do Gov.br')
  const botao = () => document.getElementById('login-external-authentication-neoid')
  // v0.21.4 (T104 falhou): o clique só vale depois que a verificação hCaptcha do Gov.br carregou (o quadro
  // "data-hcaptcha-widget-id" aparece); antes disso o Gov.br ignora o clique e a página fica parada.
  const pronto = () => document.querySelector('iframe[data-hcaptcha-widget-id]') ? botao() : null
  // Espera até 15 segundos. Sem a verificação, devolve o botão assim mesmo; null se a página não tem o botão.
  // continua() falso encerra a espera antes.
  async function esperarBotao (continua = () => true) {
    const achado = await esperarAte(pronto, { limite: 15000, passo: 500, continua })
    if (achado) return achado
    if (continua()) log('a verificação (hCaptcha) do Gov.br não apareceu')
    return botao()
  }
  // Clica e, 3 segundos depois, diz se o Gov.br mostrou o erro da verificação ("Tente novamente").
  async function clicar (alvo) {
    alvo.click()
    await esperar(3000)
    const erro = document.getElementById('hcaptcha-error')
    return Boolean(erro && erro.style.display === 'flex')
  }
  ExtensaoIFTO.serproId = { botao, esperarBotao, clicar }
})()
