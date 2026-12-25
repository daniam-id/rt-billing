import { existsSync, readFileSync, rmSync } from 'node:fs';
import { stopApi } from './process';
import { stateFile, type E2eState } from './state';

export default async function globalTeardown(): Promise<void> {
  if (!existsSync(stateFile)) return;
  let state: E2eState;
  try {
    state = JSON.parse(readFileSync(stateFile, 'utf8')) as E2eState;
  } catch {
    rmSync(stateFile, { force: true });
    return;
  }
  if (state.apiPid) await stopApi(state.apiPid);
  rmSync(state.directory, { recursive: true, force: true });
  rmSync(stateFile, { force: true });
}
