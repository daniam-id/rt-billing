const path = require('path');
const { PHASE_PRODUCTION_BUILD } = require('next/constants');

function validateOrigin(name, allowLocal = false) {
  const value = process.env[name];
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} wajib diisi dengan origin yang valid saat build.`);
  }
  const host = url.hostname.replace(/\.$/, '');
  const local = /(^|\.)localhost$|^127\.|^0\.0\.0\.0$|^\[::(1|ffff:.*)?\]$/i.test(host);
  if (value !== url.origin || !(local && allowLocal ? /^https?:$/.test(url.protocol) : !local && url.protocol === 'https:')) {
    throw new Error(`${name} harus berupa origin HTTPS tanpa path atau garis miring akhir. Loopback hanya untuk pengujian lokal.`);
  }
}

module.exports = (phase) => {
  const demo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
  const preview = (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') ||
    (process.env.CF_PAGES && process.env.CF_PAGES_BRANCH !== 'main');
  const index = phase === PHASE_PRODUCTION_BUILD && !demo && !preview && process.env.INDEX_PUBLIC_SITE === 'true';
  // Next 14 also loads the build phase during next lint, which emits no assets.
  if (phase === PHASE_PRODUCTION_BUILD && !demo && process.argv[2] !== 'lint') {
    validateOrigin('NEXT_PUBLIC_API_URL', !index && !process.env.VERCEL && process.env.ALLOW_LOCAL_API === 'true');
    if (index || process.env.NEXT_PUBLIC_SITE_URL) validateOrigin('NEXT_PUBLIC_SITE_URL');
  }
  return {
    reactStrictMode: true,
    output: 'export',
    images: { unoptimized: true },
    trailingSlash: true,
    env: { PUBLIC_INDEX_ENABLED: String(index) },
    webpack(config) {
      config.resolve.alias['rtb-preview-dashboard'] = path.resolve(
        __dirname,
        demo ? 'src/components/preview/DashboardPreview.tsx' : 'src/components/preview/DashboardPreviewStub.tsx'
      );
      config.resolve.alias['rtb-app-shell'] = path.resolve(
        __dirname,
        demo ? 'src/components/shell/DemoAppShell.tsx' : 'src/components/shell/ProdAppShell.tsx'
      );
      if (config.cache && typeof config.cache === 'object') {
        config.cache.version = `${config.cache.version}|rtb-${demo ? 'demo' : 'prod'}`;
      }
      return config;
    },
  };
};
