import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

const apiRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(apiRoot, '../..');
const script =
  "import('./src/config/env').then((m) => { const mod = m.env ? m : m.default; console.log(JSON.stringify({ REGISTRATION_OPEN: mod.env.REGISTRATION_OPEN, WEB_URL: mod.env.WEB_URL, CORS_ORIGIN: mod.env.CORS_ORIGIN, JWT_EXPIRES_IN: mod.env.JWT_EXPIRES_IN, TRUST_PROXY: mod.env.TRUST_PROXY })); })";
const ttlScript =
  "Promise.all([import('./src/config/env'), import('jsonwebtoken')]).then(([m, jwtMod]) => { const mod = m.env ? m : m.default; const jwt = jwtMod.default ?? jwtMod; const token = jwt.sign({ userId: 'x' }, mod.env.JWT_SECRET, { expiresIn: mod.env.JWT_EXPIRES_IN }); const decoded = jwt.decode(token); console.log(JSON.stringify({ JWT_EXPIRES_IN: mod.env.JWT_EXPIRES_IN, ttl: decoded.exp - decoded.iat })); })";
const placeholderSecret = 'change-me-in-production-use-a-long-random-string';

function baseEnv(overrides: Record<string, string | undefined>) {
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    NODE_ENV: 'test',
    DATABASE_URL: 'file:./test.db',
    JWT_SECRET: 'synthetic-test-signing-key-only',
    JWT_EXPIRES_IN: '24h',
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
  return env;
}

function runEnv(overrides: Record<string, string | undefined>) {
  return spawnSync(process.execPath, ['--import', 'tsx', '-e', script], {
    cwd: apiRoot,
    env: baseEnv(overrides),
    encoding: 'utf8',
  });
}

function parsedOutput(result: ReturnType<typeof runEnv>) {
  assert.equal(result.status, 0, result.stderr);
  const line = result.stdout.trim().split('\n').pop();
  assert.ok(line, result.stdout);
  return JSON.parse(line) as {
    REGISTRATION_OPEN: boolean;
    WEB_URL: string;
    CORS_ORIGIN: string;
    JWT_EXPIRES_IN: string | number;
    TRUST_PROXY: number;
  };
}

function runTtl(overrides: Record<string, string | undefined>) {
  return spawnSync(process.execPath, ['--import', 'tsx', '-e', ttlScript], {
    cwd: apiRoot,
    env: baseEnv(overrides),
    encoding: 'utf8',
  });
}

function assertInvalid(result: ReturnType<typeof runEnv>, field: string, message: string) {
  assert.notEqual(result.status, 0, `expected invalid config for ${field}`);
  assert.match(result.stderr, /Invalid environment variables/);
  assert.ok(result.stderr.includes(message), `stderr should include "${message}": ${result.stderr}`);
  assert.ok(result.stderr.includes(field), `stderr should include field "${field}": ${result.stderr}`);
}

test('repo root .env loads when cwd is apps/api-server', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'rt-billing-env-root-'));
  try {
    const configDir = path.join(directory, 'apps/api-server/src/config');
    mkdirSync(configDir, { recursive: true });
    copyFileSync(path.join(apiRoot, 'src/config/env.ts'), path.join(configDir, 'env.ts'));
    symlinkSync(path.join(repoRoot, 'node_modules'), path.join(directory, 'node_modules'), 'dir');
    writeFileSync(path.join(directory, '.env'), [
      'DATABASE_URL="file:./fixture.db"',
      'JWT_SECRET="synthetic-root-env-signing-key-123456"',
      'JWT_EXPIRES_IN="15m"',
      'WEB_URL="https://root-env.example.test/"',
      'REGISTRATION_OPEN="false"',
      'TRUST_PROXY="1"',
      '',
    ].join('\n'));
    const result = spawnSync(process.execPath, ['--import', 'tsx', '-e', script], {
      cwd: path.join(directory, 'apps/api-server'),
      env: { PATH: process.env.PATH, NODE_ENV: 'development' },
      encoding: 'utf8',
    });
    const parsed = parsedOutput(result);
    assert.equal(parsed.WEB_URL, 'https://root-env.example.test');
    assert.equal(parsed.JWT_EXPIRES_IN, '15m');
    assert.equal(parsed.TRUST_PROXY, 1);
    assert.equal(parsed.REGISTRATION_OPEN, false);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('JWT_EXPIRES_IN accepts durations of at least one second, normalizes bare seconds and rejects invalid values', () => {
  const expectedValue: Record<string, string | number> = { '3600': 3600 };
  const expectedTtl: Record<string, number> = {
    '24h': 86400, '15m': 900, '3600': 3600, '1.5h': 5400, '1s': 1, '1000ms': 1,
  };
  for (const value of ['24h', '15m', '1.5h', '7d', '1s', '1000ms', '2s', '1w', '1y', '3600']) {
    const parsed = parsedOutput(runEnv({ JWT_EXPIRES_IN: value }));
    assert.equal(parsed.JWT_EXPIRES_IN, expectedValue[value] ?? value);
    const result = runTtl({ JWT_EXPIRES_IN: value });
    assert.equal(result.status, 0, result.stderr);
    const line = result.stdout.trim().split('\n').pop();
    assert.ok(line, result.stdout);
    const parsedTtl = JSON.parse(line) as { JWT_EXPIRES_IN: string | number; ttl: number };
    assert.ok(parsedTtl.ttl >= 1, `token TTL for ${value} must be at least 1 second, got ${parsedTtl.ttl}`);
    if (value in expectedTtl) assert.equal(parsedTtl.ttl, expectedTtl[value], `unexpected token TTL for ${value}`);
  }
  for (const value of [
    '-1h', '-3600', '0', '0h', '0ms', '.0h', '0.0h', 'bogus', '1.5', '', '24x', 'h', '3600 s',
    '1ms', '500ms', '999ms', '0.5s', '.5s', '0.9s', '0.5ms', '0.01m', '0.0001h',
  ]) {
    assertInvalid(
      runEnv({ JWT_EXPIRES_IN: value }),
      'JWT_EXPIRES_IN',
      'JWT_EXPIRES_IN must be at least 1 second'
    );
  }
});

const productionSecret = 'synthetic-production-signing-key-123456';
const validProduction = {
  NODE_ENV: 'production',
  JWT_SECRET: productionSecret,
  WEB_URL: 'https://app.example.test',
  CORS_ORIGIN: 'https://app.example.test',
  TRUST_PROXY: '0',
  REGISTRATION_OPEN: 'false',
  SMTP_URL: '',
  MAIL_FROM: '',
};

test('production rejects the .env.example placeholder JWT_SECRET without echoing it', () => {
  const result = runEnv({ ...validProduction, JWT_SECRET: placeholderSecret });
  assertInvalid(result, 'JWT_SECRET', 'JWT_SECRET must not use the .env.example placeholder value in production');
  assert.ok(!result.stderr.includes(placeholderSecret), 'stderr must not echo the rejected secret');
  assert.ok(!result.stdout.includes(placeholderSecret), 'stdout must not echo the rejected secret');
  assert.equal(parsedOutput(runEnv({ NODE_ENV: 'development', JWT_SECRET: placeholderSecret })).JWT_EXPIRES_IN, '24h');
  assert.equal(parsedOutput(runEnv(validProduction)).JWT_EXPIRES_IN, '24h');
});

test('valid production configurations start with and without SMTP', () => {
  const withSmtp = parsedOutput(runEnv({
    ...validProduction,
    REGISTRATION_OPEN: 'true',
    SMTP_URL: 'smtp://user:pass@mail.example.test:587',
    MAIL_FROM: 'RT-Billing <no-reply@example.test>',
    WEB_URL: 'https://app.example.test/',
    CORS_ORIGIN: 'https://app.example.test, https://admin.example.test/',
  }));
  assert.equal(withSmtp.REGISTRATION_OPEN, true);
  assert.equal(withSmtp.WEB_URL, 'https://app.example.test');
  assert.equal(withSmtp.CORS_ORIGIN, 'https://app.example.test,https://admin.example.test');
  assert.equal(withSmtp.TRUST_PROXY, 0);

  const noMail = parsedOutput(runEnv(validProduction));
  assert.equal(noMail.REGISTRATION_OPEN, false);
  assert.equal(noMail.TRUST_PROXY, 0);
  assert.equal(parsedOutput(runEnv({ ...validProduction, TRUST_PROXY: '10' })).TRUST_PROXY, 10);

  for (const loopback of ['http://127.0.0.1:3000', 'http://localhost:3000', 'http://[::1]:3000']) {
    assert.equal(parsedOutput(runEnv({ ...validProduction, CORS_ORIGIN: loopback })).CORS_ORIGIN, loopback);
  }
});

test('production rejects weak secrets, invalid WEB_URL, invalid CORS_ORIGIN and invalid TRUST_PROXY', () => {
  assertInvalid(
    runEnv({ ...validProduction, JWT_SECRET: 's'.repeat(31) }),
    'JWT_SECRET',
    'JWT_SECRET must be at least 32 characters in production'
  );
  assertInvalid(
    runEnv({ ...validProduction, JWT_SECRET: 'short-secret' }),
    'JWT_SECRET',
    'JWT_SECRET must be at least 32 characters in production'
  );
  assertInvalid(
    runEnv({ JWT_SECRET: 's'.repeat(15) }),
    'JWT_SECRET',
    'JWT_SECRET must be at least 16 characters'
  );

  for (const webUrl of [
    'http://app.example.test',
    'https://localhost:3000',
    'https://127.0.0.1:3000',
    'https://app.example.test/path',
    'https://user:pass@app.example.test',
    'not-a-url',
  ]) {
    assertInvalid(
      runEnv({ ...validProduction, WEB_URL: webUrl }),
      'WEB_URL',
      'WEB_URL must be an explicit https URL in production'
    );
  }
  assertInvalid(
    runEnv({ ...validProduction, WEB_URL: undefined }),
    'WEB_URL',
    'WEB_URL is required in production as an explicit https URL'
  );

  assertInvalid(
    runEnv({ ...validProduction, CORS_ORIGIN: undefined }),
    'CORS_ORIGIN',
    'CORS_ORIGIN must be set explicitly in production'
  );
  assertInvalid(
    runEnv({ ...validProduction, CORS_ORIGIN: '' }),
    'CORS_ORIGIN',
    'CORS_ORIGIN must be set explicitly in production'
  );
  for (const wildcard of ['*', 'https://app.example.test,*', 'https://*.example.test']) {
    assertInvalid(
      runEnv({ ...validProduction, CORS_ORIGIN: wildcard }),
      'CORS_ORIGIN',
      'CORS_ORIGIN must not contain a wildcard origin'
    );
  }
  assertInvalid(
    runEnv({ ...validProduction, CORS_ORIGIN: 'http://app.example.test' }),
    'CORS_ORIGIN',
    'CORS_ORIGIN must use https origins in production; only explicit loopback http origins are allowed locally'
  );
  for (const badOrigin of ['not-a-url', 'https://app.example.test/path', 'https://user:pass@app.example.test', 'https://app.example.test,']) {
    assertInvalid(
      runEnv({ ...validProduction, CORS_ORIGIN: badOrigin }),
      'CORS_ORIGIN',
      badOrigin.endsWith(',')
        ? 'CORS_ORIGIN must contain a comma-separated list of origins'
        : 'CORS_ORIGIN must contain valid origins without credentials, paths, query, or fragments'
    );
  }

  assertInvalid(
    runEnv({ ...validProduction, TRUST_PROXY: undefined }),
    'TRUST_PROXY',
    'TRUST_PROXY must be set explicitly in production (0 for a direct connection, 1 behind one reverse proxy)'
  );
  for (const invalidProxy of ['11', '-1', '1.5', 'abc']) {
    assertInvalid(
      runEnv({ ...validProduction, TRUST_PROXY: invalidProxy }),
      'TRUST_PROXY',
      'TRUST_PROXY must be an integer between 0 and 10'
    );
  }
  for (const invalidProxy of ['11', '-1', '1.5', 'abc']) {
    assertInvalid(
      runEnv({ TRUST_PROXY: invalidProxy }),
      'TRUST_PROXY',
      'TRUST_PROXY must be an integer between 0 and 10'
    );
  }
  assertInvalid(
    runEnv({ CORS_ORIGIN: '*' }),
    'CORS_ORIGIN',
    'CORS_ORIGIN must not contain a wildcard origin'
  );
  assertInvalid(
    runEnv({ ...validProduction, REGISTRATION_OPEN: 'true' }),
    'SMTP_URL',
    'SMTP_URL is required when registration is open in production'
  );
  assertInvalid(
    runEnv({ ...validProduction, SMTP_URL: 'smtp', MAIL_FROM: 'RT <no-reply@example.test>' }),
    'SMTP_URL',
    'SMTP_URL must start with smtp:// or smtps://'
  );
});

test('acceptance production environment parses as valid no-mail configuration', () => {
  const result = spawnSync(process.execPath, ['--import', 'tsx', '-e', script], {
    cwd: apiRoot,
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'production',
      DATABASE_URL: 'file:/data/rtbilling.db',
      JWT_SECRET: '0123456789abcdef'.repeat(4),
      CORS_ORIGIN: 'http://127.0.0.1:3450',
      WEB_URL: 'https://acceptance.invalid',
      TRUST_PROXY: '0',
      REGISTRATION_OPEN: 'false',
      SMTP_URL: '',
      MAIL_FROM: '',
    },
    encoding: 'utf8',
  });
  const parsed = parsedOutput(result);
  assert.equal(parsed.WEB_URL, 'https://acceptance.invalid');
  assert.equal(parsed.CORS_ORIGIN, 'http://127.0.0.1:3450');
  assert.equal(parsed.JWT_EXPIRES_IN, '24h');
  assert.equal(parsed.TRUST_PROXY, 0);
  assert.equal(parsed.REGISTRATION_OPEN, false);
});

test('production rejects trailing-dot loopback and unspecified WEB_URL hosts', () => {
  for (const webUrl of [
    'https://localhost.',
    'https://127.0.0.1.',
    'https://127.0.0.2',
    'https://127.255.255.254',
    'https://0.0.0.0',
    'https://0.1.2.3',
    'https://[::]',
    'https://[::]:3000',
    'https://[::1]:3000',
  ]) {
    assertInvalid(
      runEnv({ ...validProduction, WEB_URL: webUrl }),
      'WEB_URL',
      'WEB_URL must be an explicit https URL in production'
    );
  }
  for (const loopback of ['http://localhost.:3000', 'http://127.0.0.2:3000', 'http://[::1]:3000']) {
    assert.equal(parsedOutput(runEnv({ ...validProduction, CORS_ORIGIN: loopback })).CORS_ORIGIN, loopback);
  }
  for (const badOrigin of ['http://0.0.0.0:3000', 'http://[::]:3000']) {
    assertInvalid(
      runEnv({ ...validProduction, CORS_ORIGIN: badOrigin }),
      'CORS_ORIGIN',
      'CORS_ORIGIN must use https origins in production; only explicit loopback http origins are allowed locally'
    );
  }
});
