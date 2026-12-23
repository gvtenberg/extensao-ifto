# Attested invoices without Ordem Bancária: technical part

**Sections**: Measured on the saved trees · Numbers in the OB name · Numbers in the invoice name · Change in mesmaOrdem · Invoice and ateste · Folders · Folha · Window · Reuse

Spec: `ordens-bancarias-pendentes.md`. Checked against the code and the saved pages on 23/12/2026.

## Measured on the saved trees

The 16 saved processes that have an OB (`ferramentas-de-teste/paginas-sei/`, largest tree of each), 488 invoices with file:

| Comparison by tree name | Invoices matched |
| --- | --- |
| `ordemBancaria.mesmaOrdem` today | 369 |
| Trial of the rules below | 437 |

- In none of the 437 the OB comes before the invoice in the tree; in 264 it is in another folder.
- Not matched: real lacks, cancelled invoices, invoices without a number in the name (the ateste solves them) and typing errors (invoice 3383 × OB 3386; 2710 × 27101; 205912 × 2205912), which D6 counts as missing.
- The trial used names only. Reading the atestes was not measured: the saved trees do not have all of them.

## Numbers in the OB name

One function gives the numbers of an OB name (today `nfDoRotulo` only reads "NF 123"). Take out the type, the SEI number, "_" and the "2026OB000673" number, then accept (real names):

| Tree name | Number |
| --- | --- |
| `CORP TRAVEL - NF 1520` | 1520 |
| `CORP TRAVEL - FATURA 1760`, `CIEE - FATURA: 16460000078210` | 1760, 16460000078210 |
| `FATURA 003839163 - REF DEZEMBRO/2024`, `FATURA 004.437.832` | 3839163, 4437832 |
| `BRIGHT TELECOM NF/ 401`, `BRIGHT TELECOM_NF 718`, `NF00563` | 401, 718, 563 |
| `Nota Fiscal nº 755 - SET/23`, `Boleto 16150000088638` | 755, 16150000088638 |
| `2864` (only the number) | 2864 |
| `FENIX - NF 2025000357.pdf`, `NF 2026-331` (year + number) | 357, 331 (and the whole number) |
| `Pontual Refrigeração NF 3250133` | 3250133 = SEI number of invoice 286: accepted in the list only (`mesmaOrdem` does not receive the invoice) |
| `FENIX ASSESSORIA & GESTAO` (no number) | none: never matches |

Never use the numbers of "REF SET/2024" or of a date.

Also an OB: a repeated type word (`Ordem Ordem Bancária_VOLUS_NF 811595`), which `ehOrdem` refuses today. Not an OB: `Anexo Ordem Bancária …`.

In the list, the company only decides between invoices with the same number. It is not required: "CIEE" and "CENTRO DE INTEGRACÃO" are the same company and do not look alike.

## Numbers in the invoice name

`sicaf.numeroDoIc` and `lerRotuloDaNota().numero`, then the ateste's `notas`; any equal number matches. `numeroDoIc` takes a year or a day as the number when there is none, so the result counts only when the number comes right after the type of the document or after "NF", "nº", "n.":

| Tree name | `numeroDoIc` today | Here |
| --- | --- | --- |
| `Nota Fiscal - CIEE - Novembro 2024` | 2024 | none |
| `Nota fiscal Oficinas - 01/06/2024 a 31/06/2024` | 1 | none |
| `Nota fiscal Fevereiro 2025 nº 3383` | 3383 | 3383 |
| `Nota fiscal n. 563/23 mês mar/abr 23` | 563 | 563 |

Do not change `numeroDoIc`: the Instrumento de Cobrança uses it.

## Change in mesmaOrdem

Callers: `candidatos` (window and tree drag) and `avisoDoVazio`. It decides which empty document receives the PDF, so the wider reading must not send a PDF to another company's document.

- What matches today stays the same ("NF 123" equal to the PDF's NF).
- New formats (FATURA, BOLETO, "_NF", "NF/", only the number, year + number) match only when the company in the name is similar to the PDF's (`nomesParecidos`). Without a company in the name, only the whole number counts, never the part after the year.
- `dados.nf` goes through the same function: today `semZeros` turns "2026-331" into 2026331.
- Tests: old cases, plus two companies with the same number and the year + number case.

## Invoice and ateste

1. Match invoices and OBs by name. Matched invoices leave the list and their ateste is not needed.
2. For the others, read the atestes after the invoice, nearest first, each one once (`seiPedidos.lerAtesteDoSei`), until one cites the invoice: by SEI number (`seis`), then by number (`notas`); a tie goes to the similar company (`nomesParecidos`).
3. Invoice without a number: the nearest ateste after it that has a single invoice and that no other invoice uses.
4. With the number from the ateste, compare with the OBs again.
5. `item.data` empty = ateste not signed = invoice not listed.
6. `lerAteste` gives an empty list when it does not recognize the text, or the ateste is an external file: keep that ateste for the notice, never drop it in silence.
7. Boleto: only by step 2, never by step 3 (D9).

`situacaoDoProcesso` has the same invoice × ateste rule, but only after the last Folha. Move that piece to a function used by both.

One ateste may cite several invoices (3388648 cites 2094 and 2126).

## Folders

- `menuDocumento.arvoreCompleta(lida, pasta)` opens up to 2 closed folders, or one given folder. Add an option to open from folder N to the end, with a callback for progress and for stopping. Do not write another reader.
- It throws when the SEI does not open a folder: keep it, the reading stops with that reason. Today it also skips a folder without an address and returns the tree unchanged when the frame cannot be read: here both stop the reading, unless that folder is already loaded.
- A document of a folder not loaded is not in the tree at all, so there is no way to know its folder: open folders backwards, one at a time, until it appears.
- "Abrir todas as Pastas" of the SEI (`linkAbrirPastas`) was slow in large processes (v0.41.0). Stage 3 measures one request per folder in a process of 50 folders (23236.001586/2022-85: 986 documents, 63 atestes) and writes the time here.
- Order of the documents: by folder number, then as the SEI gives them. `arvoreCompleta` puts the opened folder first, which is wrong when an older one was already open: sort by folder at the end.

## Folha

- `folhaEncaminhamento.lerFolha(html)` drops the rows with merged cells (rowspan): in the saved Folha with invoices 2094 and 2126 it gives only 2094, and in `SEI-folha-encaminhamento-1.html` only the first one.
- New function in the same file, over `acharTabela` and `linhasDaTabela`: spreads the merged cells and returns, for each invoice, company, number and the SEI links (`lnkSei<id>`) of the invoice and of the ateste. `lerFolha` stays as it is for the current callers.
- Find the invoice and the ateste in the tree by the id of the link (equal to `doc.id`); by number only when there is no link.
- Two Folhas may cite the same invoice (Folha corrected and made again): list it once.

## Window

- `ordem-bancaria.js` opens the window (`aberta`, `aoCancelar` are local to it) and passes it to `ordensPendentes.abrir({ aberta })`. Its `aoCancelar` also stops the reading. "Voltar" returns to the first screen.
- Nothing is saved: if the page reloads, the reading starts again.
- The PDF put on the tree finds the empty document only with `ordensBancariasArrastar` on (off by default); the window always does.

## Reuse

| Need | Existing |
| --- | --- |
| Window, bar button, console | `janela.abrir`, `ordem-bancaria.js`, `registro.criar('Ordens Bancárias')` |
| Tree, folders, ateste, open a document | `seiPedidos.arvoreAberta`, `menuDocumento.arvoreCompleta`, `lerAtesteDoSei`, `abrirNaArvore` |
| Kind of document, number, cancelled invoice, is it a Folha | `sicaf.tipoNaArvore`, `numeroDoIc`, `cancelamentoDaNota`, `ehFolha` |
| Name of the new document | `ordemBancaria.nomeDaOrdemNaArvore({ favorecido, nf })` |
| Create the empty documents, with progress and Parar | `seiPedidos.incluirNaJanela(itens, aberta, nome)`: item without `arquivo` = empty document |
| Similar company names, no repeats, no zeros | `nomesParecidos`, `ajudas.semRepetir`, `semZeros` |

New helpers get their line in `docs/arquitetura/ajudas-telas.md` and an "only here" check in `testes/padroes.test.js`.
