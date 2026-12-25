# Small SEI improvements: code everything first, test at the end

Decision D14 of `melhorias-pequenas-sei.md`.

- Valid for **all** stages, also the critical ones; for this spec it replaces "stop for a critical test" and "ask when in doubt" (AGENTS.md, `/etapa`). `npm test`, `npm run conferir` and the browser tests still run at each stage, with one commit per stage. No push, no pull request and no merge.
- It also replaces step 7 of `/etapa`: the spec stays in `docs/specs/` until the tests of the user pass, and there is no question about the merge.
- Order and file of each stage: 1 and 2 (`melhorias-pequenas-sei.md`), 9 (`-conferir.md`), 3 and 4 (`-html.md`, `-baixar.md`), 5 (`-varios.md`, `-duplicar.md`), 6 (`-varios.md`, `-baixar.md`), 7 (`-duplicar.md`), 8 (`-html.md`, section 5).
- A doubt while coding: choose the option that writes less in the SEI and is easy to undo, write it in "Decided while coding" at the end of this file (new section) and go on. A stage that cannot be finished: leave it off, say why there, and go to the next one.
- What is not known about the real SEI is coded with a safe way out and `Extensão IFTO: …` lines that show the answer of the SEI (no hash, no personal data):

| Stage | Not known | If the SEI answers differently |
| --- | --- | --- |
| 3 | If the file made from the page read again is accepted | Nothing in the SEI is at risk; the console says which tags were left in the file |
| 7 | If a copy made in the SEI can be saved without opening its editor | Never send the same copy twice: read the tree again to see if it was created; if in doubt, stop the copies of documents made in the SEI, go on with the external ones and show the reason |
| 8 | If the search of the SEI gives the process of the linked document | On anyway; the number stays as plain text, and a redirect is not followed |

- **Final reply, when all is coded:** what was done in each stage, "Decided while coding", and the list of what the user must test on the real SEI, in this order: stage 3 (attach the downloaded file), stage 7 (duplicate 3 documents in a test process, critical), stage 8 (document of another process: the link opens the right one, and that process does not appear as received in the unit), stage 9, then the other cards. For each one: what to do, what must appear, and what to copy from the console if it fails.

## Decided while coding

- Stage 8: no setting of its own; it is part of "Baixar em HTML" (`baixarHtml`).
- Stage 8: a link whose text is a process number needs no search: the id of the link is the id of the process.
- Stage 8: the search only runs for a link whose text is a SEI number (6 digits or more).
- Stage 8: the search goes to documents (made and external) by the "Nº SEI" and clears the other filters the search screen may bring filled (dates, user, unit, words), which would hide the document. The "Pesquisar" button goes in the form, like a click.
- Stage 8: after the first error or redirect of the search, the remaining documents are not searched and stay as text (fewer requests to the SEI).
- Stages 6 and 8: "Baixar vários documentos" also links the documents of other processes, with one search per cited document for the whole download; "Parar" during the search downloads nothing.
- Stage 8: the console says the SEI number searched and the case; it cannot show where a redirect pointed (the browser hides it).
