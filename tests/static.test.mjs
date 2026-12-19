import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, existsSync} from 'node:fs';
import config from '../astro.config.mjs';
import {latex, quantitative} from '../src/lib/workflows.ts';
import {routes} from '../src/lib/site.ts';

const read = file => readFileSync('dist/' + file, 'utf8');
const paths = routes.map(([path]) => path);
const name = path => path === '/' ? 'index.html' : path.slice(1) + '.html';
const html = path => read(name(path));
const absolute = path => new URL(path, config.site).href;
const snippets = path => [...html(path).matchAll(/<pre\b[^>]*><code\b[^>]*>([\s\S]*?)<\/code><\/pre>/g)]
  .map(([,s]) => s.replace(/<[^>]+>/g,'').replaceAll('&quot;','"').replaceAll('&#39;',"'")
    .replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&'));

test('five public routes, an unlisted brand page, a noindex 404 and no server entrypoint', () => {
  assert.deepEqual(paths, ['/','/method','/action','/firewall','/ledger']);
  assert.deepEqual(readdirSync('dist').filter(f => f.endsWith('.html')).sort(),
    [...paths.map(name), 'brand.html', '404.html'].sort());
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
  }
  assert.equal(titles.size, paths.length);
});

test('all local links, fragments, styles, scripts and font assets resolve', () => {
  for (const path of [...paths,'/404','/brand']) {
    const page = html(path);
    const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(new Set(ids).size, ids.length, 'duplicate id on ' + path);
    for (const [,value] of page.matchAll(/\s(?:src|href)="([^"]+)"/g)) {
      const url = new URL(value, absolute(path));
      if (url.origin !== new URL(config.site).origin) continue;
      const file = [...paths, '/404', '/brand'].includes(url.pathname)
        ? name(url.pathname) : url.pathname.slice(1);
      assert.ok(existsSync('dist/' + file), path + ' links to ' + value);
      if (url.hash) assert.ok(read(file).includes('id="' + url.hash.slice(1) + '"'), value);
    }
    assert.deepEqual([...page.matchAll(/<script\b[^>]*>/g)].map(m=>m[0]), ['<script src="/ui.js">']);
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
  assert.deepEqual(locs, paths.map(absolute));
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

test('highlighting preserves exact workflows, including YAML indentation', () => {
  assert.deepEqual(snippets('/'), [latex]);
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
