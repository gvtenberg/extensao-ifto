# Supplier qualification check for bids (Consultar habilitação)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests · 8. Saved pages

- **Status:** ready to code (stages 1a, 1b, 2 and 3); the others wait for the files in section 8
- **Reviewed:** 10/12/2026 by a new subagent; all findings answered here
- **Requested on:** 10/12/2026 · **Deadline or priority:** after the open rounds
- **Planned version:** 0.55.0 (stage 1; check master before the first commit)

## 1. Goal (what for)

The bid team (CCL) checks a supplier's qualification with one button: SICAF reports, TCU, CGU (CEIS/CNEP) and CNJ by CNPJ and by the main partner's CPF, and the Receita registration proof (it shows if the company is ME/EPP, for items reserved to ME/EPP). The files land in one folder per company. It worked when the folder has every chosen document and the person did not have to open each site.

## 2. Out of scope

- Several companies at once: one company per check.
- Reading the documents to say "habilitada" or not: the person decides.
- Future improvement: all checks in one single PDF.
- Future improvement (10/12/2026): a text report in the extension, read from the saved PDFs, listing each pending issue and which ones stop the company from bidding (optional PDF). The rules for each check are added over time, from real cases.

## 3. Decisions to confirm

None open. The CNJ part (stage 9) waits for the site to work again. Stage 5 starts by testing the direct request (D17).

## 4. Decided rules

In `consulta-habilitacao-licitacao-regras.md` (D1–D20).

## 5. What changes

- Sites: SEI (bar button, window); SICAF (`sites/sicaf/consulta.js`: 3 more reports and Nível I); TCU (existing request); CGU, Portal da Transparência, Receita, CNJ (already covered by `*://*/*` in `optional_host_permissions`, `manifest.json:11`: the manifest likely needs no change, but the origins are requested in `configuracoes/index.js`, like `pedidoSicaf`, line 116); Compras bid page (new content script).
- Data: nothing in the system spreadsheet. Files in Downloads; optionally external documents in a SEI process, only after the person sees the list and clicks "Incluir no processo" (D5).
- Screens: new card in Settings > "Licitação (CCL)" (option, base folder, downloads permission, CPF notice); SICAF section loses "Sempre ligada"; card "Cópia na pasta Downloads" gets a new text (D5a); the check window with the result of each check and the list to include; "Substituir / Manter os dois" window.
- Likely code files: new `comum/habilitacao.js` (pure rules: folder and file names, list of checks, CPFs from the Nível I page, CGU result), `sites/sei/habilitacao.js` (window), `fundo/busca-habilitacao.js` (queue), `sites/cgu/certidao.js`, `sites/receita/comprovante.js`, `sites/compras/habilitacao.js`, new library in `bibliotecas/` (PDF writer); changes in `sites/sicaf/consulta.js`, `fundo/busca-sicaf.js`, `fundo/copia-downloads.js`, `comum/configuracoes.js`, `comum/sicaf-cnpj.js` and `sites/sei/sicaf.js` (D2), `comum/sei.js` (`UNIDADE_DA_FUNCAO`), `configuracoes/index.html`, `configuracoes/index.js` (permissions), maybe `manifest.json`.
- Reuse (`docs/arquitetura/ajudas.md`): `sei.funcaoLigada` with `UNIDADE_CCL`; `barra.botao`; `janela.abrir` (SEI) and `quadro.criarQuadro` + `tornarMovel`/`botaoRecolher` (Compras); `configuracoes.lerConfiguracoes`/`gravarConfiguracoes`; `recadoFundo.pedir`; `registro.criar`; `ajudas.soDigitos`, `semAcento`, `textoDoHtml`; CNPJ rules of `comum/sicaf-cnpj.js` (`cnpjValido`, `formatarCnpj`); CNPJ selection of `sites/sei/sicaf-cnpj.js`; SICAF queue of `fundo/busca-sicaf.js` and the report capture of `sites/sicaf/consulta.js`; `buscarTcu` and its CNJ warning; `busca-simples.js`; `salvarEmDownloads` (extended with folder and conflict choice); `seiPedidos.incluirExternos` and `incluirNaJanela`; `injetar`/`entregar`; `aviso-do-site.js` on the sites during the check. The PDF builder (stage 3) is a new shared helper: line in `ajudas.md` and check in `testes/padroes.test.js`.

## 6. Stages

Every stage: browser test first in `testes/navegador/` with the card's saved file, then the T cards; `npm test` and `npm run conferir`.

- [ ] Stage 1a – Settings: new option (D1), base folder, downloads permission and CPF notice (D5a, D9a); D2 removal and migration, with tests for the CGOC case that keeps working. Unit tests for `comum/configuracoes.js` and `comum/sicaf-cnpj.js`.
- [ ] Stage 1b – The window in the SEI (D3–D5). "Consultar" runs what already exists (SICAF Situação, TCU CNPJ, Simples) and saves at the end in the company folder (D6–D8), with D18 and D19. Unit tests for `comum/habilitacao.js`; browser test with a saved SEI page.
- [ ] Stage 2 – SICAF: the 3 other reports and Nível I (page and PDF), CPFs of every legal representative (D9). Files in the company folder (D6). Tested with one representative; 2 or more wait for section 8, item 2.
- [ ] Stage 3 – PDF builder with pdf-lib (D13): a PDF from a table of data with address, date and time on top, accents checked. Tested on the saved Portal and Receita pages.
- [ ] Stage 4 – CGU by CNPJ and by each CPF (D12), report PDF captured. Needs section 8, item 1.
- [ ] Stage 5 – Portal da Transparência sanctions (D13, D17), only when the CGU shows a sanction link. First the direct-request test.
- [ ] Stage 6 – Receita proof (D16).
- [ ] Stage 7 – "Incluir no processo" (D5): list, confirm, `incluirExternos`.
- [ ] Stage 8 – Compras page (D14), without "Incluir no processo".
- [ ] Stage 9 – CNJ by each CPF, and by CNPJ when the TCU says the CNJ is unavailable (pending: the site was down on 10/12/2026). Its form (`consultar_requerido.php`) is a plain POST without captcha; plan it when the site works and the result is saved.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese), after the browser test of the same stage.

## 8. Saved pages

Folder `ferramentas-de-teste/habilitacao/` (saved 10/12/2026): SICAF Situação and the 3 reports (with occurrences), Nível I before and after the search and its PDF (1 partner), TCU page and PDF with the CNJ error, CNJ page before the search, CGU search and result pages, Portal sanctions page and its cut PDF, Receita search page, result and `comprovante.html`/`.pdf` (ME), 3 Compras bid pages, CGU PDFs by CNPJ (with a record) and by CPF (clean certificate).

Still missing:
1. CGU: the result page (`.html`) of a CNPJ or CPF with "Nada consta" in every line, to see the button that gives the clean certificate.
2. SICAF Nível I result page (`.html`) of a company with 2 or more legal representatives.
3. Receita proof of a "DEMAIS" company.
4. CNJ: result page and PDF, by CNPJ and by CPF, when the site works.
