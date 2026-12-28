# CI4Sci

CI4Sci helps you find mistakes in a physics or materials-science manuscript before a referee does. It checks whether a paper agrees with itself: whether an equation follows from the one before it, whether units convert correctly, and whether the numbers in the abstract, text and tables match. It also looks up the papers you cite for retractions and corrections.

It is meant for authors checking their own drafts. It does not judge whether raw data are sound, repeat experiments or simulations, or replace peer review. Flags can be wrong, so confirm each one by hand.

## What is included

| Skill | What it does |
| - | - |
| `ci4sci-physics-audit` | Guides Claude to recompute equations, units, limits and tables with short Python scripts, then report each problem with its location, the calculation and a suggested fix. |
| `ci4sci-citation-firewall` | Runs a bundled Python script that collects DOIs and arXiv IDs from your files and checks them for retractions, corrections and expressions of concern. |
| `ci4sci-typed-laws` | Guides Claude to list a paper's quantitative laws with their units and conditions, so that values are compared only when the conditions match. |

Problems are graded. **Tier A** means the paper contradicts itself in a way a calculation can show. **Tier B** is a caution, such as a missing simulation setting.

## Try it

Open the folder that holds your draft and ask:

1. "Audit the equations and tables in `draft.tex` with CI4Sci. Show the calculation behind each problem."
2. "Check the references in `refs.bib` for retractions and corrections. You may look them up online."
3. "List the elastic constants in `draft.tex` with their units, temperature and loading conditions, and tell me which ones can be compared."

A useful answer to the first request can be that no Tier A problem was found.

## Install in Claude Code

    /plugin marketplace add RelyOnFire/ci4sci
    /plugin install ci4sci@ci4sci

## Requirements

- Python 3.10 or later. The citation script uses only the standard library.
- SymPy, NumPy and SciPy for the physics audit, if a calculation needs them. The plugin does not install anything.
- LaTeX or Markdown works best. Text extracted from a PDF can lose symbols, so compare any problem with the PDF page.

## What it runs, reads and sends

- **Files.** The skills read the manuscript and bibliography files you name. The citation script writes a file only if you ask for one with `--json-out`. The optional `tools/render_report.py` turns a findings file into a local HTML page.
- **Python.** The physics audit has Claude write and run short Python scripts on your computer, with your permissions. The `python3 -I` option separates them from your other Python settings. It is **not** a security sandbox, so review scripts before you approve them.
- **Network.** The citation script is offline by default. With `--live-crossref` it sends the DOIs found in your files to `api.crossref.org` and `api.openalex.org`, two public scholarly registries that CI4Sci does not run. It sends no other text. A DOI for your own unpublished work would be included if it appears in the files.
- **Your manuscript.** Claude reads the text you ask it to check, under the terms of your own Claude plan. CI4Sci runs no server for this plugin and does not receive your text or results. For plugins installed from its directory, Anthropic shows publishers totals such as installs and how often each skill runs.
- **Nothing else.** The plugin has no hooks, background processes, telemetry, accounts or keys.

[Privacy policy](https://ci4sci.org/privacy)

## The offline list is small

Without a live lookup, the citation script compares your references with a bundled snapshot of 50 papers. Only two of them can raise a flag, both with published corrections. Use the live lookup for a real check of a bibliography. References without a DOI or arXiv ID cannot be checked, and the script reports them as unchecked rather than clean.

## If something goes wrong

- **`scan_status` is `unchecked`:** no DOI or arXiv ID was found. Add DOIs to the bibliography and run it again.
- **`scan_status` is `partial`:** a registry did not answer or network access is blocked. Run it again later. Do not read the result as clean.
- **`No module named sympy`:** install SymPy in your own Python environment and tell Claude which Python to use.

Ask for help or report a wrong flag in [GitHub issues](https://github.com/RelyOnFire/ci4sci/issues). Issues are public, so do not include manuscripts, names or unpublished results.

## License

MIT
