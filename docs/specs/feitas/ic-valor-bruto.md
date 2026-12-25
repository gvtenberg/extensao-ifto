# IC: gross invoice value

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done (v0.47.0, all stages); manual tests T510 to T515 pending
- **Requested on:** 03/12/2026 · **Planned on:** 05/12/2026 (checked against 28 readable invoices and reviewed by an Opus agent the same day) · **Deadline or priority:** none given
- **Planned version:** next middle number at stage 1 (`git show origin/master:manifest.json`; the old local numbers 0.44–0.47 were never published; round v0.44.0 is taken by the cleanups)

## 1. Goal (what for)

The Instrumento de Cobrança must always get the **gross** value of the invoice (before taxes, retentions and discounts). Today only "Bruto s/imp." (Corp Travel, v0.47.2) is handled. Other models take a total or net label, and some take a wrong value or none. It works when every saved invoice gives the gross value, and a yellow warning appears whenever the invoice has a larger value than the one taken.

## 2. Out of scope

- "Always the largest value" as the rule (user, 05/12/2026): it fails on the Volus notes, where the largest number (11.261,99) is the boleto that pays both notes.
- Image-only PDFs (`NFPALMAS12_10`, `NFS_402…`, `NF_3592_nov_26`, `nfifto29_09`): need text recognition; separate plan later (`ideias.md`).
- The ateste reading itself (`comum/sicaf.js`, `valorDaNota`, a different function) and the review leftover about notes with one value.
- Other IC fields (number, date, reference).

## 3. Decisions to confirm

None open: all were answered in the chat on 05/12/2026 (section 4).

## 4. Decided rules

Code references: `comum/instrumento-cobranca.js` (`modeloDaNota` :331, `ROTULOS_DO_VALOR` :383, `valorDaNota` :389, `valorBruto` :405, `valorPerto` / `ROTULOS_POR_POSICAO` :412-441, `lerNotaParaIc` :461-500, `resumoDaNota` :532-555).

- **Gross labels first** (user, 05/12/2026), in every model, before today's labels. Order for each model, written as one ordered list in the code: gross by text → gross by position → today's text labels → today's position labels. A zero value never counts (`naoZero`).
- **Gross labels** (ordered; regex details at the stage):
  1. "Bruto s/imp." (Corp Travel, today).
  2. "VL BRUTO" / "VL. BRUTO" (abastecimento; `00_NF_16866` "VL. BRUTO FATURA" gives 19.530,03, the same as today).
  3. "VALOR TOTAL NF" with an end check (`(?![S-])`) so it never matches "VALOR TOTAL NFS-e" (phone faturas).
  4. "Vl. Total Serviços" / "VL Total Pagar", **by position only** (5971: in the text a digit hash follows the label; "R$ 1.708,00" is right under it).
  5. Energy: the "Total" of the cost table, **by position only, fatura only, after the other gross labels** ("Total" at the left, "158.468,19" on the same line). In the text the first "Total" is 44.802,90. Prove it in the table test; never a generic `/^TOTAL$/` for NFS-e or NF-e.
- **Not gross:** "TOTAL DA FATURA" stays in today's list only. On Corp Travel ("TOTAL DA FATURA Nº 2094 R$ 4.299,28") it is the net value, and water already gets 29.430,00 by position.
- **Discount and retention:** the value before them counts (user, 05/12/2026):
  - abastecimento 547022 → **10.369,32** ("VL BRUTO", not "VL LIQUIDO" 9.996,02); `NotaFiscal.pdf` → **16.290,76**;
  - energy `fatura-energia-008.979.801.pdf` → **158.468,19**, not the boleto's 147.845,09; today it takes 1.010,31 (the PIS);
  - water `fatura-agua-28942859.pdf` → **29.430,00**, as today ("Total a Pagar" 26.648,87 is after retention).
- **CIEE boleto** (user, 05/12/2026): a 4th model test in `modeloDaNota`, after DANFE, NFS-e and FATURA (e.g. `/VALOR DO DOCUMENTO/`). It is read as a fatura (same `TIPO_DO_INSTRUMENTO`), value from "Valor do Documento" → **782,10**. That label counts **only** for the boleto: the energy fatura also has "(=)VALOR DO DOCUMENTO" (after retention).
- **5971 is an NFS-e** for the code (`modeloDaNota` gives `nfse`, so the type is "Nota Fiscal", as today); value **1.708,00** (blank today).
- **Phone faturas:** `nota-965.pdf`, `CAMPUS_PALMAS__8_.pdf` take 0,16 today → **344,12 / 330,78**.
- **NF-e (DANFE):** stays as today; all saved DANFEs are right.
- **Money value** (for the warning): `/(?<![\d.,])(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}(?![\d,])/`, compared in centavos. This skips "3,371930", "13078.95" and "0.00" (dot decimals), dates and CNPJ, and keeps "29430,00". Checked by the reviewer on the 28 invoices: only the 3 accepted ones warn.
- **Warning, always** (user, 05/12/2026, "the larger-value warning is serious"): if the invoice text has **any** money value larger than the one taken, the IC summary shows a yellow line, e.g. "Confira o valor: a nota tem R$ 11.261,99." (KISS; final wording at the stage). No filter for "much larger" values: it would hide cases like the phone faturas (0,16 taken, 344,12 right). Accepted false alarms: `NF_Volus_Servicos.pdf`, `NF_Volus_Produtos.pdf` (11.261,99, the boleto of both notes), `NFSe_24___IFTO_PALMAS.pdf` (165.813.100,00, a counter). The warning never changes the value: the person decides.
  - Data path: `lerNotaParaIc` returns the largest money value (e.g. `maiorValor`); `resumoDaNota` gets only `dados`, not the text.
  - No warning when there is no text (`notaPeloSei`) or no value was read. When the value came from the ateste (:542), compare it with `maiorValor` the same way.
  - It reaches the person before the filling (`sites/sei/sicaf.js:1285` → `sites/sei/instrumento-cobranca.js:89-91`).
- **Ateste with the net value** (user, 05/12/2026): today, a note value different from the ateste shows "O valor lido da nota (R$ …) é diferente do ateste (R$ …). Confira." (:543). With the gross taken, that warning is **not shown** when the ateste value equals the note's net / amount-to-pay value (e.g. energy 147.845,09, abastecimento 9.996,02). So `lerNotaParaIc` also returns the net value when the invoice has one ("VL LIQUIDO", "Total a Pagar", the boleto "Valor do Documento", "Valor Líquido"…).
- **Value format:** the SEI summary line (:552) shows the value normalised ("R$ 29.430,00", not "R$ 29430,00"). The filling already normalises (`valorNoSite`, :631, :655).
- **Also affected:** `sites/sei/folha-encaminhamento.js:119` calls `lerNotaParaIc`; it gets the better values too (no change needed, check its tests).
- **Do not break what works:** the invoices right today keep their value (table test).
- **Console:** `Extensão IFTO: Instrumento de Cobrança: valor da nota …` (label used, value taken, largest money value, net value).

- Review 05/12/2026 (Opus): line numbers and `sites/sei/sicaf.js` places cited here move with rounds v0.43.3/v0.44.0: search by name, not by line.

## 5. What changes

- Sites and pages: none new; the SEI IC summary and the Contratos.gov.br filling get the new value.
- Data read or written: the invoice PDF text and positions, as today. Nothing new written.
- Extension screens: one possible yellow line in the IC summary; one fewer warning when the ateste has the net value.
- Likely code files: `comum/instrumento-cobranca.js`, `testes/instrumento-cobranca.test.js` (move the pdf.js reader at :842-866 into a shared helper; the table must pass the positions `itens`, because water gives 16351,05 from text alone).
- Docs: `docs/historico.md`; IC rule file in `docs/regras/` if the value rule is written there.

## 6. Stages

- [x] Stage 1 – Text and boleto cases: gross labels 1–3, the boleto model, the table test over every saved invoice (skipped without the files). Expected: the right ones unchanged (e.g. Volus Serviços 4.598,49, Volus Produtos 6.663,50, NFS 24 6.352,24, water 29.430,00, `00_NF_16866` 19.530,03, Corp Travel 4.455,65 / 3.259,44); new: phone 344,12 / 330,78, abastecimento 10.369,32 / 16.290,76, CIEE 782,10. Test: `npm test`.
- [x] Stage 2 – Position cases: 5971 → 1.708,00, energy → 158.468,19, added as rows to the same table test. Test: `npm test`.
- [x] Stage 3 – Warnings: `maiorValor` and the larger-value warning; net value and the ateste rule; normalised value in the summary; console lines. Test: `npm test` (the 3 accepted false alarms warn, no other invoice does; ateste with the net value = no warning), `npm run conferir`, manual tests in `TESTES-PENDENTES.md`.

## 7. Manual tests

In Portuguese in `TESTES-PENDENTES.md`: IC of a phone fatura (344,12, not 0,16); abastecimento (10.369,32, no ateste warning when the ateste has 9.996,02); energy (158.468,19); CIEE boleto (782,10); Volus Serviços (4.598,49 with the yellow warning).
