// API asli (createApp) dengan batas laju dilonggarkan agar probe tidak kena 429.
import { createApp } from './src/app.ts';
const app = createApp({ rateLimits: { login: 1e6, mail: 1e6, password: 1e6 } });
const s = app.listen(0, '127.0.0.1', () => console.log('PORT=' + s.address().port));
