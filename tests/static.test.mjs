import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, existsSync} from 'node:fs';
import config from '../astro.config.mjs';
import {latex, quantitative} from '../src/lib/workflows.ts';
import {routes, betaRequest, installCommands} from '../src/lib/site.ts';

const read = file => readFileSync('dist/' + file, 'utf8');
const paths = routes.map(([path]) => path);
const name = path => path === '/' ? 'index.html' : path.slice(1) + '.html';
const html = path => read(name(path));
const absolute = path => new URL(path, config.site).href;
const snippets = path => [...html(path).matchAll(/<pre\b[^>]*><code\b[^>]*>([\s\S]*?)<\/code><\/pre>/g)]
  .map(([,s]) => s.replace(/<[^>]+>/g,'').replaceAll('&quot;','"').replaceAll('&#39;',"'")
    .replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&'));

test('six public routes, a privacy policy, an unlisted brand page, a noindex 404 and no server entrypoint', () => {
  assert.deepEqual(paths, ['/','/method','/action','/firewall','/explorer','/ledger']);
  assert.deepEqual(readdirSync('dist').filter(f => f.endsWith('.html')).sort(),
    [...paths.map(name), 'privacy.html', 'brand.html', '404.html'].sort());
  assert.match(html('/404'), /name="robots" content="noindex"/);
  assert.equal(config.output, 'static');
  assert.equal(config.adapter, undefined);
  const wrangler = JSON.parse(readFileSync('wrangler.jsonc','utf8'));
  assert.equal(wrangler.main, undefined);
  assert.deepEqual(wrangler.assets, {directory:'./dist',not_found_handling:'404-page'});
  assert.ok(!existsSync('dist/_worker.js') && !existsSync('dist/server'));
});

test('each page has a title, canonical URL, current navigation and social card', () => {
  const png = readFileSync('dist/sharing.png');
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  const titles = new Set();
  for (const path of paths) {
    const page = html(path);
    titles.add(page.match(/<title>(.+?)<\/title>/)[1]);
    assert.equal(page.match(/<h1\b/g)?.length, 1);
    assert.ok(page.includes('rel="canonical" href="' + absolute(path) + '"'), path);
    assert.ok(page.includes('href="' + path + '" aria-current="page"'));
    assert.ok(page.includes('property="og:url" content="' + absolute(path) + '"'));
    assert.ok(page.includes('property="og:image" content="' + absolute('/sharing.png') + '"'));
    const tags = [...page.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]*)"\s*\/?>/g)];
    const meta = Object.fromEntries(tags.map(([,key,value])=>[key,value]));
    const title = page.match(/<title>(.+?)<\/title>/)[1];
    assert.ok(meta.description.length > 0);
    assert.equal(meta['twitter:card'], 'summary_large_image');
    assert.equal(meta['og:image:type'], 'image/png');
    assert.equal(meta['og:image:width'], String(png.readUInt32BE(16)));
    assert.equal(meta['og:image:height'], String(png.readUInt32BE(20)));
    assert.ok(meta['og:image:alt']?.includes('CI4Sci'));
    for (const prefix of ['og:', 'twitter:']) {
      assert.equal(meta[prefix+'title'], title);
      assert.equal(meta[prefix+'description'], meta.description);
      assert.equal(meta[prefix+'image'], absolute('/sharing.png'));
      assert.equal(meta[prefix+'image:alt'], meta['og:image:alt']);
    }
  }
  assert.equal(titles.size, paths.length);
});

test('all local links, fragments, styles, scripts and font assets resolve', () => {
  for (const path of [...paths,'/privacy','/404','/brand']) {
    const page = html(path);
    const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(new Set(ids).size, ids.length, 'duplicate id on ' + path);
    for (const [,value] of page.matchAll(/\s(?:src|href)="([^"]+)"/g)) {
      const url = new URL(value, absolute(path));
      if (url.origin !== new URL(config.site).origin) continue;
      const file = [...paths, '/privacy', '/404', '/brand'].includes(url.pathname)
        ? name(url.pathname) : url.pathname.slice(1);
      assert.ok(existsSync('dist/' + file), path + ' links to ' + value);
      if (url.hash) assert.ok(read(file).includes('id="' + url.hash.slice(1) + '"'), value);
    }
    const scripts = [...page.matchAll(/<script\b[^>]*>/g)].map(m=>m[0]);
    assert.ok(scripts.includes('<script src="/ui.js">'));
    assert.equal(scripts.length, path === '/explorer' ? 2 : 1);
    for (const script of scripts) assert.match(script, /src="\/[^/]/);
  }
  for (const f of readdirSync('dist/_astro').filter(f => f.endsWith('.css'))) {
    for (const [,asset] of read('_astro/'+f).matchAll(/url\(["']?(\/_astro\/[^"')]+)/g))
      assert.ok(existsSync('dist'+asset),asset);
  }
  assert.match(read('_headers'), /\/_astro\/\*\s+Cache-Control: public, max-age=31536000, immutable/);
  assert.match(read('_headers'), /script-src 'self'/);
});

test('sitemap, robots and RSS use the configured origin', () => {
  const locs = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
  assert.deepEqual(locs, [...paths,'/privacy'].map(absolute));
  assert.ok(read('robots.txt').includes(absolute('/sitemap.xml')));
  const rss = read('rss.xml');
  assert.ok(rss.includes(absolute('/rss.xml')));
  const records = [...rss.matchAll(/<guid isPermaLink="true">(.*?)<\/guid>/g)].map(m=>m[1]);
  assert.ok(records.includes(absolute('/ledger#meyer-2012')));
  assert.equal(records.length, readdirSync('src/content/ledger').filter(f=>f.endsWith('.md')).length);
  for (const record of records) {
    assert.ok(record.startsWith(absolute('/ledger#')));
    assert.ok(html('/ledger').includes('id="' + new URL(record).hash.slice(1) + '"'));
  }
  assert.match(html('/ledger'), /10\.1103\/PhysRevLett\.110\.239902/);
  assert.match(html('/ledger'), /arXiv:1203\.2372/);
  assert.match(rss, /Historical calibration/);
});

const quickStart = [
  'git clone https://github.com/RelyOnFire/ci4sci.git',
  'python3 ci4sci/science/tools/check_refs.py manuscript.tex refs.bib',
].join('\n');

test('homepage and Explorer share the local quick start and public beta flow', () => {
  const guide = readFileSync('science/skills/README.md','utf8');
  assert.ok(guide.includes(quickStart.replace('\n','\n    ')));
  assert.ok(guide.includes('--live-crossref'));
  assert.ok(guide.includes(installCommands.replace('\n','\n    ')));
  assert.equal(installCommands, 'claude plugin marketplace add RelyOnFire/ci4sci\nclaude plugin install ci4sci@ci4sci');
  const hero = html('/').split('id="pilot"')[0];
  assert.ok(hero.includes('href="/explorer"'));
  assert.match(hero,/standalone citation scanner.*offline.*no manuscript uploads.*Claude Code may send draft text/);
  assert.match(hero,/href="https:\/\/claude\.ai\/customize\/plugins\/id\/2904f90b-899a-4916-ad4a-0f79e27148b5%40anthropic-plugin-directory\?via=directory"[^>]*>Add to Claude/);
  assert.match(hero,/SymPy/);
  assert.ok(existsSync('science/tools/check_refs.py'));
  assert.ok(existsSync('science/explorer/firewall_public.json'));
  assert.match(readFileSync('science/LICENSE','utf8'),/^MIT License/);
  for (const skill of ['ci4sci-physics-audit','ci4sci-citation-firewall','ci4sci-typed-laws'])
    assert.ok(existsSync('science/skills/'+skill+'/SKILL.md'));
  for (const path of ['/', '/explorer']) {
    const page = html(path);
    const banner = page.split('id="skills"')[1].split('</section>')[0].replaceAll('&amp;', '&');
    assert.ok(banner.includes('Run CI4Sci Locally on Your Draft'));
    assert.deepEqual([...banner.matchAll(/<code[^>]*>(ci4sci-[\w-]+)<\/code>/g)].map(m=>m[1]),
      ['ci4sci-physics-audit','ci4sci-citation-firewall','ci4sci-typed-laws']);
    assert.ok(banner.includes('href="'+betaRequest+'"'));
    assert.match(banner,/Request Closed-Beta Audit/);
    assert.match(banner,/Install MIT Skills Pack/);
    assert.ok(banner.includes('href="https://github.com/RelyOnFire/ci4sci/tree/main/science/skills"'));
    assert.match(banner,/Crossref and OpenAlex/);
    assert.doesNotMatch(banner,/pending release|<button[^>]*disabled/);
    assert.equal(banner.match(/data-copy\b/g)?.length,path==='/' ? 1 : 2);
    assert.match(banner,/Missing files can be silently skipped/);
    assert.match(banner,/Tier A blocks reuse.*Tier B warns.*false positives.*DFT or MD.*raw-data replication.*peer review/s);
    assert.ok(banner.includes('href="/method#notices"'));
    assert.equal(snippets(path)[0],installCommands);
    assert.equal(snippets(path).at(-1),quickStart);
    assert.ok(page.indexOf('id="skills"')<page.indexOf('<footer'));
    if (path==='/explorer') assert.ok(page.indexOf('id="inspector"')<page.indexOf('id="skills"'));
  }
});

test('highlighting preserves exact workflows, including YAML indentation', () => {
  assert.deepEqual(snippets('/'), [installCommands,latex,quickStart]);
  assert.deepEqual(snippets('/explorer'), [installCommands,quickStart]);
  assert.deepEqual(snippets('/action'), [latex, quantitative]);
  for (const workflow of [latex,quantitative]) {
    assert.match(workflow, /uses: RelyOnFire\/ci4sci@v0\.1/);
    assert.match(workflow, /persist-credentials: false/);
  }
  assert.doesNotMatch(latex, /secrets\./);
  assert.match(quantitative, /\$\{\{ secrets\.VERIFICATION_KEY \}\}/);
  assert.doesNotMatch(quantitative, /pull_request/);
});

test('downloaded JSON Schema and the copyable example match', () => {
  const schema = JSON.parse(read('physical-law.schema.json'));
  assert.deepEqual(JSON.parse(snippets('/firewall')[0]), schema);
  assert.equal(schema.additionalProperties, false);
  assert.equal(schema.$defs.dim.minItems,7);
  assert.equal(schema.$defs.dim.maxItems,7);
  assert.deepEqual(schema.properties.audit_status.enum, ['ADMITTED','ADMITTED_WITH_WARNINGS','BLOCKED']);
  for (const key of ['structural_scale','defect_topology','loading_mode','field_type',
    'temperature_k','frequency_hz','validity_assumptions']) assert.ok(schema.required.includes(key));
  assert.deepEqual(schema.required, Object.keys(schema.properties));
});
