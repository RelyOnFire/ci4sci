---
name: ci4sci-typed-laws
description: Extract FormalGen v2 dependent-typed physical-law bricks (material, input/output quantities, units, structural_scale, defect_topology, loading_mode, temperature) from a materials-science or physics manuscript and check for same-context cross-paper contradictions.
---

# CI4Sci FormalGen v2 Typed-Law Extraction

Compile a manuscript's quantitative physical laws into dependent-typed bricks ready for multi-paper composition and contradiction checking.

## Workflow

1. **Extract 5-10 atomic physical laws** from the manuscript, tagging each with:
   - `material`, `input_qty`, `output_qty`, `input_unit`, `output_unit`
   - `relation_type` (`constitutive_equation` | `scaling_law` | `monotonic_trend` | `point_value`)
   - Dependent context: `structural_scale`, `defect_topology`, `loading_mode`, `field_type`, `temperature_k`, `frequency_hz`, `validity_assumptions`
2. **Enforce unit & regime hygiene:** Never conflate dimensionless fit parameters with dimensional moduli (e.g., `youngs_modulus_2d` must have dimension `N/m`, `youngs_modulus` must have dimension `GPa`), and distinguish local atomic bond strain (`local_bond_strain`) from macroscopic `tensile_strain`.
3. **Cross-check against available firewall artifacts:**
   - **Public plugin pack:** Automated multi-paper graph composition (`10_compose_and_detect.py`) is **not included** in the public plugin release. Manually compare extracted brick types, units, and validity assumptions against `${CLAUDE_PLUGIN_ROOT:-.}/explorer/firewall_public.json` (and note when no matching context exists).
   - **Full CI4Sci source checkout only:** Run `python3 scripts/10_compose_and_detect.py --refresh-firewall --max-hops 3 --rel-threshold 0.25`.
4. **Summarize** any admissible same-context comparisons, any blocked dependencies, and any same-context numerical discrepancies (> 25% relative difference under matching dependent types), clearly noting when automated composition was unavailable.
