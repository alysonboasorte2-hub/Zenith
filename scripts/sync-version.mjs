// Lê a versão do jogo (const VERSION='0.18' em jogo/index.html)
// e coloca no package.json como 0.18.0. É ela que decide se sai um lançamento novo.
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';

const html = readFileSync('jogo/index.html', 'utf8');
const m = html.match(/const\s+VERSION\s*=\s*['"]([0-9]+(?:\.[0-9]+){1,2})['"]/);
if (!m) { console.error('Não achei const VERSION no jogo/index.html'); process.exit(1); }
const parts = m[1].split('.');
const pkg0 = JSON.parse(readFileSync('package.json', 'utf8'));
// Mudança só do app (ícone, instalador) sem versão nova do jogo: package.json "zenithPatch": {"0.29": 1} gera 0.29.1.
const patch = (pkg0.zenithPatch || {})[m[1]];
while (parts.length < 3) parts.push(parts.length === 2 && patch ? String(patch) : '0');
const version = parts.join('.');

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
pkg.version = version;
writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n');
console.log('Versão do jogo:', version);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\n`);
