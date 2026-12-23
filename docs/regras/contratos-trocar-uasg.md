# Contratos.gov.br: switch UASG

The contracts list of Contratos.gov.br only shows the UASG (unit) the site is using. Spec done: `specs/feitas/trocar-uasg-contratos.md` (v0.42.0). Code: `comum/trocar-uasg.js` (pure rules), `sites/contratos/lista-contratos.js` (window), `sites/contratos/mudar-ug.js` (fallback).

- **No contract found:** the window says which UASG the site is using (header `div.pull-left.info`, "UG/UASG: 158131") and offers **"Trocar UG/UASG"** and **"Procurar novamente"**.
- **UASG list:** setting "UASGs do Contratos.gov.br" (6 digits, comma or space, **empty by default**). Empty = the extension uses the UASGs the site offers on `/mudar-ug` (`select#ug`; the option value is the site's internal number, not the UASG).
- **Which options:** the site's UASGs minus the current one. Only one other → switches at once. Several → drop-down in the window: saved UASGs first, then the others. A saved UASG the site does not offer the person is not shown (console line).
- **Adding:** a UASG picked in the window is added to the setting, only when the setting is not empty (empty keeps meaning "use the site's list").
- **How it switches:** in the background (`GET /mudar-ug`, then `POST /mudaug` with `_method=PUT`, `_token`, `ug`), then the list reloads; note `trocaUasgPendente` (valid 10 min) brings the window back saying "UASG trocada para X. Procurando o contrato…". Failure (no form, refused, header unchanged after reload) → fallback: opens `/mudar-ug` in the same tab, `mudar-ug.js` picks the UASG, clicks "Alterar" and returns to the list.
- **Not automatic:** only the button switches. Changing the UASG is a setting of the person's session on the site, not a record; the click is the confirmation. The "Cadastrar instrumento de cobrança" warning "Este contrato é da UASG X, mas o site está na UASG Y" stays as it is.
- **Open point:** the page the site opens after "Alterar" is not known, so `mudar-ug.js` is loaded on every page of both Contratos domains and leaves at once when there is no recent note.
