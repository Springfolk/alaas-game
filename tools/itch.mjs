// Builds the game for itch.io and pushes it with butler (docs/release.md): npm run itch [-- --dry-run]
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const OUT = '.cache/itch', TARGET = 'springfolk/alaas:html5';
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const run = (cmd, args, env) => execFileSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } });

try { execFileSync('butler', ['version'], { stdio: 'ignore' }); } catch { console.error('butler is not on the PATH: docs/release.md'); process.exit(1); }
run('npx', ['vite', 'build', '--outDir', OUT, '--emptyOutDir'], { BASE: './' }); // relative paths: itch.io's folder changes
run('butler', ['push', OUT, TARGET, '--userversion', version, '--ignore', '.DS_Store', ...process.argv.slice(2)]);
