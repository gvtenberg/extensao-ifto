# Check the documents the extension added

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done (v0.46.0, all stages), then **replaced** by stage 9 of `../melhorias-pequenas-sei.md` (24/12/2026): no window for one process, buttons in the summary of the Ordens Bancárias. Manual tests T500 to T505 still in `TESTES-PENDENTES.md`
- **Requested on:** 04/12/2026 · **Planned on:** 05/12/2026 (reviewed by an Opus agent the same day) · **Deadline or priority:** none given
- **Planned version:** next middle number at stage 1 (`git show origin/master:manifest.json`; the old local numbers 0.44–0.47 were never published; round v0.44.0 is taken by the cleanups)

## 1. Goal (what for)

When the extension adds more than one document to a SEI process at once, today it opens only the first. The person must find the others in the tree to check them. A small window with Anterior/Próximo lets them check each added document, one at a time. It works when the person can go through all of them without searching the tree.

## 2. Out of scope

- **Ordens Bancárias** (user, 05/12/2026): each OB is added alone (`sites/sei/ordem-bancaria.js:561`), so they stay as today. The same goes for other single-document flows (Duplicar, Compras).
- A "Conferido" mark per document, and a list showing all of them at once (user chose the simple window).
- Keeping the list after a page reload or a change of process.
- Adding a single document: stays as today (opens it, no window).
- Any change to how the documents are added.

## 3. Decisions to confirm

None open: all were answered in the chat on 05/12/2026 (section 4).

## 4. Decided rules

- **Where:** the multi-document inclusion window (`incluirNaJanela` → `abrirIncluido`, `sites/sei/sei-pedidos.js:471`). It serves dragging files onto the tree (`arrastar-arquivos.js`), Sicaf/Consulta/Anexo (`sicaf.js`) and the Instrumento de Cobrança (`instrumento-cobranca.js`). One shared spot, no per-site code.
- **When:** only when **2 or more** documents were added or changed in one go, **also after Parar or an error** (with the ones that went in).
- **Which documents:** the new ones plus any existing document that received a file (e.g. a blank Anexo). Failed ones are left out. The list cannot come from the saved results alone: they may be `null` or have no link (`sei-pedidos.js:198, 279-280`; `comum/sei.js:84`). Build it from the ids of saved results that have one, **plus** the new ids in the tree after the inclusion (not in `antes`), **plus** the changed existing ids.
- **Order:** the order of the documents in the new tree (`nova.documentos`), not the internal number (`primeiroIncluido` uses the smallest internal number, which can differ).
- **Setting:** checkbox "Conferir os documentos incluídos", **on by default**. The default goes in `PADROES` (`comum/configuracoes.js`). Off = today's behaviour (opens only the first).
- **Window:** built with `janela.abrir` (with `aoCancelar`, and a "Fechar" button). That gives the shared frame, "–", "×", Esc, dragging and `evitarSobreposicao` (AGENTS.md top rules). Contents: the document's name as the tree shows it ("Documento N" if it is not readable yet, e.g. in a closed folder), "2 de 3", "◀ Anterior" and "Próximo ▶". Each click opens that document on the right, as `abrirIncluido` does today (`abrirNaArvoreNova`).
- **Runs only in the top page** (the manifest uses `all_frames`; same guard as `lista-assinaturas.js:7`). Opening a document changes only the tree and right frames, so the window stays; leaving the process or reloading the top page removes it by itself.
- **Start:** opens the 1st document on the right, as today, and the window shows "1 de N". Anterior is disabled on the 1st.
- **While a document opens:** Anterior and Próximo are disabled until it has opened (or failed, up to 20 s).
- **End:** on the last document, "Próximo" becomes "Fechar" and closes the window.
- **Folha de Encaminhamento:** clicking "Criar Folha de Encaminhamento" (`sei-pedidos.js:477-483`) closes the check window first, so the Folha being written unsaved in the editor is never replaced.
- **Closing:** ×, Esc or "Fechar". Nothing is saved, so the closing rule ("closing a window stops its flow") is met by removing the window.
- **Texts:** KISS (AGENTS.md); final wording checked at the stage.
- **Console:** `Extensão IFTO: conferir incluídos: …` lines (how many, which ids, each step, why a document did not open).

## 5. What changes

- Sites and pages: IFTO SEI, process page (tree + right frame).
- Data read or written: nothing new. Reads the tree as today; writes nothing to the SEI. One new setting in browser storage.
- Extension screens: new checkbox in settings; new small window on the process page.
- Likely code files: `comum/sei.js` (pure helper for the list, next to `primeiroIncluido`), `comum/configuracoes.js` (`PADROES`) + `testes/configuracoes.test.js`, `configuracoes/index.html` + its script, `sites/sei/sei-pedidos.js` (`abrirIncluido` and the Folha button), a new `sites/sei/conferir-incluidos.js`, `manifest.json`. Reuse: `janela.abrir`, the Anterior/Próximo pattern of `sites/sei/lista-assinaturas.js`, `abrirNaArvoreNova`.
- Docs: rule line in `docs/regras/` (SEI inclusion file), `docs/manual/` and `README.md` (new setting), `docs/historico.md`.

## 6. Stages

- [x] Stage 1 – Pure rule plus the setting. The helper that gives the list of added or changed documents in tree order (from saved results, tree before and after). The setting in `PADROES` and on the settings page. Test: `npm test`: only new; new plus existing; a `null` result; a result without a link; one document = no window; failures left out; tree order different from number order; setting default on.
- [x] Stage 2 – The window. Opens after 2+ documents (also after Parar or an error) when the setting is on, with the 1st open; Anterior/Próximo/Fechar; buttons disabled while opening; closes on "Criar Folha de Encaminhamento"; top page only. Console lines. Test: `npm test`, `npm run conferir`, manual tests in `TESTES-PENDENTES.md`.
- [x] Stage 3 – Browser test (`npm run testar-navegador`) with a saved process page after an inclusion of several documents (to be saved by the user).

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese): drag 3 files and step through them; Sicaf+Consulta+Anexo at the CGOC, then "Criar Folha de Encaminhamento" (window closes, Folha kept); stopping with Parar after 2 documents; one file only (no window); setting off (as today); × and leaving the process.
