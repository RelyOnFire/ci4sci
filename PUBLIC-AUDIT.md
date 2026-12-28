# Public release audit · 20 December 2026

> **Update, 23 December 2026.** Anonymized records now carry only broad finding classes and shared vocabulary. One paper moved from the machine-flagged lane to Tier B because its Tier A flag was not supported. The pilot still has 50 papers, 376 laws and 76 chains. Lane counts are now 8 papers with 58 laws under Tier B and 18 papers with 135 laws awaiting a PDF check. The text below records the 20 December review.

> **Update, 27 December 2026.** One pilot finding on the named carbyne paper was already resolved in the journal version and is no longer listed. The pilot now records seven resolved preprint errors across five papers. Lanes, laws, chains and comparisons are unchanged. In the field audits, one finding was lowered to minor, and minor findings no longer count, which leaves 39 Tier A findings in 18 papers.

> **Second update, 27 December 2026.** The pilot page said that all 50 papers had cross-model verification. 18 had been checked only by the model that audited them, and 3 had no moderate or major flags. A model from a different family has now checked the 18. Four findings were dropped, one was lowered to Tier B and seven others are now recorded as partly confirmed. Lane counts are now 10 papers with 72 laws under Tier B and 16 papers with 121 laws awaiting a PDF check. Of 76 chains, 74 are blocked and 2 are conditional. The three field audits are unaffected.

> **Update, 28 December 2026.** Three field findings about one paper relied on text that its authors had commented out of the LaTeX source, so it never appeared in the paper. They are withdrawn, which leaves 36 Tier A findings in 18 papers. One fusion paper no longer counts as audited, because the auditor had received a journal’s formatting guide instead of the paper. That leaves 48 audited papers. The materials pilot is unaffected.

Scope is the public repository as it stood on 20 December 2026 (that commit is no longer available), its static output and the deployed site. The review covers the public records as presented. It does not independently adjudicate the underlying papers. No upstream working files were used.

## Findings before edits

- **First visit and privacy.** The homepage sent visitors to a beta request or a table. Claude Code installation required opening the plugin guide. The two-line scanner example enabled live requests. Only the standalone scanner without the live flag can be described as offline. Model processing depends on the client and provider.
- **Evidence.** The [frozen v2 export](public/firewall_public.json) and bundled scanner data match. The pilot table dates the snapshot to 19 December 2026. The JSON itself has no capture timestamp. Of 50 papers, 12 are named and 38 are anonymized. The 12 named papers include 10 admitted records and the two calibration records. The ledger and RSS name only the latter. Of 29 findings on 14 PDF-checked papers, 23 carry an individual hand check. Each of those papers has at least one hand-checked Tier A finding.
- **Interpretation.** The 376 laws form 76 recorded chains. Of these, 75 are blocked and one is conditional. Paths share sources. The filter excludes 112 of 137 candidate comparisons and leaves 25 discrepancies. Neither the filter nor the two historical rediscoveries estimates general recall. The number of all draft-to-journal comparisons is unavailable. The project records five fixes across three papers without establishing who initiated them.
- **Citation updates.** The Explorer has journal notice labels and DOIs for the two historical records. It has no general update subtype, live registry feed or severity classifier. The CLI groups disparate registry notices together. A publisher correction can be administrative. Only the two named corrections can trigger offline flags in this snapshot. Both were found in a check with their public identifiers.
- **Reproducibility.** The marketplace resolves to the local plugin, version 0.1.1 at review time, with no competing version override. The scanner's own version and the site's package version are separate. The typed-laws guide invokes a composition script absent from this release. The GitHub Action is a specification. No end-to-end Claude session was run.
- **Usability.** The live homepage and Explorer loaded at 375 and 1400 CSS pixels without page overflow or console/network errors in Chromium. Automated checks found 3.37:1 contrast on a workflow comment and visible labels missing from the accessible names of graph controls. Copy controls lacked context. Downloads had no URL copy action. No clear challenge path existed.
- **Discovery.** Robots, sitemap, RSS, canonical URLs, OpenGraph fields and a large X card were present. The existing 1200 × 630 image is legible but predates the current mark. DOI resolvers returned redirects. Several publishers restricted automated access, so final article access was not confirmed for every link. A crawler's cached preview cannot be inferred from markup.

## Changes and rationale

| Files | Purpose |
| --- | --- |
| `src/pages/index.astro`, `src/lib/site.ts` | Put the installation commands and Explorer first. Separate offline use, provider settings and public contact. |
| `src/components/SkillsPack.astro`, `src/pages/action.astro` | Default to offline scanning, explain limits and distinguish working tools from the workflow preview. |
| `src/lib/pilot.ts`, `src/components/Pilot.astro`, `src/pages/firewall.astro` | Derive denominators, identity counts and finding-level checks. Replace the undated growth comparison with a within-snapshot count. |
| `src/pages/method.astro`, `src/pages/ledger.astro` | State how to triage notices, what simulations and manuscript editing cover, and how to challenge a result safely. |
| `src/pages/explorer.astro`, `src/styles/explorer.css` | Date the snapshot and put interpretation, correction and download controls outside the canvas. |
| `src/explorer/inspector.ts`, `src/explorer/tables.ts`, `src/explorer/canvas.ts` | Label pending reviews, separate journal notices from findings and preserve keyboard focus and visible names. |
| `src/components/JsonLink.astro`, `src/components/CodeBlock.astro`, `public/ui.js` | Copy canonical URLs and commands with status feedback and manual selection on clipboard failure. Improve code contrast. |
| `src/layouts/Site.astro` | Add explicit X metadata, descriptive image text and a site-wide false-positive link. |
| `tests/static.test.mjs`, `tests/pilot.test.mjs`, `tests/trust.test.mjs`, `tests/browser.py` | Check generated metadata, links, labels, public-only data, manifest parity, clipboard behavior, keyboard operation and responsive layouts. |
| `README.md`, `PUBLIC-AUDIT.md` | Document verification and upstream work separately from the synced plugin. |

The pilot export, calibration records, plugin artifacts, brand assets, site routes, graph rules, dependencies and hosting configuration are unchanged. The examples describe complementary roles without claiming a partnership or integration with other tools.

## Upstream release checklist

Make these changes at the upstream source. Leave the published plugin subtree alone between syncs.

1. **P0 · Distinguish incomplete scans from negative results.** A nonexistent input was listed as scanned and returned no flags. Reject missing inputs and an unreadable or missing index. Report actual scanned files, partial coverage and per-registry success, timeout, failure or truncation. Test a missing file, unavailable registry and empty valid bibliography separately. Require a valid findings document before rendering a clean report.
2. **P1 · Preserve evidence per notice.** In `tools/check_refs.py`, retain the source, raw type, label and update DOI. Add `notice_kind` (retraction, expression_of_concern, scientific_correction, administrative_correction, unknown), `priority` (critical, review, informational, unclassified), `evidence` and `reviewed_at`. Only classify the two correction subtypes from evidence of scope. An ambiguous update stays unknown. Preserve distinct notices and registry disagreements. Test a retraction, concern, changed equation, affiliation-only edit, ambiguous title and duplicate. Keep triage separate from Tier A and composition status. If exporting notices, version the schema and apply disclosure review before including them.
3. **P1 · Reproduce from a fresh install.** Mark the composition command as unavailable in the public pack or ship a reviewed public equivalent. Test the plugin from outside the checkout. Document model data handling, sandbox prerequisites and optional live lookups. Keep the plugin manifest authoritative.
4. **P2 · Publish a dated change and false-positive log.** Include a snapshot ID, schema version, capture date, citation count provenance, adjudication level, denominator definitions, correction history and aggregate reversals. Provide only reviewed, non-identifying public examples. Keep a separate private channel for confidential challenges.

After upstream review, run `bash scripts/sync_public_release.sh ../ci4sci` from the upstream checkout. Inspect the release diff, compare the two public exports and repeat disclosure review **before** changing the frozen checksum or date. Run the production build and the browser tests. A checksum detects changes to reviewed bytes. It cannot replace review of newly supplied material.
