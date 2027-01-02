import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app';

const server = createApp().listen(0, '127.0.0.1', () => {
  console.log(`READY ${(server.address() as AddressInfo).port}`);
});
