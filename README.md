# CI4Sci

Continuous Integration for Science — Manuscript consistency checks and a Stage 0 epistemic firewall

Use the [standalone scanner](https://ci4sci.org/#skills) offline with no manuscript upload. For model-assisted checks, review your provider’s data policy before opening a draft.

[Add CI4Sci to Claude](https://claude.ai/customize/plugins/id/2904f90b-899a-4916-ad4a-0f79e27148b5%40anthropic-plugin-directory?via=directory) from Anthropic’s plugin directory, or run these in a terminal for the full plugin with its scripts:

```sh
claude plugin marketplace add RelyOnFire/ci4sci
claude plugin install ci4sci@ci4sci
```

[Inspect the frozen v2 pilot](https://ci4sci.org/explorer) · [Dispute a flag](https://ci4sci.org/ledger#corrections) · [Public audit and upstream checklist](PUBLIC-AUDIT.md)

The [materials science pilot](https://ci4sci.org/#pilot) reports the 19 December 2026 snapshot of 50 papers and 376 typed laws. The counts describe this corpus only. The [calibration study](https://ci4sci.org/method#validation) compares drafts with the published PDFs. The [firewall](https://ci4sci.org/firewall#paths) shows why changes to an upstream equation can affect several predictions. The public ledger and RSS feed name only two calibration benchmarks with published corrections, [Meyer et al.](https://doi.org/10.1103/PhysRevLett.110.239902) and [Liu et al.](https://doi.org/10.1021/acsnano.7b02463). The [disclosure policy](https://ci4sci.org/ledger#policy) governs any new listing.

This Astro site builds six public pages, a [privacy policy](https://ci4sci.org/privacy), an unlisted brand comparison, a custom 404, RSS, robots.txt, a sitemap and a downloadable JSON Schema. The GitHub Action and Audit Ledger are open-source previews under active development. The example tag, inputs and modes describe a proposed interface. This repository contains no Action implementation, private audit files, embargoed identities, manuscript uploader or model credentials.

[Free beta audit requests](https://ci4sci.org/#beta) open a public GitHub issue. Share only a broad subfield and a count (one LaTeX draft or 2–5 papers). Keep identifying details, findings and manuscripts out of GitHub. Wait for a private channel before sharing any files.

## Epistemic Firewall Explorer

[Open the canvas](https://ci4sci.org/explorer) to trace the six three-hop cascades checked against journal PDFs. Hover over a law or wire to follow a connection. Select it to inspect both the physical context and the evidence. The firewall switch simulates unguarded composition without altering the underlying decisions.

- [Multiscale chain](https://ci4sci.org/explorer#multiscale) shows a conditional transfer from CNT fiber to a fiber bundle.
- [Graphene cluster](https://ci4sci.org/explorer#graphene) merges laws by ID. The inspector lists which chains use each connection. A path through the merged graph may span more than one recorded chain.
- [All chains](https://ci4sci.org/explorer#verified) opens the default preset. Use the chain picker to search by law, material, paper or quantity. Share a selected path with its URL, such as [chain 17](https://ci4sci.org/explorer#chain-17).
- [Corpus ledger](https://ci4sci.org/explorer#ledger) indexes all papers and their laws. Its paper-level classifications are separate from the sign-off on individual findings.
- [Contradiction gate](https://ci4sci.org/explorer#gate) compares values under matching conditions. Each comparison uses its own common scale starting at zero.

The Explorer reads the [public export](public/firewall_public.json) once in the browser. The homepage, firewall and summary counts use the same file at build time. Graph layout, search, filters and inspection run locally in the browser. No manuscript processing takes place on this site.

## Field reports and offline Explorer

[Audits by field](https://ci4sci.org/explorer#programs) and the homepage use the same validated [program export](explorer/site_data.json). The original graph remains the frozen materials pilot. The [impact log](https://ci4sci.org/ledger#impact) separates an author confirmation from a version check closed without outreach. The [weekly protocol](https://ci4sci.org/method#sweep) and [MCP configuration](https://ci4sci.org/method#mcp) describe tools run outside this static site.

**On the audit workstation** run the following from the website checkout. The exporter uses Python 3.10+ and the standard library. The reporting date labels the current snapshot and does not reconstruct historical database state. Run after the weekly process finishes so all three databases represent the same reporting point.

```sh
python3 -I scripts/export_site_data.py --as-of "$(date +%F)"
git diff -- explorer/site_data.json
python3 -I tests/test_site_data.py
npm run build
```

The default root is `~/Documents/Git/CI4Sci/science/data`. Use `--data-dir` to change it. Only the three fixed subdirectories' `audit.sqlite` files are opened read-only. Missing inputs or inconsistent links stop generation before replacing the output. Use `--check` with the same arguments to detect drift without writing. Review and commit only the sanitized JSON when updating counts. Cloudflare needs neither SQLite nor the workstation.

- Each paper node counts once per stage if any corresponding `audit.level` is `recompute` or `verify`. Fetch counts use `paper_ext.source_kind` of `latex` or `pdf_only`. Missing historical fetch counts are null.
- Each `error` row with tier A, verdict CONFIRMED or PARTLY, and severity major or moderate counts once. Minor findings do not count. The affected paper count uses distinct nodes. Findings resolved in print or rejected on review have verdict `NOT CONFIRMED`. Those on hold because the journal version could not be read have verdict `UNCHECKABLE`. Neither group counts, and the reasons stay in each private database. Neither `counted` nor `hand_checked` is a filter. These counts do not imply public disclosure, independent PDF adjudication of each row or estimates of prevalence.
- The initial 22 December 2026 report is a team-supplied snapshot. Reproduce it explicitly with `python3 -I scripts/export_site_data.py --snapshot`. The SQLite path never falls back to this file.
- Optional `data/disclosure_registry.json` maps neutral case labels to objects with just `disclosure_status`. Never commit an arXiv ID, DOI, title or author for an anonymous case. For a more restrictive local registry, use `--registry` with a file outside the repository. Unlisted entries default to `private_notified_embargoed`. That state and `pending_print_check` produce no dossier or identifier. No deadline or database value promotes a record.
- For a newly approved `confirmed_anonymous` or `resolved_anonymous` entry, review the text separately. Naming a paper needs the author’s agreement or a published correction. Add only the case label to the registry and release lists in the exporter and `src/lib/programs.ts`. Add a matching card in `ImpactLog.astro` and test it. The exporter never copies text or identifiers from the databases. Withdrawing approval requires a new export and rebuild. Previously distributed copies cannot be recalled.
- `npm run build` generates a self-contained `explorer/index.html` for offline review. It includes the public graph, current programs, downloadable data, impact log, policy and MCP instructions. Links to other pages and external references require internet access. Only `dist/` is deployed.

## Run locally

The [MIT Skills Pack callout](https://ci4sci.org/#skills) on the homepage and [Explorer](https://ci4sci.org/explorer#skills) links to the [public installation guide](science/skills/README.md). Run the scanner from the folder containing your draft. Live lookups send cited DOIs to Crossref and OpenAlex. Omit `--live-crossref` for an offline scan. The website itself runs no manuscript checks.

Use Node 24 (the tested version is pinned in `.node-version`) and npm. From the directory containing `package.json`, run the following commands.

```sh
npm ci
npm run build
npm run preview
```

For editing, run `npm run dev`. For Workers routing and header checks, run `npx wrangler dev --local` after building. To check the upload configuration without publishing, run `npx wrangler deploy --dry-run`.

The production build runs automated checks against the generated files. Run them again with `npm test`. A failure exits nonzero and blocks deployment in Workers Builds. Astro and Wrangler are the only direct npm dependencies. Both are build tools. Two overrides keep SVGO’s transitive CSS parser packages on patched releases.

For the optional browser checks, use a separate Python environment with Playwright and Chromium installed. Run `npm run preview` after building, then `python3 tests/browser.py http://localhost:4321` in another terminal. Use the actual preview address if different. Set `CHROMIUM_PATH` to use an existing Chromium executable. These tests simulate clipboard success and refusal without writing to the system clipboard or posting issues.

## Deploy in five steps

1. **Push the source to GitHub.** Create an empty `RelyOnFire/ci4sci` repository on GitHub if it does not exist. Extract the source archive, open the inner `ci4sci` directory and run the commands below for a new repository. Make sure `package.json`, `package-lock.json`, `.node-version` and `wrangler.jsonc` are at the repository root. For an existing repository, commit the files in a checkout and merge through the normal review process.

   ```sh
   git init -b main
   git add .
   git commit -m "Build CI4Sci static website"
   git remote add origin https://github.com/RelyOnFire/ci4sci.git
   git push -u origin main
   ```

2. **Prepare the domain.** Register `ci4sci.org` if needed. Add the domain to the same Cloudflare account on the Free plan, check the imported DNS records including mail, and set the assigned nameservers at your registrar if required. Wait for the zone to show Active. Resolve any conflicting records on the intended hostname before switching traffic.

3. **Connect GitHub.** In [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages), choose **Create application → GitHub**. Authorize the Cloudflare GitHub app for the intended repository and choose `RelyOnFire/ci4sci`. Create a Worker named `ci4sci` to match the Wrangler configuration.

4. **Configure Workers Builds.** Set production branch `main`, keep the repository root as the build root, set build command `npm run build` and deploy command `npx wrangler deploy`. Keep automatic deployment on production pushes enabled. Choose **Save and Deploy**. No secrets or Pages output-directory setting are needed. Check the build log, then open the supplied `workers.dev` URL and test `/ledger` and a missing path. Future pushes to `main` repeat the build and deploy automatically.

5. **Bind the apex domain.** Open **Workers & Pages → ci4sci → Settings → Domains & Routes → Add → Custom Domain**. Enter `ci4sci.org` and select **Add Custom Domain**. Cloudflare provisions DNS and TLS. After activation, verify [the homepage](https://ci4sci.org), [RSS](https://ci4sci.org/rss.xml), [the sitemap](https://ci4sci.org/sitemap.xml) and the custom 404 over HTTPS.

### Troubleshooting the first build

If Cloudflare stops at **Cloning**, check that its GitHub app can access this repository and that the build targets `main`. A failure at this stage occurs before Astro starts. After changing production settings, check a fresh build for the current `main` commit and confirm the build command is `npm run build`.

If a push produces no build, check [Installed GitHub Apps](https://github.com/settings/installations) for the repository owner. Under **Cloudflare Workers & Pages → Configure**, verify that repository access includes `RelyOnFire/ci4sci`. After granting access, push to `main` and look for the matching commit in Cloudflare’s build history.

### Hosting and costs

`output: 'static'` and file-format output produce `method.html`, `action.html`, `firewall.html`, `explorer.html`, `ledger.html` and the unlisted `brand.html` alongside `index.html`. Workers Static Assets serves these at clean paths without trailing slashes. The root `404.html` handles missing paths with HTTP 404. There is no SSR adapter, Worker entrypoint, database, scheduled job, API request or third-party font request. Build-time endpoints become files in `dist/`.

Static-asset requests are free and unlimited. The Workers Free build allowance is 3,000 build minutes per month at the time of writing. Domain registration, any paid plan and separate manuscript CI or model-provider usage are outside static hosting. The site has no ongoing server operations. As with any repository, review dependency advisories and changes in third-party service terms.

Cloudflare references include [Git integration](https://developers.cloudflare.com/workers/ci-cd/builds/), [build settings](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), [build limits](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/), [static asset billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [HTML routing](https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/) and [custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).

## Editing the site

- **Domain** — Change only `site` in `astro.config.mjs` to update generated canonical, OpenGraph, RSS, robots and sitemap URLs. Bind the new hostname in Cloudflare separately.
- **Repository** — Edit the public link in `src/lib/site.ts` if the placeholder changes. The workflow reference in `src/lib/workflows.ts` is separate because a website repository and an Action repository can differ. The tests enforce the current preview reference.
- **Visuals** — Source Serif 4, Inter and IBM Plex Mono are local Latin WOFF2 assets with SIL Open Font License notices in `public/licenses/`. The plot is a synthetic mathematical illustration. Regenerate it with `node scripts/surface.mjs`. The 1200×630 sharing image is a separate, finished static asset.
- **Theme and interaction** — The small local script stores only the theme preference in the browser. The layer disclosures, physical-law example, content and navigation work without JavaScript. The CSP permits inline styles for Astro’s build-time syntax highlighting and restricts scripts to this origin.
- **Pilot** — Replace `public/firewall_public.json` only with a reviewed, disclosure-safe public v2 export. Keep the underlying private review dataset outside this repository. Then run `npm run anonymize`. It reduces anonymized records to shared vocabulary in both copies and stops on any finding without a reviewed class. The build refuses an export that skipped this step. The build compares all counts and chain references with the published data. Update the snapshot date in `src/lib/pilot.ts` and approved checksum in `tests/trust.test.mjs` only after review. The scanner export must match. See the [release checklist](PUBLIC-AUDIT.md). Check the dashboard, calibration results, anonymized examples and disclosure text together. Review the snapshot assertions in `tests/pilot.test.mjs` and `tests/explorer.test.mjs` when releasing new data. The build checks both evidence levels of the blocked lane, the totals, the public records and the beta link.
- **Firewall** — The interactive cases are educational illustrations. The [downloadable v2 draft](https://ci4sci.org/physical-law.schema.json) and displayed source come from one JSON file. The draft replaces the [previous schema](https://github.com/RelyOnFire/ci4sci/blob/ad78c49b13d26316f4de7df31f574bc2978729b2/src/lib/physical-law.schema.json) at the same URL. It requires seven additional physical context fields and uses three admission states. The schema validates structure. It cannot certify a paper, check dimensional equivalence or verify a human signature.

## Brand assets

Change `ACTIVE_MARK` in [src/config/brand.ts](src/config/brand.ts) to either `euclidean` or `turnstile` and rebuild to change the header, footer and favicon together. To compare the designs, open `/brand` directly. The page stays out of site navigation and the sitemap and requests `noindex, nofollow`.

**Sample badges only.** “Tier-A passing” illustrates how a result would look. Neither badge reports a live check or certifies a manuscript.

| Variant | Horizontal lockup | Example badge |
| --- | --- | --- |
| [A · Turnstile](public/brand/ci4sci-mark-turnstile.svg) | ![CI4Sci with a turnstile](public/brand/ci4sci-lockup-turnstile.svg) | ![Sample only — CI4Sci Tier-A passing](public/brand/ci4sci-badge-turnstile.svg) |
| [B · Euclidean](public/brand/ci4sci-mark-euclidean.svg) | ![CI4Sci with a compass circle](public/brand/ci4sci-lockup-euclidean.svg) | ![Sample only — CI4Sci Tier-A passing](public/brand/ci4sci-badge-euclidean.svg) |

`BrandMark` and `BrandLockup` accept an optional `variant` and a `size` in pixels. The standalone `Wordmark` accepts `size`. All three default to 32 px high. The outlined lettering combines IBM Plex Mono (600 for CI, 400 for 4) and Source Serif 4 (600 for Sci) on a common baseline. Font licenses are in [public/licenses](public/licenses/).

After editing the artwork in `src/brand/`, run `node scripts/brand.mjs` to refresh the six SVG files in `public/brand/`. The build checks that they match the component artwork. Switching the active mark alone requires no regeneration.

## Ledger publication boundary

Keep private leads, correspondence, reviews and draft findings outside this repository, including branches and build previews. A blocked site build cannot undo a public Git commit.

The only accepted frontmatter fields are `paper_id`, `discipline`, `status`, `verified_date`, `erratum_doi`, `summary` and `fingerprint_rule`. Quote dates as YYYY-MM-DD. A `calibration` cites an existing public correction and uses the date its citation was checked. A future `verified` entry uses the signed decision date and may set the required DOI field to null when no erratum exists.

Before any future audit listing, document Tier A evidence, the human journal-PDF check (`hand_checked = 1`), blind recheck sampling, private notice to the authors, at least 30 days for a response, review of any reply and final human sign-off in the private adjudication system. Only after approval, add the public Markdown under `src/content/ledger/` and register its stable filename stem, status and DOI in the explicit approval map in `src/lib/ledger.ts`. Review the rendered record and feed. This allowlist prevents accidental publication of a new file and status or DOI changes. It does not authenticate reviewers or replace editorial review of text changes.

## Complete source tree

The archive excludes build output, installed dependencies, Git history, local caches and credentials.

```text
ci4sci/
├── .claude-plugin/marketplace.json
├── data/
│   ├── december-2026.json
│   └── disclosure_registry.json
├── explorer/site_data.json
├── science/
│   ├── .claude-plugin/plugin.json
│   ├── explorer/firewall_public.json
│   ├── skills/
│   │   ├── ci4sci-citation-firewall/SKILL.md
│   │   ├── ci4sci-physics-audit/SKILL.md
│   │   ├── ci4sci-typed-laws/SKILL.md
│   │   └── README.md
│   ├── tools/
│   │   ├── check_refs.py
│   │   └── render_report.py
│   └── LICENSE
├── public/
│   ├── brand/
│   │   ├── ci4sci-badge-euclidean.svg
│   │   ├── ci4sci-badge-turnstile.svg
│   │   ├── ci4sci-lockup-euclidean.svg
│   │   ├── ci4sci-lockup-turnstile.svg
│   │   ├── ci4sci-mark-euclidean.svg
│   │   └── ci4sci-mark-turnstile.svg
│   ├── licenses/
│   │   ├── ibm-plex-mono-OFL.txt
│   │   ├── inter-OFL.txt
│   │   └── source-serif-4-OFL.txt
│   ├── _headers
│   ├── firewall_public.json
│   ├── sharing.png
│   └── ui.js
├── scripts/
│   ├── brand.mjs
│   ├── export_explorer.mjs
│   ├── export_site_data.py
│   └── surface.mjs
├── src/
│   ├── brand/
│   │   ├── artwork.ts
│   │   └── glyphs.ts
│   ├── components/
│   │   ├── BrandLockup.astro
│   │   ├── BrandMark.astro
│   │   ├── Cases.astro
│   │   ├── CodeBlock.astro
│   │   ├── Composition.astro
│   │   ├── Icon.astro
│   │   ├── ImpactLog.astro
│   │   ├── JsonLink.astro
│   │   ├── Pilot.astro
│   │   ├── Programs.astro
│   │   ├── Screening.astro
│   │   ├── SkillsPack.astro
│   │   ├── Stack.astro
│   │   └── Wordmark.astro
│   ├── config/
│   │   └── brand.ts
│   ├── content/
│   │   └── ledger/
│   │       ├── liu-2013.md
│   │       └── meyer-2012.md
│   ├── explorer/
│   │   ├── app.ts
│   │   ├── canvas.ts
│   │   ├── inspector.ts
│   │   ├── model.ts
│   │   ├── tables.ts
│   │   └── ui.ts
│   ├── fonts/
│   │   ├── ibm-plex-mono-latin-500-normal.woff2
│   │   ├── inter-latin-wght-normal.woff2
│   │   ├── source-serif-4-latin-standard-italic.woff2
│   │   └── source-serif-4-latin-standard-normal.woff2
│   ├── layouts/
│   │   ├── Article.astro
│   │   └── Site.astro
│   ├── lib/
│   │   ├── ledger.ts
│   │   ├── physical-law.schema.json
│   │   ├── pilot.ts
│   │   ├── programs.ts
│   │   ├── site.ts
│   │   └── workflows.ts
│   ├── pages/
│   │   ├── 404.astro
│   │   ├── action.astro
│   │   ├── brand.astro
│   │   ├── explorer.astro
│   │   ├── explorer/site_data.json.ts
│   │   ├── favicon.svg.ts
│   │   ├── firewall.astro
│   │   ├── index.astro
│   │   ├── ledger.astro
│   │   ├── method.astro
│   │   ├── physical-law.schema.json.ts
│   │   ├── robots.txt.ts
│   │   ├── rss.xml.ts
│   │   └── sitemap.xml.ts
│   ├── styles/
│   │   ├── explorer.css
│   │   └── global.css
│   ├── content.config.ts
│   └── surface.svg
├── tests/
│   ├── brand.test.mjs
│   ├── browser.py
│   ├── explorer.test.mjs
│   ├── pilot.test.mjs
│   ├── programs.test.mjs
│   ├── static.test.mjs
│   ├── test_site_data.py
│   └── trust.test.mjs
├── .gitignore
├── .node-version
├── PUBLIC-AUDIT.md
├── README.md
├── astro.config.mjs
├── package-lock.json
├── package.json
├── tsconfig.json
└── wrangler.jsonc
```
