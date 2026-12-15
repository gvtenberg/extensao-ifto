#!/usr/bin/env node
// Limpa branches que já estão 100% dentro de origin/master.
// Uso:
//   node scripts/limpar-branches.js            (só mostra o que apagaria)
//   node scripts/limpar-branches.js --apagar   (apaga e grava o arquivo de desfazer)
// Nunca apaga: master, a branch atual, branches abertas em worktree, docs/acumulado.
// Desfazer: o arquivo .git/desfazer-limpeza-<data>.sh recria cada branch no mesmo commit.
const { execFileSync } = require('child_process');
const fs = require('fs');

const apagar = process.argv.includes('--apagar');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const lista = (texto) => texto.split('\n').map((l) => l.trim()).filter(Boolean);

git('fetch', '--prune', '-q', 'origin');

const atual = git('rev-parse', '--abbrev-ref', 'HEAD');
const emWorktree = lista(git('worktree', 'list', '--porcelain'))
  .filter((l) => l.startsWith('branch '))
  .map((l) => l.replace('branch refs/heads/', '').replace('branch ', ''));
const protegidas = new Set(['master', 'main', 'docs/acumulado', atual, ...emWorktree]);

const sha = (ref) => git('rev-parse', ref);
const locais = lista(git('branch', '--merged', 'origin/master', '--format=%(refname:short)'))
  .filter((b) => !protegidas.has(b))
  .map((b) => ({ tipo: 'local', nome: b, sha: sha(b) }));
const remotas = lista(git('branch', '-r', '--merged', 'origin/master', '--format=%(refname:short)'))
  .filter((b) => b.startsWith('origin/') && b !== 'origin/HEAD' && b !== 'origin')
  .map((b) => b.slice('origin/'.length))
  .filter((b) => !protegidas.has(b))
  .map((b) => ({ tipo: 'remota', nome: b, sha: sha('origin/' + b) }));

const todas = [...locais, ...remotas];
if (!todas.length) {
  console.log('Nada para apagar: nenhuma branch fora a master está 100% dentro de origin/master.');
  process.exit(0);
}
console.log(apagar ? 'Apagando:' : 'Apagaria (rode com --apagar para apagar):');
for (const b of todas) console.log(`  ${b.tipo.padEnd(6)} ${b.nome}  (${b.sha.slice(0, 7)})`);
if (!apagar) process.exit(0);

const data = new Date().toISOString().slice(0, 10);
const arquivo = `${git('rev-parse', '--git-dir')}/desfazer-limpeza-${data}.sh`;
const linhas = ['#!/bin/sh', '# Recria as branches apagadas (cada uma no mesmo commit).'];
// Nome de branch pode ter $ ; ( ): vai entre aspas simples para o shell não executar nada.
const aspas = texto => `'${texto.replace(/'/g, `'\\''`)}'`;
for (const b of todas) {
  linhas.push(b.tipo === 'local'
    ? `git branch ${aspas(b.nome)} ${b.sha}`
    : `git push origin ${aspas(`${b.sha}:refs/heads/${b.nome}`)}`);
}
fs.appendFileSync(arquivo, linhas.join('\n') + '\n');
console.log(`Arquivo para desfazer: ${arquivo}`);

for (const b of todas) {
  try {
    if (b.tipo === 'local') git('branch', '-d', b.nome);
    else git('push', 'origin', '--delete', b.nome);
  } catch (e) {
    console.log(`  Não consegui apagar ${b.tipo} ${b.nome}: ${String(e.message).split('\n')[0]}`);
  }
}
console.log('Pronto.');
