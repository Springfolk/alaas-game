// Builds the game for itch.io and pushes it with butler (docs/release.md): npm run itch [-- --dry-run]
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';

const OUT = '.cache/itch', TARGET = 'springfolk/alaas:html5';
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const run = (cmd, args, env) => execFileSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } });

try { execFileSync('butler', ['version'], { stdio: 'ignore' }); } catch { console.error('butler is not on the PATH: docs/release.md'); process.exit(1); }
run('npx', ['vite', 'build', '--outDir', OUT, '--emptyOutDir'], { BASE: './', FEW_FILES: '1' }); // relative paths: itch.io's folder changes
const count = readdirSync(OUT, { recursive: true }).filter((f) => !f.endsWith('.DS_Store')).length; // (itch.io counts the folders too)
console.log(`${count} files and folders`);
if (count > 1000) { console.error('itch.io takes 1000 files and folders at most: docs/release.md'); process.exit(1); }
run('butler', ['push', OUT, TARGET, '--userversion', version, '--ignore', '.DS_Store', ...process.argv.slice(2)]);
