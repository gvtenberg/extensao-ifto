# Image-only invoices: technical detail (nota-imagem)

**Sections**: Files and reuse · Where each part runs · Portal da NF-e result page · Cancelled NF-e · meudanfe · Pages still to save

Detail of `nota-imagem.md` (the spec: goal, decisions, stages).

## Files and reuse

- Likely files: `bibliotecas/zxing/`, `bibliotecas/tesseract/`; `comum/chave-nota.js` (new: check digit, fields of the key; move `chaveDaNota` and `numeroDaChaveNfse` from `comum/ic-nota.js` here); `comum/portal-nfe.js` (new: read the Portal result page, compare with the SEI invoice; pure, Node tests on the saved page); `sites/sei/nota-imagem.js` (new: asks for the key, session cache); `fundo/nota-imagem.js` (new: page image, barcode, OCR in Firefox) and a Chrome offscreen page for the OCR; `fundo/busca-nota.js` (new: official site tabs, same way as `fundo/busca-simples.js`); `sites/sei/sicaf-notas.js` and `comum/nota-empenho.js` (use the reading); `comum/configuracoes.js`.
- Reuse (`docs/arquitetura/ajudas.md`): `pdfTexto.lerPdf` (pdf.js already bundled, also renders the page image), `sei.funcaoLigada` (Automática/Sempre ligada/Desligada), `configuracoes.lerConfiguracoes`, `recadoFundo.pedir`, `injetar`/`entregar`/`trazerAbaParaFrente` (`fundo/base.js`), `comum/aviso-do-site.js`, `quadro.criarQuadro`, `janela.abrir` with `aoCancelar`, `registro.criar('nota em imagem')`, `seiPedidos.baixarPdf`, `valorDeCentavos`. New shared helpers get their line in `ajudas.md` and an "only here" check in `testes/padroes.test.js`.

## Where each part runs

The SEI page blocks workers and, in Firefox, pdf.js. Page image (pdf.js render) and barcode/QR (ZXing) go the same way as `pdfTexto.lerPdf` today (Firefox: background page, the SEI page sends the PDF as base64; Chrome: inside the page). OCR (Tesseract: worker + WASM) runs only in the Firefox background page and in a Chrome offscreen page (service worker → offscreen; Chrome 109+). Manifest: `content_security_policy.extension_pages` with `'wasm-unsafe-eval'`; Tesseract with local `workerPath`, `corePath`, `langPath` and `workerBlobURL: false`; test both browsers.

## Portal da NF-e result page

Portal da NF-e result page (evidence, 06/12/2026, NF-e 009852, key 43260919444651000107550010000098521356314140, saved as `ferramentas-de-teste/paginas-sei/Portal da Nota Fiscal Eletrônica-pagina-notas-somente-html.html`; the copy in `notas-fiscais/` is the page before the search): the 8 tabs (NFe, Emitente, Destinatário, Produtos e Serviços, Totais, Transporte, Cobrança, Informações Adicionais) are all in the same HTML inside `div.indentacaoConteudo`, so one reading gets every field, no clicks. Checked against `notas-fiscais/009852.pdf`: every field matches (key, number, series, date, both CNPJs, total R$ 24.868,02, the 11 products with quantity and value, invoice, instalment, carrier, additional information). Notes: values have 3 decimals ("24.868,020"); "Situação Atual: AUTORIZADA" and the events list (a cancellation shows there); "Informações Complementares" may name the empenho ("Empenho: 2026NE103"), useful to the empenho check.

## Cancelled NF-e

Evidence (06/12/2026, NF-e 3510, key 17260945778439000188550010000035101243789800): `ferramentas-de-teste/paginas-sei/Portal da Nota Fiscal Eletronica-nota-cancelada-somente-html.html`; PDFs `notas-fiscais/nota-fiscal-cancelada-posteriormente.pdf` (before) and `nota-fiscal-depois-de-cancelada.pdf` (meudanfe, after).

- Tab NFe: "Situação Atual: CANCELADA (Ambiente de autorização: produção)" (normal note: "AUTORIZADA").
- "Eventos da NF-e": "Cancelamento pelo emitente (Órgão Autor: TO)", "Tipo de Evento 110111 - Cancelamento pelo Emitente", "Data Evento 25/09/2026 às 09:15:20-03:00". Read the status from "Situação Atual"; the event gives the date for the notice.
- The page opens with the site's own alert "Nota fiscal eletrônica cancelada pelo emitente." (the person closes it; the extension reads the page, not the alert). Another alert of the site, "Sistema temporariamente indisponível. Tente novamente mais tarde.", means the site failed (D7).
- Neither PDF has the word "cancel" (checked with `ler-arquivo.js`): a PDF can't show a cancellation.

## meudanfe

Evidence (06/12/2026, `ferramentas-de-teste/notas-fiscais/`): meudanfe page before the search (`Meu Danfe - Gerar Danfe….html`, `Meu Danfe-somente-html.html`): key field `searchTxt`, "BUSCAR", then "Baixar PDF" and "Baixar XML", captcha box `captchaDiv` only sometimes, asks to allow pop-ups.

## Pages still to save

- Stage 3: the console lines of a real run, and the Portal page of an NF-e with a Carta de Correção (event 110110: where the date and the correction text are; D5b).
- Stage 4: meudanfe page after "BUSCAR", one downloaded XML, and the NFS-e Nacional query pages (before and after the captcha, with the DANFSe).
