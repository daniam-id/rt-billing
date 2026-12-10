import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export function testDatabase() {
  const directory = mkdtempSync(path.join(tmpdir(), 'rt-billing-test-'));
  process.env.DATABASE_URL = `file:${path.join(directory, 'ledger.db')}`;
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'synthetic-test-signing-key-only';
  process.env.JWT_EXPIRES_IN = '1h';
  const prismaCli = require.resolve('prisma/build/index.js');
  execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    cwd: path.resolve(__dirname, '..'), env: process.env, stdio: 'pipe',
  });
  return () => rmSync(directory, { recursive: true, force: true });
}
