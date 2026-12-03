# SICAF: selected CNPJ

**Sections**: Selected CNPJ

Continuation of `sicaf.md` (moved on 03/12/2026 to keep files small).

## Selected CNPJ

Spec `specs/feitas/documentos-do-cnpj.md` (v0.40.0; D1–D16 there).
- Selecting only a CNPJ (14 digits, with or without dots; check digits valid) on an SEI page shows one button next to it; in the browser PDF viewer, the right-click menu "Incluir documentos deste CNPJ"; the bar button "Incluir SICAF" opens the same window (type or paste the CNPJ).
- **Settings decide, any unit:** "Ao selecionar um CNPJ no SEI, mostrar" (SICAF, Simples, TCU, Instrumento de Cobrança; stored as `documentosCnpj`). None = no button. New installs: none. Update (empty value): the settings page shows all four boxes unticked with a note "Abra o SEI uma vez…" until the SEI saves the choice (it follows the change if the page is open; a click saves exactly what is shown). The SEI page uses: CGOC with Automática = SICAF + Simples (+ IC if its function is on), "Sempre ligada" = SICAF; the SEI page saves it once. Ticking IC turns on the IC function (asks its permission); turning the function off unticks it.
- **Button:** one document = goes straight ("Incluir SICAF"); more = "Incluir documentos" opens the window: CNPJ field, company name, one box per document, all ticked every time (no memory), except "já tem".
- **Company name:** from the selected ateste ("Empresa:") or the selected invoice's tree name; none found = only the CNPJ.
- **"Já tem":** Sicaf, Consulta Simples or Consulta Consolidada TCU whose tree name looks like the company's (`nomesParecidos`), from the selected ateste (or invoice) to the next Folha (or the end); bar button, menu without document and other documents: after the last Folha. No PDF opened. That box starts unticked with "já tem: <tree name>"; ticked again = fetched and included again. Unticked boxes and the old check (CNPJ inside the PDFs after the last Folha) still skip a document already there.
- **Instrumento de Cobrança:** CNPJ selected in an ateste = that company's invoices in the ateste (number and SEI number; if the ateste has one single item, it is taken as the company's only when that item has no CNPJ of its own), all ticked; in the invoice = that invoice; otherwise a field for the invoice's SEI number (must be a nota/fatura of the open process). IC searched on Contratos.gov.br as in the invoices window. The PDF goes into an empty named Anexo of that invoice **anywhere in the process** (matched by invoice number and, when both the Anexo name and the invoice have a company name, a similar name by `nomesParecidos`; otherwise by number only) (before or after the Folhas), after a second click on "Sim, incluir" with "Colocar o PDF no Anexo …?"; none = a new Anexo at the end; Anexo with PDF = "o Instrumento de Cobrança já está no processo".
- SICAF, Simples and TCU go to the end of the process (same order and blank rules as "Adding to the SEI").
- **Branch without SICAF (every SICAF search: this window and the invoices window):** when the SICAF returns no PDF for a CNPJ not ending in 0001-xx, the card shows "Buscar a matriz <CNPJ>" (same 8 digits + 0001 + recalculated check digits). The head office SICAF comes back into the same result window, in place of the missing one, with a yellow note; nothing else is searched again.
