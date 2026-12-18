# Work flow (small specs)

Detail of `AGENTS.md`, "How we work" (moved here on 03/12/2026 to keep `AGENTS.md` short; nothing was removed).

1. **Plan** (`/planejar <improvement>`): interview the user and create `docs/specs/<name>.md` from `_modelo.md`, with small stages (each fits in one conversation).
2. **Decisions:** a choice that changes a rule, a screen, data read or written (spreadsheet, SEI) or that is hard to undo goes to "Decisions to confirm" with `[ ]`; **do not code** with a `[ ]` that affects the stage and never decide alone.
   - Every doubt is asked **in the chat as soon as it appears** (never left only in the spec nor waiting for the stage where it is used); the answer goes into the spec.
   - With alternatives, ask through the **choice window** (up to 4 questions at a time; the suggestion first; each question self-explanatory). Plain text only when there are no options.
3. **Execute** (`/etapa <spec> <n>`): read only the spec and what it points to. When done: tests, version, history, Status, commit and stage checked.
4. **End of the improvement:** rules to `docs/regras/`, the line leaves `melhorias-futuras.md`/`ideias.md`/`ideias-plano.md`, spec to `docs/specs/feitas/`.
- **Model per phase** (01/12/2026, user; this project only): plan (`/planejar`, decisions) with **Opus, medium effort**; program (`/etapa`, fixes) with **Sonnet, medium effort**; review with **Opus, medium effort**. `model:` and `effort:` in `.claude/commands/` ask for the switch, but it was not seen working on 01/12/2026 (the session stayed on Opus). So each command checks the model first (its step 0): on the wrong model it warns and **stops** (user, 01/12/2026: no subagent, the user wants to see the work on screen); the effort cannot be seen by Claude, so it only reminds to check it with `/model`. When the user only writes in plain text to plan or to program a spec, run the matching command (Skill tool). The review subagent is started with model `opus` and effort `medium` (wins over the Sonnet default for subagents).
- Small fixes and test fixes do not need a spec.
- **One spec at a time: work in the folder that is open** (18/12/2026): switch the round branch there; a worktree in another folder hides the branch and the new version from the editor and from `npm run rodar-sei`.
- **Several specs at the same time:** the user opens one chat per spec, each in its own worktree; do not start background agents for this.
- **Manual tests** (`/testes`): the user answers on the GitHub cards.
- **Browser test first** (05/12/2026): a new or changed SEI feature gets its test in `testes/navegador/` (`npm run testar-navegador`) in the same stage, before the manual card; `/etapa` runs the changed files and the whole run at the end of the improvement. Detail: `docs/testes.md`.

## Rules that were in AGENTS.md (full text, moved 07/12/2026)

- New improvement: `/planejar <improvement>` creates `docs/specs/<name>.md` from `_modelo.md` with small stages; `/etapa <spec> <n>` codes one stage. Never code with a `[ ]` decision that affects the stage, never decide alone; every doubt is asked in the chat at once (choice window, up to 4 questions, suggestion first). Small fixes need no spec.
- Model per phase (user, 01/12/2026): plan and review with Opus, program with Sonnet, medium effort; each command checks the model first and stops on the wrong one (no subagent).
- Several specs at once: one chat and one worktree each, no background agents. **Every agent leaves everything committed when it finishes** (user, 03/12/2026): no loose edits in any folder, so the next agent or the user never finds changes that nobody owns; in a worktree, merge into the round branch and remove the worktree. Manual tests: `/testes`.
- Detail: `docs/fluxo-de-trabalho.md`.
