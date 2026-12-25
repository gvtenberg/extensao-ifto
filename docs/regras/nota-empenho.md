# Empenho PDF as the truth (v0.49.0)

**Sections**: Goal · Decided rules · Where the code is · Limits · Balance and ties · Oldest empenho with balance

Spec: `specs/feitas/ateste-nao-confiavel.md` (decisions D1 to D11). The ateste, the invoice and the SEI tree names are typed by people; the SIAFI "Nota de Empenho – Impressão Completa" PDF is the truth for CNPJ, company, empenho number and value limit. Every difference is a short warning; the person always decides (nothing is hidden or chosen silently).

## Goal

Real cases: ateste 3388446 (empenhos swapped between notes 2195 and 2190), process 23236.021489/2026-32 ("ASSOCIAO" copied from the invoice), "4391,80" without the thousands dot.

## Decided rules

- **Where (D1):** the payment flow (notes window, selected-CNPJ window, Instrumento de Cobrança window and its empenho number) and the Folha de Encaminhamento window.
- **Order of trust (D2):** empenho PDF > invoice PDF > SEI tree names > ateste. A difference is a warning, never a stop by itself (red keeps "Continuar mesmo assim", CNPJ and value ask twice).
- **Finding the PDF (D3):** only by the tree document name that has the number (`empenhoCurto`: "2026NE18", "2026NE000018", "2026 NE 18"). The number comes from the invoice and the ateste (`numerosParaProcurar`). Closed folders of before are opened only when nothing is found.
- **Two different empenhos (D3b):** both PDFs are read; the one that matches the CNPJ (2 points) and the value (1 point) comes first and is pre-selected; the person picks (radio buttons).
- **Not found or not a PDF of empenho (D4):** yellow "Não encontrei a nota de empenho no processo." and the optional field "Número SEI da nota de empenho" + "Usar" (another number: "Não encontrei este documento no processo."; not an empenho: "Este documento não é uma nota de empenho."). The flow goes on with invoice > tree names > ateste.
- **Several PDFs of the same empenho (D5):** the latest version counts (`maisRecente`: version, then date/time). Console line when the header "Valor" does not match the items' "Total da Lista" (`valorConfere`).
- **Compared (D6):** CNPJ exact; company typo-tolerant (`nomeNoTexto` and `nomesParecidos`: cut name, missing letters); empenho number; value as a limit.
- **Value (D7):** invoice above the empenho: material (natureza 339030, 449052, D8) red "Nota … (R$ …) acima do empenho … (R$ …)."; service yellow with "precisa de reforço". Lower is fine (partial delivery).
- **Folha (D9):** company or number differ between PDF and ateste: the window shows both per field, the PDF's value pre-selected; what the person chooses is what is written (and the SEI number of that empenho). Nothing is written before the click.
- **Invoice without text (D10):** the empenho PDF's CNPJ is used, yellow "Nota em imagem: usei o CNPJ da nota de empenho."; without the PDF, the ateste's with red "Nota em imagem e sem nota de empenho: CNPJ só do ateste."
- **Texts and console (D11):** KISS; every step writes `Extensão IFTO: nota de empenho: …` lines through `comum/registro.js` (PDF found or not, data read, each comparison, the person's choices).

## Where the code is

- `comum/nota-empenho.js`: pure rules (`lerNotaEmpenho`, `maisRecente`, `conferirComEmpenho`, `conferirNotaComEmpenho`, `numerosParaProcurar`, `documentosDoEmpenho`, `ordenarPorConferencia`, `diferencasComEmpenho`); tests in `testes/nota-empenho.test.js` with the saved PDFs (`ferramentas-de-teste/paginas-sei/NE_158336_2026NE000196_v002_….pdf`).
- `sites/sei/nota-empenho-arvore.js`: finds and reads the PDFs in the tree, the notice and the SEI number field (`procurar`, `doNumeroSei`, `bloco`). Used by `sicaf.js` (`partes.empenho`), `sicaf-notas.js`, `sicaf-cnpj.js`, `instrumento-cobranca.js` and `folha-encaminhamento.js`.
- Browser tests: `testes/navegador/sei-sicaf.navegador.js` (T531–T533) and `ic-sites-folha.navegador.js` (T538), on copies of saved processes made by `copiarProcesso` (`ajudantes.js`).

## Limits

- No saved PDF of a **service** empenho nor of two versions of the same empenho exists: D8 (service) and D5 (latest version) are tested with synthetic text; the two-empenhos choice (D3b) has no browser test (needs two PDFs).
- A glued ateste number like "1583362026NE000020" (UG + number, no space) is not recognized as an empenho (existing limit of `empenhosDoTexto`).
- Items of the empenho × items of the invoice: future (`ideias.md`).

## Balance and ties (v0.55.7)

- Numbers taken from the tree names (neither invoice nor ateste cites one): newest first, so a tie picks the latest empenho, not the exhausted first one of the year.
- **Replaced in v0.59.1** (next section) for contracts that are not of type Empenho; this and the two v0.57.x items below still apply when the site's list cannot be read and in contracts of type Empenho.
- On Contratos.gov.br the balance appears only after the subelemento is chosen; the extension waits for it. Balance **0,00** (only then): it looks at the other campus empenhos of the same year; exactly one covering the invoice replaces it, with a yellow warning; none or several: keeps the documents' one and warns. Balance above zero but below the invoice: warning only (D32).
- **v0.57.0 (spec `consulta-direta-saldo-empenho`):** the balance is read straight from the site (since v0.60.1 by subelemento, never `/<id>/0`: see the next section) with the id of the site's own list (`comum/saldo-empenho.js`). The answer must match `1.234,56` whole; anything else (empty, HTML, negative, error, 15 s) is "not read", never zero. Not read: today's way (subelemento, then the text of the site's field). With 0,00 the other campus empenhos of the same year (all pages of the list) are read directly, without choosing each one; empenhos with several subelementos count too (the person chooses the subelemento). If the list cannot be read, the old loop (choose one by one).
- **v0.57.1:** an empenho with balance 0,00 is replaced by another one that covers the invoice, searching the same year and also the current year (a 2025 empenho with 0,00 gives way to a 2026 one).
- **v0.57.1:** if the balance read is below the invoice, the extension waits for the site's own text (after the subelemento) and reads again before showing the yellow warning; the direct read can come back old (seen: 82,77 then 42.790,67 for the same empenho).
- The window of the cadastro lists the campus empenhos of the current year and the two before with their balance (oldest with balance first, then "saldo não lido", then 0,00 in grey; the one in use is marked). With one empenho row, a click changes the empenho in the site's field (never saves; the typed value is kept; one change at a time). With two or more rows the list only shows. Closing the window sends only `extensao-ifto-ic-parar`, never `icCancelar` (it would erase `icEsperaSalvar`).
- Checked by the user on 23/12/2026: 2026NE000006 and 2026NE000166, each subelemento equal to the SIAFI (T637).

## Oldest empenho with balance (v0.59.1)

Spec: `specs/feitas/empenho-mais-antigo-com-saldo.md` (and its `-tecnico`, `-divisao`, `-subelementos` files). Code: rules in `comum/saldo-empenho.js` and `notaEmpenho.empenhoCitado`; page in `sites/contratos/ic-empenho-pagina.js`.

- **Named** = picked in the SEI window, linked to the invoice in the ateste (or the only one it cites) or written alone on the invoice. It stays; an older campus empenho with balance is a yellow warning. With 0,00 the oldest with balance is used.
- **Nothing named:** the oldest campus empenho (current year and the two before) with balance. Not enough: the invoice is split, one row each, oldest first; what nobody covers stays on the last one, in red.
- **Balance not read is never zero.** **v0.60.1:** it is the sum of the subelementos; the site's total (`/<id>/0`) is only the last value saved and is never shown nor compared. Not read: again after 3 s. A subelemento that repeats the saved total while others have balance means the SIAFI did not answer: not read. Each row is checked with the answer the site itself receives.
- **Subelementos:** one row each only when the amount equals the sum of their balances and two or more have balance; otherwise the person picks, with a warning if the balance is below the value.
- **SIAFI down (v0.60.15):** the values per subelemento come from the empenho PDF read in the SEI (its items must add up to its total). Used only when they add up to the invoice, to the cent, and each code appears once in the site's list; yellow warning. Otherwise the person picks. With several subelementos the extension never waits for the site's own list (it only comes after a choice).
- **Exception list** (setting, default 63/2024): no "older" warning and no swap; nothing named leaves the field empty.
