# Expired SICAF certificates: technical part

**Sections**: Law · Pages and files · Reading the PDF · Window after the inclusion · Nível I on request · Documents of the process · SEI e-mail window · Reuse · Not checked

Continuation of `certidoes-sicaf.md` (goal, decisions, rules and stages are there). Reviewed against the code of v0.58.0 on 23/12/2026.

## Law

Read on 23/12/2026: IN 3 and IN 77 on gov.br/compras, Lei 14.133 on planalto.gov.br.

- IN SEGES/MP 3/2018, art. 31: SICAF checked at each payment. I: irregular company is warned in writing, 5 working days to regularize or present a defence. II: extendable once for the same period. III and IV: not solved, tell the tax bodies and start the termination. V: goods or services delivered, payments go on until the termination is decided.
- IN SEGES/ME 77/2022, art. 8º: § 1º losing the conditions does not by itself allow withholding payment; § 2º the company must be notified; § 3º staying irregular may end in termination.
- Lei 14.133/2021, art. 92, XVI: the contract obliges the company to keep the qualification conditions during the whole execution.
- IN 3/2018 was written under Lei 8.666; for Lei 14.133 contracts IN 77 says the same on notifying and paying, but sets no deadline. Not checked: whether a later norm changed art. 31 (the page shows no such note).

## Pages and files

- **Pages:** SEI process, SEI e-mail window (`procedimento_enviar_email`), SICAF Nível I, settings. No new permission.
- **Writes:** only fields of the open e-mail form. Nothing is sent.
- New `comum/sicaf-certidoes.js`, pure rules: `lerCertidoes(texto)` (certificates, dates and "Emitido em"), `certidoesVencidas(certidoes, hoje)`, `montarEmail(modelo, dados)`, `juntarEnderecos(origens)`. Do not name it `vencidas`: `comum/salvamento-automatico.js` has one and `npm test` fails.
- New `sites/sei/avisar-empresa.js`: the window and the reading of the documents.
- `sites/sei/sicaf-busca.js`, `sicaf-inclusao.js`, `sei-pedidos.js`, `enviar-email.js`, `esconder-email.js`; `comum/sei.js`; `sites/sicaf/nivel1.js`, `consulta.js`; `fundo/busca-sicaf.js`, `busca-habilitacao.js`, `fundo.js` (new messages).
- `comum/configuracoes.js`, `configuracoes/index.html`, `configuracoes/index.js`.
- `manifest.json`: `comum/sicaf-certidoes.js` and `comum/enviar-email.js` in the main SEI list (the second is only in the tree and e-mail lists today). `configuracoes/index.html` loads `sicaf-certidoes.js` too, to check the model.

## Reading the PDF

- The extension reads with pdf.js, whose order is not the one of `pdftotext`. In the 3 saved PDFs:
  - `Receita Federal e PGFN   17/04/2027   Automática` and `FGTS   14/12/2026   Automática`: **no "Validade:" on the line**; two loose "Validade:" come after Trabalhista.
  - Trabalhista, Receita Estadual/Distrital and Receita Municipal: `name   Validade:   date`.
  - Level VI: the line after its title is `30/06/2027 Validade:`.
- Rule: never depend on "Validade:". Take the first dd/mm/yyyy on the line that starts with the certificate name. Level VI: the first date between "VI - Qualificação Econômico-Financeira" and "Declaração".
- Test text from `testes/ler-pdf-como-no-navegador.js`, without the footer (CPF and name).
- `aoChegarDoSicaf` returns early for the head office (`pedido.matrizDe`) and copies chosen fields to the branch: copy the certificates, the CNPJ and the name of the PDF too.

## Window after the inclusion

- `incluirNaJanela` (`sites/sei/sei-pedidos.js`) closes the window when all went in, goes straight to the Folha with `abrirFolha`, and receives only the items. It must receive the companies with an expired certificate and, with one, keep the window open.
- Id of the new Sicaf: from `salvos` (may be null), else the new document in the reloaded tree. SEI number and name from that tree. No id: no button.
- "Conferir incluídos" may open at the same time: it must not cover this window (`evitarSobreposicao`).

## Nível I on request

`irParaNivel1`, `injetarNivel1` and `nivel1Resultado` only serve the qualification check today. Needed:

- A task with its own mark (e.g. `tarefa.emailEmpresa`), started as phase `sicaf` so that the login steps work, then sent to the Nível I after the entry wait. In phase `nivel1` every other page is ignored.
- The 2-minute limit also for this task, with an id, so that an old timer never ends a newer task.
- `nivel1Resultado` and `terminar` with a branch for it. Today the first fails without `tarefa.habilitacao` and the second sends `sicafPronto`, which would open the inclusion window again. New message to the SEI tab, whose listener confirms.
- `nivel1.js` with a mode: reads `[id$=":emailEmpresa"]`, no CPF, no PDF, own title, × sends `sicafCancelar`.
- `iniciarBusca` answers `ocupado` while this task runs.
- Tab closed, cancel and time limit tell the "Avisar a empresa" window, which goes on with the other addresses.

## Documents of the process

- Tree: `menuDocumento.arvoreCompletaOuMesma`. It may leave older folders closed: what was not opened is not searched, and the console says so.
- Sent e-mail = icon `documento_email` (a name "E-mail …" may be an external file). Its tooltip has date, "Para" and subject, but `lerArvore` (`comum/sei.js`) does not pass it on: add it to the document. The page itself is read to see if it names the company (D11).
- Names, without case or accents: "Solicitação de nota de empenho", "Pedido de Aquisição", "Ata de Registro de Preços", "Ata_externa".
- Made in the SEI: `seiPedidos.pedirAoSei(doc.link)` and `ajudas.textoDoHtml(html, { linhas: true })`, as in `lerAtesteDoSei`. External PDF: `seiPedidos.leituraDoDocumento`.
- Solicitação de nota de empenho: one line "Empresa: … - CNPJ: … - … - E-mail: …". Ata: "CNPJ:" and "E-mail:" on lines of their own. `ajudas.extrairEmails` and `acharCnpjs` read both.
- Company named = CNPJ with the same root, or `nomeNoTexto`. Ignore the CNPJs of `sicaf.ehDoIfto`.
- Sent e-mail that does not name it (D13), in this order, stopping at the first answer:
  1. CNPJ in the attachment name, with "_" and "-" turned into spaces first: the 14 digits that pass `cnpjValido` and are not `ehDoIfto` (the date and time at the end also have 14 digits). In both saved e-mails the name is "Empenho_<SEI number>_NE_<UG>_<empenho>_v002_<CNPJ>_<date and time>.pdf": it gives empenho and company without opening anything. `acharCnpjs` does not find a CNPJ without punctuation.
  2. Empenho numbers in the text and in the attachment names, same spaces: `empenhosDoTexto` ("2026NE000171" gives "2026NE171"; with "_" it finds nothing).
  3. SEI number in the attachment name (after the type in "Empenho_3339676_NE…" and "Ata_externa_2984837_SEI…", at the end in "Portaria_de_Pessoal_3084684.html"): any number of the name that is a document of the tree, and the empenho in its name.
  4. PDF attachment whose name says nothing: open it (link `documento_download_anexo` in the block "Anexos" of the e-mail page, `seiPedidos.baixarPdf`) and read it with `notaEmpenho.lerNotaEmpenho`, which gives number and CNPJ. At most 3 per e-mail.
- Whose empenho is it: the CNPJ in the attachment name, or the one of the empenho PDF, from the attachment or from the tree (`notaEmpenho.documentosDoEmpenho`). A number found only in the invoice or ateste of this company also counts. Not found out: it does not count, the address stays unchecked. Each empenho PDF is read once per window.

## SEI e-mail window

- It is a separate window of the SEI; `enviar-email.js` already runs in it. The address comes from the tree frame (`linkDoEmailDoProcesso` on the HTML of `ifrArvore`).
- Open it directly in the click, before any wait, or the browser blocks it (see `sites/sei/sicaf-ic.js`).
- Hand-over: `storage.local`, by process id, with the time and a short limit. The e-mail page reads and erases it at once; `apagarAoIniciar` clears leftovers. No data for that process: nothing is filled.
- Recipients: the way of the paste handler in `enviar-email.js` (write "a;b;" in `.select2-input` and send `input`), moved to a function that does not depend on the setting `emailColarLista`. Read the chosen ones back.
- Attachment: one `<option value="id">` in `selDocumentos` and `hdnDocumentos` = `<id>±<SEI number> - <name>` (several: joined by "¥"). The id is the one of the document link (`ajudas.idDoDocumentoNoEndereco`), not the SEI number. Read both back.
- The magnifier window (choose the document, "Transportar") is not opened: its `objLupaDocumentos.adicionar` ends in these same two fields (`InfraLupas.js`), so the page of the list where the Sicaf is does not matter. With both filled, a document that the person adds later by the magnifier keeps the Sicaf.
- Subject: at most 250 characters.
- Has the unit an e-mail? The question in `esconder-email.js` becomes one function that receives how to ask: the main page uses `seiPedidos.pedirAoSei`.

## Reuse

- `pdfTexto.textoDoPdf`, `lerPdfDoSicaf`; `ajudas.extrairEmails`, `semRepetir`, `listaEmTexto`, `copiarTexto`; `sicaf.formatarCnpj`, `acharCnpjs`, `ehDoIfto`, `nomeNoTexto`.
- `enviarEmail.unidadeSemEmail`, `semEmailNaPagina`; `documentoExterno.avisarNoFormulario`; `sicafRelatorio.pesquisarCnpj`; `janela.abrir`; `recadoFundo.pedir`.

## Not checked

- If the live SEI accepts recipients and attachment filled by script (critical manual test of stage 4).
- If a long list of recipients is cut in the tooltip of the tree.
- How the SICAF prints an expired certificate (no saved PDF has one on its date of issue).
