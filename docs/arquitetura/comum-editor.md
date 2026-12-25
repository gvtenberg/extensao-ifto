# Architecture: Pure rules: SEI editor and document text

Search by file name (`grep`). Index: `../arquitetura.md`. Base files: `comum.md`.

| File or folder | Purpose |
| --- | --- |
| `comum/titulo-vertical.js` | (v0.45.0) "Título vertical" rules: editor page address, text hidden in the PNG (`esconderNoPng`, `lerDoPng`), lines and pieces (`montarLinhas`), convert/undo/skip per cell (`classificarCelula`, `decidirAcao`) |
| `comum/impressao.js` | (v0.39.0) Print in landscape: the style that unlocks the paper size, *.sistema.gov.br and all-sites origins, `ehPaginaDaWeb`; `temAcessoProprio`/`anotarAcessoProprio` (Compras IFTO and Gov.br need their own permission even with all sites allowed; storage `permissoesProprias`) |
| `comum/pdf-texto.js` | Small text PDF maker (v0.17.0): A4, Helvetica and Helvetica-Bold with accents (WinAnsi), line wrap by letter width, several pages; text is searchable (`gerarPdf`) |
| `comum/minuta-edital.js` | (v0.22.0) MINUTA mark of editais: finds and removes the SEI Pro watermark style and the "MINUTA DE DOCUMENTO" labels (`tirarMarcaMinuta`), visible "minuta" left in the text, Edital type by the window title (`ehEdital`, uses `sei.tipoDoDocumento`) |
| `comum/espacamento-documento.js` | (v0.26.11, spec `conferir-documento` stage 7) Spacing between parts: tight gaps from the measures (`planejarEspacamento`: CSS selectors for the saved document and the editor), the hidden style block and its mark (`temEspacamento`, `tirarEspacamento`) |
| `comum/data-documento.js` | (v0.23.0) Date helpers (`acharData`, `dataPassou`, `ehOficioOuPortaria`); v0.26.9: document date of every type (`datasDoDocumento`: "Cidade, data." line or title), `conferirData` (wrong month/year, future, pattern), `corrigirData`, `fraseAntesDeAssinar`; v0.26.11: `ehLinhaDaData` (spacing), style blocks are not text |
| `comum/tabelas-editor.js` | (v0.24.0) Table margins in the old SEI format: read (`lerMargens`); v0.25.1 px fields (`lerPixels`, `mostrarPixels`), "Alinhar com o texto" values; v0.64.2 rows to insert, 1 to 50 (`lerQuantidadeDeLinhas`) |
| `comum/numeracao-edital.js` | (v0.25.0) Long numbers in edital items: classes and widths, the hidden style block (`BLOCO`) and its mark (`temCorrecao`) |
| `comum/todos-os-estilos.js` | (v0.29.0) All styles in every document: fixed list (41 Edital styles), learned styles, main-text roots, extras (★, alphabetical, no repeated names), hidden style block |
| `comum/salvamento-automatico.js` | (v0.31.0) Automatic copy rules: document id, same content, expired (7 days) and oldest copies, other window alive, paragraph differences (LCS); v0.31.1: `mudarNomes` carries v0.31.0 copies to the new key names |
| `comum/trocar-uasg.js` | (v0.42.0, spec `trocar-uasg-contratos`) Pure rules to change the UASG in Contratos.gov.br: header UASG, "Mudar UG" page, option order, the UASG list of the settings, the note that survives the reload |
| `comum/aviso-do-site.js` | (v0.43.0) Progress notice on sites outside the SEI (SICAF, Simples Nacional, Contratos.gov.br): right side, IFTO tag, movable, × and Esc stop the search (`sicafCancelar` / `icCancelar`). Injected with `comum/janela-movel.js` by `fundo/busca-sicaf.js` and `fundo/busca-ic.js`. v0.64.1: without `tipoParar` closing only closes; one button, "–" and no focus (Gov.br login, `fundo/login-govbr.js`) |
