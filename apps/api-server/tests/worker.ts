import { prisma } from '../src/lib/prisma';
import * as billing from '../src/services/billing.service';
import { HttpError } from '../src/types';

export interface Command {
  operation: 'pay' | 'meter' | 'reset' | 'initialize' | 'void';
  target: string;
}
export interface Result { status: number; data?: unknown; error?: string }

const actor = { userId: 'test-actor', username: 'bendahara@contoh.id', role: 'admin' };

async function main() {
  await prisma.$connect();
  process.send?.({ ready: true });
  process.once('message', async (command: Command) => {
    let result: Result;
    try {
      const data = command.operation === 'pay' ? await billing.markPaid('rt-test', command.target, actor)
        : command.operation === 'void' ? await billing.voidPayment('rt-test', command.target, actor, { reason: 'Uji balapan' })
        : command.operation === 'meter' ? await billing.updateMeter('rt-test', command.target, { initialMeter: 1, finalMeter: 4 })
          : command.operation === 'reset' ? await billing.resetPeriod('rt-test', command.target)
            : await billing.initializePeriod('rt-test', command.target);
      result = { status: 200, data };
    } catch (error) {
      result = { status: error instanceof HttpError ? error.status : 500, error: String(error) };
    }
    await prisma.$disconnect();
    process.send?.(result, () => process.disconnect());
  });
}
main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
