// Runs Jest with native ES module support from the current workspace.
// Jest needs Node's --experimental-vm-modules flag to load ESM test files.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(path.join(process.cwd(), 'package.json'));
const jestPackagePath = require.resolve('jest/package.json');
const { bin } = require(jestPackagePath);
const jestBin = path.join(path.dirname(jestPackagePath), typeof bin === 'string' ? bin : bin.jest);

const child = spawn(
  process.execPath,
  [
    '--experimental-vm-modules',
    '--no-warnings=ExperimentalWarning',
    jestBin,
    ...process.argv.slice(2),
  ],
  { stdio: 'inherit' },
);

child.on('exit', (code, signal) => {
  process.exitCode = signal ? 1 : (code ?? 1);
});
