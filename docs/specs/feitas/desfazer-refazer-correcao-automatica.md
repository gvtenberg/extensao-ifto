# Undo and redo of what the extension changed in the SEI editor

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done on 21/12/2026 (v0.57.1), published in v0.57.2; manual tests T638 to T658 still in `TESTES-PENDENTES.md`
- **Requested on:** 21/12/2026 · **Deadline or priority:** normal
- **Version:** 0.57.1, both stages

## 1. Goal (what for)

When the SEI editor opens, the extension corrects two things by itself and shows a green "Desfazer…" button, which looks the same as the "Corrigir…" buttons. People click it thinking something still has to be fixed, lose the correction and cannot get it back. The notice will say what was already done, with a grey "Desfazer", and after an undo it will offer "Refazer".

## 2. Out of scope

- The "Corrigir…" notices with a review panel (AGU formatting, typed numbering): they keep the green button. (21/12/2026, user: every other one-click "Corrigir…" notice (date, cargo, italic, process number, capa, cabeçalho and rodapé, MINUTA, numbering) was added to this work: after the click it shows "✓ …" with a grey "Desfazer", then a green "Refazer", through `caixaEditor.corrigirComDesfazer`.)
- The spacing and blank line rules, and anything saved in the SEI (the person still clicks Salvar).
- Ctrl+Z: the notice does not follow it, as today.

## 3. Decisions to confirm

None open. All answers are of 21/12/2026 (user).

## 4. Decided rules

### What the person sees (example: space between sections)

1. The editor opens. The notice says "✓ Espaço entre seções ajustado." with a grey "Desfazer".
2. Click on "Desfazer": the space goes away. The notice says "Espaço entre seções desfeito." with a green "Refazer".
3. Click on "Refazer": back to 1. This can be repeated as many times as wanted.
4. Close and open the document again: back to 1, even if it was saved undone. Nothing is remembered.

### The four notices

| Notice | Done (grey "Desfazer") | Undone (green "Refazer") |
| --- | --- | --- |
| Space between sections (automatic) | "✓ Espaço entre seções ajustado." | "Espaço entre seções desfeito." |
| Blank lines of the cabeçalho (automatic) | "✓ Linhas em branco tiradas do cabeçalho." | "Linhas em branco de volta ao cabeçalho." |
| Restaurar versão salva (after a click) | "✓ Versão salva restaurada." | "Restauração desfeita." |
| Colar conteúdo (after a click) | "✓ Conteúdo colado." | "Colagem desfeita." |

### Rules for all four

- **D1 – Colour:** the sentence is always in view, in the normal text colour. "Desfazer" has a white background and grey border. Green is only for what still needs a click.
- **D2 – Explanation:** the longer text, the list of places and the reminder to click Salvar stay behind the (?). Red and yellow warnings stay in view, together with the button.
- **D3 – Icon number:** after a correction or an undo, the notice does not count in the number of the "IFTO" icon. The first offer to restore a saved version still counts, as today.
- **D4 – Failure:** the notice shows "Não consegui desfazer." or "Não consegui refazer." with the reason, and keeps the same button for another try. Exception: when the editor was lost while changing the text, only the instruction to press F5 appears, as today.

### Automatic corrections only

- **D5 – Typed text is kept:** "Refazer" corrects the text as it is now. What the person typed in between stays.
- **D6 – Nothing to redo** (the person already fixed it by hand): the notice says "Nada a corrigir." with no button.

### Restaurar and Colar only

- **D7 – Restaurar buttons:** after an undo, "Refazer" takes the place of "Restaurar versão salva neste computador"; "Ver diferenças" and "Descartar versão salva" stay. On a new opening the button has its normal name.
- **D8 – Which text comes back:** in Restaurar, the newest version saved on this computer, which may include what was typed after the first restore. In Colar, the same content pasted the first time.
- **D9 – Confirmation:** "Refazer" replaces the whole text. If the person changed the text after the undo, ask first: "O que você escreveu depois de desfazer sai do editor. Refazer mesmo assim?". If nothing changed, do not ask. The confirmation that exists today (document saved in the SEI after the saved version) also applies; when both apply, ask once, with both sentences. A new "Desfazer" brings back the text of just before.
- **D10 – Confirmation to undo:** if the person changed the text after restoring or pasting (or after "Refazer"), "Desfazer" asks first: "O que você escreveu depois de restaurar sai do editor. Desfazer mesmo assim?" (in Colar, "depois de colar"). If nothing changed, do not ask.

## 5. What changes

- **Pages:** SEI editor window only (`acao=editor_montar`), in the "Avisos da extensão" window. No new storage, permission, setting or login.
- **Reuse:** `caixaEditor.criarCaixa`, `pedirAoFundo`, `ajudas.criarElemento`, `registro.criar`, `regras.mesmoConteudo` (already used in `salvamento-automatico.js`, for D9 and D10), colours of `comum/quadro.js`. `fundo/` needs no change: the messages used today already undo and redo.
- **New:** one shared function in `caixa-editor.js` for the Done/Undone pair, used by the four notices, with its line in `docs/arquitetura/ajudas.md` and an "only here" check in `testes/padroes.test.js`. Search again before creating it (`AGENTS.md`, "No repeated code").

### Notes for the coder

**`sites/sei/caixa-editor.js`**
- Do not use `mostrar` for Done, Undone or a failure that keeps the button: it replaces the body (this is why the button disappears today), hides the (?), paints `ok` in bold green, and counts every class except `ok` in the icon number. Update the notice in place and call `resolver()`.
- `.corpo.resumido` hides the sentence when the notice has a button. The sentence of these notices must stay in view.

**`sites/sei/espacamento-documento.js`**
- `aplicar` returns silently when there is nothing to do or it fails. It must tell the caller which one happened (D4, D6).
- `aplicar` also creates the notice. On a redo, update the existing one.
- "Desfazer" and "Refazer" both wait their turn in `rodando`; today "Desfazer" does not, so a re-check already running (`extensao-ifto:estilos-mudaram`) can put the space back.
- `desfeito` becomes true when the undo starts (false again if it fails), and false only after a redo that worked.

**`sites/sei/conferir-documento.js`**
- "Refazer" runs `cabecalhoTirarVazias` again. Each run brings the new `antes` and `depois` for the next undo.
- The undo is refused when the person edited the cabeçalho after the correction (`desfazerVaziasDoCabecalho`). This is expected: show the reason (D4).
- With the blank lines back, a new check of the document can also show the "Corrigir" notice of the cabeçalho. This is expected.

**`sites/sei/salvamento-automatico.js`**
- `trocarTexto` creates today's "Desfazer"; `oferecer` rebuilds the notice after an undo and already reads the newest saved version (D8).
- D10: compare the editor with what `trocarTexto` read right after changing the text (`depois`), not with the saved or pasted content: the editor may change it slightly. If either reading failed, ask.
- After an undo, the text next to Salvar ("Há uma versão salva: clique para escolher") calls `oferecer` again. It must keep "Refazer", not go back to "Restaurar…".
- If the undo fails, `pendente` stays true and the automatic saving stays stopped. Put it back to false.
- Closing the Colar notice, or clicking "Copiar conteúdo", removes it and its undo, as today.

## 6. Stages

- [x] **Stage 1 – The 2 automatic corrections** and the shared function. Browser tests first:
  - New: undo, redo and undo again, checking the editor text each time; typed text kept; "Nada a corrigir."; a failure keeps the button; undo during a style re-check; both corrections undone and redone in both orders; no number in the icon while undone.
  - Existing ones that change: T409, T410 and T411 (`sei-editor-3`) look for the old button names; T409 also expects the first sentence hidden; T452 (same test) expects every `.principal` button to be green. T165 (`sei-editor-1`) and T270 (`sei-editor-2`) must still pass.
  - The test helpers find a notice's button by `.principal`: update them if the grey button gets another class.
- [x] **Stage 2 – Restaurar and Colar.** Browser tests first:
  - New: undo and redo in each; redo with and without text typed after the undo (D9); undo in each with and without text typed before it, and "Cancelar" changes nothing (D10); Restaurar brings the newest saved version; the yellow result (text not equal to the saved version) keeps its warning and "Desfazer"; the confirmation of a document saved later in the SEI.
  - Existing ones that change: T193, T194 and T209 (one test in `sei-editor-2`: after the undo it looks for "Restaurar…" and it waits for "Conferido" in the notice). Check T198 (Colar, `sei-listas-b4`).

At the end: move the rules to `docs/regras/` (`conferir-documento-espacamento.md`, `conferir-documento.md`, `sei-editor.md`) and update `docs/padrao-visual-janelas.md` (green = still needs a click; grey = undo).

## 7. Manual tests

New cards at the end of `TESTES-PENDENTES.md` (in Portuguese, next free number when coding):

- Stage 1: undo and redo the space between sections; the same for the blank lines of the cabeçalho; save after a redo and check the saved document.
- Stage 2: undo and redo after Restaurar; the same after Colar; "Refazer" after typing something, and "Desfazer" after restoring or pasting and typing (all ask first).
- Update the expected results of T165, T194, T198, T409, T410, T411 and T452 to the new texts and colours. Titles stay the same.
