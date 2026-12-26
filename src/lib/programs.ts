import { z } from 'astro/zod';
import raw from '../../explorer/site_data.json?raw';
import { existsSync, readFileSync } from 'node:fs';

// Check the public boundary again on Cloudflare. No database or Python required.
const count = z.number().int().nonnegative();
const stats = z.strictObject({
  audited: count, rechecked: count, fetched: count.nullable(),
  papers_with_tier_a: count, tier_a_findings: count,
}).refine(r => r.papers_with_tier_a <= r.tier_a_findings &&
  !!r.papers_with_tier_a === !!r.tier_a_findings &&
  r.papers_with_tier_a <= r.audited && r.rechecked <= r.audited);

const schema = z.strictObject({
  schema: z.literal('ci4sci_programs_v1'),
  source: z.enum(['reported_snapshot','sqlite']),
  as_of: z.iso.date(),
  verticals: z.strictObject({ energy_materials: stats, fusion_plasma: stats, superconductors: stats }),
  dossiers: z.array(z.discriminatedUnion('case', [
    z.strictObject({case: z.literal('dose-label'), disclosure_status: z.literal('confirmed_anonymous')}),
    z.strictObject({case: z.literal('version-check'), disclosure_status: z.literal('resolved_anonymous')}),
  ])),
});
const result = schema.safeParse(JSON.parse(raw));
if (!result.success) throw Error('Refusing unexpected site data');
export const programs = result.data;
const file = 'data/disclosure_registry.json';
// The checked-in registry sets a ceiling on releases. A local export can withhold
// an approved record, but cannot add it without independent public review.
const registry = z.partialRecord(z.enum(['dose-label','version-check']),
  z.strictObject({disclosure_status:z.enum(['confirmed_anonymous','resolved_anonymous',
    'pending_print_check','private_notified_embargoed'])})).safeParse(
      existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {});
if (!registry.success || new Set(programs.dossiers.map(d=>d.case)).size !== programs.dossiers.length ||
    !programs.dossiers.every(d=>registry.data[d.case]?.disclosure_status===d.disclosure_status)) {
  throw Error('Release not approved. Review the registry and regenerate site data.');
}
export const programDate = new Intl.DateTimeFormat('en-GB', {
  dateStyle:'long', timeZone:'UTC',
}).format(new Date(programs.as_of));
export const programTotal = Object.values(programs.verticals).reduce((sum,r)=>sum+r.tier_a_findings,0);
