# Ordens Bancárias: include, check, conclude and go on

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done (05/12/2026, v0.44.0; T486, T487 critical; T457 replaced)
- **Requested on:** 05/12/2026 (re-plan after T457 failed: "not what was asked") · **Deadline or priority:** Finance (CEF) daily use
- **Planned version:** 0.44.0, inside round v0.44.0 before `specs/feitas/juntar-arvore-e-quadros.md` (user, 05/12/2026 after the specs review; order in `specs/feitas/dividir-sicaf-sei.md`); all its stages keep 0.44.0
- Replaces stages 5–6 of `ordens-bancarias.md` (its D15 and D14). Reading, blank choice and inclusion (its D1–D13, D16–D17) stay as they are; stage 7 (tree drag) stays there.

## 1. Goal (what for)

In the confirm mode, the person goes through the OBs one by one: "Incluir" adds the OB, the person checks it in the SEI, and one click concludes the process and opens the next one. It worked when a list of OBs ends with every PDF in its process and every process concluded in the unit, with no extra clicks in the SEI.

## 2. Out of scope

- "Concluir todos" (bulk conclusion at the end of the list): dropped (user, 05/12/2026).
- Other SEI actions (send, sign); processes the extension did not open from the list.

## 3. Decisions to confirm

None open (all answered in the chat on 05/12/2026, recorded in section 4).

## 4. Decided rules

**Buttons of one stop (confirm mode)** — left "Anterior", middle the green main action, right "Próximo" (as T458).
- **D1 After "Incluir":** the window stays on the process so the person checks the new document; middle becomes **"Concluir e próximo"** (concludes in the unit, then opens the next stop), right stays "Próximo" (goes on without concluding).
- **D2 Several OBs of one process:** one stop per OB as today, but the list **groups the OBs of the same process** one after the other (the place of the process's first file decides). Only the **last OB of that process** offers "Concluir e próximo"; earlier ones offer only "Próximo". An OB of the process that was skipped or failed does not block it: the button appears with the line "A OB 627 deste processo não foi incluída." (the person decides; `podeConcluir` changes: OBs not included become a note, not a block). An OB already in the process (D6) counts as done.
- **D3 Last stop of the list:** the middle button reads **"Concluir e ver o resumo"**; right "Ver o resumo".
- **D4 Process closed in the unit:** middle button **"Reabrir e incluir"**: one confirmation, then reopen, **read the tree again** (blank document and "already in the process" checks, old D7–D8 and D11, depend on the process being open) and include; then D1. If the reopen fails, SEI's message in red, nothing included.
- **D5 Left open:** the extension reopened the process (D4) and the person clicks "Próximo" (or "Anterior") without concluding: ask "O processo continua aberto nesta unidade. Concluir antes de seguir?" with "Concluir" / "Seguir sem concluir". Without concluding, the summary says "processo continua aberto nesta unidade". The × / Esc / "Fechar" do not ask (top rule: closing stops the flow).
- **D6 OB already in the process** (an "Ordem Bancária" with file for the same NF, old D11): text "Esta OB já está no processo (3412345).", the extension opens that document for checking, middle "Concluir e próximo" (D2 still applies), and a small link "Incluir mesmo assim" (then the normal "Incluir"). Replaces the old question.
- **D7 SEI refuses to conclude** (e.g. retorno programado): SEI's message in red, stay on the process with "Próximo"; summary "não concluído: <motivo do SEI>". The OB stays recorded as included.
- **D8 Setting removed:** "Concluir os processos depois de incluir" leaves the options page; "Concluir e próximo" is always offered. The stored value is ignored (not erased).

**Automatic mode** (old D14, kept)
- **D9 "Incluir todas":** lists every PDF with its status, includes them one at a time without opening the processes, "Parar" stops after the current one (time limits as `incluirNaJanela`). Process closed in the unit: reopened and included as D4, without asking each time (the person started "Incluir todas"); summary "processo reaberto". OB already in the process (old D11): not included, warning in the summary. **How (user, 05/12/2026, at coding):** the extension opens each process by itself in the same tab (quick search), includes, then goes to the next; nobody clicks in between.
- **D10 Concluding in automatic mode:** checkbox **"Concluir os processos"** in the window before "Incluir todas", **unchecked by default**; when checked, each process is concluded after its last OB was included (D2 order); a process where nothing was included (e.g. every OB already there) is **not** concluded. Unchecked: a process the extension reopened shows "processo continua aberto nesta unidade" in the summary. SEI refusal = D7 line in the summary.
- **D11 After "Incluir todas":** Anterior/Próximo open each included document for viewing; when not concluded (D10 unchecked), each stop offers "Concluir e próximo" as D1–D3.
- **D12 OB already in the process, automatic mode** (user, 05/12/2026): not included and its process not concluded; the summary line says "Esta OB já está no processo (3412345)." with two buttons: **"Abrir o processo"** (opens it in the SEI page so the person checks the documents) and **"Incluir"** (includes this OB with one click, as the normal "Incluir"; then, if D10 is checked, the process is concluded as D10). The Anterior/Próximo viewer (D11) also stops at these OBs, with the same D6 buttons.

**Texts and console:** short texts (AGENTS.md "Texts KISS"); `Extensão IFTO: Ordens Bancárias: …` lines for reopen, include, conclude, SEI answers and why each failed.

## 5. What changes

- Site: `sei.ifto.edu.br`. Writes: reopen, external documents, "Concluir Processo", always after the person's click (confirm) or the "Concluir os processos" checkbox (automatic).
- Screens: the Ordens Bancárias window (buttons D1–D7, checkbox D10, "Incluir todas", "Parar"); options page loses one setting (D8).
- Code: `comum/ordem-bancaria.js` (pure rule: which buttons a stop shows, from its state), `sites/sei/ordem-bancaria.js` (reuse `reabrir`, `concluir`, `alterarSituacao`, `situacaoParaConcluir`; drop `concluirPeloBotao` and the `ordensBancariasConcluir` option), options page, `testes/`.

## 6. Stages

- [x] Stage 1 – Pure rules in `comum/ordem-bancaria.js` + Node tests: grouping by process (D2), `botoesDaParada(estado)` (D1–D7: closed, included, already in the process, last of process, last of list, left open), `podeConcluir` with the note instead of the block (D2); remove the setting (D8, also in `docs/manual/` if it is described there). Test: `npm test`.
- [x] Stage 2 – Confirm mode in the window: "Reabrir e incluir", "Concluir e próximo" / "Concluir e ver o resumo", the D5 question, D6 and D7, summary lines, console. **Critical test** (writes to the SEI); replaces T457 (ask the user to close its card).
- [x] Stage 3 – Automatic mode (D9–D12): "Incluir todas", "Parar", checkbox "Concluir os processos", viewer with "Concluir e próximo", D12 buttons in the summary. **Critical test.**

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese).
