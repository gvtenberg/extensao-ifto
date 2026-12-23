# Minutas de empenho before switching the UG: decisions

Decisions of `minutas-empenho-antes-de-trocar-ug.md` (main spec), answered by the user on 22/12/2026.

None open. Answers of 22/12/2026 (user), kept for the record:

- [x] D1 – How to match the empenho in the modal. Answer: number + CNPJ (same CNPJ, or same first 8 digits = another branch, as today). If the CNPJ differs but the supplier name is the same, the row is also accepted, with a yellow notice. Works when the SEI did not send the name.
- [x] D2 – Open "Minutas de empenho" by itself or wait for the click. Answer: by itself, in the same tab. The window says it is opening; × stops everything.
- [x] D3 – Contracts of the empenho found only in other IFTO units (or with an unread unit). Answer: in the empenho search, contracts only of other units also open the minutas page by itself. In the CNPJ search, nothing changes. Changed after the review (22/12/2026, user): a contract with an **unread unit** may be of UG 158336, so the list shows the contracts with the notice, as today, and does not open the minutas page.
- [x] D4 – Where "Trocar UG/UASG" appears when the minutas page does not find the empenho of UG 158336. Answer: on the minutas page itself. After the switch, the extension goes back to the contracts list and searches again from the start.
- [x] D5 – Empenho already "substitutivo" ("Remover substitutivo" active) but missing from the list and the modal (the site is unstable). Answer: keep the "Criar contrato do tipo Empenho" button. If the creation fails, the extension clicks "Remover substitutivo" and then "Definir substitutivo" by itself, waiting and checking between the clicks, and creates the contract again without the person. Only one automatic repair; if it fails again, the window stops and says what to do by hand.
- [x] D6 – Empenho already a contract ("Remover substitutivo" disabled) but missing from the list. Answer: the minutas window shows "Trocar UG/UASG" there, like the "not found" case.
- [x] D7 – The new name "Trocar UG/UASG" applies to every text: button, title of the switch window, messages that say "use Trocar UASG", manual and automatic tests. Titles of manual tests already in master stay unchanged (AGENTS.md).
