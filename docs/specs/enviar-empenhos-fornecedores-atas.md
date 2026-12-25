# Send material empenhos to the suppliers: which ata counts

**Sections**: Facts · Rules · Price check · To confirm with a sample

Continuation of `enviar-empenhos-fornecedores.md` (D20). Used by stages 1, 2, 3 and 5.

## Facts

From the user, 24/12/2026:

- An ata is valid for 1 year from its registration in the Comprasnet, usually the day of its last signature. It can almost always be extended for 1 more year.
- The extended ata is a complete document, equal to the first one, with new prices (almost always higher) and a new date of signature. The empenho comes with the new price.
- Empenho issued after the 1 year of the ata in the process = the ata was extended for sure, but the new one may not be in this process.
- The extension is done in the bidding process. The new ata should then be added to the execution process, where the extension reads it. The last one added counts, never the first one.

## Rules

- **Same ata more than once in the process** (same number and year, same CNPJ root): only the last one added counts, by the order of the tree. It is the one attached and the one used for items, prices and addresses. The older one is shown unticked, "substituída por uma ata mais nova".
- **Expired:** the empenho was issued more than 1 year after the last signature of the ata. The date of the empenho counts, never today's.
- **When to look for a newer one:** only for an expired ata, or when its date could not be read and the unit price of the empenho is not in it. A different price in an ata still valid is only a warning (price check): it does not start a search.
- **How:** open only the folders after the one of the known ata, from the newest to the oldest, reading the names, and stop at the first ata with that number. Ata with no number in the name: its PDF is read. Same progress and "Parar" of the folder search.
- **Not found, more than 15 days after the 1 year:** the old ata comes unticked, with the red notice "Ata 12/2026 vencida em 17/12/2027. Inclua no processo a ata prorrogada." The person may tick it and go on. The text of the e-mail still names the ata, since the number is known.
- **Not found, up to 15 days after the 1 year:** the ata stays ticked, with the yellow notice "Confira se a ata 12/2026 foi prorrogada.": the real start is the registration in the Comprasnet, which the PDF does not have. Prices are compared as usual.
- Search stopped by the person: "Não procurei em todas as pastas."
- **Date of the ata:** the latest signature. Reuse `dataDoAteste` of `comum/sicaf-ateste.js` (private today, reads only the first signature): it becomes a function that gives all the dates of "assinado eletronicamente … em dd/mm/aaaa", and `dataDoAteste` goes on returning the first, so the ateste does not change.
  - Needed change: accept several spaces or line breaks between the words ("assinado   eletronicamente"), as pdf.js gives them. Today it finds no date in atas 18, 20, 21 and 22 of the sample and only one of the two in others. With the change, all the signatures of the 12 atas were read (17 to 22/12/2026).
  - Date not read: "Não consegui ler a data da ata 12/2026.", and the price decides if there is a search.

## Price check

Stage 5 (D5).

- Always against the ata that counts, after the search above. Unit price of an empenho item that is not in the ata of that item: red "2026NE232, item 26: R$ 1.469,69 no empenho; não encontrei este valor na ata 14/2026." When the Pedido de Aquisição has another price for the item: " No Pedido de Aquisição: R$ 1.461,61."
- Never stops the e-mail. Ata or item not read: "Não consegui conferir os valores.", never "ok".
- Expired ata that came unticked: the prices are not compared with the old ata. Notice "Não conferi os valores: falta a ata prorrogada."

## To confirm with a sample

No saved process has an extended ata. Its format is known (user, 24/12/2026: a complete ata, with new prices and a new date), so stage 1 is tested with a copy of a real ata text, with the date and the prices changed. When one is saved, confirm that the number is the same as the first one's and what its name is in the tree.
