import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { stopApi } from './process';
import { API_ORIGIN, WEB_ORIGIN, stateFile, type E2eState } from './state';

export default async function globalSetup(): Promise<void> {
  if (existsSync(stateFile)) {
    try {
      const previous = JSON.parse(readFileSync(stateFile, 'utf8')) as E2eState;
      if (previous.apiPid) await stopApi(previous.apiPid);
      if (previous.directory) rmSync(previous.directory, { recursive: true, force: true });
    } catch { /* ignore stale state */ }
    rmSync(stateFile, { force: true });
  }

  const directory = mkdtempSync(path.join(tmpdir(), 'rt-billing-e2e-'));
  const apiLog = path.join(directory, 'api.log');
  const apiDir = path.resolve(__dirname, '../../api-server');
  const env = {
    ...process.env,
    NODE_ENV: 'test',
    PORT: '3413',
    DATABASE_URL: `file:${path.join(directory, 'ledger.db')}`,
    JWT_SECRET: randomBytes(32).toString('hex'),
    CORS_ORIGIN: WEB_ORIGIN,
    WEB_URL: WEB_ORIGIN,
    REGISTRATION_OPEN: 'true',
    SMTP_URL: '',
    MAIL_FROM: '',
    TRUST_PROXY: '0',
  };

  let child: ReturnType<typeof spawn> | undefined;
  try {
    const prismaCli = require.resolve('prisma/build/index.js');
    execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
      cwd: apiDir, env, stdio: 'pipe',
    });
    writeFileSync(apiLog, '');
    child = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
      cwd: apiDir, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout?.on('data', (chunk: Buffer) => appendFileSync(apiLog, chunk));
    child.stderr?.on('data', (chunk: Buffer) => appendFileSync(apiLog, chunk));
    let exitCode: number | null = null;
    child.once('exit', (code) => { exitCode = code; });
    child.once('error', () => { exitCode = -1; });
    child.unref();
    if (!child.pid) throw new Error('API process did not start');
    writeFileSync(stateFile, JSON.stringify({ directory, apiLog, apiPid: child.pid } satisfies E2eState));

    const deadline = Date.now() + 60000;
    while (Date.now() < deadline) {
      if (exitCode !== null) {
        throw new Error(`API exited early (${exitCode}):\n${readFileSync(apiLog, 'utf8')}`);
      }
      try {
        const response = await fetch(`${API_ORIGIN}/health`, { signal: AbortSignal.timeout(2000) });
        if (response.ok) return;
      } catch { /* not ready yet */ }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error(`API readiness timeout:\n${readFileSync(apiLog, 'utf8')}`);
  } catch (error) {
    if (child?.pid) await stopApi(child.pid);
    rmSync(directory, { recursive: true, force: true });
    rmSync(stateFile, { force: true });
    throw error;
  }
}
