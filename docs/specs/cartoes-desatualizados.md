# Out-of-date test cards

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code (no open decisions); can run in parallel with the other test specs (only `TESTES-PENDENTES.md`)
- **Requested on:** 06/12/2026 · **Deadline or priority:** normal
- **Planned version:** none (docs only)

## 1. Goal (what for)

About 22 cards in `TESTES-PENDENTES.md` no longer describe what the extension does (old window or console text, ambiguous `E:`, wrong process). The user and colleagues test from these cards, so they must be right. Proof: each card matches the extension's current text and its browser test.

## 2. Out of scope

- Changing the extension or the tests (if the extension looks wrong, note it in `testes-todo-corrigir`).
- Updating the GitHub cards: ask the user first (memory "Ask before changing GitHub").

## 3. Decisions to confirm

None.

## 4. Decided rules (user, 06/12/2026)

- The agent fixes the cards alone and lists them in the reply (number + one line of what changed).
- Fix the card, never the test. Card format and KISS texts: `docs/testes.md`.
- The new text comes from the extension code (`grep` the window or console text), never from memory.

## 5. What changes

Cards (list in `testes-automaticos-pendencias.md`, "Cards out of date"): T31, T64, T85, T124, T141, T143, T156, T227, T236, T249 (ambiguous `E:`), T253, T296, T331, T400 and T401 (console text), T403, T420, T421, T430 (window text), T524, T526, T540.

**T346**: the card says "Nota 3626 (3384844)" for process 23236.012601/2024-82, but that process has no note 3626. Commit `c007c9a` (06/12) already points it to 23236.023830/2025-11: check with `procurar` (spec `testes-fracos-corrigir`) that the note is there; if yes, only take it off the list.

## 6. Stages

- [ ] Stage 1 – T31 to T236 (10 cards).
- [ ] Stage 2 – T249 to T540 and T346; take the fixed cards off `testes-automaticos-pendencias.md`.

## 7. Manual tests

None new.
