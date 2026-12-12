import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const [beforeDir, afterDir, outputDir, baseline, final] = process.argv.slice(2);
if (!beforeDir || !afterDir || !outputDir || !/^[a-f0-9]{40}$/.test(baseline ?? '') || !/^[a-f0-9]{40}$/.test(final ?? '')) {
  throw new Error('Usage: node scripts/polish-gallery.mjs BEFORE_DIR AFTER_DIR OUTPUT_DIR BASELINE_SHA FINAL_SHA');
}
const output = resolve(outputDir);
const escape = (value) => String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function collect(directory, side, source) {
  const entries = (await Promise.all(['manifest.json', 'critical-manifest.json'].map(async (file) => JSON.parse(await readFile(join(directory, file), 'utf8'))))).flat();
  await mkdir(join(output, side), { recursive: true });
  for (const entry of entries) {
    if (!/^[a-z0-9-]+\.png$/.test(entry.file)) throw new Error(`Unexpected capture name: ${entry.file}`);
    const bytes = await readFile(join(directory, entry.file));
    if (sha256(bytes) !== entry.sha256) throw new Error(`Checksum mismatch: ${side}/${entry.file}`);
    if (bytes.readUInt32BE(16) !== entry.viewport.width || bytes.readUInt32BE(20) !== entry.viewport.height) throw new Error(`Viewport mismatch: ${side}/${entry.file}`);
    await copyFile(join(directory, entry.file), join(output, side, entry.file));
    entry.captureSource = entry.source;
    entry.source = source;
    entry.reconstruction ??= false;
    entry.file = `${side}/${entry.file}`;
  }
  const captured = new Set(entries.map((entry) => entry.file));
  const supplementary = [];
  for (const file of (await readdir(directory)).filter((file) => file.endsWith('.png'))) {
    if (captured.has(`${side}/${file}`)) continue;
    const bytes = await readFile(join(directory, file));
    const metadata = await stat(join(directory, file));
    await copyFile(join(directory, file), join(output, side, file));
    supplementary.push({ file: `${side}/${file}`, source, sha256: sha256(bytes), viewport: { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }, capturedAt: metadata.mtime.toISOString(), data: 'Synthetic browser regression fixture; supplementary capture, not a matched comparison.' });
  }
  return { entries, supplementary };
}

const before = await collect(resolve(beforeDir), 'before', baseline);
const after = await collect(resolve(afterDir), 'after', final);
const pairs = before.entries.map((entry) => {
  const next = after.entries.find((candidate) => candidate.file.replace('after/', '') === entry.file.replace('before/', ''));
  if (!next || entry.route !== next.route || entry.period !== next.period || entry.state !== next.state || JSON.stringify(entry.viewport) !== JSON.stringify(next.viewport) || entry.data !== next.data) throw new Error(`Unmatched capture: ${entry.file}`);
  for (const key of ['anchor', 'fixtureSha256']) {
    if (!entry[key] || entry[key] !== next[key]) throw new Error(`Unmatched ${key}: ${entry.file}`);
  }
  if (!entry.geometry?.scroll || JSON.stringify(entry.geometry.scroll) !== JSON.stringify(next.geometry?.scroll)) throw new Error(`Unmatched scroll position: ${entry.file}`);
  return { before: entry, after: next };
});
if (pairs.filter((pair) => pair.before.state === 'default').length !== 10) throw new Error('Expected five routes at both 1440x900 and 360x900');
const originalDefaults = pairs.filter((pair) => pair.before.state === 'default' && !pair.before.reconstruction).length;
const manifest = {
  baseline, final, pairs,
  supplementary: [...before.supplementary, ...after.supplementary],
  limitations: ['All screenshots use synthetic API fixtures, not the live API.', `${originalDefaults} default baseline captures are original; all baseline captures marked reconstruction were recreated from the immutable baseline.`, 'Matched pairs keep exact document, main and table scroll offsets. Compact layouts move content within that fixed viewport; supplementary detail images expose offscreen states and are not matched comparisons.', 'DOM measurements and local visual inspection do not establish live API acceptance or independent QA approval.'],
};
await writeFile(join(output, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

const figure = (entry, label) => `<figure><figcaption><strong>${label}</strong> · ${escape(entry.capturedAtWIB)}${entry.reconstruction ? ' · Reconstructed baseline' : ''}<br><code>${escape(entry.source)}</code><br><a href="${escape(entry.file)}">Original PNG</a> · SHA-256 <code>${entry.sha256}</code></figcaption><img loading="lazy" width="${entry.viewport.width}" height="${entry.viewport.height}" src="${escape(entry.file)}" alt="${label}: ${escape(entry.route)}, ${escape(entry.state)}, ${entry.viewport.width} by ${entry.viewport.height}"></figure>`;
const sections = pairs.map(({ before: previous, after: next }) => `<section><h2>${escape(previous.route)} · ${previous.viewport.width}×${previous.viewport.height} · ${escape(previous.state)}</h2><p>Period: ${escape(previous.period ?? 'not applicable')} · ${escape(previous.data)}<br>Anchor: ${escape(previous.anchor)}<br>Verified scroll: <code>${escape(JSON.stringify(previous.geometry.scroll))}</code><br>Fixture SHA-256: <code>${escape(previous.fixtureSha256)}</code></p><div class="pair">${figure(previous, 'Before')}${figure(next, 'After')}</div></section>`).join('\n');
const supplementary = manifest.supplementary.map((entry) => `<li><a href="${escape(entry.file)}">${escape(entry.file)}</a> · ${entry.viewport.width}×${entry.viewport.height} · <code>${entry.sha256}</code></li>`).join('');
await writeFile(join(output, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'unsafe-inline'"><title>DAN-47 · RT-Billing visual correction evidence</title><style>
*{box-sizing:border-box}body{margin:0;background:#f8fafc;color:#0f172a;font:14px/1.6 system-ui,sans-serif}main{max-width:1800px;margin:auto;padding:24px}h1{font-size:28px;line-height:1.2}h2{font-size:18px;margin:0}a{color:#1d4ed8}code{font-size:12px;overflow-wrap:anywhere}section{border-top:1px solid #cbd5e1;margin-top:32px;padding-top:24px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px}figure{margin:0;min-width:0;background:#fff;border:1px solid #cbd5e1}figcaption{padding:12px;overflow-wrap:anywhere}img{display:block;width:100%;height:auto;border-top:1px solid #e2e8f0}.notice{border:1px solid #fcd34d;background:#fffbeb;padding:16px}li{overflow-wrap:anywhere}@media(max-width:800px){.pair{grid-template-columns:1fr}main{padding:16px}}
</style></head><body><main><h1>RT-Billing visual corrections</h1><p>${pairs.length} matched pairs · 5 routes · 1440×900 and 360×900 · synthetic fixtures only</p><p class="notice">Matched route, viewport, fixture hash, state and exact scroll offsets are checked by the gallery generator. Content can move inside a fixed viewport after compaction. Supplementary state details are unpaired. Live API acceptance and independent QA approval are separate gates.</p><p><a href="manifest.json">Full manifest, DOM geometry and checksums</a> · Baseline <code>${baseline}</code> · Final <code>${final}</code></p>${sections}<section><h2>Supplementary regression captures</h2><p>These captures are unpaired; period and state may differ from matched comparisons.</p><ul>${supplementary}</ul></section></main></body></html>\n`);
console.log(JSON.stringify({ pairs: pairs.length, supplementary: manifest.supplementary.length, gallery: join(output, 'index.html') }));

let standalone = (await readFile(join(output, 'index.html'), 'utf8')).replace("img-src 'self'", "img-src 'self' data:");
for (const pair of pairs) {
  for (const entry of [pair.before, pair.after]) {
    const image = `data:image/png;base64,${(await readFile(join(output, entry.file))).toString('base64')}`;
    standalone = standalone.replaceAll(`src="${entry.file}"`, `src="${image}"`).replaceAll(`href="${entry.file}"`, `href="${image}" download="${entry.file.replace('/', '-')}"`);
  }
}
await writeFile(join(output, 'gallery-standalone.html'), standalone);
