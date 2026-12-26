import type { MarkVariant } from '../config/brand.ts';
import { glyphs } from './glyphs.ts';

// Shared, static SVG fragments. Only the two literal variants enter the markup.
export const marks = {
  turnstile: `<g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square" stroke-linejoin="miter">
    <path d="M7 6V26 M7 16H14.5L18.5 21 26.5 9"/>
  </g>`,
  euclidean: `<g fill="none" stroke="currentColor" stroke-width="2.0" stroke-linecap="round" stroke-linejoin="miter">
    <path d="M16 5.5L27 25H5Z"/>
    <circle cx="16" cy="18.5" r="5.5"/>
  </g>`,
} as const satisfies Record<MarkVariant, string>;

// Baseline y=26 and cap height=20. Match the fonts' different cap heights
// (698 and 670) before spacing. CI advances 600 - 30 units (-0.03em).
export const wordmark = `<g fill="currentColor" transform="translate(0 26)">
    <g transform="scale(.028653 -.028653)">
      <path d="${glyphs.C}"/>
      <path transform="translate(570 0)" d="${glyphs.I}"/>
      <path transform="translate(1140 0)" opacity="0.65" d="${glyphs.four}"/>
    </g>
    <g transform="translate(50 0) scale(.029851 -.029851)">
      <path d="${glyphs.S}"/>
      <path transform="translate(493 0)" d="${glyphs.c}"/>
      <path transform="translate(953 0)" d="${glyphs.i}"/>
    </g>
  </g>`;

export const wordWidth = 88;
export const wordStart = 34;
export const lockupWidth = wordStart + wordWidth;
export const badgeWidth = 164;

// The neutral left cell reverses out of the foreground, the right cell
// contains the only color accent. The artwork represents a sample state.
export function badge(variant: MarkVariant) {
  return `<rect x=".5" y=".5" width="163" height="19" rx="3" fill="var(--badge-paper)" stroke="currentColor" stroke-opacity=".35"/>
  <path fill="currentColor" d="M3 0H69V20H3Q0 20 0 17V3Q0 0 3 0Z"/>
  <g color="var(--badge-paper)">
    <g transform="translate(3 2) scale(.5)">${marks[variant]}</g>
    <g transform="translate(21 2.5) scale(.46875)">${wordmark}</g>
  </g>
  <circle cx="79" cy="10" r="3" fill="var(--badge-pass)"/>
  <text x="87" y="14" font-family="Verdana, DejaVu Sans, sans-serif" font-size="10.5" textLength="70" lengthAdjust="spacingAndGlyphs" fill="currentColor">Tier-A passing</text>`;
}
