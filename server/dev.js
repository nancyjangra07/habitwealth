const { spawn } = require('node:child_process');
const path = require('node:path');

const nodeBin = process.execPath;
const viteBin = path.join(process.cwd(), 'node_modules', 'vite', 'bin', 'vite.js');

const procs = [
  spawn(nodeBin, ['--watch', 'server/index.js'], { stdio: 'inherit' }),
  spawn(nodeBin, [viteBin], { stdio: 'inherit' }),
];

function shutdown() {
  for (const p of procs) {
    if (!p.killed) p.kill();
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
