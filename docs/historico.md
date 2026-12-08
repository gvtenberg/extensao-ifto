# Version history (summary)

One or two lines per version, with the date (dd/mm/yyyy), newest first. Full detail of v0.40 onward: one file per version in `historico/` (`v0.51.md`, `v0.44.md`, `v0.43.md`, `v0.41.md`, `v0.40.md`, `v0.42.md`, `v0.45-a-v0.49.md`, `v0.50.md`, `v0.52.md`, `v0.53.md`, `v0.54.md`). Older: `historico/v0.30-a-v0.39.md`, `historico/v0.20-a-v0.29.md`, `historico/ate-v0.20.0.md` (`grep -rn "v0.12.1" docs/historico*`).

**When adding a version:** the full text goes to `historico/v0.NN.md` of its middle number (new file when it starts) and only one or two short lines here.

- v0.54.6 (08/12/2026), stage 2 (bugs 2 and 3, only console lines): the IC registration page says why it does not fill (no data of the note, other contracts with data, opening note) and each step of the empenho contract path logs its result (T575, T576); `npm run conferir-commits` and the commit prefix rule (`versao-e-git.md`). Stage 1: contract list of an empenho with no contract clearly from UG 158336 (unit not read or other units): the window always has "Abrir Minutas de empenho", "Trocar UASG" and "Procurar novamente"; the unit column is tried twice (spec `bugs-compras-ic-descentralizar`, stage 1). T574.
- v0.54.5 (07/12/2026): OCR also in Chrome (hidden page), OCR when the key exists but the site failed, and the site's PDF (DANFSe / meudanfe) attached to the IC when the SEI PDF is only an image (spec `nota-imagem`, stages 4 and 5); see `historico/v0.54.md`.
- v0.54.4 (07/12/2026): meudanfe as plan B when the Portal da NF-e fails (XML of the note) and every NFS-e Nacional checked on its site (spec `nota-imagem`, stages 4 and 7); see `historico/v0.54.md`.
- v0.54.3 (07/12/2026): image-only notes without a key: date, value and number read by OCR with the yellow "Lido da imagem" notice (spec `nota-imagem`, stage 5); see `historico/v0.54.md`.
- v0.54.2 (07/12/2026): image-only notes: key read by OCR when the barcode/QR fails, Firefox only (spec `nota-imagem`, stage 5, part); see `historico/v0.54.md`.
- v0.54.1 (07/12/2026): image-only NFS-e checked on the national query site (spec `nota-imagem`, stage 4: NFS-e part; meudanfe XML reader); see `historico/v0.54.md`.
- v0.54.0 (06/12/2026): image-only invoices (spec `nota-imagem`): access key read from the barcode/QR (stages 1–3: key from barcode/QR, key used in the IC and checks, NF-e checked on the Portal da NF-e; see `historico/v0.54.md`).
- v0.53.1 (06/12/2026): IC notice changes to "contrato salvo" when the contract is saved with the window open (T365); browser tests fixed (T391, T227, T71/T404, T461, T515) and no `todo` left: 355 pass, 1 skipped (spec `testes-todo-corrigir`).
- v0.53.0 (06/12/2026): CNPJ window: empty Sicaf/Consulta/Anexo are not "já tem", box "Criar documento novo" per document, IC lines with the document name; "Sem PDF" notice last in the bar; tree keeps its sideways position; one IC cadastro at a time (spec `documentos-vazios-ic`). T551–T555.
- v0.52.0 (06/12/2026): Mozilla validation warnings fixed (minimum Firefox 140, no `innerHTML` in the margin box and the "Título vertical" undo, fixed `import()` address for pdf.js); `npm run conferir` fails on a warning not accepted (spec `avisos-mozilla`). T541–T543.
- v0.51.1 (06/12/2026): IC reads the total and the 2 products of a DANFE whose values come before "CÁLCULO DO IMPOSTO" (spec `ic-total-danfe-sem-ponto`, T432).
- v0.51.0 (06/12/2026): `comum/sicaf.js` split into 5 files (`sicaf-cnpj`, `-ateste`, `-arvore`, `-inclusao`, `-selecao`), only moving code (spec `dividir-sicaf-comum`).
- v0.50.0–v0.50.1 (05/12/2026): `comum/instrumento-cobranca.js` split into `ic-contratos.js`, `ic-nota.js`, `ic-preencher.js` (only moving code; spec `dividir-instrumento-cobranca`).
- v0.49.0 (05/12/2026): console messages in every feature (`comum/registro.js`, last 200 lines kept, check in `npm run conferir`); wrong item values in the ateste and invoice are warned (spec `ateste-valores`); empenho PDF as the truth for CNPJ, company, number and value (spec `ateste-nao-confiavel`, new `comum/nota-empenho.js`); `testar-navegador` picks its parallel count; Tipo Lista "Fornecimento de bens" suggested for material notes (D36). T523–T540.

v0.48.0 and older rounds (v0.40 to v0.48): `historico/resumo-v0.40-a-v0.48.md`.
