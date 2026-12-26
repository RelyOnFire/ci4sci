// Keep the legacy /favicon.svg URL synchronized with the selected asset.
import { readFileSync } from 'node:fs';
import { markPath } from '../config/brand';

export function GET() {
  return new Response(readFileSync('public' + markPath(), 'utf8'), {
    headers: { 'Content-Type': 'image/svg+xml' },
  });
}
