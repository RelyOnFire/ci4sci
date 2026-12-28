# CI4Sci

CI4Sci helps you find mistakes in a physics or materials-science manuscript before a referee does. It checks whether a paper agrees with itself: whether an equation follows from the one before it, whether units convert correctly, and whether the numbers in the abstract, text and tables match. It also looks up the papers you cite for retractions and corrections.

It is meant for authors checking their own drafts. It does not judge whether raw data are sound, repeat experiments or simulations, or replace peer review. Flags can be wrong, so confirm each one by hand.

## What is included

| Skill | What it does |
| - | - |
| `ci4sci-physics-audit` | Guides Claude to recompute equations, units, limits and tables with short Python scripts, then report each problem with its location, the calculation and a suggested fix. |
| `ci4sci-citation-firewall` | Guides Claude to look up the DOIs you cite in two public registries for retractions, corrections and expressions of concern. |
| `ci4sci-typed-laws` | Guides Claude to list a paper's quantitative laws with their units and conditions, so that values are compared only when the conditions match. |

Problems are graded. **Tier A** means the paper contradicts itself in a way a calculation can show. **Tier B** is a caution, such as a missing simulation setting.

## Try it

Open the folder that holds your draft and ask:

1. "Audit the equations and tables in `draft.tex` with CI4Sci. Show the calculation behind each problem."
2. "Check the references in `refs.bib` for retractions and corrections. You may look them up online."
3. "List the elastic constants in `draft.tex` with their units, temperature and loading conditions, and tell me which ones can be compared."

A useful answer to the first request can be that no Tier A problem was found.

## Requirements

- For the physics audit, a session in which Claude can run Python. SymPy, NumPy and SciPy help with some calculations. The plugin does not add any software.
- For the citation check, a session with web access to the two registries.
- LaTeX or Markdown works best. Text extracted from a PDF can lose symbols, so compare any problem with the PDF page.

## What it reads, runs and sends

- **Contents.** This edition contains written instructions only. It has no program files, background processes, telemetry or accounts.
- **Files.** The skills have Claude read the manuscript and bibliography files you name.
- **Python.** The physics audit has Claude write and run short calculations with the access your session allows. Isolated Python is **not** a security sandbox, so review the code before you approve it.
- **Network.** The citation check asks first. If you agree, the DOIs in your bibliography are sent to `api.crossref.org` and `api.openalex.org`, two public scholarly registries that CI4Sci does not run. The skill tells Claude to send them no other text.
- **Your manuscript.** Claude reads the text you ask it to check, under the terms of your own Claude plan. CI4Sci runs no server for this plugin and does not receive your text or results. Anthropic shows publishers totals such as how many people added the plugin and how often each skill runs.

[Privacy policy](https://ci4sci.org/privacy)

## Limits

- A reference without a DOI is reported as not checked.
- Publishers do not always link a correction to the original paper, so a clean result does not clear a bibliography.
- Claude can make mistakes when it reads a paper or writes a calculation. Check its working.

## If something goes wrong

- **References are reported as not checked:** add DOIs to the bibliography, or allow web access and try again.
- **A calculation cannot run:** ask Claude to show the working by hand, or use a session that can run Python.

Ask for help or report a wrong flag in [GitHub issues](https://github.com/RelyOnFire/ci4sci/issues). Issues are public, so do not include manuscripts, names or unpublished results.

## License

MIT
