# Version history (summary)

One or two lines per version, with the date (dd/mm/yyyy), newest first. Full detail of v0.40 onward: `historico/v0.40-a-v0.49.md`. Older: `historico/v0.30-a-v0.39.md`, `historico/v0.20-a-v0.29.md`, `historico/ate-v0.20.0.md` (`grep -rn "v0.12.1" docs/historico*`).

**When adding a version:** the full text goes to `historico/v0.40-a-v0.49.md` (or the file of its range) and only one or two short lines here.

- v0.42.1 (03/12/2026), local, on top of v0.42.0: closing an Instrumento de Cobrança window (×, Esc, Fechar, Cancelar) now stops its flow (`aoCancelar` in `janela.abrir`, background message `icCancelar` erases the saved notes); the CNPJ search in the Contratos.gov.br list expires after 10 minutes (was 2 hours) and its box has a × "Parar a procura". Fixes the extension searching a CNPJ by itself in a contracts page opened by hand. T383–T384.
- v0.42.0 (03/12/2026), local, on top of `rodada/v0.41.2` (spec `trocar-uasg-contratos`, stages 1–3): Contratos.gov.br contract list: when no contract of the CNPJ is found, "Trocar UASG" switches the site's UASG (background first, "Mudar UG" page as fallback) and searches again; new setting "UASGs do Contratos.gov.br"; the window is movable. T378–T382.
- v0.41.2 (03/12/2026), branch `rodada/v0.41.2` (changes after v0.41.1 was merged in PR #446): Instrumento de Cobrança picks only campus empenhos (UG 158336) and shows them in short form; invoices with CNPJ without dots; Sicaf, Consulta and IC included together; duplicating an external document with a file works, and a new setting opens the copy's "Alterar Registro" page with "Nome na Árvore" selected; IC fill checks unit 158336, item unit value, quantity 1 and totals (stage 4e, F18–F21) with a confirmation on "Criar". T371–T377.
- v0.41.1 (02/12/2026, PR #446): Instrumento de Cobrança fixes after the first real use: PDF = faithful copy of the site's "Visualizar" page, saved IC goes back to the SEI's empty Anexo, Contratos.gov.br login with SerproID, invoices 1–99, notes window with checkboxes (all windows alike). T356–T370.
- v0.41.0 (02/12/2026, PR #440): Instrumento de Cobrança stage 4 (spec `instrumento-cobranca-preencher.md`): the create page on Contratos.gov.br is filled by the extension. T352–T355.
- v0.40.1 (02/12/2026): no saved contract → "Abrir Contratos.gov.br" with the CNPJ search and login (D45); existing-IC search fixed. T351.
- v0.40.0 (01/12/2026): Instrumento de Cobrança stages 1–3 and 2b (spec `instrumento-cobranca.md`); documents for a selected CNPJ; SICAF pauses cut to 1 s. T328–T350.
