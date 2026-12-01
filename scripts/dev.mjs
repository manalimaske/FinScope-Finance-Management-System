// Starts the API server and the Vite client together and stops both when either exits.
import { spawn, spawnSync } from 'node:child_process';

const isWindows = process.platform === 'win32';

const apps = [
  { name: 'server', workspace: 'server' },
  { name: 'client', workspace: 'client' },
];

const children = apps.map(({ name, workspace }) => {
  const child = spawn('npm', ['run', 'dev', '--workspace', workspace], {
    stdio: ['inherit', 'pipe', 'pipe'],
    shell: isWindows,
    // On POSIX each app gets its own process group so the whole group can be stopped.
    detached: !isWindows,
  });
  const prefix = `[${name}]`;
  const forward = (stream, target) => {
    let buffered = '';
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => {
      buffered += chunk;
      const lines = buffered.split(/\r?\n/);
      buffered = lines.pop();
      for (const line of lines) target.write(`${prefix} ${line}\n`);
    });
  };
  forward(child.stdout, process.stdout);
  forward(child.stderr, process.stderr);
  return child;
});

/**
 * Stops an app and everything it started. Killing only `child` is not enough: npm runs
 * the app through a shell, and the real node process would be left running.
 */
function stopTree(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  if (isWindows) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      child.kill('SIGTERM');
    }
  }
}

let stopping = false;
const stopAll = (exitCode) => {
  if (stopping) return;
  stopping = true;
  children.forEach(stopTree);
  process.exitCode = exitCode;
};

for (const child of children) {
  child.on('exit', (code) => stopAll(code ?? 0));
}
process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
process.on('exit', () => children.forEach(stopTree));
