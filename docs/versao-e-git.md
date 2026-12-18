# Version and git

**Sections**: Version number · Push and pull requests · Rounds and commits · Rules that were in AGENTS.md

Detail of `AGENTS.md`, "Version and git" (moved here on 03/12/2026 to keep `AGENTS.md` short; nothing was removed).

## Version number

- Not the owner (e.g. working in a fork): read `CONTRIBUTING.md` first.
- **Version number (same rule for everyone: owner and colleagues), format `0.MIDDLE.LAST`:**
  - The next number after the last one in **master's** `docs/historico.md`; never skip, never reuse. Only `manifest.json` holds it, plus one or two lines in `docs/historico.md` with the date (dd/mm/yyyy).
  - **Middle +1** (last back to 0) only at the **first stage of a new improvement** (a new spec, or an old spec resumed with new features: one middle number per spec, 18/11/2026). Its other stages, fixes and small changes: **last +1**. Example: master at 0.21.1 → new improvement 0.22.0 → its stage 2 0.22.1 → a fix 0.22.2.
  - Changes not merged into master yet share the open number (same line in `historico.md`); after the merge, a new number, otherwise Mozilla does not sign and the extension does not update. Each version is signed only once by Mozilla.
  - **Before opening or updating a pull request** (27/11/2026, user): `git fetch origin` + `git merge origin/master`, `npm test`, and check that the version is greater than master's (`git show origin/master:manifest.json`; since 04/12/2026 any greater number passes, skipping is allowed); otherwise the pull request check fails ("branch desatualizado", "não é maior que a do master").
  - **Pull request from a fork:** one number for the whole pull request (stages inside the fork do not bump), taken only when updating the fork with master (`CONTRIBUTING.md`). The pull request check refuses any other number.

## Push and pull requests

- **No push and no pull request unless the user asks** (03/12/2026, user; this project only, wins over `programacao.md`, "Pull requests", and over any command text): commits stay on the local branch until the user has tested locally with `npm run rodar-sei` and asks. The user then asks for the merge separately.
- **Check master first** (03/12/2026, after a published number was reused): before the first commit of a round or a fix, `git fetch origin` and `git show origin/master:manifest.json`; if master already has the branch's number (round merged), start a new round (`rodada/v<next>`) at once.
- **Local `master` = `origin/master`** (06/12/2026, user): it only gets `git pull --ff-only`; never merge into it locally. If the user asks for a merge into local master, warn first and offer the pull request. Git hooks `pre-commit`, `pre-merge-commit`, `pre-push` in `.git/hooks` block it (not versioned: recreate on a new clone; undo = delete the file).
- **Never commit on `master`** nor push to it (25/11/2026, user): branch + pull request, flow in `programacao.md`, "Pull requests" (its `main` is `master` here). **A merge with a new version makes Mozilla sign and update everybody's extension:** say so when asking for the merge; the user tests before it with `npm run rodar-sei`.

## Rounds and commits

- **The round branch lives in the folder the user has open** (18/12/2026): the editor and `npm run rodar-sei` use that folder, so the version tested is the one checked out there. A branch created in another folder or worktree is invisible to the editor and the test browser keeps the old version. Create it with `git switch -c rodada/vX.Y.Z` in the open folder; use a worktree only when the user asks for several specs at once, and then say which folder to open. Before saying "ready to test", run `git branch --show-current` and `grep '"version"' manifest.json` in the open folder.

- **One round = one pull request = one version = one signing** (26/11/2026, user): Mozilla takes long to sign and more changes always follow, so the work of a round (stages, test fixes, small changes) piles up on one branch `rodada/vX.Y.Z` with **one version number** (middle +1 if the round has a new improvement, else last +1). Pull requests already open are merged into it (their versions and test numbers renumbered) and closed pointing to it. Only the end of the round goes to master, after the user tests with `npm run rodar-sei`. An urgent fix may go alone.
- **No version, no signing:** what does not go into the extension: docs (`.md`, `docs/`, `.claude/`), `.github/`, `testes/`, `package.json` and `package-lock.json` (commit "docs: …", "ci: …", "test: …" or "chore: …").
- **Few commits** (02/12/2026, user; replaces the rule of 25/11/2026 "commit after every change"): a new commit only for a **different feature or stage**, or when the previous commit **was already pushed** to GitHub. Fixes and adjustments to a feature whose commit was not pushed yet go into that same commit (`git commit --amend`, or fold them in before the push), with their docs and tests; never one commit per fix. Still commit (or amend) in the same reply, so nothing is lost, and commit pending changes before each stage or round.
- **Commit prefix = the version in `manifest.json` at that commit** (08/12/2026, user; before this, docs and test commits of round `rodada/v0.54.1` kept the branch name's number "v0.54.1" while the manifest went up to 0.54.5): the number is read from `manifest.json` (`grep '"version"' manifest.json`) just before each commit, **never copied from the branch name, from the previous commit or from memory**. The branch name `rodada/vX.Y.Z` is only a label: it keeps the round's first number while the versions go up. If the manifest is still equal to master's (nothing changed in the extension yet), the commit has **no** version prefix (`docs: …`, `test: …`). A change that goes into the extension bumps the manifest in the same commit. Checked by `npm run conferir-commits` (all commits of `origin/master..HEAD`; run it before every pull request and when merging a worktree) and by the local hook `.git/hooks/commit-msg` (refuses a wrong prefix; not versioned, recreate on a new clone: `printf '#!/bin/sh\nnode scripts/conferir-commits.js "$1"\n' > .git/hooks/commit-msg && chmod +x .git/hooks/commit-msg`; undo = delete the file).
- Commit format **"vX.Y.Z: type: short summary"** (e.g. "v0.1.3: feat: procurar atualização na janela"); types in `programacao.md`. Check in `git status` that nothing from `ferramentas-de-teste/`, keys or `.xpi` got in.

## Rules that were in AGENTS.md (full text, moved 07/12/2026)

- Not the owner (a fork): read `CONTRIBUTING.md` first.
- Version `0.MIDDLE.LAST`, only in `manifest.json` plus a line in `docs/historico.md`: greater than **master's**, usually the next one (skipping numbers is allowed since 04/12/2026; the pull request check only refuses a version not greater than master's) (`git fetch origin` + `git show origin/master:manifest.json` before the first commit of a round; a merged number is never reused). Middle +1 at the first stage of a new improvement, otherwise last +1. Docs, `.github/`, `testes/`, `package*.json` get no version.
- **Never commit on or push to `master`.** **No push and no pull request unless the user asks** (03/12/2026, user; wins over `programacao.md` and the commands), after testing locally with `npm run rodar-sei`. Merge only when the user says so; say it makes Mozilla sign and update everybody's extension.
- One round = one branch `rodada/vX.Y.Z` = one version = one signing. Few commits: fixes to an unpushed commit go into it (`--amend`). Format "vX.Y.Z: type: short summary"; nothing from `ferramentas-de-teste/`, keys or `.xpi`.
- Detail (forks, renumbering, before a pull request): `docs/versao-e-git.md`.
