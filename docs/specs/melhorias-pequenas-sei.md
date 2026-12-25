# Small SEI improvements

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests · Decided while coding

- **Status:** all stages (1 to 9) coded (24/12/2026), waiting for the tests of the user on the SEI (T733 to T754 and T765 to T768). Several documents at once: `melhorias-pequenas-sei-varios.md`
- **Requested on:** 24/12/2026 · **Deadline or priority:** quick round
- **Planned version:** 0.60.20 (branch `rodada/v0.60.20`, no new branch) for stages 1, 2 and 9, which change what exists; 0.61.0 from stage 3 on, the first new feature (rule in `docs/versao-e-git.md`; check master first)

## 1. Goal (what for)

Independent improvements: open a block or a process by clicking its description, catch a wrong "Assunto" on the Capa de Processo, and get an SEI document as an HTML file that the SEI accepts as an external document in another process.

## 2. Out of scope

- Choosing one of several dropped files: already done in v0.37.0 (`sites/sei/arrastar-arquivos.js`, radio list).
- Links in the Blocos de Assinatura (D1).
- Changing the subjects in the process registration: the extension only reads them.

## 3. Decisions

- [x] D1 – Links only in the Blocos Internos, not in the Blocos de Assinatura (24/12/2026).
- [x] D2 – "Assunto" on the Capa: warning with a button to fix it, like the other Capa fields (24/12/2026).
- [x] D3 – Several subjects: warn only when **no** code on the Capa is in the registration; a Capa with only the main subject is right (24/12/2026).
- [x] D4 – HTML: used to attach the document to another process, so the extension gives a clean file (24/12/2026).
- [x] D5 – Test by the user on the SEI (24/12/2026): the frame saved by Firefox was refused; the copy without the script and the copy without script and `onclick` were both accepted and opened on the right. The first copy differs from the refused file only by the `<script>`: that is the cause.
- [x] D6 – "Baixar em HTML" goes in the menu of the document icon in the tree, with "Duplicar documento" (24/12/2026).
- [x] D7 – Every improvement has its own on/off option in the settings (24/12/2026).
- [x] D8 – Links to other SEI documents become the SEI "Link para Acesso Direto" (24/12/2026).
- [x] D9 – Document with comments: a window asks, on download, if the comments go along; if yes, they go in the file (24/12/2026; place: D12).
- [x] D10 – Links both ways: from the commented passage to the comment and back (24/12/2026).
- [x] D11 – Test by the user on the SEI (24/12/2026), `teste-html-3-comentarios-com-links.html`: accepted; links from the passage to the comment and back work; the "Acesso Direto" link opens the document in another tab.
- [x] D12 – Comments in boxes at the right side, like the SEI, made only with CSS. Tested by the user on the SEI (24/12/2026), `teste-html-4-comentarios-na-lateral.html`: accepted, boxes beside the passages, none over another, links both ways with a border on the target. No list at the end and **no** box over the text on mouse over (the user did not like it).
- [x] D13 – "Conferir os documentos incluídos" no longer opens when the documents go into **one** process: it gets in the way, and the person can click the documents in the tree. For Ordens Bancárias, which go into several processes, the summary and the buttons "Anterior" and "Próximo" stay in the **same** window, reusing existing code (24/12/2026). Replaces the rules of `conferir-incluidos.md`.
- [x] D14 – All stages are coded without stopping for tests or questions, because the user is away; what needs the real SEI is tested at the end (24/12/2026). **Read `melhorias-pequenas-sei-testes.md` before coding any stage**.

## 4. Decided rules

**Links in the Blocos Internos**
- List "Blocos Internos" (`tblBlocos`): the "Descrição" text opens the block, same address and same tab as the number.
- Processes of a block (`tblProtocolosBlocos`): the "Anotações" text opens the process, same address and new tab as the process number.
- The address is always copied from the number link of the same row (security hash). Row with no link or empty text: nothing changes. Line breaks (`<br>`) in the text stay.
- `rel_bloco_protocolo_listar` also serves the Blocos de Assinatura: act only when the page title is "Processos do Bloco Interno …".
- Setting `linksBlocosInternos` (both links), on by default.

**Assunto on the Capa**
- Code of a subject: `\d{3}(\.\d+)*` at the start of the text or after ";", followed by a hyphen or dash (`-`, `–`, `—`, with normal or non-breaking spaces before it), ";" or the end ("004", "004 - Acompanhamento", "052.22 - DESPESA (…; …)"). Compare only the codes: real Capas shorten the description, and it may have ";" inside, so never split by ";" alone. Subjects may also come one per line.
- No code on the Capa is in the registration, or the line is empty: warning. At least one matches: right.
- Registration with no subject, or saved data from before this version: not compared.
- Fix: the line gets all the subjects of the registration as the SEI writes them, separated by "; ", on one line. Extra lines with the other subjects are removed, as `corrigirCapa` already does for Interessados.
- Own setting `conferirAssunto`, on by default, independent of `conferirProcesso`: each one turns on only its own fields of the Capa.
- Places that today stop when `conferirProcesso` is off and must also accept `conferirAssunto`: `sites/sei/dados-processo.js` (reads the registration), `sites/sei/conferir-documento.js` (first check of the settings), `fundo/editor.js` (`guardados` and `capa`). `conferirCapa` receives which fields to compare.
- In `comum/dados-processo.js` the label `classificacao` has no `nome` and its pattern stops before "(s):", and `lerCapa` skips the field: complete the three.

**Baixar em HTML, links and comments (stages 3, 4 and 8):** rules in `melhorias-pequenas-sei-html.md`.

**Checking the added documents (D13, stage 9):** rules in `melhorias-pequenas-sei-conferir.md`.

## 5. What changes

- Pages: `bloco_interno_listar`, `rel_bloco_protocolo_listar`, "Consultar/Alterar Processo" (read only), SEI editor (Capa); the tree menu of the process page; the Ordens Bancárias window.
- Written to the SEI: nothing by itself; the Capa fix stays in the editor until the person saves.
- Likely code files: new `sites/sei/links-blocos-internos.js`, `manifest.json`, `comum/configuracoes.js`, `configuracoes/index.html` (card "Controle de Processos", next to `botaoBlocosInternos`; the others next to `conferirProcesso` and `duplicarDocumento`); `comum/dados-processo.js`, `fundo/editor.js` (`capaDe`), `sites/sei/dados-processo.js`, `sites/sei/conferir-documento.js`; new `comum/documento-html.js` (pure cleaning, links and comments) and `sites/sei/baixar-html.js`.
- Reuse: `sei.ligadaNoSei`, `configuracoes.lerConfiguracoes`, `registro.criar`; `lerDados`, `opcoesDaLista`, `lerCapa`, `conferirCapa`, `avisosDaCapa`, `corrigirCapa` (extend, no second version); stages 3 and 4: `menuDocumento.registrar`, `menuDocumento.arvoreCompleta`, `seiPedidos.baixar`, `janela.abrir`, `ajudas.escapar`, `limparNome` (`comum/habilitacao.js`, moves to `comum/ajudas.js`), `BYTES_80_A_9F` (`comum/documentos-pagamento.js`).

## 6. Stages

- [x] Stage 1 – Links in the Blocos Internos, with the setting. Browser test first, on the saved pages `SEI - Blocos Internos.html`, `SEI - Processos do Bloco Interno 148189.html` and `SEI - Documentos do Bloco de Assinatura 173213.html` (nothing changes there).
- [x] Stage 2 – Assunto on the Capa: `selAssuntos` in `lerDados`, comparison by code, fix of the line. Setting `conferirAssunto`. Unit tests: each setting on and off alone (also in `fundo/editor.js`), subjects on several lines, code only, shortened description, dash and non-breaking space, ";" in the description, several subjects, empty line, saved data without subjects. The current Interessados and Tipo tests stay the same.
- [x] Stage 3 – "Baixar em HTML" in the tree menu, with the setting: page read again from the SEI, clean file, name, links to documents of the same process (the others stay as plain text until stage 8). The files the user tested came from the page on the screen, so this one goes to the tests at the end.
- [x] Stage 4 – Comments: window and side boxes with links both ways.
- Stages 5 to 7: `melhorias-pequenas-sei-varios.md`.
- [x] Stage 8 – Links to documents of other processes and to process numbers (after stage 3; not understood = plain text). Not tested on the real SEI (T765 to T767).
- [x] Stage 9 – Checking the added documents: no window for one process; Anterior and Próximo in the summary of the Ordens Bancárias. Browser test first: 2 files dragged without the window; summary with OBs of 2 processes, one not included; page reloaded in the middle; setting off.

Order to code: 1, 2, 9, 3, 4, 5, 6, 7, 8.

## 7. Manual tests

New cards in `TESTES-PENDENTES.md` at each stage: links in both lists and setting off (stage 1); Capa with wrong and right subject (stage 2); downloaded file attached to a test process, opened on the right, links opening the right document (stage 3, **critical**); document with comments, with and without them (stage 4); links to a document of another process and to a process number (stage 8); 2 files dragged without the window, and OBs of 2 processes checked from the summary (stage 9). Each stage also tests its setting off.

## Decided while coding

- New cards start at T733: T728 to T732 already existed.
- Stage 2: saved data keeps `assuntos` only when the process has subjects; the warning shows only the codes; an extra line on the Capa is removed only if it starts with a code.
- Stage 9: the setting `conferirIncluidos` stays, now "Anterior e Próximo no resumo" in the Ordens Bancárias card; the summary moved to `sites/sei/ordem-bancaria-resumo.js`; opening a document from the summary is tried up to 3 times, because the SEI selects its own item after loading.
- Stage 3: a page is saved only with `<body class="infra-doc">`; the comment balloons and markers that the editor draws are removed even with "Não levar".
- Stage 4: each piece of text of a passage gets its own mark (nested tags stay whole); the box of a paragraph inside a table or list goes before the outermost one; a comment whose paragraph is not found goes to the start of the document.
- Stage 5: the marks of a choice are only in memory; a folder that is open on the screen but did not come with the tree is read from the SEI (read only).
- Stage 6: in Chrome only files above about 1.5 million base64 characters go through the offscreen page; smaller ones keep the `data:` address as before.
- Stage 7: each copy is confirmed by reading the tree again, without reloading it; after a doubt the SEI-made copies stop and the external ones go on; "Parar" or × never undoes; after × nothing opens by itself.

