# Small SEI improvements: "Baixar em HTML"

**Sections**: 1. Clean file · 2. Links to other documents · 3. Comments · 4. Evidence · 5. Process of a linked document (stage 8)

Rules of stages 3, 4 and 8 of `melhorias-pequenas-sei.md` (decisions D4 to D12 are there).

## 1. Clean file

- Only documents made in the SEI (`feitoNoSei`), not cancelled. Setting `baixarHtml`, on by default.
- The page is read again from the SEI (`doc.link`, `seiPedidos.baixar`), not from the screen, so nothing the extension adds to the page goes in the file.
- Encoding: the file keeps windows-1252, like the SEI. `TextEncoder` only writes UTF-8: a function in `comum/` turns text into bytes with the `BYTES_80_A_9F` table that `codificarLatin1` already has (both use the same table), and writes `&#code;` for the other characters (comments and names too).
- Saving **one** file: a link with `download` in the page (`Blob`), with no permission needed; it goes to the download folder set in the browser. The "downloads" permission is only for several files (stage 6).
- Removed: every `<script>` and the style link of the comments. Kept: text, styles, images, signatures, their `onclick` (accepted in D5), links to laws and sites, and the authenticity check link.
- File name: the same name as in the tree, SEI number included ("Despacho 2632142.html", "Ofício 12 (3412517).html"). The tree drag then recognizes the type by the name.
- Characters not accepted in file names become a hyphen: `/ \ : * ? " < > |`, the same list on every system (Windows, Linux and Mac), so "Contrato 29/2023" becomes "Contrato 29-2023". Several in a row become one hyphen; none is left at the start or end; control characters and dots or spaces at the end are removed. `limparNome` gets this as an option: the habilitação files keep their current names (there the characters are removed).
- The original document in the SEI is not touched.

## 2. Links to other documents (D8)

- In the page: `a.ancora_sei`, `acao=protocolo_visualizar&id_protocolo=…&id_procedimento_atual=…` plus a security hash. In the file: `https://sei.ifto.edu.br/sei/controlador.php?acao=procedimento_trabalhar&id_procedimento=…&id_documento=…`, without the hash. `id_documento` = `id_protocolo` (internal id, not the SEI number shown).
- `id_procedimento` must be the process of the **linked** document; `id_procedimento_atual` is the process of the open one. Saved pages: 116 different links, 102 to the same process, 14 with an unknown process.
  - Document in the tree already loaded: the id of this process. The list of documents of a closed folder has other numbers, not `id_documento` (v0.60.13), so a closed folder cannot be checked without opening it; it is not opened.
  - Not in the loaded tree (closed folder or another process), stage 8: ask the SEI search (section 5). Without an answer: plain text.
  - Link to a process number: only `id_procedimento`.
  - Process not found: the number stays as plain text, and the final message says how many.

## 3. Comments (D9, D10, D12)

- The SEI keeps the balloons as data inside the refused script (`INFRA_EDITOR_CONFIG`, `comentario.itens`: `nomeAutor`, `dthCadastro`, `texto`, position, `privacidade`, `visivel`), so they cannot go as balloons. The same script has signed addresses to add, change and delete comments: it never goes in the file.
- No comments: the download starts at once. With comments: window "Levar os comentários?" with "Levar", "Não levar" and ×(cancels the download).
- "Levar": one box at the right for each comment, with author, date and text, written as escaped text.
- Links (D10): the passage gets a light yellow background, `id="trecho-comentado-N"` and a small "[N]" that goes to `#comentario-N`; the box has "[N]" that goes back; the target of the click gets an orange border (`:target`). "Não levar": no mark in the text.
- Side boxes (D12): one `float:right; clear:right` box before each commented paragraph, so close comments go one below the other; the page gets space at the right only when there are comments. CSS below. Checked in Chromium (700, 900 and 1300 px wide): no box over another, no sideways scroll. Not checked: passages inside tables (the box goes before the whole table) and printing.
- Finding the passage: `inicioPosicao`/`fimPosicao` = `data-c` of the paragraph, `inicioDeslocamento`/`fimDeslocamento` = letters inside it. Checked on the sample: all 25 comments have their paragraph, and in the 4 compared the text is the same as the SEI marker. The 25 cover a whole paragraph each: comments on part of a paragraph and over several paragraphs have no sample, so they need unit tests (part of the text, `<br>`, nested `<span>`). Passage not found or over several paragraphs that cannot be marked: the box stays without the link.
- Comments with `privacidade` other than "0" or `visivel` false: meaning not checked; left out and counted in the window until it is known.

**CSS of the side boxes** (accepted by the SEI on 24/12/2026)

```css
body{padding-right:290px;max-width:960px;box-sizing:border-box}
.ifto-lado{float:right;clear:right;width:240px;margin:0 -275px 8px 0;padding:6px 8px;box-sizing:border-box;border:1px solid #d8c94a;border-left:4px solid #d8c94a;background:#fffde0;font:13px Calibri,Arial,sans-serif;text-align:left}
.ifto-trecho{background-color:#fdfd77}
.ifto-lado:target,.ifto-trecho:target{outline:2px solid #e08a00}
```

## 4. Evidence (24/12/2026)

- A document frame saved by Firefox (Despacho 2632142) was refused when attached: "Documento possui conteúdo não permitido.".
- The message comes from the SEI filter against malicious code (`SeiINT::validarXss`, seen in the log of an SEI 5.0.4: https://github.com/anatelgovbr/mod-sei-peticionamento/issues/203).
- Sample with comments: `SEI - 23236.005567_2026-51_files/controlador_data/controlador_Q75T.html`. Only one document was tested on the SEI, copied from the page on the screen (fictitious comments and one "Acesso Direto" link were added by hand).

## 5. Process of a linked document (stage 8)

Coded and **on** without a test on the real SEI (user, 24/12/2026); the user tests it at the end.

- The search result opens a document alone in a new tab with `acao=documento_visualizar&id_documento=…` plus `infra_hash`. The extension cannot make that hash, so this address does not go in the file. Tested by the user on the SEI (24/12/2026): without the hash it shows the login page and does not open the document.
- The search is only for documents that are not in the loaded tree; for the others the process is already known and the link is the same (24/12/2026).
- Each search result also has `acao=procedimento_trabalhar&acao_origem=protocolo_pesquisar&id_procedimento=…&id_documento=…` (saved page `pesquisa-sei.html`): it gives the process of the document without opening the process.
- Steps, read only: address of "Pesquisa" in the side menu (`a[link="protocolo_pesquisar"]`, in the top page) → read the page → send its form `frmPesquisaProtocolo` with its own fields and the SEI number (the text of the link) in `txtProtocoloPesquisa` ("Nº SEI") → take the result whose `id_documento` is the `id_protocolo` of the link → its `id_procedimento` makes the "Acesso Direto" link.
- Send the form with `redirect: 'manual'`: the quick search opens the process when it gets a number, and opening it may mark the process as received in the unit. If the SEI redirects, do not follow: plain text. Never read `procedimento_trabalhar` or the original link of the document.
- One search at a time, each number once per download. No result, another id, error or no "Pesquisa" in the menu: plain text, counted in the final message; the console says which case.
- **Not checked:** if the form accepts only the "Nº SEI" filled, and if it answers with the list or redirects.
