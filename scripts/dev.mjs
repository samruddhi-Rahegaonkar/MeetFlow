import { spawn } from 'node:child_process';

const apiPort = process.env.PORT || '3001';
const webPort = process.env.VITE_PORT || '5173';
const api = spawn(process.execPath, ['--env-file=.env', 'server/index.js'], {
  stdio: 'inherit',
  env: { ...process.env, PORT: apiPort }
});
const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '0.0.0.0'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    PORT: apiPort,
    VITE_PORT: webPort,
    VITE_API_PROXY_TARGET: process.env.VITE_API_PROXY_TARGET || `http://localhost:${apiPort}`
  }
});

let stopping = false;
function shutdown(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of [api, vite]) {
    if (child.exitCode === null && !child.killed) child.kill('SIGTERM');
  }
  const timeout = setTimeout(() => {
    for (const child of [api, vite]) {
      if (child.exitCode === null && child.pid) child.kill('SIGKILL');
    }
  }, 5000);
  timeout.unref();
}

for (const [name, child] of [['API server', api], ['Vite server', vite]]) {
  child.once('error', error => {
    console.error(`${name} could not start: ${error.message}`);
    shutdown(1);
  });
  child.once('exit', (code, signal) => {
    if (stopping) return;
    if (code !== 0) console.error(`${name} exited with code ${code ?? signal ?? 'unknown'}.`);
    shutdown(code === 0 ? 0 : 1);
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
