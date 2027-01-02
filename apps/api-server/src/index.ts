import { createApp } from './app';
import { env } from './config/env';
import { logMailConfigurationWarning } from './lib/mailer';
import { ensureSqliteJournalMode } from './lib/prisma';

async function main(): Promise<void> {
  await ensureSqliteJournalMode();
  logMailConfigurationWarning();
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`API server listening on http://localhost:${env.PORT}`);
    console.log(`Environment: ${env.NODE_ENV}`);
  });
}

void main().catch((error: unknown) => {
  const code = typeof error === 'object' && error !== null && 'code' in error &&
    typeof (error as { code?: unknown }).code === 'string' ? (error as { code: string }).code : undefined;
  console.error('[startup] failed', {
    name: error instanceof Error ? error.name : 'UnknownError',
    ...(code ? { code } : {}),
  });
  process.exit(1);
});
