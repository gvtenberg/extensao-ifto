# "Enviar empenhos": material empenhos to the suppliers by the SEI e-mail

**Sections**: Window "Enviar empenhos" · One at a time · Folders searched · What comes ticked · Delivery deadline · Already sent · Overdue deliveries · Price check · Dispensa · Model · Settings · Console

Rules of the button (v0.62.0). Code: `comum/envio-empenho.js` (rules), `comum/atraso-empenho.js` (overdue), `sites/sei/enviar-empenhos*.js`, `email-empresa.js` and `enviar-email.js`. E-mail text and fields: `../specs/enviar-empenhos-fornecedores-modelo.md`; atas and price check: `-atas.md`; folders: `-busca.md`.

## Window "Enviar empenhos"

- The button shows with "Automática" only in SAL/CMM/GISE/DAP/PAL/REI/IFTO: in "Finanças: Execução Financeira" processes and, in other types, when the tree shows a document with the name of an empenho or has a closed folder (v0.65.2); "Sempre": every unit. Nothing is read before the click.
- One block per company (same full CNPJ in the empenho PDFs): tick, name, CNPJ, empenhos with value, atas, addresses, requesting area and its e-mails (companies may come from different Pedidos).
- Everything is a tick the person can change: empenhos, atas, Edital, Termo de Referência, addresses. Doubtful items come unticked with the reason, never hidden.
- At the top, once for all: pregão (or "Dispensa Eletrônica") and delivery deadline. All can be corrected. A process has one bid only (user, 24/12/2026): an empenho or ata of another pregão comes unticked, "de outro pregão".
- No supplier address ticked (none found, only doubtful ones, or unticked by the person): the block shows the field "E-mail do fornecedor", with one or more addresses separated by ";" or ",".
- One button at the foot: "Abrir e-mail: {empresa}", then "Abrir próximo: {empresa}". It is on when the address of the e-mail window has arrived and there is a deadline, a pregão, an empenho ticked and a supplier address (ticked or typed; the copies do not count). It says what is missing.
- Unit without e-mail in the SEI (checked after the click on the button): "Esta unidade não tem e-mail cadastrado no SEI.", and no e-mail is opened.
- Another process open: "Abra novamente o processo {numero}." SEI session ended: "A sessão do SEI terminou. Entre novamente." What was ticked and typed stays.

## One at a time (D19)

- Each company has its situation: "A enviar", "Aberto no SEI", "Enviado", "Não enviado", "Só empenho de serviço" or "Não consegui conferir o envio". The window stays open until the end.
- The button goes to the next ticked company still to send, in the order of the list. To skip a company, untick it; to send again, tick it.
- While an SEI e-mail window is open, no other one opens.
- That window closed: the extension reads the tree again and looks only at the e-mails that were not there when the window opened. One of them has the empenhos of the company attached: "Enviado". None: "Não enviado", and the company stays in the list. Tree or e-mail not read: "Não consegui conferir o envio", never "Não enviado".
- Trying again after "Não enviado" or "Não consegui conferir o envio" (v0.66.7): on the click, the e-mails that arrived since the first try are read; one with the empenhos of the company: "Enviado", and no other e-mail window opens.
- If the end of the SEI window cannot be noticed, the button "Continuar" does the same check on the click.

## Folders searched (D10)

`enviar-empenhos-fornecedores-busca.md`.

## What comes ticked

- **Empenhos:** the material ones of the company not yet sent. Service empenho: unticked, "empenho de serviço". Several PDFs of the same empenho: the latest version. Annulled (value 0,00 in the latest PDF): left out, with one line at the end, "Anulados, não incluídos: 2026NE85." Without an ata of the company: unticked, "sem ata de registro de preços" (in a dispensa there is no ata, see below).
- **Atas:** the last version added to the process (atas file); the company's atas that have an item of its ticked empenhos. A company may need more than one (real case: 2026NE235 uses atas 12 and 19). Ata of the company without these items: unticked, "sem itens destes empenhos". Ata of another branch of the same company (same CNPJ root): ticked, with the yellow notice "Ata 12/2026 com outro CNPJ da empresa." Items not read: all the atas of the company come ticked, with a yellow notice.
- **Edital and Termo de Referência:** ticked. Two or more documents with that name: the person picks (in a dispensa, see below). Edital of another pregão: unticked, with the reason.
- **Addresses:** the ones written next to the company's CNPJ in the atas, the Pedido de Aquisição and the Solicitação de nota de empenho, all three always read here (the choices in the settings for "Avisar a empresa" do not change).
- Copies: almoxarifado, unit that is sending and requesting area (D4). Unit without e-mail in "Minhas unidades": the notice "Cadastrar" that already exists.
- Ata, Edital or Termo de Referência missing: yellow notice naming it. The person may go on.

## Delivery deadline

- Read from the Termo de Referência of the process, with the item number: found by the text of the sentence, not by the number. Never a fixed "30 dias" or "5.1" in the empenho e-mail: both change from one bid to another. The overdue count below is another thing.
- Not found: the field is empty and "Abrir e-mail no SEI" waits for it, with "Digite o prazo de entrega."

## Already sent (D7)

- A sent e-mail with the empenho PDF attached and at least one recipient outside ifto.edu.br counts as sent: "Enviado em 24/12/2026". An internal e-mail that only names the number does not count. The attachment with the CNPJ in its name (the SIAFI file) counts too (fixed in v0.65.2).
- Company with an old and a new empenho: only the new one comes ticked.
- Sent e-mail that could not be read: yellow notice, never "not sent".

## Overdue deliveries (v0.66.0)

- Count: 30 calendar days from the **first** sending; a weekend moves to Monday. Overdue from the next day with no invoice of the empenho; never when a folder since the empenho, an invoice or an e-mail was not read.
- "Cobrar atraso" comes unticked with the reason: partial delivery, invoice without the empenho number, answer of the company, new date typed, charged less than 15 days ago, notification, answer or notification that could not be read. With a new date not over yet, the e-mail says the original one. The outside addresses of the first e-mail are added, except the ones the person unticked.
- "Abrir cobrança: {empresa}", after the new empenho of the company. No pregão or deadline needed. Only the PDFs of the overdue empenhos attached; that is how the charge is recognised later.
- Full rules and the model: `../specs/enviar-empenhos-fornecedores-atrasos.md`.

## Price check (D5)

rules and texts in the atas file, "Price check".

## Dispensa (v0.65.2, without an ata)

- An empenho is of a dispensa when its "Amparo Legal" says "DISPENSA DE LICITACAO". The process is a dispensa when most material empenhos are; the empenhos of the other kind come unticked ("não é da dispensa" or "de dispensa").
- Number at the top: from the description of the empenho ("Aviso de Contratação Direta nº" or "Dispensa Eletrônica nº"), else from the title of the Aviso, else typed ("Digite a dispensa.").
- An empenho of the dispensa comes ticked without an ata. No notice about ata or Edital; the folders are searched for the Termo, the Proposta and the Pedido.
- **Proposta:** name starting with "proposta", with the CNPJ of the company in its text. The last one added comes ticked; an older one unticked, "há uma mais nova"; one with no CNPJ read, unticked, "não li o CNPJ". None of the company: "Não encontrei a proposta desta empresa."
- **Two or more Termos de Referência:** the last one added comes ticked and the deadline is read from the ticked one. **Aviso de Dispensa:** shown unticked. An Edital found: unticked.
- **Prices:** each unit price must be in the ticked proposta, without item numbers.
- **Requesting area:** the empenho names no Pedido and none has the CNPJ: the area of the only Pedido of the process.
- A model that the person changed and still says "pregão": "O texto cita pregão. Confira."

## Model

text, fields and what must not be put back in `enviar-empenhos-fornecedores-modelo.md`. Editable in the settings, with "Voltar ao modelo original".

## Settings

options and their names in the model file, "Settings".

## Console

documents read, companies, empenhos and atas matched and why, deadline found or not, attachments and recipients filled (how many, never the addresses), every failure with its reason.
