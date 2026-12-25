import { tmpdir } from 'node:os';
import path from 'node:path';

export const WEB_ORIGIN = 'http://127.0.0.1:3412';
export const API_ORIGIN = 'http://127.0.0.1:3413';
export const stateFile = path.join(tmpdir(), 'rt-billing-e2e-state.json');

export interface E2eState {
  directory: string;
  apiLog: string;
  apiPid: number;
}
