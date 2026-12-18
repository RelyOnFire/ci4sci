// Display-only specifications. They do not run in this website repository.
const preview = '# Preview only. Confirm the Action release and inputs before enabling.';
export const latex = `${preview}
name: Check manuscript
on: [pull_request, workflow_dispatch]
permissions:
  contents: read

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - uses: RelyOnFire/ci4sci@v0.1
        with:
          files: paper/main.tex
          mode: deterministic`;

export const quantitative = `${preview}
name: Check quantitative results
on:
  workflow_dispatch:
permissions:
  contents: read

jobs:
  verify:
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: manuscript-review
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - uses: RelyOnFire/ci4sci@v0.1
        with:
          files: |
            paper/report.md
            paper/report.pdf
            paper/report.tei.xml
          mode: adversarial
          recomputation-key: \${{ secrets.RECOMPUTATION_KEY }}
          verification-key: \${{ secrets.VERIFICATION_KEY }}`;
