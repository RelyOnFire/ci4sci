// Run with Node 24 after editing src/brand. No network or font dependencies.
import { mkdirSync, writeFileSync } from 'node:fs';
import { marks, wordmark, wordStart, lockupWidth, badge, badgeWidth } from '../src/brand/artwork.ts';

function svg(width, height, label, content, isBadge = false) {
  const palette = isBadge ? ' --badge-paper: #fff; --badge-pass: #0F766E;' : '';
  const inverse = isBadge ? ' --badge-paper: #161616; --badge-pass: #2DD4BF;' : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}">
  <title>${label}</title>
  <style>
    :root { color: #161616;${palette} }
    @media (prefers-color-scheme: dark) {
      :root { color: #fafafa;${inverse} }
    }
  </style>
  ${content}
</svg>
`;
}

export function brandAssets() {
  const assets = {};
  for (const [variant, mark] of Object.entries(marks)) {
    const name = 'CI4Sci ' + variant;
    assets[`ci4sci-mark-${variant}.svg`] = svg(32, 32, name, mark);
    assets[`ci4sci-lockup-${variant}.svg`] = svg(lockupWidth, 32, 'CI4Sci',
      `${mark}\n  <g transform="translate(${wordStart} 0)">${wordmark}</g>`);
    assets[`ci4sci-badge-${variant}.svg`] = svg(badgeWidth, 20,
      'CI4Sci | Tier-A passing (sample badge)', badge(variant), true);
  }
  return assets;
}

if (import.meta.main) {
  const dir = new URL('../public/brand/', import.meta.url);
  mkdirSync(dir, {recursive: true});
  for (const [file, source] of Object.entries(brandAssets())) {
    writeFileSync(new URL(file, dir), source);
  }
}
