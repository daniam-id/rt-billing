import { createApp } from '../src/app';
import { setMailTransport } from '../src/lib/mailer';

setMailTransport(async (mail) => { process.send?.({ mail }); });
const server = createApp({ rateLimits: { login: 10000, mail: 10000, password: 10000 } }).listen(0, () => process.send?.({ port: (server.address() as { port: number }).port }));
