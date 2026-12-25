# Check SEI documents (process number, cabeçalho, footer, date, spacing)

**Sections**: Where and when · Process number · Before signing · Cabeçalho and footer · Capa de Processo · Date · Director-general title and Campus in italics · Settings

Decided in `specs/feitas/conferir-documento.md` (v0.26.0 to v0.26.9 and stage 7, 18/11/2026). Code: `comum/conferir-documento.js`, `comum/data-documento.js`, `comum/espacamento-documento.js` (pure rules, Node tests) and `sites/sei/` (`conferir-documento.js`, `data-documento.js`, `espacamento-documento.js`, `editor-espacamento.js`, `documento-visualizar.js`, `assinar-conferir.js`, `lista-assinaturas.js`, `bloco-assinatura.js`).

More on this subject: `conferir-documento-espacamento.md` (Spacing between parts).

## Where and when

- Document page in the process tree, only if not signed yet ("Documento assinado eletronicamente" absent), and the editor window (`acao=editor_montar`). Signed documents are never checked nor touched, not even before signing (v0.34.2).
- Nothing is saved by the extension: it changes the editor text only after a click (spacing: automatically, see below) and the person clicks Salvar.
- Process number, date and italics: every unit. Director-general title: only PAL/REI/IFTO. Cabeçalho and footer: only Campus Palmas units (SEI sigla with `/PAL/`).

## Process number

- Only the "Processo nº:" line at the top and, in Edital/Minuta, "(Processo Administrativo n° …)" in the title (an SEI link: only warned, D17). Numbers in the body are never checked. Ofícios have no such line.
- The process the document is in: "Referência: Processo nº …" below the document, or the tree / the SEI window that opened the editor; compared by digits only.
- Warning shows both numbers; "Corrigir o número do processo" only in the editor (replaces only that number); on the document page the button opens the editor.

## Before signing

- All four places (D2): "Assinar Documento" in the tree, "Assinar" in the editor (and Ctrl+Shift+A), the signature list ("Assinar e próximo" and ranges) and SEI's Bloco de assinatura. One window: "Assinar mesmo assim?"; list and Bloco: one window listing every wrong document. The × and Esc only close it (v0.43.2, user); in the tree only "Não, corrigir antes" opens the editor.
- Only a wrong process number, a **wrong** date or a wrong director-general title (v0.35.2) stops signing (a date only out of pattern does not). v0.34.2: never for a document someone already signed (tree, list, Bloco); the window lists each divergence ("possíveis divergências", not "errado"). If the check fails or is slow, the SEI signs normally (never blocks).

## Cabeçalho and footer

- Cabeçalho: fixed lines "Ministério da Educação / Secretaria de Educação Profissional e Tecnológica / Instituto Federal de Educação, Ciência e Tecnologia do Tocantins / Campus Palmas" + the unit's sector lines from "Minhas unidades" (Gabinete PAL/REI/IFTO: "Gabinete da Direção-Geral"); v0.34.2 (user, 23/11/2026): a "Reitoria" line is never reported and "Corrigir cabeçalho" keeps it in place (replaces D12); other lines are still checked. Invisible characters and trailing spaces ignored.
- v0.56.4 (user, 21/12/2026): every one-click "Corrigir…" notice (date, cargo, italic, process number, capa, cabeçalho and rodapé each with its own button, MINUTA, long numbers, hidden boxes) works like the automatic ones: after the click the notice says "✓ …" with a grey "Desfazer"; after Desfazer, "Refazer" (green). The extension reads the editor parts before and after the correction; Desfazer puts back only the parts it changed, and only if nobody touched them since. Refazer corrects the text as it is now; if nothing is left to correct it says "Nada a corrigir.". A failure shows "Não consegui …" and keeps the button. The notice stops counting in the icon number once corrected. AGU formatting and typed numbering keep their review panel and green button. Helper: `caixaEditor.corrigirComDesfazer`.
- Footer (D4, D11): address, CEP, Palmas/TO, phone, site, e-mail of the unit; compared by data only (formatting, "esquina com a" and the old site address ignored). Unit without saved phone/e-mail: any campus phone 63 3236-4000 to 4099 and palmas@ / <setor>.palmas@ifto.edu.br accepted (v0.26.7).
- v0.33.0 (user, 19/11/2026): every word of a cabeçalho line starts with a capital letter, except linking words (de, da, do, e, em, para…) and the letter right after a hyphen (either case is fine); extra blank lines in the cabeçalho (empty cabeçalho paragraph without the coat of arms, or a line break `<br>` inside a line) are errors. "Corrigir cabeçalho" fixes both.
- v0.43.0 (user, 03/12/2026): "timbre" is called "cabeçalho" everywhere (texts and code; the old setting `conferirTimbre` is read as `conferirCabecalho`). Blank lines in the cabeçalho are removed automatically when the editor opens (blank paragraph out; a paragraph with `<br>` split into one line per text piece; the coat of arms and the spacing block never touched); the notice only offers "Desfazer remoção de linhas em branco no cabeçalho" (puts the old HTML back only if the cabeçalho was not changed since). v0.56.4: the notice says "✓ Linhas em branco tiradas do cabeçalho." with a grey "Desfazer"; after an undo "Linhas em branco de volta ao cabeçalho." with a green "Refazer" (it runs `cabecalhoTirarVazias` again on the text as it is now, and each run brings the new `antes`/`depois` for the next undo; nothing to remove: "Nada a corrigir."). The undo is still refused when the person edited the cabeçalho after the correction; the notice shows that reason and keeps the button. With the lines back, a new check can also show the "Corrigir" notice of the cabeçalho.
- "Corrigir cabeçalho" / "Corrigir rodapé" in the editor; "Guardar este cabeçalho como padrão da unidade …" copies the sector lines to "Minhas unidades" (with confirmation).
- v0.35.3 (user, 24/11/2026): Campus Palmas unit missing sector lines, phone or e-mail in "Minhas unidades": the editor offers to save the missing ones from the document ("Guardar este cabeçalho como padrão da unidade …" or "Guardar estes dados como padrão da unidade …"; v0.43.0: no "Agora não", the × closes it; asked again next time). The document is read again at the click and shown to confirm; saved only for the open unit (by sigla). Only campus phone/e-mail; "Reitoria" never saved. The settings page, if open, follows the change.

## Capa de Processo

- (v0.33.0) The Capa writes "Processo:" without "nº": the process number check also reads it. Data de Autuação, Tipo de Processo, Especificação and Interessado(s) are compared (case and spaces ignored) with the data the process screen read from "Consultar/Alterar Processo" (kept in the browser for the last 40 processes opened; process never opened: only the number is checked). Box "A capa não confere com os dados do processo" with "Corrigir a capa" (only the different fields; never saves). Part of the "Número do processo" setting.
- (v0.60.21) **Classificação por Assunto(s)**, setting `conferirAssunto` (on, independent of the other one): only the codes are compared ("004", "052.22"; at the start or after ";", followed by a hyphen, dash, ";" or the end). Warning only when no code of the Capa is in the registration, or the line is empty. Not compared: registration without subjects, data saved before v0.60.21, Capa without the line. Fix: the line gets all the subjects of the registration as the SEI writes them, separated by "; "; extra lines that start with a code are removed.
- v0.36.2 (user, 25/11/2026): the Interessados go on one line, separated by "; " (one per line, as before, is also accepted).

## Date

- The "Cidade, D de mês de AAAA." line (top or end of the body) or the end of a title in capitals in the first 15 paragraphs; dates cited in the body never count. Only unsigned documents, compared with today (D18–D20).
- Wrong: month or year different from today's, a day still to come or a past day (v0.34.2, user, 23/11/2026: every type; before, past days only in Ofício/Portaria). Corrected only with the button. Pattern: "Palmas, 1º de dezembro de 2026." ("1º" only on day 1, lowercase month, final dot). v0.43.0 (user, 03/12/2026): days 2–9 with or without the leading zero are both right (the SEI writes "03"); the correction writes "03"; day 1 accepts "1º" or the SEI's "01" and corrects to "1º". Button "Corrigir data para 03 de dezembro de 2026" in the editor.

## Director-general title and Campus in italics

Decided by the user on 24/11/2026 (v0.35.2).

- Title: the line below the name (alone on its line) of a person in the settings list "Pessoas e cargos" (`cargosPorUnidade`, one line "unidade = nome = cargo", #355, v0.38.0; empty since v0.55.1: each person writes their own, no names in the code) must be exactly that cargo, only in that unit; "Campus"/"Campi" of the cargo go in italics by themselves. Missing, "Pro Tempore" or only "Diretora-Geral" are warned. A line counts as the title if short and it speaks of direction or starts like the right cargo. A line that does not speak of direction is never replaced (the title is inserted after the name).
- Italics (every unit): each "Campus"/"Campi" (any case) outside italics, cabeçalho and event names ("Campus Party") included. Not flagged: text in capitals (typed or by style), e-mails and web addresses. Notice only, never stops signing.
- Corrected only by click in the editor; "Corrigir cabeçalho" also writes Campus in italics.

## Settings

- Switches (all on by default, D10): "Número do processo", "Cabeçalho", "Rodapé", "Data do documento" (also the editor button "Corrigir para …": data-documento D4), "Campus e Campi em itálico", "Cargo da diretora-geral" (v0.35.2), "Espaço entre as partes do documento"; "Copiar o nome de quem assinou" (D15). "Minhas unidades": sigla, phone, e-mail and sector lines, saved only in the browser.
