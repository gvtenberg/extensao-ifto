# Join textoDoHtml, textoSimples and the other HTML-to-text copies

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done (v0.43.3, 05/12/2026)
- **Requested on:** 05/12/2026 · **Deadline or priority:** code cleanup (item 2 of the duplication review in `docs/melhorias-futuras.md`)
- **Planned version:** 0.43.3, same round as `specs/feitas/bugs-editor-v0-43-3.md` and `specs/feitas/juntar-funcao-ligada.md` (`rodada/v0.43.3`); if that round was already merged, last +1

## 1. Goal (what for)

One function turns HTML into text and HTML codes (`&aacute;`, `&ndash;`, `&#x2013;`…) into letters. Today 5 copies, each with its own list of codes, so a code read in one place may be missed in another. Nothing changes for the people who use the extension.

## 2. Out of scope

- `funcaoLigada` (`specs/feitas/juntar-funcao-ligada.md`), `pedirAoFundo`, `arvoreDoProcesso`/`vigiarQuadros`, `semAcento`.
- Changing what each feature does with the text (only how the text is read).

## 3. Decisions to confirm

None open.

- [x] D1 – Scope. Answer (05/12/2026): all 5 copies: `textoDoHtml` in `comum/conferir-documento.js` and `comum/sicaf.js`, `textoSimples` in `comum/todos-os-estilos.js` (and its pass-through in `comum/salvamento-automatico.js`), `decodificar` in `comum/compras-ifto.js`, `textoDoParagrafo`'s codes in `comum/data-documento.js`.
- [x] D2 – Different results. Answer: one function with a `linhas` option (one line per paragraph, for SICAF/ateste); one code list for all (everyone gets the codes others already read); all old tests keep passing.
- [x] D3 – Version. Answer: v0.43.3, with the other cleanups.
- [x] D4 – Manual test. Answer: none; automated only (`npm test`, `npm run conferir`, `npm run testar-navegador`, which already cover the ★ style and the ateste with saved pages).

## 4. Decided rules

- New small file `comum/ajudas.js` (shared with the small helpers of `specs/feitas/juntar-ajudas.md`, D2 there) (`ExtensaoIFTO.ajudas` in the browser, `module.exports` in Node), no dependencies, so it can run alone (editor page in world MAIN, Compras IFTO site):
  - `decodificar(texto)`: only the codes → letters (union of today's lists; `&amp;` last).
  - `textoDoHtml(html, { linhas })`: drops `<script>`/`<style>` blocks, tags and invisible characters, decodes, joins spaces; `linhas: true` = `<br>` and paragraph/cell ends become line breaks, empty lines dropped (today's `comum/sicaf.js` result).
- Tag replaced by nothing or by a space: **always keep each copy's current way** (option of `textoDoHtml`), e.g. `textoSimples` joins `<b>Pal</b>avra` without a space (★ paragraph search); never switch a caller to another way (review 05/12/2026).
- Callers use the new file directly; the old names leave the `api` of each file.
- The new file is added **before** its users in every load list: `manifest.json` groups, `fundo/fundo.js` (`importScripts`), `fundo/editor.js`, `fundo/compras-ifto.js`, `fundo/busca-sicaf.js`, `fundo/busca-ic.js`, `fundo/preencher-ic.js` (world MAIN list), the extension pages `configuracoes/index.html` and `janela/index.html` (they load `comum/` files with `<script src>`) and the browser tests that inject these files. A missing list = a broken page: check each with `grep`.

## 5. What changes

- Sites and pages: none for the user (SEI, editor, Compras IFTO, Contratos.gov.br, SICAF, Simples: same behaviour).
- Data read or written: none.
- Extension screens: none.
- Likely code files: new `comum/ajudas.js`; `comum/conferir-documento.js`, `comum/sicaf.js`, `comum/simples-nacional.js`, `comum/dados-processo.js`, `comum/todos-os-estilos.js`, `comum/salvamento-automatico.js`, `comum/compras-ifto.js`, `comum/data-documento.js`; `sites/sei/sicaf.js`, `sites/sei/folha-encaminhamento.js`, `sites/sei/editor-estilos.js`; the load lists above; tests in `testes/` (new `testes/ajudas.test.js` with every old case of the 5 copies).

## 6. Stages

- [x] Stage 1 – Create `comum/ajudas.js` and `testes/ajudas.test.js` (every case of today's tests of the 5 copies, plus one test per difference found between them); switch `conferir-documento`, `sicaf` (`linhas: true`), `simples-nacional`, `dados-processo`, `data-documento` and their callers in `sites/sei/`; add the file to the content-script and background load lists. Test: `npm test`, `npm run conferir`, `npm run testar-navegador`.
- [x] Stage 2 – Switch the copies that run alone: `todos-os-estilos.textoSimples` (+ `salvamento-automatico`, `sites/sei/editor-estilos.js`, `fundo/editor.js` list) and `compras-ifto.decodificar` (+ `fundo/compras-ifto.js` list). Test: same commands; the ★ style browser test (T188) and the Compras IFTO tests pass; `grep -rn "fromCodePoint\|fromCharCode" comum` finds only `ajudas.js` and `pdf-texto.js` (another use).

- Done 05/12/2026: `textoDoHtml(html, { linhas, colar })`: default = conferir/data way, `linhas` = SICAF way, `colar` = ★ way (block, `<br>` and tags dropped without a space). `grep fromCharCode` also finds `comum/sicaf.js` base64 (another use).

## 7. Manual tests

None (D4).
