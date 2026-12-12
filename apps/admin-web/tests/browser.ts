import { test as base, expect, type BrowserContext } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

const contentTypes: Record<string, string> = {
  js: 'application/javascript', css: 'text/css', html: 'text/html',
  txt: 'text/x-component', woff2: 'font/woff2', svg: 'image/svg+xml',
  png: 'image/png', ico: 'image/x-icon', json: 'application/json',
};

export async function serveStaticExport(context: BrowserContext) {
  const directory = process.env.RT_BILLING_STATIC_DIR;
  if (directory) {
    const root = resolve(directory);
    await context.route('**/*', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== 'http://rt-billing.task.local' || url.pathname.startsWith('/api/')) {
        throw new Error(`Unexpected request outside static export fixture: ${url.origin}${url.pathname}`);
      }
      let pathname = decodeURIComponent(url.pathname);
      if (!pathname.split('/').pop()?.includes('.')) pathname = `${pathname.replace(/\/+$/, '')}/`;
      if (pathname.endsWith('/')) pathname += request.headers().rsc === '1' ? 'index.txt' : 'index.html';
      const file = resolve(root, `.${pathname}`);
      if (!file.startsWith(`${root}${sep}`)) throw new Error('Static export path escaped fixture root');
      let body: Buffer;
      try {
        body = await readFile(file);
      } catch (error) {
        if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
        return route.fulfill({ status: 404, body: 'Static export fixture: file not found' });
      }
      await route.fulfill({ body, contentType: contentTypes[file.split('.').pop() ?? ''] ?? 'application/octet-stream' });
    });
  }
}

export const test = base.extend<{ staticExport: void }>({
  staticExport: [async ({ context }, use) => {
    await serveStaticExport(context);
    await use();
  }, { auto: true }],
});

export { expect };
