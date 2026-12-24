// Run on NPsprout's approved worker host. This never changes the app's git remotes.
import { spawnSync } from 'node:child_process';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const cwd = dirname(fileURLToPath(import.meta.url));
function run(args) {
  const p = spawnSync('docker', args, { cwd, stdio: 'inherit' });
  if (p.error || p.status !== 0) process.exit(p.status || 1);
}
run(['info', '--format', '{{.ServerVersion}}']);
if (process.argv.includes('--check')) process.exit(0);
for (const part of ['bulk', 'maps', 'reacher', 'worker']) run(['build', '-f', `Dockerfile.${part}`, '-t', `npsprout-leadgen-${part}:local`, '.']);
console.log('Repository images built. Configure host secrets and HTTPS ingress, then explicitly start compose. Image build does not mean the services are running.');
