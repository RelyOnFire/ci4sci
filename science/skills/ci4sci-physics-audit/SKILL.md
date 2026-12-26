---
name: ci4sci-physics-audit
description: Run a high-precision, code-free first-principles audit of a physics, condensed-matter, or materials-science LaTeX/PDF manuscript using sandboxed Python/SymPy recomputations, dimensional/symmetry checks, and strict Tier-A vs Tier-B grading. Use when auditing equations, tables, derivations, or pre-submission drafts in physical sciences.
---

# CI4Sci First-Principles Physics Audit

Audit a scientific manuscript (`.tex`, `.md`, or extracted `.pdf` text) like a careful theoretical referee with Python and SymPy, prioritizing precision over volume. An honest "no Tier-A errors found" is a valid outcome.

*Privacy note:* Local symbolic execution (`python3 -I`) stays on your machine; manuscript text sent to an LLM depends on your chosen client and model provider.

## Workflow

1. **Read the full source first.** Inspect abstract, main text, equations, tables, captions, and appendices/end matter before flagging anything. Check whether an apparent omission is disclosed or defined elsewhere.
2. **Extract headline quantitative claims.** List the core equations, fitted parameters, material constants, scaling exponents, and table-vs.-abstract numbers.
3. **Recompute in Python/SymPy (`python3 -I`).** Never rely on mental algebra. If `numpy`/`scipy`/`sympy` are installed in `~/.local` or a virtual environment, invoke a dedicated venv interpreter with `-I` (since `-I` ignores `~/.local` user site-packages). Write and execute self-contained checks for:
   - **Algebra & calculus:** Re-derive key equations symbolically; verify integrals, factors of 2, pi, (1 - nu), (1 - nu^2), q^3, and limiting cases.
   - **Dimensions & unit conversions:** Check N/m vs GPa effective thickness, eV/A^3 vs 160.218 GPa, eV vs J, N/tex vs GPa, and 10^6 prefixes.
   - **Symmetry & reciprocity:** Check orthotropic compliance symmetry (nu_xy/E_x = nu_yx/E_y), hexagonal/trigonal isotropy under equibiaxial strain (C_122 = C_111 - C_222 + C_112), and thermodynamic/elastic bounds.
   - **Internal reproducibility:** Substitute reported fit parameters back into the paper's own equations to verify they reproduce the plotted curves and tables; cross-check abstract vs. body vs. conclusions.
4. **Steelman every candidate issue before keeping it.** Test innocent explanations first (alternate coordinate convention such as q = BLA/2, disclosed boundary condition, rounding). Drop any candidate that does not survive steelmanning.
5. **Grade strictly into Tier-A vs. Tier-B:**
   - **Tier-A (Hard Block):** Proven algebraic/calculus error, unit/dimensional conversion error, symmetry/reciprocity violation, direct numerical contradiction with the paper's own equations/tables, or inverted physical definition.
   - **Tier-B (Warning Only):** Undisclosed simulation parameter (cutoff, thermostat, vdW functional), finite-size/strain-rate limitation, or defensible modelling choice that does not mathematically contradict the paper's equations. When unsure between A and B, assign **Tier-B**.
6. **Emit `(Where / Why / How)` receipts.** For each surviving finding, report:
   - **Tier & Severity:** `Tier-A` or `Tier-B` (`major` | `moderate` | `minor`)
   - **WHERE:** Section/equation/table + exact verbatim quote (<= 300 chars)
   - **WHY:** Concise derivation + the exact Python/SymPy command and numerical output
   - **HOW:** Concrete corrected equation, parameter, or disclosure text
