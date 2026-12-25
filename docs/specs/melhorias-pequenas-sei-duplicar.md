# Small SEI improvements: duplicate several, add several to the direction list

**Sections**: Duplicate · Creating each copy · Lista para a direção

Rules of stages 5 and 7 of `melhorias-pequenas-sei-varios.md`.

## Duplicate

- Same rules and copied fields as "Duplicar documento" (`regras/sei-processo.md`), only with the process open in the unit.
- A document whose registration cannot be fully copied (level or type not found, the type asks for a number (`numeroObrigatorio`), or its form has no `optProtocoloDocumentoTextoBase`) is **not** created; it appears at the end with the reason, to be duplicated alone. A form cannot stay open in the middle of the list.
- The button of the window ("Duplicar 5 documentos") is the confirmation. "Parar" does not undo the copies already created; the window says how many exist.
- `seiPedidos.duplicarExterno` creates the copy **and** opens it (`abrirIncluido`), reloading the tree each time. Separate the two: create all copies, then one `abrirIncluido` with all of them (stage 9 comes before and removes the checking window, V7). "Duplicar documento" keeps working as today.
- First copy (first in the order of the tree) made in the SEI: open its editor with the `urlEditor` kept when it was created, by a new background message that only checks the address (`sei.ifto.edu.br`, `acao=editor_montar`) and opens the window. Never `abrirEditor` of `fundo/compras-ifto.js`: it writes and saves text. No address: only select the copy in the tree. External: `abrirIncluido` clicks it, then `abrirAlterarExterno` if `duplicarExternoAlterar` is on.
- Today a document made in the SEI is saved by a click on the Salvar of the open form, and the editor opens. Creating the copies without opening each editor is **not checked** on the SEI: code it with the way out of `melhorias-pequenas-sei-testes.md` (never send twice, confirm in the tree, stop if in doubt).

## Creating each copy

- Made in the SEI: reuse `criarDocumento`, `documentoNovo` (`sites/sei/compras-ifto.js`) and `linksDoDocumento` (`comum/compras-ifto.js`), which already create a document without screens; move the shared part to its own file, used by both. The Compras flow does not change.
- Fields that change: `rdoTextoInicial=D` with the SEI number of the original in `txtProtocoloDocumentoTextoBase`; `txtDescricao`, `hdnInteressados`, `hdnDestinatarios` and `hdnAssuntos` as in the original, sent even when empty (otherwise the form's suggestions stay); level; Hipótese Legal; `hdnFlagDocumentoCadastro=2`.
- Hipótese Legal: send the id read from the original (`lerCadastro`). Do not look for it in the list of the form: the list comes later, by another request.
- Read the tree just before each copy (`lerArvoreAtual`), then send once. Result:
  - the form comes back = refused: failure with the message of the SEI, go to the next one;
  - the answer has an id that was not in the tree, or the tree has exactly one new document (`novosNaArvore`) = created;
  - none new, two or more new, or no answer in time = in doubt: never send again; stop the copies of documents made in the SEI, go on with the external ones and say which document to check.

## Lista para a direção

- Same rules as "Adicionar vários" (only what can be signed, already signed, already sent). The "Adicionar vários" button in the list window uses the same choice in the tree, so the extension no longer opens closed folders by itself (today it reads up to 2).
- What the list shows today beside each name ("já está na lista", "já assinado por …", "enviado em …") goes in the mouse-over text of the box; already signed or sent still asks before entering (`confirmarDocumento`).
- Update in the same work: `regras/lista-direcao.md`, `docs/manual/funcionalidades-direcao-e-pagamento.md`, the browser test and the card T234 (today they expect the closed folders). The title of the card does not change, only its text.
