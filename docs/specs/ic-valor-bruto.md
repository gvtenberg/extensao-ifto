# IC: gross invoice value

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code
- **Requested on:** 03/12/2026 · **Planned on:** 05/12/2026 · **Deadline or priority:** none given
- **Planned version:** next middle number at stage 1 (`git show origin/master:manifest.json`; other rounds already use up to 0.47.x, so check them too)

## 1. Goal (what for)

The Instrumento de Cobrança must always get the **gross** value of the invoice (before taxes, retentions and discounts). Today only "Bruto s/imp." (Corp Travel, v0.47.2) is handled. Other models take a total or net label, and some take a wrong value or none. It works when every saved invoice gives the gross value, and a yellow warning appears whenever the invoice has a larger value than the one taken.

## 2. Out of scope

- "Always the largest value" as the rule (user, 05/12/2026): it fails on the Volus NFS-e, where the largest number (11.261,99) is not the invoice value (4.598,49).
- The value of the ateste (`comum/sicaf.js`, `valorDaNota`, a different function) and the review leftover about notes with one value.
- Other IC fields (number, date, reference).

## 3. Decisions to confirm

None open: all were answered in the chat on 05/12/2026 (section 4).

## 4. Decided rules

- **Labels first** (user, 05/12/2026): look for the gross labels first, then today's labels (`ROTULOS_DO_VALOR` and the position labels, `comum/instrumento-cobranca.js:383-441`), in every model (NF-e, NFS-e, fatura), not only faturas. Gross labels known from the saved invoices: "Bruto s/imp." (today), "VL BRUTO" (abastecimento 547022), "VALOR TOTAL NF" (phone faturas), "Vl. Total Serviços" / "VL Total Pagar" (fatura 5971). A zero value never counts (`naoZero`).
- **Discount:** the value before the discount counts. Abastecimento 547022: "VL BRUTO R$ 10.369,32 - VL DESCONTO R$ 373,30 - VL LIQUIDO R$ 9.996,02" → **10.369,32** (user, 05/12/2026).
- **NF-e (DANFE):** stays as today (largest value in "CÁLCULO DO IMPOSTO" = total da nota); all saved DANFEs are right.
- **Warning** (user, 05/12/2026): if the invoice text has a value larger than the one taken, the IC summary shows a yellow line (`amarelo`, `comum/instrumento-cobranca.js:537`), e.g. "Confira o valor: a nota tem R$ 11.261,99." (KISS; final wording at the stage). The value is never changed by the warning: the person decides. Accepted: notes like Volus show the warning even when right.
- **Also fixed here** (user, 05/12/2026): phone faturas (`Outubro___Telefonia.pdf`, `CAMPUS_PALMAS__8_.pdf`, `nota-965.pdf`) take 0,16 today → must take "VALOR TOTAL NF" (344,12 / 330,78 / 344,12). Fatura 5971 (`5971_IF_PALMAS_TO.pdf`) takes nothing today → 1.708,00.
- **Do not break what works:** the 16 invoices that are right today must give the same value (unit test over every saved invoice).
- **Console:** `Extensão IFTO: Instrumento de Cobrança: valor da nota …` (label used, value taken, largest value found).

## 5. What changes

- Sites and pages: none new; the SEI IC summary and the Contratos.gov.br filling get the new value.
- Data read or written: the invoice PDF text, as today. Nothing new written.
- Extension screens: one possible yellow line in the IC summary.
- Likely code files: `comum/instrumento-cobranca.js` (`valorBruto` → list of gross labels for every model, `lerNotaParaIc` ~line 488, summary ~line 532), `testes/instrumento-cobranca.test.js`.
- Docs: `docs/historico.md`; IC rule file in `docs/regras/` if the value rule is written there.

## 6. Stages

- [ ] Stage 1 – Value rule. Gross labels for every model, then today's labels; phone faturas and 5971 fixed; abastecimento gives 10.369,32. Test: `npm test` with a table test over every saved invoice in `ferramentas-de-teste/notas-fiscais/` (skipped without the files), expected values: today's for the 16 right ones, the new ones for the 6 changed (Volus stays 4.598,49).
- [ ] Stage 2 – Yellow warning when the invoice has a larger value, plus console lines. Test: `npm test` (Volus warns, a right NFS-e without larger value does not), `npm run conferir`, manual test in `TESTES-PENDENTES.md`.

## 7. Manual tests

In Portuguese in `TESTES-PENDENTES.md`: IC of a phone fatura (value 344,12, not 0,16); IC of the abastecimento note (10.369,32); IC of the Volus note (4.598,49 with the yellow warning).
