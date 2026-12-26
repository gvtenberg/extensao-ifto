# Architecture: Background, other sites, screens, scripts and GitHub

Search by file name (`grep`). Index: `../arquitetura.md`. Check coverage with `npm run conferir-mapa`.

| File or folder | Purpose |
| --- | --- |
| `manifest.json` | Name, version, permissions, sites where the extension acts (`sei.ifto.edu.br/…controlador.php?acao=…` and `…login.php…`) and scripts per page |
| `fundo/fundo.js` | Background (Firefox page, Chrome service worker). Since v0.38.0 only the right-click menu "Buscar SICAF deste CNPJ" and the message router (`tratarRecado`: each message type → a function in the parts below); in Chrome it loads the rules and the parts with `importScripts`. |
| `fundo/base.js` | (v0.38.0) Shared by the background parts, loaded first: `navegador`, SICAF/Simples rules, SEI addresses, `entregar` (message to a tab), `trazerAbaParaFrente`, `injetar` (scripts on Compras/SICAF pages). |
| `fundo/busca-sicaf.js` | (v0.38.0, from fundo.js) SICAF search (v0.13.0): task `sicafTarefa`, opens the SICAF tab, follows its pages (login, desktop, SICAF), injects the scripts, receives the PDFs and returns them to the SEI tab (`terminar`). |
| `fundo/busca-simples.js` | (v0.38.0, from fundo.js) Simples Nacional phase in the same tab (v0.17.2; head office when a branch is refused). |
| `fundo/copia-downloads.js` | (v0.38.0, from fundo.js) Copy of a PDF in Downloads, only with its switch on (`copiaSicaf`, `copiaConsulta`). v0.66.4: `gravarOlhandoODisco` saves and says if the file was already in the folder. |
| `fundo/compras-ifto.js` | (v0.38.0, from fundo.js; v0.19.0 to v0.21.0) Compras IFTO: injects the bridge (only with the permission), keeps the pieces (`comprasPeca`), opens the editor window and runs `editor-preencher.js` (`comprasPreencher`, task `comprasTarefa`), answers the SEI tab (`comprasResultado`). |
| `fundo/titulo-vertical.js` | (v0.45.0) Injects `sites/compras/titulo-vertical.js` (world MAIN, with the window files) into the Compras document editor tab, when the switch is on and the Compras permission is given |
| `sites/compras/titulo-vertical.js` | (v0.45.0) Page part: reads the cell (pieces and lines), draws the PNG on a canvas, converts and undoes, toolbar button in the CKEditor, "Selecione as células do título." window |
| `fundo/impressao.js` | (v0.39.0) Print in landscape on other sites: with the optional permission `*://*/*`, injects `sites/impressao/paisagem.js` into each web page that finishes loading. |
| `sites/contratos/instrumento-cobranca-preencher.js` | (v0.41.0) create page: when opened from the SEI button with a checked invoice (`icPreencher` in storage, 2 h), asks the background to fill the form, marks missing fields with a red border, shows the box "Cadastro preenchido (não salvo)"; keeps the user's item/empenho pick with the contract. Never saves |
| `sites/contratos/ic-pagina.js` | (v0.41.0) the fill itself, injected in the page (world MAIN: site jQuery, select2, flatpickr) by `fundo/preencher-ic.js`; returns what was filled / missing |
| `sites/contratos/ic-campos.js` | (v0.59.1) primitives of the IC cadastro page (world MAIN): wait, write fields, pick in search lists, create rows |
| `sites/contratos/ic-empenho-pagina.js` | (v0.59.1) the empenho of the IC cadastro (world MAIN): balances, oldest first, split, subelementos, change by click |
| `sites/contratos/instrumento-cobranca.js` | (v0.40.0) Contratos.gov.br create page: box "Salvar este contrato?" (process from the SEI click or typed, Tipo Lista); saves into `configuracoes.contratosIc`; fills nothing on the site |
| `sites/contratos/busca-ic.js`, `sites/contratos/aviso-ic.js` | (v0.40.0, stage 2) Injected by `fundo/busca-ic.js` in the search tab: the contract's IC list shows "Todos", finds each invoice, reads its "Visualizar" page (`content.fetch` in Firefox) and builds the PDF; notice on the login page |
| `fundo/busca-ic.js` | (v0.40.0, stage 2) IC search task (`icTarefa`): one tab, one saved contract at a time; back to the list after the login (up to 3 times); "Pular", closed tab; delivers `icPronto` to the SEI tab |
| `fundo/busca-tcu.js` | (v0.40.0, stage 2b) `tcuBuscar`: JSON and PDF of each CNPJ from the TCU public API (60 s limit each). v0.66.2: `tcuPular` ends it with what already came; after the first failure of the site the other CNPJs are not tried |
| `fundo/habilitacao-sicaf.js` | (v0.66.5) SICAF, Nível I and Simples Nacional of the check: `buscarPelaConsulta` (one search, with its key), `pararBusca`, `passoSicaf`, `passoSimples` |
| `fundo/habilitacao-frente.js` | (v0.66.5) Which tab of the check is on the screen: `pedirPessoa`, `mostrarSeDemorar`, `largarPessoa` |
| `fundo/busca-habilitacao.js` | (v0.55.0, spec `consulta-habilitacao-licitacao`) Queue of the supplier qualification check: SICAF (the existing search with `tarefa.habilitacao`: 4 reports and Nível I), TCU (`buscarTcu`), CGU, Receita and Portal da Transparência (one tab each, `emAba`), Simples; PDFs kept in memory, saved at the end in the company folder; messages `habilitacao*` and `nivel1*`; button on the Compras bid page |
| `fundo/busca-email.js` | (v0.60.0, spec `certidoes-sicaf`) Company e-mail on the SICAF Nível I, on the "Avisar a empresa" click: a SICAF task marked `emailEmpresa` (login steps of `busca-sicaf.js`, page of `nivel1.js`), no report and no PDF; messages `emailSicaf*` |
| `sites/sicaf/relatorio.js` | (v0.55.0) Captures the PDF of an SICAF report (holds the form submit, asks for the PDF); used by `consulta.js` and `nivel1.js` |
| `sites/sicaf/nivel1.js` | (v0.55.0, D9) SICAF "Nível I - Credenciamento" page: types the CNPJ, reads the legal representatives' CPFs, takes the "Relatório" PDF |
| `sites/cgu/captura-pdf.js` | (v0.55.0, D12) World MAIN of the CGU site: catches the report PDF (Blob, `data:` link or base64 in the answer) and stops the duplicate download |
| `sites/cgu/certidao.js` | (v0.55.0, D12) CGU certificates page: "Ente Privado", types CNPJ or CPF, Consultar; the person solves the captcha; returns the PDF, the name and the sanction links |
| `sites/receita/comprovante.js` | (v0.55.0, D16) Receita proof page: types the CNPJ; the person solves the captcha and clicks Consultar; reads the proof sections for the PDF |
| `sites/portal/sancoes.js` | (v0.55.0, D13) Portal da Transparência sanctions page: waits for the table the page fills by script and returns it |
| `sites/impressao/paisagem.js` | (v0.39.0) Adds `@page { size: auto }` at the end of the page (again before printing) so the browser shows Portrait/Landscape; *.sistema.gov.br by the manifest, other sites by the background. |
| `fundo/editor.js` | (v0.38.0, from fundo.js) Puts code into the SEI editor page (MAIN world) and runs it (`rodarNoEditor`): tables, numbering, boxes, AGU, typing, styles, auto-save, spacing, MINUTA, check, date. v0.43.0: blank cabeçalho lines (`vaziasDoCabecalhoNoEditor`, `desfazerVaziasDoCabecalho`). |
| `sites/simples-nacional/consulta.js` | Simples Nacional "Consulta Optantes" page (injected, v0.17.2): types the CNPJ, Consultar, notice for the site check, "Mais informações", reads the result, makes the text PDF and sends it to the background; back to the form for the next CNPJ |
| `sites/sicaf/consulta.js` | SICAF "Situação do Fornecedor" page (injected): searches the CNPJ and catches the PDF (v0.13.0) |
| `fundo/login-govbr.js`, `sites/govbr/` | (v0.64.1) SerproID on a login the person opens; `login.js` also serves the searches |
| `sites/compras/aviso.js` | Notice on Compras pages (injected): clicks "Entrar com Gov.br" (Governo card), then "SerproID" on the Gov.br login (v0.21.2; only with the `entrarComSerproId` option, v0.21.3) and, on the Área de Trabalho, opens SICAF from the user menu; says where to click when a step fails (v0.13.0; v0.17.3) |
| `sites/compras-ifto/ponte.js` | Compras IFTO page (injected by the background only with the optional permission, v0.19.0): marks `<html data-extensao-ifto>`, receives `window.postMessage` pieces from the page itself and sends them to the background; answers `peca-recebida` |
| `janela/` | Icon window: extension version, recognized SEI, Settings and Check for update buttons (the latter hidden in Chrome) |
| `configuracoes/` | Settings page (each choice is saved immediately); v0.26.0: side menu, one group at a time (address `#sicaf`, `#compras`…), "Minhas unidades" list; base-e-sei: text fields `data-config` (stage 2), "Cópia das configurações" group to download and load the settings file (stage 5; browser permissions are not copied, SerproID stays off without the Gov.br permission) |
| `bibliotecas/pdfjs/` | pdf.js 6.4.299 legacy build (Mozilla, Apache-2.0, unmodified copy from npm `pdfjs-dist`): reads PDF text |
| `bibliotecas/zxing/` | ZXing 0.21.3 (MIT, unmodified npm `@zxing/library` UMD build): reads barcode (DANFE) and QR (DANFSe) from the invoice image (v0.54.0) |
| `icones/` | Instituto Federal mark (v0.9.5): `icone.svg` (Firefox) and `icone-16/32/48/128.png` (Chrome; drawn pixel-aligned per size, 128 with a 16 px transparent border) |
| `scripts/empacotar-chrome.js` | `npm run empacotar-chrome`: Chrome/Edge package (folder + `.zip` in `web-ext-artifacts/chrome/`, PNG icons, no Firefox keys) |
| `scripts/conferir-api.js` | (v0.43.3) first step of `npm run conferir`: names in the `api` of a `comum/` file that no other file or test uses |
| `scripts/conferir-cores.js` | `npm run conferir-cores`: colours written outside the list of `comum/quadro.js` (also a test in `npm test`); `fontes/`: IBM Plex Sans (SIL OFL) for the extension's own pages |
| `scripts/limpar-branches.js` | Lists (no argument) or deletes (`--apagar`) branches already 100% inside `origin/master`, local and remote; never `master`, the current branch, worktree branches or `docs/acumulado`; writes `.git/desfazer-limpeza-<date>.sh` to recreate them. A branch merged by squash is not detected (check the pull request, delete by hand) |
| `testes/` | Automated tests (`npm test`) |
| `.github/workflows/testes.yml` and `.github/scripts/` | Test cards on GitHub: one card per new test, closes resolved ones (`testes-para-cartoes.js`); `ler-resultados.js` summarizes what the user marked (for `/testes`); `testes-pendentes.js` reads the file |
| `.github/scripts/baixar-assinada.js` | When Mozilla answers "Version X already exists", downloads that version's already-signed `.xpi` (AMO API v5, waits up to 30 min) so `assinar.yml` publishes the Release anyway (12/11/2026) |
| `.github/scripts/conferir-pull-request.js` | Pull request check (in `assinar.yml`, runs on every pull request, never signs): refuses an outdated fork, a version out of sequence, a reused test number or a change to `docs/claude-regras/` by anyone but the owner, with the reason in Portuguese (18/11/2026; rules in `CONTRIBUTING.md`) |
| `.claude/` | Commands (`/planejar`, `/etapa`, `/testes`) and Claude Code permissions |
| `.github/workflows/assinar.yml` | GitHub: on every pull request and merge tests and checks; new version: signs with Mozilla (unlisted) and publishes the `.xpi`, the Chrome `.zip` and `updates.json` in Releases (see `publicacao.md`) |
| `fundo/folha.js` | (v0.43.0, spec `folha-encaminhamento`, stage 3) Writes the new Folha de Encaminhamento in the editor copy that the SEI opened; checks before and after; never saves or signs |
| `sites/contratos/lista-contratos.js` | (v0.40.0, D45) Contratos.gov.br contract list opened from the SEI notice: clears the filters, searches the company CNPJ, shows the contracts found; the person chooses |
| `sites/contratos/quadro-contratos.js` | (v0.45.0) Movable window of the contract-list pages (× stops the flow, Esc too, since v0.43.0): `abrirQuadro` |
| `sites/contratos/trocar-uasg-janela.js` | (v0.58.0) "Trocar UG/UASG" button, list of UASGs and switch, used by the contracts list and by "Minutas de empenho" |
| `sites/contratos/mudar-ug.js` | (v0.42.0, spec `trocar-uasg-contratos`) Fallback of "Trocar UG/UASG": opens the site's "Mudar UG" page, picks the UASG, clicks "Alterar" and goes back to the list |
| `comum/barra-extensao.js` | (v0.60.3) Extension bar (IFTO, –, ×, buttons), used on the SEI and on `contratos.comprasnet.gov.br` |
| `sites/contratos/saldo-empenho-menu.js` | (v0.60.1) Extension bar and side menu item "Consultar Saldo Empenho" of `contratos.comprasnet.gov.br` and its window: search in the minutas, id by `autocomplete`, balance |
| `fundo/saldo-empenho.js` | (v0.60.1) Balance by empenho id read on `contratos.sistema.gov.br` (token, subelement list, balances) for that window |
| `sites/contratos/minutas-empenho.js` | (v0.45.0) "Minutas de empenho" page: finds the empenho of the material invoice and, when the contract of type Empenho does not exist, offers the button that creates it (the site's own form; only on click) |
| `sites/contratos/unidade-descentralizada.js` | (v0.43.0, spec `unidade-descentralizada-ic`) Checks that UASG 158336 is in the "Unidade" list of the IC form; after the person's click, adds it as decentralized unit of the contract |
| `scripts/conferir-md.js`, `scripts/conferir-mapa.js`, `scripts/ler-arquivo.js` | `npm run conferir-md` (`.md` files too big for the way they are read, or with a missing or incomplete index; copy of the shared script), `npm run conferir-mapa` (code files missing in this map), saved pages and PDFs reading (see `docs/comandos.md`) |
