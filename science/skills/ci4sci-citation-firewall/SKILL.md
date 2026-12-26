---
name: ci4sci-citation-firewall
description: Scan a manuscript's .tex or .bib bibliography for upstream references with published errata, retractions, expressions of concern, or CI4Sci Tier-A quarantined equations so flawed results do not propagate silently. Use before submission or when auditing a paper's dependency chain.
---

# CI4Sci Upstream Citation Firewall

Screen references for retractions, expressions of concern, publisher updates, or CI4Sci quarantined records before submitting a manuscript.

## Workflow

1. **Run the offline scanner first** from the manuscript's directory (zero network requests; checks only the bundled `explorer/firewall_public.json` snapshot):

    python3 "${CLAUDE_PLUGIN_ROOT:-.}/tools/check_refs.py" <manuscript.tex> <refs.bib>

   Offline mode matches only non-anonymized, non-admitted entries in the bundled snapshot (see `firewall_stats.flaggable_records` in the JSON output; most benchmark entries are admitted or anonymized).

2. **Optional live registry check (sends extracted DOIs, not manuscript text):**

    python3 "${CLAUDE_PLUGIN_ROOT:-.}/tools/check_refs.py" <manuscript.tex> <refs.bib> --live-crossref

   This queries Crossref and OpenAlex APIs. Add `--strict` to exit non-zero when `scan_status` is `partial` or `unchecked`. If running from a manual git clone outside Claude Code, replace `${CLAUDE_PLUGIN_ROOT:-.}` with the path to `ci4sci/science`.

3. **Check `scan_status`, `coverage`, and `warnings` BEFORE reading flags:**
   - Never treat `flagged_references: []` as clean when `scan_status` is `unchecked` or `partial`.
   - Non-empty `.bib`/`.bbl` files whose entries lack DOIs or arXiv IDs yield `coverage: "unchecked_no_identifiers_in_bibliography"` — meaning references were **not checked**.
   - Check `registry_status` for timeouts, HTTP failures, or truncated reverse-update lists.

4. **Triage each notice conservatively by `notice_kind`, `priority`, and `evidence`:**
   - `retraction` / `expression_of_concern` (`critical`): verify primary journal notice; flag as Tier-A if cited as valid supporting evidence without acknowledgement.
   - `scientific_correction` (`review`): check whether the draft uses the corrected equation, figure, or value.
   - `administrative_correction` (`informational`): affiliation/author/formatting-only scope confirmed by evidence; typically no scientific impact.
   - `unknown` (`unclassified`): ambiguous or missing scope text — inspect the linked publisher notice manually before treating it as a scientific error.
   - `registry_disagreement: true`: registries conflict (e.g. OpenAlex vs Crossref); inspect both records directly.
   - Keep notice triage separate from CI4Sci Tier-A equation errors and FormalGen composition status.

5. **Report `(Where / Why / How)` guidance:** Cite the exact `\cite{...}` location, link the notice DOI, and specify whether to substitute the corrected formula, replace the citation, add a caveat, or mark as administrative.
