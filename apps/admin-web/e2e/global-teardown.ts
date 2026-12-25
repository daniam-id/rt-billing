import { existsSync, readFileSync, rmSync } from 'node:fs';
import { stateFile, type E2eState } from './state';

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export default async function globalTeardown(): Promise<void> {
  if (!existsSync(stateFile)) return;
  const state = JSON.parse(readFileSync(stateFile, 'utf8')) as E2eState;
  if (state.apiPid) {
    try {
      process.kill(-state.apiPid, 'SIGTERM');
    } catch {
      try { process.kill(state.apiPid, 'SIGTERM'); } catch { /* already gone */ }
    }
    const deadline = Date.now() + 5000;
    while (alive(state.apiPid) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (alive(state.apiPid)) {
      try {
        process.kill(-state.apiPid, 'SIGKILL');
      } catch {
        try { process.kill(state.apiPid, 'SIGKILL'); } catch { /* already gone */ }
      }
    }
  }
  rmSync(state.directory, { recursive: true, force: true });
  rmSync(stateFile, { force: true });
}
