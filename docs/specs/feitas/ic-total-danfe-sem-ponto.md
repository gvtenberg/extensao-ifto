# IC: read the DANFE total when the values come before the "CÁLCULO DO IMPOSTO" title

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done in v0.51.1 (the DANFE has 2 products, not 4)
- **Requested on:** 06/12/2026 · **Deadline or priority:** normal
- **Planned version:** 0.51.1 (or next free one: check master)

## 1. Goal (what for)

Note `NOTA_1-SEI-3400582.pdf` (process 23236.021491/2026-10, total R$ 4.391,80) gives "valor lido: ?" and 0 products in the browser. The Instrumento de Cobrança must read the total (and the items) from this DANFE. Proof: test T432 (today `todo`) passes.

## 2. Out of scope

Other note models, the "Confira antes de criar" rules, the SEI side.

## 3. Decisions to confirm

None.

## 4. Decided rules

- The total of an NF-e is the biggest value of the tax block, wherever pdf.js puts the block's numbers.

## 5. What changes

- Cause found (06/12/2026, reproduced in Node with `testes/ler-pdf-como-no-navegador.js`): in this PDF the text comes as "... VALOR TOTAL DA NOTA … 0,00 4391,80 4391,80 0,00 … CÁLCULO DO IMPOSTO TRANSPORTADOR / VOLUMES". The numbers are **before** the title "CÁLCULO DO IMPOSTO", and `valorDaNota` (`comum/ic-nota.js` ~l.75) only looks **between** "CÁLCULO DO IMPOSTO" and "TRANSPORTADOR" (empty here), so `valor` stays "" and only `maiorValor` is filled. The positions path (`lerPelaPosicao`) also finds nothing.
- Fix: in `valorDaNota`, when the block between the two titles has no values, take the values between "DESTINATÁRIO / REMETENTE" (or "FATURA") and "CÁLCULO DO IMPOSTO", same "biggest value" rule. Then check why `produtosDaNota` (`comum/ic-preencher.js` ~l.168) finds 0 products here (the item lines come after "DADOS DO PRODUTO/SERVIÇO", with "VLR TOT AL" split by a space) and fix it the same way.
- Likely files: `comum/ic-nota.js`, `comum/ic-preencher.js`. Reuse: `emCentavos`, the existing value regex. Console: keep the "valor lido" lines.

## 6. Stages

- [x] Stage 1 – Unit test in `testes/instrumento-cobranca.test.js` with this PDF (via `lerPdf`): total "4.391,80" and 4 products; fix `valorDaNota`, then `produtosDaNota`; take `todo` off T432 in `contratos-ic-h1.navegador.js`; `npm test`, `npm run testar-navegador`.

## 7. Manual tests

None new: T432 already exists (automated).
