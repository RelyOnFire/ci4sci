# CI4Sci

Continuous Integration for Science — Stage 0 Epistemic Firewall for AI-for-Science & Autoformalization

The [materials science pilot](https://ci4sci.org/#pilot) reports the project’s 19 December 2026 snapshot of 33 papers and 244 typed laws. The public ledger and RSS feed name only two calibration benchmarks with published corrections, [Meyer et al.](https://doi.org/10.1103/PhysRevLett.110.239902) and [Liu et al.](https://doi.org/10.1021/acsnano.7b02463). The [disclosure policy](https://ci4sci.org/ledger#policy) governs any new listing.

This Astro site builds five public pages, an unlisted brand comparison, a custom 404, RSS, robots.txt, a sitemap and a downloadable JSON Schema. The GitHub Action and Audit Ledger are open-source previews under active development. The example tag, inputs and modes describe a proposed interface. This repository contains no Action implementation, per-paper audit files, private leads, manuscript uploader or model credentials.

[Closed beta requests](https://ci4sci.org/#beta) open a public GitHub issue. Share only a broad subfield and a count of 2–5 papers. Keep identifying details, findings and manuscripts out of GitHub.

## Run locally

Use Node 24 (the tested version is pinned in `.node-version`) and npm. From the directory containing `package.json`, run the following commands.

```sh
npm ci
npm run build
npm run preview
```

For editing, run `npm run dev`. For Workers routing and header checks, run `npx wrangler dev --local` after building. To check the upload configuration without publishing, run `npx wrangler deploy --dry-run`.

The production build runs automated checks against the generated files. Run them again with `npm test`. A failure exits nonzero and blocks deployment in Workers Builds. Astro and Wrangler are the only direct npm dependencies. Both are build tools. Two overrides keep SVGO’s transitive CSS parser packages on patched releases.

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

`output: 'static'` and file-format output produce `method.html`, `action.html`, `firewall.html`, `ledger.html` and the unlisted `brand.html` alongside `index.html`. Workers Static Assets serves these at clean paths without trailing slashes. The root `404.html` handles missing paths with HTTP 404. There is no SSR adapter, Worker entrypoint, database, scheduled job, API request or third-party font request. Build-time endpoints become files in `dist/`.

Static-asset requests are free and unlimited. The Workers Free build allowance is 3,000 build minutes per month at the time of writing. Domain registration, any paid plan and separate manuscript CI or model-provider usage are outside static hosting. The site has no ongoing server operations. As with any repository, review dependency advisories and changes in third-party service terms.

Cloudflare references include [Git integration](https://developers.cloudflare.com/workers/ci-cd/builds/), [build settings](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), [build limits](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/), [static asset billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [HTML routing](https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/) and [custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).

## Editing the site

- **Domain** — Change only `site` in `astro.config.mjs` to update generated canonical, OpenGraph, RSS, robots and sitemap URLs. Bind the new hostname in Cloudflare separately.
- **Repository** — Edit the public link in `src/lib/site.ts` if the placeholder changes. The workflow reference in `src/lib/workflows.ts` is separate because a website repository and an Action repository can differ. The tests enforce the current preview reference.
- **Visuals** — Source Serif 4, Inter and IBM Plex Mono are local Latin WOFF2 assets with SIL Open Font License notices in `public/licenses/`. The plot is a synthetic mathematical illustration. Regenerate it with `node scripts/surface.mjs`. The 1200×630 sharing image is a separate, finished static asset.
- **Theme and interaction** — The small local script stores only the theme preference in the browser. The layer disclosures, physical-law example, content and navigation work without JavaScript. The CSP permits inline styles for Astro’s build-time syntax highlighting and restricts scripts to this origin.
- **Pilot** — Maintain public aggregates in `src/lib/pilot.ts`. Check the snapshot date, dashboard, anonymized examples and disclosure text together. Update `tests/pilot.test.mjs` when releasing a new snapshot. The build checks both evidence levels of the blocked lane, the totals, the public records and the beta link.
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
│   ├── sharing.png
│   └── ui.js
├── scripts/
│   ├── brand.mjs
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
│   │   ├── Pilot.astro
│   │   ├── Stack.astro
│   │   └── Wordmark.astro
│   ├── config/
│   │   └── brand.ts
│   ├── content/
│   │   └── ledger/
│   │       ├── liu-2013.md
│   │       └── meyer-2012.md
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
│   │   ├── site.ts
│   │   └── workflows.ts
│   ├── pages/
│   │   ├── 404.astro
│   │   ├── action.astro
│   │   ├── brand.astro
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
│   │   └── global.css
│   ├── content.config.ts
│   └── surface.svg
├── tests/
│   ├── brand.test.mjs
│   ├── pilot.test.mjs
│   └── static.test.mjs
├── .gitignore
├── .node-version
├── README.md
├── astro.config.mjs
├── package-lock.json
├── package.json
├── tsconfig.json
└── wrangler.jsonc
```
