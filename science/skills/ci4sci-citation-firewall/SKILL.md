---
name: ci4sci-citation-firewall
description: Check the DOIs and arXiv IDs in a manuscript's .tex, .bib or .md files for retractions, corrections and expressions of concern. Offline it uses a small bundled list. With the user's agreement it looks the DOIs up in Crossref and OpenAlex. Use when someone asks whether the papers they cite have been retracted or corrected.
---

# CI4Sci Upstream Citation Firewall

Screen references for retractions, expressions of concern, publisher updates, or CI4Sci quarantined records before submitting a manuscript.

## Workflow

1. **Run the offline scanner first** from the manuscript's directory (zero network requests; checks only the bundled `explorer/firewall_public.json` snapshot):

    python3 "${CLAUDE_PLUGIN_ROOT}/tools/check_refs.py" <manuscript.tex> <refs.bib>

   The bundled list is very small (see `firewall_stats.flaggable_records` in the output). An offline scan with no flags does not clear a bibliography. Say so, and offer the live check.

2. **Live registry check, only if the user asked for it or agrees** (sends every DOI found in the files to Crossref and OpenAlex, and no other text):

    python3 "${CLAUDE_PLUGIN_ROOT}/tools/check_refs.py" <manuscript.tex> <refs.bib> --live-crossref

   Add `--strict` to exit non-zero when `scan_status` is `partial` or `unchecked`. If the path above still shows `CLAUDE_PLUGIN_ROOT`, use the folder that holds this plugin's `tools` and `skills` folders instead (`ci4sci/science` in a git clone).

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
