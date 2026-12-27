import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { test } from 'node:test';

const apiRoot = path.resolve(__dirname, '..');
const script =
  "import('./src/config/env').then((m) => { const mod = m.env ? m : m.default; console.log(JSON.stringify({ REGISTRATION_OPEN: mod.env.REGISTRATION_OPEN, WEB_URL: mod.env.WEB_URL, TRUST_PROXY: mod.env.TRUST_PROXY })); })";

function runEnv(overrides: Record<string, string | undefined>) {
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    NODE_ENV: 'test',
    DATABASE_URL: 'file:./test.db',
    JWT_SECRET: 'synthetic-test-signing-key-only',
    REGISTRATION_OPEN: 'false',
    WEB_URL: 'http://localhost:3000',
    SMTP_URL: '',
    MAIL_FROM: '',
    TRUST_PROXY: '0',
    ...overrides,
  };
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) env[key] = '';
  }
  return spawnSync(process.execPath, ['--import', 'tsx', '-e', script], {
    cwd: apiRoot,
    env,
    encoding: 'utf8',
  });
}

function parsedOutput(result: ReturnType<typeof runEnv>) {
  assert.equal(result.status, 0, result.stderr);
  const line = result.stdout.trim().split('\n').pop();
  assert.ok(line, result.stdout);
  return JSON.parse(line) as { REGISTRATION_OPEN: boolean; WEB_URL: string; TRUST_PROXY: number };
}

function assertInvalid(result: ReturnType<typeof runEnv>, field: string, message: string) {
  assert.notEqual(result.status, 0, `expected invalid config for ${field}`);
  assert.match(result.stderr, /Invalid environment variables/);
  assert.ok(result.stderr.includes(message), `stderr should include "${message}": ${result.stderr}`);
  assert.ok(result.stderr.includes(field), `stderr should include field "${field}": ${result.stderr}`);
}

const production = {
  NODE_ENV: 'production',
  REGISTRATION_OPEN: 'true',
  SMTP_URL: 'smtp://user:pass@mail.example.test:587',
  MAIL_FROM: 'RT-Billing <no-reply@example.test>',
  WEB_URL: 'https://app.example.test',
};

test('production with open registration requires SMTP_URL, MAIL_FROM and an explicit https WEB_URL', () => {
  assert.equal(runEnv(production).status, 0);
  assertInvalid(
    runEnv({ ...production, SMTP_URL: undefined }),
    'SMTP_URL',
    'SMTP_URL is required when registration is open in production'
  );
  assertInvalid(
    runEnv({ ...production, MAIL_FROM: undefined }),
    'MAIL_FROM',
    'MAIL_FROM is required when SMTP_URL is set'
  );
  assertInvalid(
    runEnv({ ...production, WEB_URL: undefined }),
    'WEB_URL',
    'String must contain at least 1 character(s)'
  );
  assertInvalid(
    runEnv({ ...production, WEB_URL: 'http://app.example.test' }),
    'WEB_URL',
    'WEB_URL must be an explicit https URL when registration is open in production'
  );
});

test('SMTP_URL requires MAIL_FROM even when registration is closed', () => {
  assert.equal(runEnv({ NODE_ENV: 'production', SMTP_URL: production.SMTP_URL, MAIL_FROM: production.MAIL_FROM }).status, 0);
  assertInvalid(
    runEnv({ NODE_ENV: 'production', SMTP_URL: production.SMTP_URL }),
    'MAIL_FROM',
    'MAIL_FROM is required when SMTP_URL is set'
  );
});

test('registration is closed by default and accepts only true or false', () => {
  assert.equal(parsedOutput(runEnv({ NODE_ENV: 'production' })).REGISTRATION_OPEN, false);
  assert.equal(parsedOutput(runEnv({ REGISTRATION_OPEN: 'true' })).REGISTRATION_OPEN, true);
  assertInvalid(
    runEnv({ REGISTRATION_OPEN: 'yes' }),
    'REGISTRATION_OPEN',
    "Invalid enum value. Expected 'true' | 'false', received 'yes'"
  );
});

test('WEB_URL drops trailing slashes and TRUST_PROXY defaults to 0', () => {
  const defaults = parsedOutput(runEnv({}));
  assert.equal(defaults.WEB_URL, 'http://localhost:3000');
  assert.equal(defaults.TRUST_PROXY, 0);
  const overridden = parsedOutput(runEnv({ WEB_URL: 'https://app.example.test///', TRUST_PROXY: '2' }));
  assert.equal(overridden.WEB_URL, 'https://app.example.test');
  assert.equal(overridden.TRUST_PROXY, 2);
});

test('SMTP_URL must be a URL with smtp scheme', () => {
  assertInvalid(
    runEnv({ NODE_ENV: 'production', SMTP_URL: 'smtp', MAIL_FROM: production.MAIL_FROM }),
    'SMTP_URL',
    'SMTP_URL must start with smtp:// or smtps://'
  );
});
