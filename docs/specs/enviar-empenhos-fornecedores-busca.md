# Send material empenhos to the suppliers: search in the folders

**Sections**: Folders searched · Order of the documents in the process

Continuation of `enviar-empenhos-fornecedores.md` (D10). Used by stage 2. Code to reuse and its limits: technical file, "Reuse".

## Folders searched

- Nothing is searched before the click. The button always shows where D6 allows: hiding it would look like "nothing to send" when an old folder has an empenho not sent.
- On the click: empenhos of the last 2 folders. The e-mail that sent an empenho comes after it, so these folders are enough to know if it was sent.
- Then the documents the empenhos need: Edital, Termo de Referência, and the Pedidos and atas whose numbers are in the empenho descriptions. Missing any: the first folder, then from the newest to the oldest, one by one, stopping when they are found. Newer version of an expired ata: atas file. In a dispensa (v0.65.2) there is no Edital or ata to find: the Termo, the Proposta and the Pedido (the empenho names none) are the ones looked for. The Solicitação de nota de empenho is read if it is in a folder already opened. Two documents with the same name are only noticed in the folders searched.
- "Parar" keeps what was already read. A folder that did not open is said, "Não consegui abrir a pasta 12.", and does not count as searched. Process without folders: no line about folders.
- The window says what was searched, "Pesquisei as pastas 29 e 30 de 30.", with the button "Pesquisar em todo o processo" (progress and "Parar"), hidden when all were read. No empenho in the last 2: the same line and button, never "nothing to send".

## Order of the documents in the process

Usual order in a "Finanças: Execução Financeira" process of a bid (user, 24/12/2026). It helps to choose which folder to open first; it is never a proof:

1. Documents of the bid: Edital, Termo de Referência, atas
2. Pedidos de Aquisição, Solicitações de nota de empenho, empenhos
3. E-mails sending the empenhos to the companies
4. Charges to the companies that did not deliver on time
5. Invoices, atestes, SUAP reports, Sicaf, Simples Nacional, TCU, Instrumento de Cobrança, Folha de Encaminhamento, notices of expired Sicaf, Ordens Bancárias

Long processes repeat 2 to 5 for each new Pedido.
