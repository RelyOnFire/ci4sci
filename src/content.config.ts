import {defineCollection} from 'astro:content';
import {glob} from 'astro/loaders';
import {z} from 'astro/zod';

const ledger = defineCollection({
  loader: glob({base: './src/content/ledger', pattern: '*.md'}),
  schema: z.strictObject({
    paper_id: z.string().trim().min(1).max(160),
    discipline: z.string().trim().min(1).max(90),
    status: z.enum(['calibration', 'verified']),
    verified_date: z.iso.date(),
    erratum_doi: z.string().regex(/^10\.\d{4,9}\/[-._;()/:a-z0-9]+$/i).nullable(),
    summary: z.string().trim().min(1).max(650),
    fingerprint_rule: z.string().trim().min(1).max(500),
  }).refine(d => d.status !== 'calibration' || d.erratum_doi !== null, {
    message: 'A historical calibration must cite its published correction.',
  }),
});
export const collections = {ledger};
