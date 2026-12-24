// v0.7.0: barra da extensão, igual em todas as unidades: no alto à direita, depois da barra de botões do
// processo. Cada função ligada (lista de assinaturas, documentos do pagamento…) põe o seu botão aqui.
// v0.60.3: o desenho saiu para comum/barra-extensao.js (o Contratos.gov.br usa o mesmo); aqui só o lugar no SEI.
(function () {
  if (window.top !== window) return
  if (!document.getElementById('lnkInfraUnidade')) {
    globalThis.ExtensaoIFTO.registro.criar('barra da extensão')('página sem a unidade no alto: não ponho a barra.')
    return
  }

  // Mesmo lugar padrão do painel da lista de assinaturas: no alto do quadro da direita.
  function lugar () {
    const quadro = document.getElementById('divIframeVisualizacao')
    const barraDoAlto = document.getElementById('navInfraBarraNavegacao')
    let topo = 8
    if (quadro && quadro.getBoundingClientRect().height > 0) topo = quadro.getBoundingClientRect().top + 4
    else if (barraDoAlto) topo = barraDoAlto.getBoundingClientRect().bottom + 8
    return { top: Math.max(topo, 4) + 'px', right: '12px' }
  }

  globalThis.ExtensaoIFTO.barra = globalThis.ExtensaoIFTO.criarBarra({ lugar })
})()
