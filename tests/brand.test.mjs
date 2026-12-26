import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { brandAssets } from '../scripts/brand.mjs';
import { ACTIVE_MARK, markPath } from '../src/config/brand.ts';

const read = file => readFileSync('dist/' + file, 'utf8');
const variants = ['turnstile', 'euclidean'];

test('the six standalone SVGs match the component artwork and adapt to dark mode', () => {
  const sources = brandAssets();
  const names = variants.flatMap(v => ['mark', 'lockup', 'badge'].map(kind =>
    `ci4sci-${kind}-${v}.svg`));
  assert.deepEqual(readdirSync('dist/brand').sort(), names.sort());
  for (const name of names) {
    const svg = read('brand/' + name);
    assert.equal(svg, sources[name], 'Regenerate ' + name + ' with node scripts/brand.mjs');
    assert.match(svg, /<style>[\s\S]*@media \(prefers-color-scheme: dark\)[\s\S]*<\/style>/);
    assert.match(svg, /stroke="currentColor"/);
    assert.doesNotMatch(svg, /<(?:script|image|filter|linearGradient|radialGradient)\b/i);
    if (name.includes('-mark-')) assert.match(svg, /viewBox="0 0 32 32"/);
    if (name.includes('-badge-')) assert.match(svg, /height="20"[\s\S]*Tier-A passing/);
  }
});

test('the header, footer and both favicon URLs follow ACTIVE_MARK on every page', () => {
  assert.equal(read('favicon.svg'), read(markPath().slice(1)));
  for (const file of readdirSync('dist').filter(f => f.endsWith('.html'))) {
    const page = read(file);
    assert.ok(page.includes(`<link rel="icon" type="image/svg+xml" href="${markPath()}">`), file);
    for (const region of ['header', 'footer']) {
      const area = page.split('<' + region)[1].split('</' + region + '>')[0];
      assert.ok(area.includes(`data-mark="${ACTIVE_MARK}"`), file + ' ' + region);
    }
    assert.doesNotMatch(page, /<a\b[^>]*href="\/brand\/?"/);
  }
});

test('the unindexed A/B page shows five examples for each variant and background', () => {
  const page = read('brand.html');
  assert.match(page, /name="robots" content="noindex, nofollow"/);
  assert.doesNotMatch(read('sitemap.xml') + read('rss.xml'), /\/brand\b/);
  for (const theme of ['light', 'dark']) {
    for (const kind of ['tab', 'marks', 'avatar', 'navbar', 'badge']) {
      assert.equal(page.split(`class="swatch ${theme} ${kind}"`).length - 1, 2);
    }
  }
  for (const v of variants) {
    assert.equal(page.split(`src="${markPath(v)}" width="16" height="16"`).length - 1, 2);
    assert.equal(page.split(`src="/brand/ci4sci-badge-${v}.svg"`).length - 1, 2);
    assert.equal(page.split(`width="128" height="128" data-mark="${v}"`).length - 1, 4);
  }
});
