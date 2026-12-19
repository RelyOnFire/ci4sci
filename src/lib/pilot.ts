// Public aggregates only. Keep the underlying review files outside this repository.
export const decisions = [
  { lane: 'ADMITTED', review: 'Stage 2 clean', papers: 6, bricks: 44,
    detail: 'Cleared for composition subject to the law’s physical domain.' },
  { lane: 'ADMITTED_WITH_WARNINGS', review: 'Tier B only', papers: 5, bricks: 36,
    detail: 'Method or reproducibility caveats travel with the law. No Tier A math or unit error found.' },
  { lane: 'BLOCKED', review: 'Human-verified Tier A', papers: 8, bricks: 61,
    detail: 'Checked against published journal PDFs and independently recomputed with SymPy.' },
  { lane: 'BLOCKED', review: 'Machine-verified Tier A', papers: 14, bricks: 103,
    detail: 'Two model families agreed. Human review of the journal PDFs is pending.' },
] as const;

export const mismatches = [
  { label: 'Defect topology', count: 48, example: 'Parallel cracks vs. grain boundaries' },
  { label: 'Loading mode', count: 18, example: 'Equibiaxial vs. uniaxial loading' },
  { label: 'Structural scale', count: 4, example: 'Different levels of material structure' },
  { label: 'Temperature', count: 2, example: 'Incompatible temperature regimes' },
] as const;

export const pilot = {
  papers: decisions.reduce((sum, d) => sum + d.papers, 0),
  bricks: decisions.reduce((sum, d) => sum + d.bricks, 0),
  eliminated: mismatches.reduce((sum, d) => sum + d.count, 0),
  discrepancies: 9,
  blockedChains: 5,
  admittedChains: 1,
  verifiedErrors: 13,
  citations: 1988,
  expansion: 81,
} as const;
