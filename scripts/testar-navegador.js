// Roda os testes no navegador com quantos ao mesmo tempo o computador aguenta:
// 8 (até uns 10 GB de RAM no total); menos com pouca RAM livre (~1 GB por Chromium) ou poucos processadores (dois terços deles); no mínimo 2.
// Para voltar ao jeito antigo (4 fixos): TESTES_PARALELOS=4 npm run testar-navegador
const os = require('os');
const fs = require('fs');
const { spawnSync } = require('child_process');

function ramLivreGB() {
  try {
    const m = fs.readFileSync('/proc/meminfo', 'utf8').match(/MemAvailable:\s+(\d+)/);
    if (m) return Number(m[1]) / 1024 / 1024;
  } catch (e) { /* fora do Linux */ }
  return os.freemem() / 1024 ** 3;
}

const porCpu = Math.floor(os.cpus().length * 2 / 3);
const porRam = Math.floor(ramLivreGB());
const calculado = Math.max(2, Math.min(8, porCpu, porRam));
const paralelos = Number(process.env.TESTES_PARALELOS) || calculado;
console.log(`Extensão IFTO: testes no navegador, ${paralelos} ao mesmo tempo (CPU ${porCpu}, RAM ${porRam} GB livres)`);

const r = spawnSync(process.execPath, [
  '--test', `--test-concurrency=${paralelos}`,
  '--test-reporter=./testes/navegador/relatorio.js',
  ...require('fs').readdirSync('testes/navegador').filter(f => f.endsWith('.navegador.js')).map(f => 'testes/navegador/' + f),
], { stdio: 'inherit' });
process.exit(r.status === null ? 1 : r.status);
