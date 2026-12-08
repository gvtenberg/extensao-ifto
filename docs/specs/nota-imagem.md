# Image-only invoices and the Portal da NF-e check (nota-imagem)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules (moved) · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** stages 1–3 coded (v0.54.0, branch `rodada/v0.54.0`); stages 4–7 pending (user stopped here on 06/12/2026)
- **Requested on:** 04/12/2026 (ideas `nota-imagem` and `conferir-nota-na-receita`, joined on 06/12/2026; reviewed 06/12/2026) · **Deadline or priority:** next after the code cleanup
- **Planned version:** 0.54.0 (one round, one version, all stages)

## 1. Goal (what for)

An invoice PDF that is only an image (e.g. "Microsoft: Print To PDF", phone scan) can't be read today, so the IC and the checks ask for everything by hand. And a PDF can be edited by the company before it reaches the contract's fiscal. The extension gets the access key (barcode/QR, OCR of the key line as fallback) and reads the invoice on the official site; for **every NF-e** (product invoices, text or image) the Portal da NF-e data are the truth and the SEI invoice is compared with them. Full OCR only as the last resort, with a warning. It works when the IC and the checks come filled for the 5 sample image invoices and a changed NF-e shows the red notice.

## 2. Out of scope

- (Decided 07/12/2026: text NFS-e is checked on the official site too, stage 7.)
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
- [ ] Stage 4 (v0.54.1: NFS-e Nacional for image NFS-e done and tested on the saved note 9583 (T565, T566); `comum/xml-nfe.js` reads the meudanfe XML; meudanfe plan B done in v0.54.4 (T569); **not done**: PDF of meudanfe / DANFSe attached to the IC (D4)) – Fallbacks: meudanfe.com.br when the Portal fails (XML for the data, PDF attached when the SEI file is an image); NFS-e Nacional for image NFS-e (DANFSe attached, D4). Evidence and pages still to save: `nota-imagem-tecnico.md`.
- [ ] Stage 5 (v0.54.2–v0.54.3: key-line OCR and full OCR without a key done in Firefox, T567, T568; **not done**: OCR when the key exists but the site failed, and the Chrome offscreen page) – OCR (Tesseract, Firefox background + Chrome offscreen, WASM setting): first the key line when the barcode failed (D1 step 2), then full OCR as the last resort (site failed, no key, faturas D8): date, month, value, number; unsure = blank; yellow notice (D6).
- [ ] Stage 6 – DANFE products by OCR (D13): try on the samples; code only if the reading is good, otherwise record why and close.
- [x] Stage 7 (v0.54.4; user said yes on 07/12/2026) – every NFS-e Nacional with a 50-digit key, text or image, is checked on the national site like an NF-e. Municipal NFS-e without that key are not.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). Stage 3 and 4 tests are on the real sites, with a captcha. Stage 3 needs one test with a changed NF-e (SEI PDF different from the Portal: red notice) one with a matching NF-e, and one with a cancelled NF-e (red notice, D5a; **critical**).

## Stage 4 blockers (07/12/2026)

- **NFS-e Nacional:** pages found later the same day (`notas-fiscais/NFS-e _ Consulta Pública de NFS-e*.html`, note 9583): form `POST /consultapublica`, field `#ChaveAcesso`, hCaptcha, result with the data and a link `/ConsultaPublica/Download/DANFSe?chave=<token>`. Done. Still unknown: how a cancelled NFS-e looks, and the site's error messages (the 2-minute limit covers it). Not done: attach the DANFSe PDF to the IC (D4).
- **meudanfe flow:** the saved site code (`Meu Danfe - tela-resultado-busca_files/danfe_rof7.js`) shows the XML comes from `https://ws.meudanfe.com.br/v2/fd/get/xml/<searchId>`, where `searchId` is the `id` answered by `/v2/fd/add/<key>` (Turnstile token), not the key. How to get that id from the extension needs the console lines of a real run before coding (rule "External sites: evidence first").
- Stages 5 and 6 (Tesseract, user said yes to download from npm on 07/12/2026): key-line OCR and full OCR without a key done (v0.54.2–v0.54.3, Firefox); Chrome and "site failed" OCR not done.
- meudanfe (07/12/2026, user's Firefox console, before and after a search): no request to `ws.meudanfe.com.br` shows in the console, and "Baixar XML/PDF" print nothing, so the `searchId` is still unknown. Next try: the Network tab with "All" (not only XHR) or `about:debugging`.
- **meudanfe `searchId` found (07/12/2026, user's Network tab):** `PUT https://ws.meudanfe.com.br/v2/fd/add/<key>` (after an OPTIONS) answers JSON with `id` (a UUID, e.g. `605803f6-…`); then `GET /v2/fd/get/da/<id>` (PDF) and `GET /v2/fd/get/xml/<id>` (XML, JSON `{ name, data }`). The `PUT` body is the Turnstile token encrypted by the site, so the extension can't call it alone: the person still solves the captcha in the meudanfe tab. Done in v0.54.4: the background reads the page variable `searchId` (world MAIN) and fetches the XML; not yet run on the real site (T569).
