import { fork } from 'node:child_process';
import path from 'node:path';
import type { Command, Result } from './worker';

export async function race(commands: Command[]): Promise<Result[]> {
  const children = commands.map(() => fork(path.join(__dirname, 'worker.ts'), [], {
    execArgv: ['--import', 'tsx'], env: process.env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  }));
  try {
    await Promise.all(children.map((child) => new Promise<void>((resolve, reject) => {
      child.once('message', () => resolve());
      child.once('error', reject);
      child.once('exit', (code) => { if (code) reject(new Error(`Worker startup exited ${code}`)); });
    })));
    return await Promise.all(children.map((child, index) => new Promise<Result>((resolve, reject) => {
      let result: Result | undefined;
      child.once('message', (message) => { result = message as Result; });
      child.once('error', reject);
      child.once('exit', (code) => {
        if (code !== 0 || !result) reject(new Error(`Worker exited ${code} without result`));
        else resolve(result);
      });
      child.send(commands[index]);
    })));
  } finally {
    for (const child of children) if (child.exitCode === null) child.kill();
  }
}
