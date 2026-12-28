---
name: ci4sci-typed-laws
description: List the quantitative laws in a materials-science or physics manuscript with their material, quantities, units, scale, defects, loading and temperature, then compare values by hand only where those conditions match. Use when someone wants to extract, tabulate or compare physical laws or material constants from papers.
---

# CI4Sci Typed-Law Extraction

Turn a manuscript's quantitative laws into records (FormalGen v2 "bricks") that keep their units and conditions.

## Workflow

1. **Extract 5-10 atomic physical laws** from the manuscript, tagging each with:
   - `material`, `input_qty`, `output_qty`, `input_unit`, `output_unit`
   - `relation_type` (`constitutive_equation` | `scaling_law` | `monotonic_trend` | `point_value`)
   - Dependent context: `structural_scale`, `defect_topology`, `loading_mode`, `field_type`, `temperature_k`, `frequency_hz`, `validity_assumptions`
2. **Enforce unit & regime hygiene:** Never conflate dimensionless fit parameters with dimensional moduli (e.g., `youngs_modulus_2d` must have dimension `N/m`, `youngs_modulus` must have dimension `GPa`), and distinguish local atomic bond strain (`local_bond_strain`) from macroscopic `tensile_strain`.
3. **Compare only matching conditions.** If the user supplies several papers, compare laws whose material, quantity, units and conditions agree. `${CLAUDE_PLUGIN_ROOT}/explorer/firewall_public.json` holds example laws from 12 named papers on graphene and related materials, under `papers[].bricks`. Say when nothing there matches. This plugin does not compare papers automatically.
4. **Summarize** the comparisons that were possible, those ruled out because conditions differ, and any difference above 25% under matching conditions. A difference is a reason to look closer, not proof of an error.
