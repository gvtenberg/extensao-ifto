# Image-only invoices and the Portal da NF-e check (nota-imagem)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** coding (stage 1 done; stages 3–4 need saved pages: decisions taken while the user was away are in section 4, D14 onward)
- **Requested on:** 04/12/2026 (ideas `nota-imagem` and `conferir-nota-na-receita`, joined on 06/12/2026; reviewed 06/12/2026) · **Deadline or priority:** next after the code cleanup
- **Planned version:** 0.54.0 (one round, one version, all stages)

## 1. Goal (what for)

An invoice PDF that is only an image (e.g. "Microsoft: Print To PDF", phone scan) can't be read today, so the IC and the checks ask for everything by hand. And a PDF can be edited by the company before it reaches the contract's fiscal. The extension gets the access key (barcode/QR, OCR of the key line as fallback) and reads the invoice on the official site; for **every NF-e** (product invoices, text or image) the Portal da NF-e data are the truth and the SEI invoice is compared with them. Full OCR only as the last resort, with a warning. It works when the IC and the checks come filled for the 5 sample image invoices and a changed NF-e shows the red notice.

## 2. Out of scope

- Checking text NFS-e (service invoices) on the official site: pending stage 7, decided later (user, 06/12/2026).
- Writing anything to the SEI (no official PDF is added to the process).
- Municipal NFS-e systems other than the national one (no key → OCR like a fatura).
- Paid services; sending the invoice image anywhere (OCR and barcode run inside the extension).

## 3. Decisions to confirm

None open (all answered by the user on 06/12/2026, below).

## 4. Decided rules

- D1 (user, 06/12/2026) Order: (1) barcode (DANFE, Code 128) or QR (DANFSe) read from the page image; (2) if that fails, OCR **only of the key line**; the key is accepted only if its check digit is right (barcode and printed key are the same number); (3) with the key, the invoice on the official site; (4) full OCR of the invoice only when the site fails (D7) or there is no key.
- D2 (user) The key alone already gives, at once and with no warning (checked by the check digit): NF-e (44 digits) number, issuer CNPJ, model, series, year and month of issue; NFS-e Nacional (50 digits) city, issuer CNPJ **or CPF**, number, year and month (no model or series). It does not give the day of issue or the value.
- D3 (user) NF-e: Portal da NF-e public query first (https://www.nfe.fazenda.gov.br/portal/consultaRecaptcha.aspx?tipoConsulta=resumo&tipoConteudo=7PhJ+gAVw2g=); only if it fails, meudanfe.com.br (PDF and XML with text). NFS-e Nacional: the national public query (DANFSe PDF with text). The site opens **by itself** in a new tab with the key filled; the person solves the captcha; the extension reads the result and goes back to the tab that asked. Saved pages and console lines of each site before coding it (rule "External sites: evidence first").
- D4 (user, 06/12/2026) **The Portal da NF-e data always win** over the PDF and the OCR (the company may have changed the PDF). The IC is filled with the Portal data and keeps the SEI PDF as its attachment when that PDF matches the Portal. When they differ, the process goes back to the fiscal to fix (red notice, D5). The meudanfe PDF (text) is attached only when the Portal failed and the SEI file is an image. NFS-e Nacional: the DANFSe PDF from the national site is attached instead of an image. Nothing goes into the SEI.
- D5a (user, 06/12/2026, **very important**) **Cancelled NF-e: only the Portal can tell.** The PDF never says it (checked: neither the DANFE from before nor the one meudanfe made after the cancellation shows it). The Portal shows "Situação Atual: CANCELADA" and the event "110111 - Cancelamento pelo Emitente"; then: red notice "Nota fiscal cancelada pelo emitente em dd/mm/aaaa." and the IC does not go on without the person's confirmation. When the Portal failed (meudanfe used, or no answer), a red notice says the cancellation could not be checked ("Não consegui conferir no Portal da NF-e se a nota foi cancelada.") and the IC also needs the person's confirmation. This is why the Portal always comes first.
- D5b (user, 06/12/2026) **Carta de Correção** (Portal event "110110 - Carta de Correção"): yellow notice "Nota com carta de correção em dd/mm/aaaa: <texto da correção>." (one line per carta); the IC goes on (by law a carta can't change value, CNPJ, quantity or date). Event layout to confirm on a saved page (`nota-imagem-tecnico.md`).
- D5 (user, 04/12 and 06/12/2026) SEI invoice different from it in any of the main fields (total value, issuer CNPJ, recipient CNPJ, number, series, date of issue; products when both have them): red notice naming each field and both values, "Devolva o processo ao fiscal para corrigir."; the IC does not go on without the person's confirmation.
- D6 (user) Full OCR data: fields filled, each with the yellow notice "Lido da imagem: pode estar errado. Confira."; a value the OCR is unsure of stays blank ("Não consegui ler da imagem."). The value read is also compared with the ateste and the empenho (existing checks).
- D7 (user) The site "failed" when: it shows an error, the invoice is not found, or there is no answer in 2 minutes. If the person closes the site's tab, the flow stops (top rule: closing stops the flow); no OCR then.
- D8 (user) Faturas and boletos (água, energia, telefone, CIEE) in image have no key: straight to full OCR (if the OCR option is on).
- D9 (user, changed 06/12/2026) Go to the official site: **every NF-e** (text or image) and image NFS-e. Text NFS-e: stage 7, pending.
- D10 (user) One reading per invoice: the first feature that needs it does the work; the result (data only, never the PDF: Chrome allows 10 MB in session storage) is kept in `storage.session` by SEI document number and reused by every feature that reads the invoice (IC, ateste check, empenho check, CNPJ). No second window or captcha for the same invoice.
- D11 (user, 06/12/2026) Three new options in Settings, each "Automática" (on in CGOC, off in other units), "Sempre ligada" or "Desligada": "Conferir a nota no site oficial" (default **"Sempre ligada"**: on for everybody, can be turned off), "Ler nota em imagem (OCR)" (key-line OCR and full OCR; default "Automática"), "Conferir a nota com o ateste" (the existing ateste × invoice check, which today has no option; default "Automática"). Barcode/QR reading has no option (local, quick, harmless).
- D12 (user) Firefox and Chrome. Free libraries bundled unchanged in `bibliotecas/`, each with its version and source noted like `bibliotecas/pdfjs` (Mozilla's review checks this): ZXing for barcode/QR (plain JavaScript, ~0.5 MB) and Tesseract.js with the Portuguese "fast" data (~2 MB; the "best" one is ~15 MB): about 5–6 MB more. Chrome needs the `offscreen` permission (no warning to users); the new sites are optional permissions, asked with a button in the window ("Permitir o site"; the browser asks only after a click).
- D13 (user) DANFE products by OCR only in the last OCR stage, tried on the samples; dropped if the reading is poor (the Portal already gives the products of every NF-e).

## 5. What changes

- Sites: `sei.ifto.edu.br` (reading); Portal da NF-e public query, meudanfe.com.br, NFS-e Nacional public query (new optional permissions; exact addresses from the saved pages).
- Data: read only. The IC on Contratos.gov.br is filled with the official data (D4).
- Technical detail (likely files, what to reuse, where each part runs, evidence of the sites, pages still to save): `nota-imagem-tecnico.md`.
- Screens: three options in Settings (D11); notices in the existing IC and check windows; the official site tab (with `comum/aviso-do-site.js`); data check window with the differences (movable, –, ×, `criarQuadro`, `evitarSobreposicao`).

## 6. Stages

- [x] Stage 1 (v0.54.0; the QR of the DANFSe holds the national query link `https://www.nfse.gov.br/ConsultaPublica?tpc=1&chave=<50 digits>`, so stage 4 can open it directly) – Key from the barcode/QR: bundle ZXing; render page 1 with pdf.js; read barcode (DANFE) or QR (DANFSe; check whether the QR holds the national query link with the key, which would open the query directly); `comum/chave-nota.js` (check digit, fields, D2). Firefox (background) and Chrome (inside the page): test both first. Tests: Node tests of the key rules; browser test with the 5 samples (`NFPALMAS12_10`, `NFS_402…`, `NF_3592_nov_26`, `nfifto29_09`, `Nota_Fiscal_Qualividros-img`) gives the right key (or records which one has no readable barcode).
- [ ] Stage 2 – Use the key everywhere: session cache per SEI document (D10); the 3 options (D11); IC, ateste/empenho checks and CNPJ use number, CNPJ, month and year from the key; console lines. Test: IC of an image invoice comes with number and month filled; day of issue and value still typed by hand until stage 3/4/5.
- [ ] Stage 3 – NF-e on the Portal (every NF-e, D9): `comum/portal-nfe.js` reads the saved result page (Node tests: every field of 009852; the cancelled NF-e 3510 gives "cancelada" with the event date, D5a; a carta de correção gives the yellow notice, D5b); tab opened with the key, captcha by the person, read, compare with the SEI invoice (D4, D5), 2-minute limit (D7); IC filled with the Portal data, SEI PDF kept as attachment. Still to save before coding: the console lines of a real run.
- [ ] Stage 4 – Fallbacks: meudanfe.com.br when the Portal fails (XML for the data, PDF attached when the SEI file is an image); NFS-e Nacional for image NFS-e (DANFSe attached, D4). Evidence and pages still to save: `nota-imagem-tecnico.md`.
- [ ] Stage 5 – OCR (Tesseract, Firefox background + Chrome offscreen, WASM setting): first the key line when the barcode failed (D1 step 2), then full OCR as the last resort (site failed, no key, faturas D8): date, month, value, number; unsure = blank; yellow notice (D6).
- [ ] Stage 6 – DANFE products by OCR (D13): try on the samples; code only if the reading is good, otherwise record why and close.
- [ ] Stage 7 – **Pending, decide later (user, 06/12/2026):** check text NFS-e (service invoices) on the national site too, like stage 3 does for every NF-e. Ask the user before planning it.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). Stage 3 and 4 tests are on the real sites, with a captcha. Stage 3 needs one test with a changed NF-e (SEI PDF different from the Portal: red notice) one with a matching NF-e, and one with a cancelled NF-e (red notice, D5a; **critical**).
