import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { testDatabase } from './database';

const dispose = testDatabase();
const apiRoot = path.resolve(__dirname, '..');
const children = new Set<ChildProcess>();
let sendMail: typeof import('../src/lib/mailer').sendMail;
let setMailTransport: typeof import('../src/lib/mailer').setMailTransport;

before(async () => {
  ({ sendMail, setMailTransport } = await import('../src/lib/mailer'));
});

after(() => {
  for (const child of children) if (child.exitCode === null) child.kill('SIGKILL');
  dispose();
});

async function captureLogs<T>(run: () => Promise<T>): Promise<{ result: T; logs: string[] }> {
  const logs: string[] = [];
  const originalError = console.error;
  const originalWarn = console.warn;
  const originalLog = console.log;
  const capture = (...args: unknown[]) => {
    logs.push(args.map((arg) => typeof arg === 'string' ? arg : JSON.stringify(arg)).join(' '));
  };
  console.error = capture;
  console.warn = capture;
  console.log = capture;
  try {
    const result = await run();
    return { result, logs };
  } finally {
    console.error = originalError;
    console.warn = originalWarn;
    console.log = originalLog;
  }
}

test('mail failure logs omit recipient, subject, RT name, token and raw error message', async () => {
  const recipient = 'rahasia-penerima@example.test';
  const subject = 'Buat password RT-Billing untuk RT Rahasia';
  const token = 'SECRET-TOKEN-XYZ';

  const syncFailure = await captureLogs(async () => {
    setMailTransport(() => {
      throw Object.assign(new Error(`SMTP rejected ${recipient} for ${subject}`), { code: 'EAUTH' });
    });
    sendMail({ to: recipient, subject, text: `token ${token}`, purpose: 'password', userId: 'user-123' });
    await new Promise((resolve) => setImmediate(resolve));
  });
  const syncLog = syncFailure.logs.join('\n');
  assert.ok(syncLog.includes('[mail] failed'), syncLog);
  assert.ok(syncLog.includes('EAUTH'), syncLog);
  assert.ok(syncLog.includes('password'), syncLog);
  assert.ok(syncLog.includes('user-123'), syncLog);
  assert.ok(!syncLog.includes(recipient), syncLog);
  assert.ok(!syncLog.includes('RT Rahasia'), syncLog);
  assert.ok(!syncLog.includes('Buat password'), syncLog);
  assert.ok(!syncLog.includes(token), syncLog);
  assert.ok(!syncLog.includes('SMTP rejected'), syncLog);

  const asyncFailure = await captureLogs(async () => {
    setMailTransport(async () => {
      throw Object.assign(new Error(`delivery failed for ${recipient}`), { code: 'ECONNECTION' });
    });
    sendMail({ to: recipient, subject, text: `token ${token}`, purpose: 'email', userId: 'user-456' });
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
  });
  const asyncLog = asyncFailure.logs.join('\n');
  assert.ok(asyncLog.includes('[mail] failed'), asyncLog);
  assert.ok(asyncLog.includes('ECONNECTION'), asyncLog);
  assert.ok(asyncLog.includes('email'), asyncLog);
  assert.ok(asyncLog.includes('user-456'), asyncLog);
  assert.ok(!asyncLog.includes(recipient), asyncLog);
  assert.ok(!asyncLog.includes('RT Rahasia'), asyncLog);
  assert.ok(!asyncLog.includes(token), asyncLog);
  assert.ok(!asyncLog.includes('delivery failed'), asyncLog);
});

test('production morgan access logs escape Unicode line separators and quotes in headers', async () => {
  const child = spawn(process.execPath, ['--import', 'tsx', path.join(__dirname, 'child-server.ts')], {
    cwd: apiRoot,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      JWT_SECRET: 'synthetic-production-signing-key-123456',
      REGISTRATION_OPEN: 'false',
      WEB_URL: 'https://app.example.test',
      CORS_ORIGIN: 'https://app.example.test',
      SMTP_URL: '',
      MAIL_FROM: '',
      TRUST_PROXY: '0',
    },
  });
  children.add(child);
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk: Buffer) => { stdout += chunk.toString('utf8'); });
  child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString('utf8'); });
  try {
    const port = await new Promise<number>((resolve, reject) => {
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
    const sendRaw = (headerValue: Buffer) => new Promise<void>((resolve, reject) => {
      const socket = net.connect(port, '127.0.0.1', () => {
        socket.write(Buffer.concat([
          Buffer.from('GET /api/v1/auth/registration HTTP/1.1\r\nHost: 127.0.0.1\r\nUser-Agent: '),
          headerValue,
          Buffer.from('\r\nConnection: close\r\n\r\n'),
        ]));
      });
      socket.on('data', () => undefined);
      socket.on('end', () => resolve());
      socket.on('error', reject);
      socket.setTimeout(5000, () => { socket.destroy(); resolve(); });
    });
    await sendRaw(Buffer.concat([Buffer.from('audit-agent'), Buffer.from([0x85]), Buffer.from('forged-entry')]));
    await sendRaw(Buffer.from('audit-agent"forged-entry'));
    await new Promise((resolve) => setTimeout(resolve, 500));
    child.kill('SIGKILL');
    await new Promise<void>((resolve) => child.once('exit', () => resolve()));
    assert.ok(!stdout.includes('\u0085'), 'raw U+0085 must not appear in access logs');
    assert.ok(!stdout.includes('\u2028') && !stdout.includes('\u2029'), 'raw line separators must not appear');
    const requestLines = stdout.split('\n').filter((line) => line.includes('GET /api/v1/auth/registration'));
    assert.equal(requestLines.length, 2, stdout);
    assert.ok(requestLines.some((line) => line.includes('audit-agent\\u0085forged-entry')), stdout);
    assert.ok(requestLines.some((line) => line.includes('audit-agent\\"forged-entry')), stdout);
    const segments = stdout.split(/\r?\n|\u0085|\u2028|\u2029/).filter((line) => line.includes('forged-entry'));
    assert.equal(segments.length, 2, 'forged header must not split into extra log records');
  } finally {
    if (child.exitCode === null) child.kill('SIGKILL');
  }
});
