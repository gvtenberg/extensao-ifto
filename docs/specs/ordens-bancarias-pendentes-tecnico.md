# Attested invoices without Ordem Bancária: technical part

**Sections**: Measured on the saved trees · Numbers in the OB name · Invoice and ateste · Folders · Folha · Reuse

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

One function gives the numbers of an OB name. `mesmaOrdem` starts to use it too, so the OB PDF finds the empty document created here. Today `nfDoRotulo` only reads "NF 123". The current tests must keep passing.

Take out the type, the SEI number, "_" and the "2026OB000673" number, then accept (real names):

| Tree name | Number |
| --- | --- |
| `CORP TRAVEL - NF 1520` | 1520 |
| `CORP TRAVEL - FATURA 1760`, `CIEE - FATURA: 16460000078210` | 1760, 16460000078210 |
| `FATURA 003839163 - REF DEZEMBRO/2024`, `FATURA 004.437.832` | 3839163, 4437832 |
| `BRIGHT TELECOM NF/ 401`, `BRIGHT TELECOM_NF 718`, `NF00563` | 401, 718, 563 |
| `Nota Fiscal nº 755 - SET/23`, `Boleto 16150000088638` | 755, 16150000088638 |
| `2864` (only the number) | 2864 |
| `FENIX - NF 2025000357.pdf`, `NF 2026-331` (year + number) | 357, 331 (and the whole number) |
| `Pontual Refrigeração NF 3250133` | 3250133 = SEI number of invoice 286: accept the invoice's SEI number |
| `FENIX ASSESSORIA & GESTAO` (no number) | none: never matches |

Never use the numbers of "REF SET/2024" or of a date.

Invoice side: `sicaf.numeroDoIc`, `lerRotuloDaNota().numero` and the ateste's `notas`; any equal number matches. "563/23" is 563.

## Invoice and ateste

1. Match invoices and OBs by name. Matched invoices leave the list and their ateste is not needed.
2. For the others, read the atestes after the invoice, nearest first, each one once (`seiPedidos.lerAtesteDoSei`), until one cites the invoice: by SEI number (`seis`), then by number (`notas`); a tie goes to the similar company (`nomesParecidos`).
3. Invoice without a number: the nearest ateste after it that has a single invoice and that no other invoice uses.
4. With the number from the ateste, compare with the OBs again.
5. `item.data` empty = ateste not signed = invoice not listed.

`situacaoDoProcesso` has the same invoice × ateste rule, but only after the last Folha. Move that piece to a function used by both.

One ateste may cite several invoices (3388648 cites 2094 and 2126).

## Folders

- `menuDocumento.arvoreCompleta(lida, pasta)` opens up to 2 closed folders, or one given folder. Add an option to open from folder N to the end, with a callback for progress and for stopping. Do not write another reader.
- It throws when the SEI does not open a folder: keep it, the reading stops with that reason.
- "Abrir todas as Pastas" of the SEI (`linkAbrirPastas`) was slow in large processes (v0.41.0). Stage 2 measures one request per folder in a process of 50 folders (23236.001586/2022-85: 986 documents, 63 atestes) and writes the time here.
- Order of the documents: by folder number, then as the SEI gives them. `arvoreCompleta` puts the opened folder first; from the newest to the oldest the order stays right.

## Folha

- `folhaEncaminhamento.lerFolha(html)` gives company and invoice number per row, but not the ateste. Add the ateste's SEI link (`lnkSei<id>` and number) to each row; the current callers do not change.
- Ateste of the row outside the loaded folders: `seiPedidos.comEndereco` opens only its folder.
- Two Folhas may cite the same invoice (Folha corrected and made again): list it once.

## Reuse

| Need | Existing |
| --- | --- |
| Window, bar button, console | `janela.abrir`, `ordem-bancaria.js`, `registro.criar('Ordens Bancárias')` |
| Tree, folders, ateste, open a document | `seiPedidos.arvoreAberta`, `menuDocumento.arvoreCompleta`, `lerAtesteDoSei`, `abrirNaArvore` |
| Kind of document, number, cancelled invoice, last Folha | `sicaf.tipoNaArvore`, `numeroDoIc`, `cancelamentoDaNota`, `ehFolha` |
| Name of the new document | `ordemBancaria.nomeDaOrdemNaArvore({ favorecido, nf })` |
| Create the empty documents, with progress and Parar | `seiPedidos.incluirNaJanela(itens, aberta, nome)`: item without `arquivo` = empty document |
| Similar company names, no repeats, no zeros | `nomesParecidos`, `ajudas.semRepetir`, `semZeros` |

New helpers get their line in `docs/arquitetura/ajudas-telas.md` and an "only here" check in `testes/padroes.test.js`.
