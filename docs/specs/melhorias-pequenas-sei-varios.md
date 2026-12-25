# Small SEI improvements: several documents at once

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

Continues `melhorias-pequenas-sei.md` (stages 1 to 4, 8 and 9, and the rule to code everything before the tests).

- **Status:** stages 5 to 7 coded (24/12/2026), waiting for the tests of the user (T744 to T754)
- **Requested on:** 24/12/2026

## 1. Goal (what for)

Download, duplicate or add to the "Lista para a direção" several documents of a process in one go, without a long menu on each document.

## 2. Out of scope

- Duplicating into another process.
- A single ZIP file (the SEI already has "Gerar Arquivo ZIP do Processo").
- Opening closed folders for the person.

## 3. Decisions

- [x] V1 – Everything about several documents goes in the menu of the **process** icon (top of the tree): "Duplicar vários documentos", "Baixar vários documentos", "Adicionar vários à lista da direção". The menu of the document icon keeps only actions for one document; "Adicionar vários deste processo" leaves it (24/12/2026).
- [x] V2 – The choice is made in the tree itself: boxes beside the documents of the **open** folders. The extension never opens a closed folder. A folder that the person opens during the choice gets boxes too (24/12/2026).
- [x] V3 – Download: documents made in the SEI as clean HTML, external ones in their original format (24/12/2026).
- [x] V4 – Files go to a folder with the process number, created by the extension inside the download folder set in the browser (it may be the desktop, for example). The PDFs already saved from other sites (SICAF, Simples Nacional) stay where they are saved today (24/12/2026).
- [x] V5 – Duplicate: all copies are created, then only the first one opens: made in the SEI = its editor; external = the blank copy is clicked in the tree, with the same rules as today (`duplicarExternoAlterar`) (24/12/2026).
- [x] V6 – Each open folder also gets a box, which checks all its documents; the person then unchecks the ones not wanted. Works for the three actions (24/12/2026).
- [x] V7 – After duplicating several, the window "Conferir os documentos incluídos" does not open (24/12/2026; now true for every inclusion in one process, D13).

## 4. Decided rules

**Choosing in the tree**
- A click on one of the three options puts a box beside each visible document and opens one extension window at the right: name of the action, "N marcados", "Marcar todos" (visible documents only), the action button (off with 0 marked) and "Cancelar".
- Nothing is checked at the start. A box that cannot be used for the action is off, with the reason on mouse over. What can be used: list = `podeAssinar`; download = `feitoNoSei` or `temArquivo`; duplicate = `podeDuplicar` or `podeDuplicarExterno` (a blank external one is accepted).
- Box of the folder (V6): checks or unchecks all documents of that folder that can be used for the action; with only some checked it shows the "partly checked" mark. Clicking it does not open or close the folder. A closed folder has no box: it gets one when the person opens it, unchecked. Process without folders: only "Marcar todos".
- Data of the documents: the tree on the screen gives the data only of the folders that came open. When the person opens a folder, the extension asks the SEI for the content of **that** folder (`menuDocumento.arvoreCompleta(lida, number)`, read only, already done by the document menu) and joins it to what it had. Until it arrives, the boxes of the folder are off; if it fails, they stay off with the reason.
- Folder opened later: its documents get boxes, and what was checked stays. Folder closed again: its checked documents stay checked and counted.
- Clicking the box does not open the document; clicking the name still does.
- ×, Esc, "Cancelar", the end of the action or another process: the boxes go away and nothing stays saved. If the tree reloads during the choice, the boxes come back with the same documents checked.
- Order of the work: the order of the tree.
- One document at a time, with "2 de 5" and "Parar". A failure does not stop the others; at the end, how many worked and each failure with its reason.

**Download**
- Made in the SEI: the same cleaning as "Baixar em HTML". External: the original bytes and extension. Both with the name of the tree (rule in `melhorias-pequenas-sei.md`), not the name of the file that was sent to the SEI. External files that are not PDF must be tested (`temArquivo` looks at the download link and the PDF icon).
- Extension of an external file: from the name in the `Content-Disposition` of the answer; missing, from its type; unknown, none. `seiPedidos.baixar` gives only the bytes: extend it to give the name too. If the SEI answers with a page that has the real link (`documento_download_anexo`), follow it, as `baixarPdf` does (one shared step).
- The file goes to the background as base64, one at a time. Above 40 MiB: not downloaded, with the reason. Check of each answer and limit in Chrome: `melhorias-pequenas-sei-baixar.md`.
- Documents with comments: one question for all of them ("Levar os comentários?"), not one for each.
- Folder with the process number, by the same name rule ("23236.022745-2026-17"). `downloads.download` takes "folder/file" relative to the browser's download folder and creates the folder; the extension never writes a fixed path such as "Downloads". Already used by the habilitação check. Downloading the same process again uses the same folder. Same name twice: both files stay.
- Always through the browser's downloads API in the background (`salvarEmDownloads`, already used for several files by the habilitação check), never by links clicked in the page: a page that downloads many files makes the browser ask or block.
- `salvarEmDownloads` today always writes the type PDF and answers only yes or no: it gets the type of the file and gives back the reason of the failure. The other callers stay as they are.
- This needs the "downloads" permission, optional in the extension (`optional_permissions`). Without it nothing is downloaded: the window says "Falta permitir os downloads." with a button that opens the settings, where a button next to `baixarVarios` asks for only this permission (`ligarBotaoDePermissao`; its message on revoke uses `pedido.origins.join` and must accept a request without sites). The permission is one for the whole extension: revoking it here also stops the SICAF and habilitação downloads, and the text of the button says so.
- To check in the manual test: Firefox set to "Sempre perguntar onde salvar arquivos" must not ask once for each file.

**Duplicate, and add to the "Lista para a direção":** rules in `melhorias-pequenas-sei-duplicar.md`.

**Settings (all on by default)**
- `duplicarVarios` and `baixarVarios`, each one only for its menu option; "Adicionar vários à lista da direção" follows the setting of the list.

## 5. What changes

- Tree (`ifrArvore`): document icon `anchorImg<id>`, folder `divPASTA<n>`; menu of the process `.list-group[tipo="PROCESSO"]`, same structure as the document one (found in 79 saved trees).
- Likely code files: `sites/sei/menu-documento.js` (accept options for the process menu), new `sites/sei/escolher-na-arvore.js` (boxes, shared by the three actions), `sites/sei/baixar-html.js`, `sites/sei/duplicar-documento.js`, `sites/sei/lista-direcao.js`, `fundo/copia-downloads.js` (type of the file, reason of the failure), `sites/sei/sei-pedidos.js` (split `duplicarExterno`, name of the file; it has 718 lines, limit 800), settings.
- Reuse: `menuDocumento.registrar`, `janela.abrir`, `seiPedidos.arvoreAberta`, `baixar`, `duplicarExterno`, `abrirIncluir`, `formularioDoTipo`, `enviar`, `abrirNaArvore`, `abrirAlterarExterno`; `salvarEmDownloads`; `limparNome` (today in `comum/habilitacao.js`; move to `comum/ajudas.js`); the tree watcher of `arvore-nomes.js` as the model for folders opened later.

## 6. Stages

- [x] Stage 5 – Options in the process menu and choice in the tree, used first by "Adicionar vários à lista da direção" (the only thing written in the SEI is the process assignment that the list already makes). Browser test first: closed folder without boxes, folder opened during the choice, folder closed again, tree reloaded, folder box (all, some, none), folder that the SEI does not answer.
- [x] Stage 6 – "Baixar vários documentos" (after stages 4 and 5).
- [x] Stage 7 – "Duplicar vários documentos" (after stages 5 and 9): the copies made in the SEI are saved without the form on the screen, with the way out of `melhorias-pequenas-sei-testes.md`. Browser test: accepted, refused and not understood answers.

## 7. Manual tests

New cards at each stage: choice with a folder opened in the middle, and folder box with one document unchecked after (stage 5); mixed download, SEI and external, in the folder created inside the download folder of the browser (stage 6); 3 documents duplicated, made in the SEI and external, right order and only the first opened (stage 7, **critical**: writes to the SEI). Each stage also tests its setting off.
