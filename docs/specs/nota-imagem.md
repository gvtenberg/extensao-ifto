# Image-only invoices and the Portal da NF-e check (nota-imagem)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules (moved) · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** stages 1–3 coded (v0.54.0, branch `rodada/v0.54.0`); stages 4–7 pending (user stopped here on 06/12/2026)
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

D1–D16: `nota-imagem-decisoes.md` (read it before coding any stage).

## 5. What changes

- Sites: `sei.ifto.edu.br` (reading); Portal da NF-e public query, meudanfe.com.br, NFS-e Nacional public query (new optional permissions; exact addresses from the saved pages).
- Data: read only. The IC on Contratos.gov.br is filled with the official data (D4).
- Technical detail (likely files, what to reuse, where each part runs, evidence of the sites, pages still to save): `nota-imagem-tecnico.md`.
- Screens: three options in Settings (D11); notices in the existing IC and check windows; the official site tab (with `comum/aviso-do-site.js`); data check window with the differences (movable, –, ×, `criarQuadro`, `evitarSobreposicao`).

## 6. Stages

- [x] Stage 1 (v0.54.0; the QR of the DANFSe holds the national query link `https://www.nfse.gov.br/ConsultaPublica?tpc=1&chave=<50 digits>`, so stage 4 can open it directly) – Key from the barcode/QR: bundle ZXing; render page 1 with pdf.js; read barcode (DANFE) or QR (DANFSe; check whether the QR holds the national query link with the key, which would open the query directly); `comum/chave-nota.js` (check digit, fields, D2). Firefox (background) and Chrome (inside the page): test both first. Tests: Node tests of the key rules; browser test with the 5 samples (`NFPALMAS12_10`, `NFS_402…`, `NF_3592_nov_26`, `nfifto29_09`, `Nota_Fiscal_Qualividros-img`) gives the right key (or records which one has no readable barcode).
- [x] Stage 2 (v0.54.0) – Use the key everywhere: session cache per SEI document (D10); the 3 options (D11); IC, ateste/empenho checks and CNPJ use number, CNPJ, month and year from the key; console lines. Test: IC of an image invoice comes with number and month filled; day of issue and value still typed by hand until stage 3/4/5.
- [x] Stage 3 (v0.54.0; real Portal run with captcha not tested yet: T559–T564) – NF-e on the Portal (every NF-e, D9): `comum/portal-nfe.js` reads the saved result page (Node tests: every field of 009852; the cancelled NF-e 3510 gives "cancelada" with the event date, D5a; a carta de correção gives the yellow notice, D5b); tab opened with the key, captcha by the person, read, compare with the SEI invoice (D4, D5), 2-minute limit (D7); IC filled with the Portal data, SEI PDF kept as attachment. Still to save before coding: the console lines of a real run.
- [ ] Stage 4 (started in v0.54.1: `comum/xml-nfe.js` reads the meudanfe XML, tested on the saved XML; the meudanfe tab flow and the NFS-e Nacional part are NOT done: see "Stage 4 blockers" below) – Fallbacks: meudanfe.com.br when the Portal fails (XML for the data, PDF attached when the SEI file is an image); NFS-e Nacional for image NFS-e (DANFSe attached, D4). Evidence and pages still to save: `nota-imagem-tecnico.md`.
- [ ] Stage 5 – OCR (Tesseract, Firefox background + Chrome offscreen, WASM setting): first the key line when the barcode failed (D1 step 2), then full OCR as the last resort (site failed, no key, faturas D8): date, month, value, number; unsure = blank; yellow notice (D6).
- [ ] Stage 6 – DANFE products by OCR (D13): try on the samples; code only if the reading is good, otherwise record why and close.
- [ ] Stage 7 – **Pending, decide later (user, 06/12/2026):** check text NFS-e (service invoices) on the national site too, like stage 3 does for every NF-e. Ask the user before planning it.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). Stage 3 and 4 tests are on the real sites, with a captcha. Stage 3 needs one test with a changed NF-e (SEI PDF different from the Portal: red notice) one with a matching NF-e, and one with a cancelled NF-e (red notice, D5a; **critical**).

## Stage 4 blockers (updated 07/12/2026, night)

- **NFS-e Nacional:** saved now (07/12/2026) in `ferramentas-de-teste/notas-fiscais/`: `NFS-e _ Consulta Pública de NFS-e*.html` (before and after the search, with `-somente-html` copies) and `NFS-e-9583*.pdf` (DANFSe, portal version, print version). Next: read them with `ler-arquivo.js` to find the form fields, the captcha and the DANFSe link.
- **meudanfe flow (network tab, user, 07/12/2026):** after the search by key the site sends `PUT` (and a `OPTIONS` before it) to `https://ws.meudanfe.com.br/v2/fd/add/<key>`; "Baixar PDF" is `GET https://ws.meudanfe.com.br/v2/fd/get/da/<id>` and "Baixar XML" is `GET https://ws.meudanfe.com.br/v2/fd/get/xml/<id>`, where `<id>` is a UUID (example `605803f6-…`), **not** the key. The `<id>` comes from the answer of the `PUT /v2/fd/add/<key>` (needs the Turnstile token the page sends; the console showed one `challenges.cloudflare.com` call answered 401, only noise). Console lines of a real run have nothing useful. **Answer of the `PUT` (user, 07/12/2026):** `{"id":"<uuid>","value":"<key>","type":"NFE","status":"OK","statusMessage":"Ok"}`, so the id field is `id`. Still open: whether the PUT can be repeated from the extension without opening the site (probably not: the Turnstile token is made by the page).
- Stages 5 and 6 (Tesseract, user said yes to download from npm on 07/12/2026) not started.
