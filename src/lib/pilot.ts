import { readFileSync } from 'node:fs';

// Astro reads the same public export at build time as the Explorer fetches in the browser.
const data: typeof import('../../public/firewall_public.json') =
  JSON.parse(readFileSync('public/firewall_public.json', 'utf8'));
export const summary = data.summary;
const { lane_papers: papers, lane_bricks: bricks, filtered_false_positives: filtered } = summary;
const count = (lane: keyof typeof papers) => ({ papers: papers[lane], bricks: bricks[lane] });

// Count queued papers whose Tier A flags the second model supported only in part.
const queued = data.papers.filter(p => p.lane === 'quarantined_machine_verified');
export const partial = queued.filter(p => p.errors.filter(f => f.tier === 'A').every(f => f.verdict === 'PARTLY')).length;

export const decisions = [
  { lane: 'ADMITTED', review: 'Stage 2 clean', ...count('clean_audited'),
    detail: 'Cleared for composition within the law’s physical domain.' },
  { lane: 'ADMITTED_WITH_WARNINGS', review: 'Tier B only', ...count('admitted_with_warnings'),
    detail: 'Method or reproducibility caveats travel with the law. No Tier A error found.' },
  { lane: 'BLOCKED', review: 'Human-verified Tier A', ...count('quarantined_hand_checked'),
    detail: 'Reviewers checked the published PDFs and independently recomputed the results with SymPy or numerical solvers.' },
  { lane: 'BLOCKED', review: 'Possible Tier A · PDF check pending', ...count('quarantined_machine_verified'),
    detail: `Two model families agreed on a potential error, including partial confirmations for ${partial} of the ${queued.length} papers. Human review of the published PDF is pending.` },
] as const;

export const mismatches = [
  { label: 'Defect topology', count: filtered.diff_defect_topology, example: 'Parallel cracks vs. grain boundaries' },
  { label: 'Loading mode', count: filtered.diff_loading_mode, example: 'Equibiaxial vs. uniaxial loading' },
  { label: 'Structural scale', count: filtered.diff_scale, example: 'Different levels of material structure' },
  { label: 'Temperature', count: filtered.diff_temperature, example: 'Incompatible temperature regimes' },
  { label: 'Unit dimensions', count: filtered.wrong_unit_dimension, example: 'Quantities with different physical dimensions' },
] as const;

// The date is the original pilot table date, not the build or citation retrieval date.
const snapshot = '19 December 2026';
const version = data.schema.split('_').at(-1);
const named = data.papers.filter(p => !p.anonymized).length;
const reviewed = data.papers.filter(p => p.lane === 'quarantined_hand_checked');
const findings = reviewed.flatMap(p => p.errors);
const benchmarks = reviewed.filter(p => !p.anonymized && p.erratum_doi).length;
const pairs = (category: string) => data.contradictions.filter(pair => pair.pair_category === category).length;
export const pilot = {
  papers: summary.total_papers,
  crossChecked: 47, // The other 3 papers had no moderate or major flags. Update with the audit records.
  bricks: summary.v2_bricks,
  humanChecked: papers.quarantined_hand_checked,
  awaitingReview: papers.quarantined_machine_verified,
  benchmarks,
  unpublishedFindings: reviewed.filter(p => p.anonymized).length,
  eliminated: summary.filtered_false_positives_total,
  discrepancies: summary.contradictions,
  admittedVsBlocked: pairs('admitted_vs_blocked'),
  warnVsWarn: pairs('warn_vs_warn'),
  snapshot,
  version,
  scope: `Frozen ${summary.total_papers}-paper materials pilot · ${version} · ${snapshot}`,
  named,
  anonymous: data.papers.length - named,
  reviewedFindings: findings.length,
  handChecked: findings.filter(f => f.hand_checked).length,
  candidates: summary.filtered_false_positives_total + summary.contradictions,
  chains: summary.clean_chains + summary.warn_chains + summary.blocked_chains,
  blockedChains: summary.blocked_chains,
  verifiedCascades: summary.pdf_verified_3hop_chains,
  conditionalChains: summary.warn_chains,
  preprintErrors: summary.preprint_fixes_caught,
  revisedPapers: 5, // Historical version comparison in the Method page.
} as const;
