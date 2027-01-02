import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { after, test } from 'node:test';
import zlib from 'node:zlib';
import { testDatabase } from './database';

const dispose = testDatabase();
const apiRoot = path.resolve(__dirname, '..');
const children = new Set<ChildProcess>();

after(() => {
  for (const child of children) if (child.exitCode === null) child.kill('SIGKILL');
  dispose();
});

function startChild() {
  const child = spawn(process.execPath, ['--import', 'tsx', path.join(__dirname, 'child-server.ts')], {
    cwd: apiRoot,
    env: process.env,
  });
  children.add(child);
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk: Buffer) => { stdout += chunk.toString('utf8'); });
  child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString('utf8'); });
  const ready = new Promise<number>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`child did not start: ${stdout} ${stderr}`)), 20000);
    const onData = () => {
      const match = stdout.match(/READY (\d+)/);
      if (match) {
        clearTimeout(timer);
        child.stdout.off('data', onData);
        resolve(Number(match[1]));
      }
    };
    child.stdout.on('data', onData);
    child.once('exit', (code, signal) => {
      clearTimeout(timer);
      reject(new Error(`child exited before ready code=${code} signal=${signal}: ${stderr}`));
    });
  });
  return { child, ready, stderr: () => stderr };
}

function sendRaw(port: number, pathName: string, headers: Record<string, string>, write: (req: http.ClientRequest) => void) {
  return new Promise<{ status?: number; body?: string; error?: string }>((resolve) => {
    const req = http.request({
      host: '127.0.0.1',
      port,
      method: 'POST',
      path: pathName,
      agent: false,
      headers: { 'Content-Type': 'application/json', ...headers },
    }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => { text += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body: text }));
      res.on('error', (error) => resolve({ error: String(error) }));
    });
    req.on('error', (error) => resolve({ error: String(error) }));
    req.setTimeout(5000, () => {
      req.destroy();
      resolve({ error: 'timeout' });
    });
    write(req);
  });
}

function waitForExit(child: ChildProcess, ms: number): Promise<{ code: number | null; signal: NodeJS.Signals | null } | null> {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve({ code: child.exitCode, signal: child.signalCode });
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    child.once('exit', (code, signal) => {
      clearTimeout(timer);
      resolve({ code, signal });
    });
  });
}

const loginBody = Buffer.from(JSON.stringify({ username: 'nobody@example.test', password: 'wrong-password-123' }));
const gzip = zlib.gzipSync(loginBody);
const trailing = Buffer.alloc(100 * 1024, 0x58);
const payload = Buffer.concat([gzip, Buffer.from([0x00]), trailing]);

for (const mode of ['one-shot', 'write-then-trailing'] as const) {
  test(`compressed JSON body with trailing bytes (${mode}) is rejected without crashing the API process`, async () => {
    const { child, ready, stderr } = startChild();
    try {
      const port = await ready;
      const result = await sendRaw(port, '/api/v1/auth/login', { 'Content-Encoding': 'gzip', 'Content-Length': String(payload.length) }, (req) => {
        if (mode === 'one-shot') {
          req.end(payload);
        } else {
          req.write(Buffer.concat([gzip, Buffer.from([0x00])]));
          setTimeout(() => req.end(trailing), 10);
        }
      });
      assert.equal(result.error, undefined, `request failed: ${result.error}`);
      assert.ok(result.status !== undefined && result.status < 500, `unexpected status ${result.status}: ${result.body}`);
      const exit = await waitForExit(child, 500);
      assert.equal(exit, null, `child exited after ${mode}: ${JSON.stringify(exit)} stderr=${stderr()}`);
      const followUp = await fetch(`http://127.0.0.1:${port}/api/v1/auth/registration`);
      assert.equal(followUp.status, 200);
    } finally {
      if (child.exitCode === null) child.kill('SIGKILL');
    }
  });
}
