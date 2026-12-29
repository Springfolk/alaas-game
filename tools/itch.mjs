// Builds the game for itch.io and pushes it with butler (docs/release.md): npm run itch [-- --dry-run]
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';

const OUT = '.cache/itch', TARGET = 'springfolk/alaas:html5';
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const run = (cmd, args, env) => execFileSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } });

try { execFileSync('butler', ['version'], { stdio: 'ignore' }); } catch { console.error('butler is not on the PATH: docs/release.md'); process.exit(1); }
run('npx', ['vite', 'build', '--outDir', OUT, '--emptyOutDir'], { BASE: './', ONE_CHUNK: '1' }); // relative paths: itch.io's folder changes
const files = readdirSync(OUT, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && e.name !== '.DS_Store').length;
console.log(`${files} files`);
if (files > 1000) { console.error('itch.io takes 1000 files at most: docs/release.md'); process.exit(1); }
run('butler', ['push', OUT, TARGET, '--userversion', version, '--ignore', '.DS_Store', ...process.argv.slice(2)]);
