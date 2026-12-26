---
description: Plan an improvement (spec)
model: opus
effort: medium
---
Let's plan the improvement: $ARGUMENTS

**Step 0 – model and effort (01/12/2026, user), before anything else:** look at the model named in your own system information ("You are powered by …").
- Not Opus: say so in the first line of your reply, in plain words ("Esta conversa está no modelo X; para planejar o certo é Opus, esforço médio. Digite `/model`, escolha Opus com esforço médio e rode o comando novamente."), and **STOP**: do nothing else, do not start a subagent.
- Opus: the effort is not shown to you; in the first line write "Modelo Opus conferido; esforço: confira se está em médio (`/model`)." and go on.
- Never say the model or the effort was switched without seeing it.

Do not code anything in this conversation.

0. Read `docs/arquitetura/ajudas.md` (shared helpers); section 5 of the spec names the ones to reuse.
1. Search `docs/ideias.md`, `docs/ideias-gerais.md` or `docs/ideias-plano.md`, `docs/melhorias-futuras.md` and `docs/specs/` for only the part about this improvement (use search, do not read the whole files). Read in `docs/regras/` only the file on the subject, if needed. If the improvement uses system data, read only the needed part of `../sistema-orcamento-ifto/docs/planilha.md` and `../sistema-orcamento-ifto/docs/regras/`.
2. Interview me to find the real goal and the details: at most 4 questions at a time, preferably with options and your suggestion. Ask whatever is needed so no important decision is left open (sites and pages, what the extension reads and writes, login, permissions, screens, deadlines, what is left out).
3. When you have enough, create or update `docs/specs/<name>.md` from `docs/specs/_modelo.md`:
   - goal, out of scope, decided rules and what changes;
   - in "Decisions to confirm", everything I have not answered clearly yet, with `[ ]`; **ask these in the chat before finishing** (choice window; do not send me to the file) and record the answers as decisions;
   - small stages, each fitting in one conversation and with a way to test.
4. On the improvement's line in `docs/ideias.md`, `docs/ideias-gerais.md` or `docs/ideias-plano.md`, add the **[spec]** mark and the spec path.
5. Update the "Status" section of `docs/melhorias-futuras.md`. Run `npm run conferir-md -- --mudados` and fix what is new. At the end, tell me in a few lines which decisions are still open and commit ("docs: spec <name>") on the local branch; no push and no pull request unless the user asks (AGENTS.md, "Version and git"); ask before the merge.
