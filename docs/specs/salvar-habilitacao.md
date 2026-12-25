# Repeated files in "Consultar habilitação"

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Rules: finding the repeated files · 4a. Rules: the answer and the window · 4b. Rules: messages of the SICAF · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code; reviewed on 25/12/2026 (twice)
- **Requested on:** 25/12/2026 · **Deadline or priority:** before `consultas-em-paralelo.md` (both touch the end of the check)
- **Planned version:** last number +1 over the round branch (0.66.4 on 25/12/2026); one number for the spec

## 1. Goal (what for)

"Consultar habilitação" asks the browser's download history, not the disk, if a file already exists (D8 of `consulta-habilitacao-licitacao-regras.md`). It asks about files already deleted, and saves "(1)" copies without asking when the history was cleared. It worked when the question appears only if the file is in the folder, whatever the history says.

## 2. Out of scope

- The spec `consultas-em-paralelo.md` and its branch.
- Comparing the content of the two files: same name in the company folder is a repeated file.
- The other saves in Downloads (SICAF and Simples copies, "Baixar vários documentos").
- Other texts of the window ("Tente de novo"…): they wait for the spec about the texts of the extension.
- A new check that a site is down before the search starts.

## 3. Decisions to confirm

None open. Answered by the user on 25/12/2026:

- [x] D1 – No repeated file? Save at once, no question and no "Salvar" button.
- [x] D2 – Repeated file? List the repeated ones, with "Cancelar", "Manter os dois" and "Substituir".
- [x] D3 – "Cancelar"? The new copies of the repeated files are not kept, the old ones stay, the files that do not repeat are saved.
- [x] D4 – Window closed with the question open? No "(1)" copy may stay in the folder.
- [x] D5 – Line of a check after "Cancelar"? "Não salvo".
- [x] D6 – "Incluir no processo" after "Cancelar"? The new PDFs of the repeated files are listed, unticked.
- [x] D7 – Better messages when the SICAF does not open? Yes, without stating the cause (R9, R10).
- [x] D8 – Company name that changes in "Tentar novamente"? The folder of the first saved file stays until the window is closed (R12).
- [x] D9 – CGU with two CPFs, one saved and one failed? "Tentar novamente" checks both, as today, and the question shows for the one already saved.
- [x] D10 – After "Cancelar", a line with one PDF saved and another left out? "Não salvo".

## 4. Rules: finding the repeated files

R1 to R8 and R12 replace D8 of `consulta-habilitacao-licitacao-regras.md`.

- R1 – The disk answers, not the history. Each file is saved with `uniquify` and the extension waits for the end of the download. If the browser changed the name, the file was already there. `habilitacaoSalvar` joins `SEM_LIMITE` in `comum/recado-fundo.js`: the answer may take longer than the 45 s of today.
- R1a – A download that fails or passes the time limit is cancelled (`downloads.cancel`), its item is erased, and the file counts as not saved. If it ended just before the cancel, nothing is cancelled: with the asked name it counts as saved, with a changed name it follows R3. If the browser no longer lists the item, the name cannot be checked: the file counts as saved, with a line in the console. Only the saving of this check cancels and erases: the other callers of `gravarEmDownloads` do not change.
- R2 – A changed name is the asked name plus a number: `nome(1).pdf` in Firefox, `nome (1).pdf` in Chrome, or a higher number. Only the file name is compared, never the folder. An asked name that already has parentheses is not a repeated file.
- R3 – In the first pass, a repeated file has its new copy deleted at once (`downloads.removeFile`, then `downloads.erase` of that item only), before the question shows. The PDF stays in memory. So "Cancelar", ×, Esc or a browser closed while the question is open leave no copy (D3, D4), and nothing needs cleaning later. `removeFile` runs only on a download made with `uniquify` in this check whose name changed (R2): an old file is never deleted.
- R4 – The files that do not repeat are already saved when the question shows. One question for all the repeated files.

## 4a. Rules: the answer and the window

- R5 – "Manter os dois" saves the repeated ones again with `uniquify`; "Substituir" saves them with `overwrite`. Neither asks again. The choice applies only to the files listed in the question, marked in `t.arquivos`: `overwrite` is never used on any other file. A file that failed in the first pass is not saved again by the choice. The background keeps the last state of each file (saved, failed, left out, copy not deleted) until the check is discarded, and every answer of `habilitacaoSalvar`, also the one of "Cancelar", is built from it, with `pasta` and `onde`. So the final screen adds up all the passes, and a file saved in a new try leaves the failures.
- R6 – "Cancelar" is sent to the background, which marks the repeated files as left out. `estadoDaHabilitacao` returns the mark (used by "Não salvo" and by the unticked boxes of D6) and the next `salvarHabilitacao` skips them, unless their check is done again; a file kept by the retry of the CNJ keeps its mark. One file left out is enough for "Não salvo", even if the others of the line were saved (D10). "Não salvo" is only for a line whose check worked: a line that failed keeps "Não feito" and its reason. The green message "Salvo em…" shows only when at least one file of the check was saved, in any pass.
- R7 – Window closed during the saving: the next files are not saved. The file in progress is finished; before the answer, it is deleted if it is a copy; after "Manter os dois" or "Substituir", it stays. The background stays on (`comFundoLigado`) until this ends, also after `descartar`. The same happens when a new check replaces this one during the saving; the answer to the old window is then the error of today, "Esta consulta foi substituída por outra. Faça a consulta de novo.".
- R8 – A copy the browser could not delete is told while the window is open: "Não foi possível apagar a cópia <name>.", in the question and in the final screen, with the reason in the console (CPF masked, D15 of the old spec). The question still shows. With the window already closed, only the console tells; a browser closed between the end of a download and the deletion may leave a copy.
- R12 – The folder of the first saved file, or of the first question, stays until the window is closed (the check is discarded), also in "Tentar novamente", even if another site brings the company name written in another way.

## 4b. Rules: messages of the SICAF

- R9 – The "Situação do Fornecedor" page without the CNPJ field: the four SICAF lines say "O SICAF não abriu a consulta.", also the reports that got no answer because of it. The technical reason goes to the console.
- R10 – CGU (CPF) and CNJ (CPF) say "Não consultado: o CPF vem do SICAF." only in these cases: CNPJ field missing in the Nível I, Nível I not open in time, SICAF time over, and no Nível I result (tab closed, page not opened).
- R11 – Every other reason stays as today: no permission, SICAF busy, time over in a SICAF line, CNPJ not accepted, error text shown by the SICAF, "O SICAF não encontrou este CNPJ no Nível I.", one report that failed alone, no CPF shown. The invoices of the CGOC and the e-mail of the company, which use the same pages, keep their messages: the texts sent by the pages and `tarefa.erros` do not change.

## 5. What changes

- Sites and pages: only the window "Consultar habilitação" (SEI and Compras.gov.br). No new permission: `removeFile` and `erase` are part of `downloads`.
- Data written: the company folder in Downloads; the history loses only the items of the deleted copies and of the cancelled downloads (R1a).
- Window: buttons "Cancelar", "Manter os dois", "Substituir" (main). Text: "Estes arquivos já estão na pasta da empresa:" (stays).
- Code files:
  - `fundo/copia-downloads.js`: save and say if the name changed, return the `id` also on failure, cancel (R1a), delete a copy. `arquivosJaSalvos` leaves.
  - `comum/recado-fundo.js`: `SEM_LIMITE` and the comment at the top.
  - `fundo/busca-habilitacao.js`: `salvarHabilitacao`, `estadoDaHabilitacao` and `descartar` (R1 to R8, R12); `irParaNivel1`, `nivel1Resultado`, `aplicarSicaf` and `falharCpf` (R9, R10).
  - `fundo/busca-sicaf.js`: `receberPdf` keeps the mark of the failure in `tarefa.habilitacao`.
  - `fundo/fundo.js`: only if "Cancelar" needs its own message; first choice is one more `acao` of `habilitacaoSalvar`.
  - `comum/habilitacao.js`: rule R2; `conflitos` and `regexDaPasta` leave if nothing else uses them.
  - `comum/habilitacao-janela.js`: `salvar`, `situacaoDaLinha`, `telaFinal`.
  - `sites/sicaf/consulta.js`, `sites/sicaf/nivel1.js`: mark this failure with a field of the message, so the background does not compare texts.
- Reuse: `gravarEmDownloads` with `esperar: true` and `fimDoDownload` (`fundo/copia-downloads.js`), `pastaGravada`, `marcarLinha`, `falharTodas`, `janela.trocarConteudo` and `trocarBotoes`. The line of `arquivosJaSalvos` in `docs/arquitetura/ajudas.md` changes in the same commit, and so do D8 in the old spec, `docs/arquitetura/comum.md` and `docs/arquitetura/ajudas-notas.md` (it names `conflitos`).
- Conflict to expect: the branch `consultas-em-paralelo/etapa-1` changed `salvarHabilitacao`, `estadoDaHabilitacao`, `descartar` and `testes/fundo-de-mentira.js`. When joining, keep its file order (`arquivosEmOrdem`) and the rules of this spec.

Checked on 25/12/2026 with a test extension, Firefox 162 and the Chromium of the tests, both hidden, on Linux:

| Case | Firefox | Chromium |
| --- | --- | --- |
| History cleared, file on the disk, `uniquify` | `nome(1).pdf` | `nome (1).pdf` |
| `removeFile` and `erase` of the copy | copy gone, old file stays | same |
| History cleared, `overwrite` | replaced, same name | same |
| `nome` and `nome(1)` on the disk | `nome(2).pdf` | `nome (2).pdf` |
| Only `nome(1)` on the disk | `nome.pdf`, not repeated | same |
| Name right after `download()` | already the final one | empty until the end: wait (R1) |

Not checked: Windows, and a repeated PDF open in another program during "Substituir" (T947).

## 6. Stages

- [ ] Stage 1 – Saving (R1 to R8, R12).
  - Unit tests first, with the two bugs: file deleted but still in the history, and history cleared with the file in the folder. `testes/fundo-de-mentira.js` gets a fake disk (`uniquify`, `overwrite`, `removeFile`, `erase`, `cancel`), with the names of both browsers.
  - Other cases: some files repeated and others not; one repeated and one that failed, then "Substituir" (the failed one is not touched); close during the question, during the first pass and during "Manter os dois"; download that fails or passes the limit; copy that cannot be deleted; line with one file left out and one CPF that failed; name of the company that changes in "Tentar novamente"; `habilitacaoSalvar` without the 45 s limit.
  - Also: failure in the first pass still shown after the question; line with one file saved and one left out (D10); download that ends just before the cancel; new check started during the saving; "Baixar vários documentos" as today.
  - Tests of today that change: "salvar mostra a pasta real do navegador" (`testes/habilitacao-fundo.test.js`, its item has no `state`) and "conflitos" (`testes/habilitacao.test.js`, leaves with the function).
  - Browser test of the window: three buttons, "Não salvo", unticked files (D6). `chrome.downloads` of the background is faked there: Playwright saves every download under a random name (seen in the review).
- [ ] Stage 2 – Messages of the SICAF (R9 to R11). Unit tests: SICAF without the field with everything ticked, one report that fails alone, no CPF shown, and the CGOC search with the same message as today.

## 7. Manual tests

In `TESTES-PENDENTES.md` (Portuguese), from the first free number (T944 on 25/12/2026). T586, which describes D8 today, gets its steps updated and keeps its title.

- T944 – File deleted from the folder: no question (stage 1)
- T945 – History cleared and files in the folder: the question shows (stage 1, critical)
- T946 – "Cancelar" and × in the question: no "(1)" copy in the folder (stage 1, critical)
- T947 – "Substituir" and "Manter os dois", also with the old PDF open (stage 1)
- T948 – SICAF that does not open: messages of the lines (stage 2; only when the site is down)
