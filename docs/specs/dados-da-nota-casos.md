# Test cases with real files

**Sections**: How to use · Material: invoice 51 · Permanent: invoice 397 · SUAP report: pages and traps · Empenhos · Two invoices, two empenhos · Folhas · SICAF and net value · Names in the tree · Problems found in real documents · Errors found in the extension · Files still missing

Data read on 24/12/2026 for the tests of `dados-da-nota.md` and `folha-encaminhamento-material.md`.

## How to use

The files are in `ferramentas-de-teste/` (not in git): PDFs in `notas-fiscais/`, pages in `paginas-sei/`. Tests that read them skip when the folder does not exist. The values below are what the test must expect. No names of people here or in the tests.

## Material: invoice 51

Everything agrees: the case that must give **no** warning about differences.

| Data | Invoice | Ateste | Empenho | SUAP |
| --- | --- | --- | --- | --- |
| File | `NF_e_51___CHC_Solucoes.pdf` | `3073486.html` | `NE_158336_2026NE000032_v002_….pdf` | `relatorio-entrada-suap.pdf` |
| SEI number | 3073484 | 3073486 | 3050104 | 3079998 |
| CNPJ | 31.302.907/0001-39 | same | same | same |
| Number | 51 | 51 | – | 51 |
| Date | 28/01/2026 | signed 19/02/2026 | 26/01/2026 | invoice 28/01/2026, entry 20/02/2026 |
| Value | 2.385,00 | 2.385,00 | 2.385,00 | 2.385,0000 |
| Empenho | 2026NE32 | 2026NE32 | 2026NE32, Ordinário, 339030 | 2026NE000032 |

Items (quantity × unit = total), the same in the invoice, empenho and SUAP: 4 × 160,00 = 640,00; 5 × 285,00 = 1.425,00; 10 × 32,00 = 320,00. Key: 53260131302907000139550010000000511137054208.

## Permanent: invoice 397

| Data | Invoice | Ateste | Empenho | SUAP |
| --- | --- | --- | --- | --- |
| File | `NFE_32260561474811….pdf` | `3200575.html` | `NE_158336_2025NE000185_v004_….pdf` | `relatorio_ar_condicionado.pdf` |
| SEI number | 3197349 | 3200575 | 3025409 | 3205127 |
| CNPJ | 61.474.811/0001-19 | same | same | same |
| Date | 11/05/2026 | signed 28/05/2026 | 26/12/2025 | invoice 11/05/2026, entry 02/06/2026 |
| Value | 12.458,00 | 12.458,00 | 12.458,00, Ordinário, 449052 | 12.458,00 |
| Empenho | 2025NE185 | 2025NE185 | 2025NE185 | 2025NE000185 |

- **Items do not match one to one:** the invoice has 4 rows (outdoor and indoor units: 1 × 1.415,40; 1 × 606,60; 2 × 3.652,60; 2 × 1.565,40), the empenho and SUAP have 2 (1 × 2.022,00; 2 × 5.218,00). It is correct and must give no warning.
- **Two keys in the PDF:** the second, in "Informações complementares", is of another invoice. The right one: 32260561474811000119550000000003971145454973 (series 0).
- **"Natureza da operação"** is only "6120": without words there is no warning about return or shipment.
- **Empenho of the year before:** correct, no warning.

## SUAP report: pages and traps

`relatorio__1__merged.pdf`: invoice 192573 of 26/01/2026, entry 12/02/2026, 2025NE186, CNPJ 11.319.557/0003-78.

- Page 1, "Detalhamento de Entrada": 7 × 7.000,00 = 49.000,00.
- Page 2, "Inventários da Entrada": same header, no quantity and no total; 7 rows, one per asset number (104544 to 104550), 7.000,00 each. Alone, its total is the sum of the rows.
- The almoxarifado may add both pages, only the first or only the second.
- Money has 2 decimals in the permanent report and 4 in the consumption one. "Tipo de Entrada": "Compra - Permanente" or "Compra - Consumo". "Código" may be "-".
- Traps: descriptions contain values ("CORRENTE 640,00"), each item takes several lines, the signature comes first in the text, "Processo do Empenho" is not the SEI process.

## Empenhos

| File | Number | Type | Natureza | Value | What it tests |
| --- | --- | --- | --- | --- | --- |
| `NE_158336_2026NE000004_v042_….pdf` | 2026NE4 | Estimativo | 339037 (service) | 1.665.957,53 | 12 "Reforço" and 1 "Anulação" in one item |
| `NE_158336_2026NE000085_v007_….pdf` | 2026NE85 | Estimativo | 339030 | 0,00 | Annulled whole on 30/11/2026 |
| `NE_158336_2026NE000086_v005_….pdf` | 2026NE86 | Estimativo | 339030 | 0,00 | Annulled whole, item cut between pages |

`lerNotaEmpenho` reads number, value and natureza of all of them right. It does not return the type (Ordinário, Estimativo, Global): add it in a new field (`tipo` already means material or service).

## Two invoices, two empenhos

Each invoice is paid by its own empenho. None of these gives a warning of sum (D11), S6 or S13.

- **Two contracts, same company, same process** (user): process 23236.001586/2022-85, contracts 3/2022 and 4/2022. Invoice 9583 (Apoio, 3399797) with 2026NE4 and 9584 (Manutenção, 3399850) with 2026NE5, both in ateste 3399859. Page: `paginas-sei/SEI - 23236.001586_2022-85.html`. Numbers read in the names of the tree.
- **One contract, two invoices a month, two empenhos** (user): process 23236.021723/2021-17, contract 1/2022, one for the drivers' service and one for the refund of their daily allowances. No saved page of this process: use synthetic data.

## Folhas

| File | Folha | What it tests |
| --- | --- | --- |
| `3080355.html` | 41 | 3 material invoices with reports; competência in a merged cell |
| `3206590.html` | 141 | Permanent, report 3205127; "Executado" in a second row of the table |
| `3400095.html` | 281 | "Consumo Imediato"; empenhos of 2195 and 2190 swapped |
| `SEI_IFTO - 3437581 - Folha de Encaminhamento.html` | editor | Editor page of a copy with the SUAP column: 9750 and 9751, "Consumo Imediato", competência Novembro/2026 |

Competência written in the Folhas and the one the extension must write (F10; decided knowing the difference):

| Invoice | Issue | Entry in SUAP | Ateste | In the Folha | Expected |
| --- | --- | --- | --- | --- | --- |
| 51 | 28/01/2026 | 20/02/2026 | 19/02/2026 | Janeiro | Fevereiro |
| 397 | 11/05/2026 | 02/06/2026 | 28/05/2026 | Maio | Junho |
| 2195 | 12/10/2026 | – | 17/11/2026 | Outubro | Novembro |
| 9750, 9751 | 16/11/2026 | – | 23/12/2026 | Novembro (copy of 24/12/2026) | Dezembro |
| 3626 | 30/09/2026 | – | 12/11/2026 | Outubro | Novembro |
| 2190 | 29/09/2026 | – | 17/11/2026 | Outubro | Novembro |

Folha 141 also has the Sicaf (3206587) in the column "Simples Nacional"; the Consulta is 3206588.

## SICAF and net value

- S11, real file: `paginas-sei/SEI - 23236.023830_2025-11-dezembro_files/controlador_data/controlador_data/consultarSituacaoFornecedor_20900592000105_2026_12_23_8Uq2.pdf` (issued on 23/12/2026; expired: Receita Estadual/Distrital 14/07/2026 and Qualificação Econômico-Financeira 30/06/2026). Not expired, with "(Possui Pendência)": `paginas-sei/SEI_23236.021489_2026_32/[29]-3424903_Sicaf.pdf`.
- S9, real file: ateste 146.594,89 and invoice 1800 of 146.564,89 (`16___2026000001800___IFTO_PALMAS.pdf`; page `paginas-sei/SEI - 23236.021969_2024-31_files/controlador_m4yM.html`). Matched by number only: check the company first.

## Names in the tree

`SEI - Árvore equipamentos permanentes.html` (process 23236.025731/2025-66) and `SEI - 23236.023830_2025-11-arvore.html` (its tree is in `_files/controlador_KkIm.html`).

- **With the number:** "Relatório ENTRADA SUAP  ECOMERCIO NOTA Nº 397 (3205127)" and the 5 of 23236.023830/2025-11.
- **Without the number:** "Comprovante SUAP - Detalhamento de entrada (3073887)" and "Comprovante SUAP - Inventário de entrada (3073897)", invoice 192573 (column: 3073897); "Relatório de Entrada SUAP (3270878)" and "Relatório Inventário (3270886)", invoice 211380 (column: 3270886).
- **"SUAP" in the name, but not a report:** "Outros Chamado 27423 / SUAP / …": the text decides (F6).
- **Never a SUAP report:** "Comprovante Simples Nacional - … (3074617)" (it is a Consulta), "Relatório SCDP …", "Relatório Medição …", "Anexo - Capa para Pagamento (3270889)".
- **Annulment:** "Empenho (-) nº2026NE85 …", "Empenho ( - ) nº 2026NE125-…".

## Problems found in real documents

- **Swapped invoices went through:** ateste 3388446 gives invoice 2195 the value and empenho of 2190, and the other way round. Invoice 2195 is R$ 440,96 (2026NE171) and 2190 is R$ 273,70 (2026NE167); Folha 281 (3400095) was signed with the empenhos swapped. The check against the ateste gives no value warning, because `conferirNota` accepts any value of the ateste. Fix: use `valorDaNota`, the value of that invoice (pass the invoice to it; when it returns empty, keep today's comparison and warnings).
- **Ateste with the wrong year:** 3073486 says "19 de fevereiro de 2025" and was signed on 19/02/2026.
- **Ateste without the empenho:** those of 9852, 9853, 4492 and 37203 do not cite it; the invoice or the tree gives it.
- **Wrong link in Folha 141:** the Sicaf is also in the column "Simples Nacional".
- **IC reference month:** 9750 has 12/2026 and 9751 has 11/2026, both issued on 16/11/2026. Not a check here; ask before making it one.

## Errors found in the extension

Checked by running the rules of v0.60.19 on these files. Each one gets a test that fails first.

- **E1 False red warning in invoice 397:** `produtosDaNota` reads 1 of the 4 rows, and the check says "Os itens somam R$ 606,60, mas a nota é R$ 12.458,00. Peça à empresa outra nota fiscal.". Cause: in 3 of the 4 rows pdf.js gives quantity and unit value in one piece ("2,0000 3.652,6000"), which `produtosDaNota` refuses. Split a piece with two numbers. `planoDosItens` (IC filling) uses the same products: test it too.
- **E2 Annulled empenho gives no warning:** in `conferirComEmpenho` the value 0,00 counts as "value not read", so any invoice fits.
- **E3 Folha 141 is read as two invoices:** `lerFolha` counts the row "Executado" as another invoice, because of the merged cells. Right: 1 invoice, with the date in its `executado`. The row must not go to `outrasLinhas` either: those rows are copied to the new Folha.
- **E4 "Comprovante Simples Nacional" is not recognized** as a Consulta by `tipoNaArvore`. `nomeDoDocumento` (`comum/sicaf-inclusao.js`) must also drop that prefix, or the company does not match.
- **E5 Exempt certificate gives a warning:** in the SICAF of S11 (`dados-da-nota-situacoes.md`) the line is "Receita Municipal (Isento)", and `lerCertidoes` + `certidoesVencidas` say "Não consegui ler a validade: Receita Municipal. Confira no PDF.". "(Isento)" must give no warning.

## Files still missing

- A Folha with material and service together: rare (the user has none); synthetic test only.
