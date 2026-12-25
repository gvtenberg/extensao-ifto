# Send material empenhos to the suppliers: technical part

**Sections**: Process used · What each document gives · Matching · SEI e-mail window · Reuse · Checked on 24/12/2026 · Not checked

Continuation of `enviar-empenhos-fornecedores.md` (goal, decisions, rules and stages are there).

## Process used

- `ferramentas-de-teste/paginas-sei/SEI - 23236.025580_2026-27.html` (the page; the tree is in `…_files/controlador_VHvd.html`) and the folder `SEI_23236.025580_2026_27` (27 documents, one file each).
- The saved tree has folder I closed. The atas, the Edital, the Termo de Referência and the Pedidos are all in it. The answer of the SEI for folder I is saved in `…_files/controlador_data/controlador_002_VHvd.html`.
- Sent e-mails with empenho: `email-enviado-com-empenho.html` and `email-enviado-com-empenho2.html`, same folder.

## What each document gives

**Finding them, by the name in the tree** (no accents, no case, repeated spaces as one). One shared list of patterns, also used by `DOCUMENTOS_COM_EMAIL` in `comum/sicaf-certidoes.js`:

- Ata: `ata (de )?registro de precos?` (the header of the SEI says "Ata de Registro de Preço Compras") or `ata[_ ]externa`. Here the name is "Anexo -  Ata Registro de Preços nº 12/2026 (…)", without "de": today's pattern does not find it, neither in "Avisar a empresa". Fix with a test first.
- Edital: starts with `edital`. Termo de Referência: starts with `termo de referencia`. Pedido: `pedido de aquisicao`. Solicitação: `solicitacao de nota de empenho`.
- Empenho: name with "empenho" and a file, and the PDF is a Nota de Empenho (`lerNotaEmpenho` not null). The number comes from the PDF, so a name without a number also works.

| Document | Read | Where in the text |
| --- | --- | --- |
| Empenho (PDF) | number, CNPJ, company, value, material or service | `notaEmpenho.lerNotaEmpenho` |
| Empenho (PDF) | items and unit price (new: `lerNotaEmpenho` does not give them) | "Item compra: 00022"; in the operation line "Inclusão 3,00000 775,0000 2.325,00" |
| Empenho (PDF) | Pedido, atas and pregão | "(SEI Nº 3437035), NOS TERMOS DAS ATAS DE REGISTRO DE PRECOS Nº 12, 13, 14, 18 E 19/2026 DO PREGAO ELETRONICO SRP Nº 124/2026" |
| Ata (PDF) | number, company, items, pregão | "ATA DE REGISTRO DE PREÇOS Nº 13/2026"; first CNPJ that is not the IFTO's; clause 1.1, between "item(ns)" and "do Termo de Referência" |
| Pedido de Aquisição (SEI) | requesting area | line "Solicitante: … do Campus Palmas, do IFTO" |
| Pedido de Aquisição (SEI) | item, price, ata and SEI number of the ata | table under each "Fornecedor:", "Ata nº 12/2026 (3433278)" |
| Termo de Referência (PDF) | deadline and item number | "5.1. O prazo de entrega dos bens é de 30 (trinta) dias, contados do recebimento da nota de empenho, …, em remessa única." |
| Edital (PDF) | pregão | "PREGÃO ELETRÔNICO SRP N° 124/2026" |

## Matching

- **Company of an empenho:** the CNPJ of the PDF, never the name in the tree.
- **Annulled:** `valorCentavos` 0 with `valor` "0,00" (checked with the saved PDF of 2026NE85, version 007). `valor` empty is "not read", never annulled.
- **Atas of a company:** same pregão, same CNPJ root (as the addresses, `daEmpresa`) and at least one item in common with its ticked empenhos. Do not use only the atas named in the empenho description: it lists the atas of the whole Pedido (2026NE231 names five and uses one).
- **Items of an ata:** the piece may have groups, "1, 2, 3, 4 e 5 - Grupo 1, e no(s) item(ns) 6, 7, 8, 9, 10 e 11 - Grupo 2": take out "Grupo N" before reading the numbers.
- **An item repeated in an empenho PDF** is the same item continued on the next page (item 11 of 2026NE233): count it once.
- **SEI number of the ata:** from the tree. The number written in the Solicitação may be of the ata in the bidding process (3437084 cites 3426998, the ata here is 3433278).
- **Which Pedido:** the SEI number in the empenho description. This process has two. A company with empenhos of two different areas: both areas in the text.
- **Area in the storage:** key = the area name without accents and case.
- **Deadline:** search the numbered item that has "prazo de entrega" and a number of days; the text is built from it (model file, `{prazo}`). Not the items on samples (4.10) or replacement of goods (8.2).
- **Price:** the unit price of the empenho ("1.469,6900") written with two decimals must appear as a whole value in the ata of that item. The ata table comes with the columns mixed, so the price cannot be tied to the item there: a price that exists for another item of the same ata is not noticed. The Pedido table is clean and shows the expected price in the warning. More than two decimals that are not zero: "Não consegui conferir".

## SEI e-mail window

- The browser blocks a window that opens after a wait: the address of every listed empenho is asked for when the extension window appears, not on the click.
- Open the window of the first ticked empenho (`documento_enviar_email`, address from `linkDocumentoEnviarEmail` in the page of the document), the path "Avisar a empresa" already uses. The SEI brings that document attached.
- **Other attachments:** `selDocumentos` (options: internal id, "SEI number - tree name") and `hdnDocumentos` (`id±text`, items joined by `¥`): the format of `infraLupaSelect.atualizar` in the SEI's own file `InfraLupas.js`. Write both, then read both back. This is new: until now the extension only read these fields.
- The page is saved in ISO-8859-1: check that "±" and "¥" arrive as the SEI writes them.
- An attachment missing after reading back: red notice in the SEI window, "Anexe pela lupa antes de enviar: Ata 19/2026 (3433285)."
- **Hand-over:** same `emailCertidao` entry, 2 minutes, `await` before `window.open` and use only once. There is one entry only: a second one would erase the first and leave its window empty, so the next company opens only after the window before it closes. New fields: the attachments and the text of the notices, so that "O Sicaf não foi anexado" stays only for the Sicaf.
- **End of the window:** `closed` of the window returned by `window.open`; then `seiPedidos.lerArvoreAtual` (null = other process or session ended: "Não consegui conferir o envio"), `sei.novosNaArvore` with the ids of the moment the window opened, and the rule of "Already sent" on the new e-mails only.
- Subject limited to 250 characters: with many empenhos, cut the company name, never a number.

## Reuse

- **Documents:** `menuDocumento.numerosDasPastas` and `arvoreCompleta` (one folder, or from N to the end, see the limits below), `seiPedidos.pedirAoSei`, `textoDoDocumento` of `avisar-empresa.js` (private today, becomes shared: it reads SEI pages and PDFs; the one of `notasDoProcesso` reads only PDFs) with the session check of `enderecosDe`, `notasDoProcesso.lerEmpenho`, `notaEmpenho.maisRecente`, `sicaf.cnpjsDaNota`, `sei.numeroSeiDoRotulo`. Each document read once per window.
- **Folders, limits of `arvoreCompleta`:** when stopped it returns null and loses what was read, and opening one folder puts its documents before the others. So the window opens one folder at a time, keeps the result of each and sorts by `sei.numeroDaPasta` at the end, in a function of `menu-documento.js`. `arvoreCompleta` also skips in silence a folder without address and returns the same tree if it cannot read the folders: the function treats both as a folder that did not open.
- **Addresses:** `sicafCertidoes.enderecosDoDocumento`, `juntarEnderecos`, `comCopiaParaOSetor`; `emailDoSetor('', unidade)` for the unit that is sending (never with `emailCertidaoResposta`, which is of the expired SICAF and comes first in that function); `ajudas.extrairEmails` for the typed ones.
- **Already sent:** `sicafCertidoes.lerEmailEnviado`, `anexosDoHtml`, `empenhosDoEmail`, `numerosSeiDoAnexo`. `lerEmailEnviado` gains the date ("Data de Envio :"). The function `empenhosDoEmail` of `avisar-empresa.js` becomes shared, not copied; here only the empenhos of the attachments count.
- **SEI e-mail (D11), read in the code on 24/12/2026.** One path for both features:
  - `sites/sei/avisar-empresa.js`, already done there: address of the e-mail window (`linkDoEmailDoDocumento`), unit without e-mail (`faltaEmailDaUnidade`), reading of the documents (`textoDoDocumento`, `enderecosDe`), list of addresses with ticks and origins, notice "Falta o e-mail do setor" with "Cadastrar" (inside `mostrar`), saving the data and opening the window, with the messages for a blocked window (`abrirNoSei`). These go to a shared file, e.g. `sites/sei/email-empresa.js`; `avisar-empresa.js` keeps only what is of the SICAF (search in the Nível I, buttons after the inclusion).
  - The only differences go in as options: the list of attachments, and closing the extension window after opening the e-mail (Sicaf: closes, as today; empenhos: stays open).
  - `mostrar` owns the whole window of the Sicaf (changes its content and its buttons). The shared part must not: it returns the address list, the notices and a function that opens the e-mail, and each feature puts them in its own window.
  - `sites/sei/enviar-email.js`, `preencherDoAviso`: already fills recipients, subject and text, reads them back and warns. It gains only the attachments; the Sicaf becomes the case of a list with one document, which the SEI already brings.
  - `fundo/busca-email.js` (erases the data after 2 minutes) and `enviarEmail.entregaVale`: used as they are.
- **Model:** the part of `sicafCertidoes.montarEmail` that changes `{campos}` and separates the subject becomes one function for both models.
- **Screen:** `barra.botao`, `janela.abrir`, `ajudas.listaEmTexto`, `sei.funcaoLigada` (new line in `UNIDADE_DA_FUNCAO`), `tipoProcesso` of `sei.lerArvore`.

## Checked on 24/12/2026

With the saved files and the extension's own code:

- `enderecosDoDocumento` found the right addresses of the four companies in the atas, the Pedidos and the Solicitações.
- `lerNotaEmpenho` read the five empenhos: number, CNPJ, material.
- Documents read by the extension stay only in the memory of the page and go away when it is closed or reloaded: this feature saves no document. Kept in the browser: the settings and the e-mail data of the last 2 minutes.
- With pdf.js: items of atas 12, 13, 14, 18 and 19, the deadline of item 5.1 and the pregão of the Edital were read.
- Unit prices: all found in the atas, except item 26 of 2026NE232 (1.469,69; ata 14 and the Pedido have 1.461,61).
- The tree gives the process type "Finanças: Execução Financeira".

## Not checked

- If the live SEI accepts the attachments written in the form (critical manual test of stage 4). If it refuses, the fallback is the notice with the list to attach by the magnifier.
- Other Termos de Referência: the other files saved in the test folder do not have "prazo de entrega".
- Atas and Editais as image only (no text): the person ticks them by hand.
- What the SEI window does after "Enviar" (closes, or shows another page), and if `closed` works from the extension in Firefox: see in the manual test of stage 4.
- Limit of size or number of attachments of the SEI e-mail.
