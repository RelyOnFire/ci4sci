# CI4Sci Agent Skills (MIT License)

First-principles symbolic verification and an upstream citation firewall for physical sciences (`cond-mat.mtrl-sci`, continuum mechanics, physics, and engineering).

**Privacy boundary:** Standalone `tools/check_refs.py` without `--live-crossref` runs offline with zero network calls. Opt-in `--live-crossref` sends only extracted DOIs (not manuscript text) to Crossref and OpenAlex. When invoked inside an AI agent (Claude Code, Codex CLI, etc.), manuscript processing depends on your chosen client and model provider.

## Included Skills

1. **`ci4sci-physics-audit`** — Sandboxed Python/SymPy (`python3 -I`) recomputation of key equations, dimensional/unit conversions, symmetry/reciprocity identities, and table-vs.-equation consistency, graded into **Tier-A (Hard Block)** vs. **Tier-B (Warning Only)** with `(Where / Why / How)` receipts. Note: `-I` excludes `~/.local` user site-packages, so point it at a dedicated venv if `numpy`/`scipy`/`sympy` are not installed system-wide.
2. **`ci4sci-citation-firewall`** — Scans `.tex`, `.bib`, and `.md` files via `tools/check_refs.py` (schema `0.3.0`). Defaults to offline matching against the bundled `explorer/firewall_public.json` snapshot (check `firewall_stats.flaggable_records` for scope). Opt-in `--live-crossref` checks Crossref (`updated-by`, `relation`, reverse `filter=updates:`, and notice metadata) plus OpenAlex (`is_retracted`). Missing inputs and unreadable indexes exit non-zero; empty or identifier-free bibliographies report `scan_status: "unchecked"` rather than clean; notices preserve raw metadata alongside conservative `notice_kind` and `priority` triage.
3. **`ci4sci-typed-laws`** — Extracts FormalGen v2 dependent-typed physical-law bricks (`material`, `structural_scale`, `defect_topology`, `loading_mode`, `temperature_k`) for regime-checked comparisons. Automated multi-paper graph composition (`10_compose_and_detect.py`) is included only in the full CI4Sci source checkout, not in the public plugin pack.

## Install (Claude Code Plugin or Local CLI)

Install as a Claude Code plugin:

    claude plugin marketplace add RelyOnFire/ci4sci
    claude plugin install ci4sci@ci4sci

Or run standalone from the CLI (Python 3 stdlib only; no API keys required for the citation firewall):

    # Offline citation firewall (bundled snapshot only, zero network calls):
    git clone https://github.com/RelyOnFire/ci4sci.git
    python3 ci4sci/science/tools/check_refs.py manuscript.tex refs.bib

    # Opt-in live Crossref + OpenAlex check (--strict exits 1 on partial/unchecked scans):
    python3 ci4sci/science/tools/check_refs.py manuscript.tex refs.bib --live-crossref --strict

    # Copy skills into your project or global Claude Code skills folder:
    mkdir -p ~/.claude/skills
    cp -r ci4sci/science/skills/ci4sci-* ~/.claude/skills/

    # Render a local (Where / Why / How) diagnostic HTML report from a validated findings JSON:
    python3 ci4sci/science/tools/render_report.py findings.json -o ci4sci_report.html

## Interactive Explorer

Browse the frozen 50-paper condensed-matter mechanics benchmark (376 FormalGen v2 dependent-typed bricks, 76 multi-paper chains, 2 blind published-erratum rediscoveries):
https://ci4sci.org/explorer
