---
description: Execute a spec stage
model: sonnet
effort: medium
---
Execute the stage(s) $ARGUMENTS (spec in `docs/specs/` + stage number or range, e.g. `base-e-sei 2-3`). Follow AGENTS.md (version, tests, commits, reply). Work on the round branch (`rodada/vX.Y.Z`) **in the folder this chat was opened in** (the one the editor shows and where `npm run rodar-sei` runs): `git switch -c` here, never a worktree in another folder (the user would not see the branch nor the new version), unless the user asked for several specs at once; then say the folder to open. Before the final reply run `git branch --show-current` and `grep '"version"' manifest.json` in this folder and confirm they are the new ones. Do not start subagents (except the code review): search with `grep` yourself.

**Step 0 – model and effort (01/12/2026, user), before anything else:** look at the model named in your own system information ("You are powered by …").
- Not Sonnet: say so in the first line of your reply, in plain words ("Esta conversa está no modelo X; para programar o certo é Sonnet, esforço médio. Digite `/model`, escolha Sonnet com esforço médio e rode o comando novamente."), and **STOP**: do nothing else, do not start a subagent.
- Sonnet: the effort is not shown to you; in the first line write "Modelo Sonnet conferido; esforço: confira se está em médio (`/model`)." and go on.
- Never say the model or the effort was switched without seeing it.

0. Read `docs/arquitetura/ajudas.md` (shared helpers) and use them; never write a step a helper already does.
1. Read only the spec. A `[ ]` decision for these stages, or a new doubt: ask in the choice window and wait; record the answer in the spec.
2. Pending git changes: commit first only the ones this conversation made. Others may belong to another agent working in the same folder: do not commit or change them; ask.
3. Read only the code and `docs/regras/` parts the stage needs (saved SEI pages: `grep`, never whole).
4. Code it, with tests for new rules; a new or changed SEI feature gets a browser test (`testes/navegador/`) before its manual card; `npm test`, `npm run testar-navegador` (at each stage only what is linked to the change: `npm run testar-navegador -- --mudados`; the whole run at the end of the improvement) and `npm run conferir` at the end; a `.md` changed: also `npm run conferir-md -- --mudados`, fixing what is new in the same commit.
   - **Repeated code, at the end of each stage** (24/12/2026): after the stage's commit, `npm run revisar-reuso -- --desde <commit before the stage>`, read each function listed, join what is really repeated (a similar name alone is not) and put the fix in the same commit (`--amend`).
5. Version (one number for the whole spec; do not raise it at each stage), `historico.md`, stage checked, Status, manual tests at the end of `TESTES-PENDENTES.md`; commit on the branch.
6. Range: go on without asking for tests; stop only for a critical test or a doubt only I can resolve.
7. Last stage: rules to `docs/regras/`, line out of `ideias.md`/`ideias-plano.md`, spec to `docs/specs/feitas/`; commit on the local branch; **no push and no pull request** unless the user asks, after testing locally with `npm run rodar-sei` (AGENTS.md, "Version and git"); ask before the merge.
8. Reply in the AGENTS.md format, tests grouped by stage.
