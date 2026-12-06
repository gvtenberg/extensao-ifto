# Ateste não confiável (empenho PDF as the truth)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done in v0.49.0 (stages 1 to 5)
- **Requested on:** 04/12/2026 (planned 05/12/2026) · **Deadline or priority:** after `mensagens-console` (use its `comum/registro.js` for the console lines when it exists)
- **Planned version:** next free number at stage 1, middle +1 (round v0.44.0 = cleanups + `mensagens-console`; `git fetch origin` + master's `manifest.json`, `docs/versao-e-git.md`)

## 1. Goal (what for)

The ateste, the invoice and the SEI tree names are typed by people (the invoice also by the company), so none of them is the truth. The extension reads the **empenho PDF** (SIAFI "Nota de Empenho – Impressão Completa") and uses it as the truth for CNPJ, company name, empenho number and value limit. Every difference becomes a short warning; the person always decides. Real cases: ateste 3388446 (empenhos swapped between notes 2195 and 2190), process 23236.021489/2026-32 ("ASSOCIAO" in the ateste, copied from the invoice), "4391,80" without the thousands dot.

## 2. Out of scope

- Comparing invoice items with empenho items (description, unit value, quantity): future improvement (user, 05/12/2026); that data will also help fill the IC (`docs/ideias.md`).
- Finding the empenho PDF by opening every external PDF (only by tree name, D1); searching Contratos.gov.br for the empenho.
- Tree search of Sicaf/TCU/Consulta by the empenho's company (stays as today, typo-tolerant `palavraParecida`).
- Empenho balance, reading image invoices (key, OCR: `nota-imagem`), official invoice site (`conferir-nota-na-receita`). Here only the warning for an image invoice changes (D10).

## 3. Decisions to confirm

None open (all answered 05/12/2026, see section 4).

## 4. Decided rules

- **D1 – Where:** the payment flow (CNPJ window, SICAF/Simples/TCU search, IC) and the Folha de Encaminhamento.
- **D2 – Order of trust:** empenho PDF > invoice PDF > SEI tree names > ateste. A difference is a warning, never a silent choice and never a stop by itself (red warnings keep the existing "Continuar mesmo assim").
- **D3 – Finding the PDF:** only by the tree document name that has the empenho number (`acharEmpenhoNaArvore`/`empenhoCurto` of `comum/folha-encaminhamento.js`: "2026NE18", "2026NE000018", "2026 NE 18"). The empenho number comes from the invoice and the ateste.
- **D3b – Invoice and ateste name different empenhos** (e.g. ateste 3388446, swapped): both PDFs are read and the note is compared with each; the notice says which empenho matches the CNPJ and the value, and the person picks (user, 05/12/2026).
- **D4 – Not found or not read:** yellow notice "Não encontrei a nota de empenho no processo." with an optional field "Número SEI da nota de empenho" + "Usar" (a document of this process's tree; another number = yellow "Não encontrei este documento no processo."). Empty = the flow goes on with invoice > tree names > ateste, as today. A number that is not an empenho PDF: yellow "Este documento não é uma nota de empenho.".
- **D5 – Several PDFs of the same empenho** (versions, reinforcements): the most recent one counts (version and date/time printed in the PDF: "Versão Data/Hora Operação"); its value is the limit. Stage 1 checks with the saved v002 PDF that the header "Valor" is the current value (after alterations), comparing with the items' "Total da Lista"; if not, ask the user before going on.
- **D6 – Compared:** CNPJ (exact), company name (typo-tolerant; the PDF may cut the name, e.g. "…ESPORTIVOS LTD"), empenho number, value as a limit.
- **D7 – Value limit:** invoice value above the empenho value: **material** = red warning naming the note, the empenho and both values; **service** = yellow reminder that a reinforcement is needed. Lower is fine (partial delivery, several notes per empenho).
- **D8 – Material or service:** by the Natureza de Despesa in the PDF: 339030 and 449052 = material; anything else = service.
- **D9 – Folha de Encaminhamento:** when the empenho PDF and the ateste disagree (company, empenho number), the Folha window shows both and the person picks one per field (empenho PDF's value pre-selected, D2). Nothing is written before the click, as today.
- **D10 – Invoice PDF without text:** use the empenho PDF's data (D2); only when there is no empenho PDF, the ateste's, with a red warning (short, KISS; `docs/ideias.md`). Today it is a yellow "A nota é uma imagem: confira o CNPJ.".
- **D11 – Texts:** KISS (AGENTS.md); e.g. "Empresa diferente da nota de empenho.", "CNPJ conferido com a nota de empenho.". Every step writes `Extensão IFTO: …` console lines (PDF found or not, data read, each comparison).

- Review 05/12/2026 (Opus): line numbers and `sites/sei/sicaf.js` places cited here move with rounds v0.43.3/v0.44.0: search by name, not by line.

## 5. What changes

- Sites and pages: SEI only (`sei.ifto.edu.br`), the process tree and the existing payment and Folha windows. Nothing is written to any official system beyond what already exists.
- Data read: text of the empenho PDF in the tree (same reader as the invoice: `textoDoDocumento` in `sites/sei/sicaf.js`). Nothing new is saved.
- Extension screens: notices and the optional SEI number field in the existing windows (CNPJ window, IC, Folha); the Folha window gets the per-field choice (D9). Same frame and colours (`criarQuadro`).
- Likely code files: new `comum/nota-empenho.js` (pure: read the PDF text, pick the latest version, compare); `comum/sicaf.js` (`conferirNota` takes the empenho too); `sites/sei/sicaf.js` (find/read the PDF, field D4); `comum/folha-encaminhamento.js` and `sites/sei/folha-encaminhamento.js` (D9). Reuse `empenhoCurto`, `acharEmpenhoNaArvore`, `palavraParecida`, `nomeNoTexto`, `valorTotalDoTexto`, `cnpjsDaNota`.
- Test files: `ferramentas-de-teste/paginas-sei/NE_158336_2026NE000103_v002_….pdf` (material, 339030) and `notas-fiscais/2026NE174.pdf`. **The user saves before stage 3:** a **service** empenho PDF (e.g. 339039), and a process tree with two versions of the same empenho (or a reinforcement), if one exists.

## 6. Stages

Each stage fits in a short conversation (`/etapa ateste-nao-confiavel <n>`) and ends with tests, version and commit.

- [x] Stage 1 – `comum/nota-empenho.js` (pure rules): read number, CNPJ, company, value, natureza (material/service), version and date/time from the PDF text; pick the latest of several; compare with the invoice text and the ateste (D6, D7, D8) returning warnings. `npm test` with the saved PDFs. No screen change.
- [x] Stage 2 – Payment flow, finding: look for the empenho PDF(s) in the tree by name (D3, D3b), read them, console lines; not found = yellow notice + optional SEI number field (D4). CNPJ window shows "CNPJ conferido com a nota de empenho." or the difference. Browser test on the saved pages.
- [x] Stage 3 – Payment flow, comparing: `conferirNota` and the IC use the empenho data (company, number, value limit red/yellow, D2, D7); invoice without text = empenho data, else ateste + red warning (D10). Real cases of section 1 as tests.
- [x] Stage 4 – Folha de Encaminhamento: per-field choice when the empenho PDF and the ateste disagree (D9). Browser test.
- [x] Stage 5 – Rules to `docs/regras/` (new `nota-empenho.md` + pointers in `sicaf.md`, `folha-encaminhamento.md`), manual (`docs/manual/`), spec to `feitas/`.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). Critical: none expected (nothing new is written to the SEI); the Folha test (stage 4) checks that the chosen data is what gets written.
