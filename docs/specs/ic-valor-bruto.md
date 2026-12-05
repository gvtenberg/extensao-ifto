# IC: gross invoice value

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code
- **Requested on:** 03/12/2026 · **Planned on:** 05/12/2026 (checked against 28 readable invoices the same day) · **Deadline or priority:** none given
- **Planned version:** next middle number at stage 1 (`git show origin/master:manifest.json`; other rounds already use up to 0.47.x, so check them too)

## 1. Goal (what for)

The Instrumento de Cobrança must always get the **gross** value of the invoice (before taxes, retentions and discounts). Today only "Bruto s/imp." (Corp Travel, v0.47.2) is handled. Other models take a total or net label, and some take a wrong value or none. It works when every saved invoice gives the gross value, and a yellow warning appears whenever the invoice has a larger value than the one taken.

## 2. Out of scope

- "Always the largest value" as the rule (user, 05/12/2026): it fails on the Volus notes, where the largest number (11.261,99) is the boleto that pays both notes.
- Image-only PDFs (`NFPALMAS12_10`, `NFS_402…`, `NF_3592_nov_26`, `nfifto29_09`): need text recognition; separate plan later (`ideias.md`).
- The value of the ateste (`comum/sicaf.js`, `valorDaNota`, a different function) and the review leftover about notes with one value.
- Other IC fields (number, date, reference).

## 3. Decisions to confirm

None open: all were answered in the chat on 05/12/2026 (section 4).

## 4. Decided rules

- **Labels first** (user, 05/12/2026): look for the gross labels first, then today's labels (`ROTULOS_DO_VALOR` and the position labels, `comum/instrumento-cobranca.js:383-441`), in every model (NF-e, NFS-e, fatura). Gross labels known from the saved invoices: "Bruto s/imp." (today), "VL BRUTO" (abastecimento), "VALOR TOTAL NF" (phone faturas), "Vl. Total Serviços" / "VL Total Pagar" (fatura 5971), "Total da fatura" (water), the "Total" of the cost table (energy). A zero value never counts (`naoZero`).
- **Discount and retention:** the value before them counts (user, 05/12/2026):
  - abastecimento 547022 "VL BRUTO R$ 10.369,32 - VL DESCONTO R$ 373,30 - VL LIQUIDO R$ 9.996,02" → **10.369,32**; `NotaFiscal.pdf` → **16.290,76**;
  - energy `fatura-energia-008.979.801.pdf` → **158.468,19** (boleto 147.845,09 is after retention); today it takes 1.010,31 (the PIS);
  - water `fatura-agua-28942859.pdf` → **29.430,00** (as today; "Total a Pagar" 26.648,87 is after retention).
- **CIEE boleto** (user, 05/12/2026): `boleto-ciee.pdf` is read as a fatura, value from "Valor do Documento" → **782,10**. Today the model is not recognised.
- **Also fixed here:** phone faturas (`nota-965.pdf`, `CAMPUS_PALMAS__8_.pdf`) take 0,16 today → "VALOR TOTAL NF" (344,12 / 330,78). Fatura 5971 takes nothing today → 1.708,00.
- **NF-e (DANFE):** stays as today (largest value in "CÁLCULO DO IMPOSTO" = total da nota); all saved DANFEs are right.
- **Warning, always** (user, 05/12/2026, "the larger-value warning is serious"): if the invoice text has **any** value larger than the one taken, the IC summary shows a yellow line (`amarelo`, `comum/instrumento-cobranca.js:537`), e.g. "Confira o valor: a nota tem R$ 11.261,99." (KISS; final wording at the stage). No filter for "much larger" values: it would hide cases like the phone faturas (0,16 taken, 344,12 right). Accepted false alarms: `NF_Volus_Servicos.pdf` and `NF_Volus_Produtos.pdf` (11.261,99, the boleto of both notes), `NFSe_24___IFTO_PALMAS.pdf` (165.813.100,00, a counter). The warning never changes the value: the person decides.
- **Do not break what works:** the invoices right today keep their value (unit test over every saved invoice).
- **Console:** `Extensão IFTO: Instrumento de Cobrança: valor da nota …` (label used, value taken, largest value found).

## 5. What changes

- Sites and pages: none new; the SEI IC summary and the Contratos.gov.br filling get the new value.
- Data read or written: the invoice PDF text, as today. Nothing new written.
- Extension screens: one possible yellow line in the IC summary.
- Likely code files: `comum/instrumento-cobranca.js` (`valorBruto` → list of gross labels for every model, model detection for the boleto, `lerNotaParaIc` ~line 488, summary ~line 532), `testes/instrumento-cobranca.test.js`.
- Docs: `docs/historico.md`; IC rule file in `docs/regras/` if the value rule is written there.

## 6. Stages

- [ ] Stage 1 – Value rule. Gross labels for every model, then today's labels; boleto read as fatura. Test: `npm test` with a table test over every saved invoice in `ferramentas-de-teste/notas-fiscais/` (skipped without the files). Expected values: the 19 right today unchanged (e.g. Volus Serviços 4.598,49, Volus Produtos 6.663,50, NFS 24 6.352,24, water 29.430,00); new: phone 344,12 / 330,78, 5971 1.708,00, abastecimento 10.369,32 and 16.290,76, energy 158.468,19, CIEE 782,10.
- [ ] Stage 2 – Yellow warning when the invoice has any larger value, plus console lines. Test: `npm test` (the 3 accepted false alarms warn; an invoice whose largest value is the one taken does not), `npm run conferir`, manual test in `TESTES-PENDENTES.md`.

## 7. Manual tests

In Portuguese in `TESTES-PENDENTES.md`: IC of a phone fatura (344,12, not 0,16); abastecimento (10.369,32); energy (158.468,19); CIEE boleto (782,10); Volus Serviços (4.598,49 with the yellow warning).
