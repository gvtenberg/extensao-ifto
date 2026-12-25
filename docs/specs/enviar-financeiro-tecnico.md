# Send the process to Finance: technical notes

**Sections**: Files · Reading the tree · Opening the SEI screen · Unit search · Writing the unit · Settings page · Type list · Automated cases · Evidence

For the coder of `enviar-financeiro.md`. Checked in the code and in the saved pages on 24/12/2026 (v0.60.20), except where it says "not checked".

## Files

- New: `comum/enviar-processo.js` (pure rules), `sites/sei/enviar-processo.js`, `configuracoes/envios.js`.
- Changed: `comum/sei.js` (`linkEnviar` in `lerArvore`, same as `linkConcluir`: the link is on the process node when the process is open in the unit), `comum/sicaf-arvore.js` (function for the last block; none exists: `trechoPendente` gives what comes after the last Folha), `comum/configuracoes.js`, `manifest.json`, `docs/manual/`.
- Searched 24/12/2026: nothing in the code opens or fills "Enviar Processo". The original idea said it did.

## Reading the tree

- Reuse: `sei.lerArvore` (`tipoProcesso`, `assinaturas`, `temArquivo`, `feitoNoSei`; cancelled documents already left out), `sei.unidadeDaPagina`, `sicaf.ehFolha`, `ultimaFolha`, `tipoNaArvore`, `ajudas.semAcento` (removes accents only: also use capitals).
- **Show the button:** `arvoreComFolha` with the reading kept once per tree. That cache is today inside `arvoreDoTrecho` in `sites/sei/sicaf.js`: move it to `menu-documento.js` and use it in both, or the same folders are asked twice.
- **Warnings:** `arvoreComFolha` is not enough: it opens nothing when a Folha is already loaded, and in long processes the open folder may start with the Folha (23236.021969/2024-31, 23236.027495/2022-70). Read again with `lerArvoreAtual` (null = the process changed: stop), then open folders one by one with `arvoreCompleta` and `numerosDasPastas` until the start of the last block is found or no folder is left. Never `arvoreCompletaOuMesma` here: it hides the failure and gives false warnings.

## Opening the SEI screen

- `quadroDoDocumento` and the step "open this address in the right frame and wait for the load, with time limit and cancel" are inside `sites/sei/duplicar-documento.js`: move both to `sei-pedidos.js` and use them in the two features. The mark `extensaoIftoDuplicar` stays only in the duplication.
- Right page: form `frmAtividadeListar` with `acao=procedimento_enviar` in its address, and `hdnIdProtocolos` equal to the process of the click.
- Fill only after the frame's load event: `inicializar()` runs on load and rebuilds the unit list from the hidden field.
- Window: `janela.abrir`; button: `barra.botao` and `barra.mostrar`. `barra.botao` with an id that exists returns the old button without changing its text or click: update the text of the element, and find the envio by id inside the click.

## Unit search

- The address is in an inline script of the page: `new infraAjaxAutoCompletar('hdnIdUnidade','txtUnidade','controlador_ajax.php?acao_ajax=unidade_auto_completar_envio_processo&…')`.
- POST, form body: `palavras_pesquisa=<code>&id_orgao=<value of selOrgao>&unidade_atual=0`, in **UTF-8**. The body builder of the SEI forms (`documentosPagamento.montarCorpo`) writes Latin-1 and does not serve here: use `URLSearchParams`.
- The answer is read by the SEI as XML with `<item id descricao>` (a `complemento` may exist; the real answer has none): use an XML parser, not `lerHtml`. An answer that is not that XML = session ended or error: say so.
- Real answer saved on 24/12/2026: `ferramentas-de-teste/paginas-sei/enviar-processo-busca-unidade.xml` (search "CEF/DAP", one item: `id="110000228"`, `descricao` = code, " - " and name). It declares ISO-8859-1: read the bytes with `sei.htmlDaResposta` (`comum/sei.js`), never `.text()`, or the accents break. The accents of the saved file were restored by hand.

## Writing the unit

- `porLista(pagina, 'Unidades', itens)` in `sites/sei/duplicar-documento.js` already fills `sel…` and `hdn…`; `lerListaDoCampo` and `listaDoCampo` in `comum/duplicar-documento.js` read and write the format (`id±description`, joined by `¥`). Move `porLista` to `sei-pedidos.js`.
- `porLista` replaces the list: read what is there with `lerListaDoCampo` and pass it together with the new unit.

## Settings page

- `configuracoes/index.js` ties **every** checkbox of the page to `configuracoes[caixa.id]`, except a list of ids: leave the envio checkboxes out of that loop.
- `gravar`, `mostrarAviso` and the add and remove blocks of "Minhas unidades" are private to `index.js`: make one shared function for a list of blocks and use it for units and envios, without copying.
- `comPadroes` copies lists only on the surface: copy each envio and its types too, or a change reaches `PADROES`.

## Type list

- `entregarAUmaAbaDoSei` runs in the background and returns only the tab that accepted. Path: settings → background → SEI tab, which answers `{ recebido: true }`, reads "Pesquisa" and saves the list or the error in the browser storage; settings listens to the change.
- The SEI page takes the `acao=protocolo_pesquisar` link from its own menu (the SEI checks a hash) and uses `pedirAoSei`.
- Read `selTipoProcedimentoPesquisa` with `opcoesDaLista` (`comum/dados-processo.js`; export it). The saved page has 429 types and one blank option.
- The path was not tested in a browser.

## Automated cases

- Stage 1: two Folhas in a row; first Folha of a process; block with no invoice; Sicaf after the Folha; blank Anexo; unsigned Folha and ateste; cancelled document; accents and capitals in the type; unit not found and repeated; removed ready-made envio stays removed; the copy of the settings keeps the envios, an empty list too; changing an envio does not change the defaults.
- Stage 2: the checkboxes of an envio do not become loose settings; no SEI tab; session ended; type ticked that is not in the list.
- Stage 3: the test empties the unit list of the saved page first (it was saved with the CEF chosen) and uses a tree with a Folha; unit already in the list; another unit in the list; wrong process; process changed while loading; screen that does not load; closed process, other type and other sector (no button); two envios; envio renamed and removed with the SEI open; "Enviar" never clicked.
- Stage 4: each warning; nothing missing; Folha alone in the open folder with the block in a closed one; folder that does not open; "Cancelar" while reading; second click; box unticked.

## Evidence

In `ferramentas-de-teste/paginas-sei/`: `enviar-processo-sei.html` (inner frame `controlador_data/controlador_utuh.html`, scripts `InfraAjax_utuh.js` and `InfraLupas_utuh.js`), `SEI - Pesquisa.html`. The process of the first one has no Folha in its open folder, and its form was saved with the CEF already chosen.
