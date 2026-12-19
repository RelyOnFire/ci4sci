import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decisions, mismatches, pilot } from '../src/lib/pilot.ts';
import { betaRequest, repository } from '../src/lib/site.ts';

const read = file => readFileSync('dist/' + file, 'utf8');
test('the pilot reconciles both BLOCKED evidence levels without creating a fourth lane', () => {
  const overview = read('index.html');
  assert.deepEqual(decisions.map(d => [d.lane,d.papers,d.bricks]), [
    ['ADMITTED',6,44], ['ADMITTED_WITH_WARNINGS',5,36], ['BLOCKED',8,61], ['BLOCKED',14,103],
  ]);
  assert.deepEqual([pilot.papers,pilot.bricks,pilot.verifiedErrors,pilot.citations], [33,244,13,1988]);
  const rows = [...overview.matchAll(/<td[^>]*>(\d+)<\/td>/g)].map(m=>Number(m[1]));
  assert.deepEqual(rows,[6,44,5,36,8,61,14,103,33,244]);
  assert.match(overview, /1,988/);
  assert.match(overview, /114/);
  assert.deepEqual(mismatches.map(m=>m.count),[48,18,4,2]);
  assert.deepEqual([pilot.eliminated,pilot.discrepancies,pilot.blockedChains,pilot.admittedChains],[72,9,5,1]);
  const graph = read('firewall.html');
  assert.match(graph, /electron_dose.*vacancy_density.*youngs_modulus_2d/s);
  assert.match(graph, /draw_ratio.*weibull_modulus_strength.*critical_stress/s);
});

test('release includes two corrected benchmarks and no case records in the feed', () => {
  const ledger = read('ledger.html');
  const rss = read('rss.xml');
  assert.deepEqual([...rss.matchAll(/<guid[^>]*>[^#]+#([^<]+)<\/guid>/g)].map(m=>m[1]).sort(),
    ['liu-2013','meyer-2012']);
  for (const id of ['10.1103/PhysRevLett.110.239902','10.1021/acsnano.7b02463'])
    assert.ok(ledger.includes('https://doi.org/'+id));
  assert.match(ledger,/at least 30 days/);
  assert.doesNotMatch(rss,/Case study|Adjudicated entry/);
  const cases = read('method.html').split('id="cases"')[1].split('</section>')[0];
  assert.deepEqual([...cases.matchAll(/Case study ([A-E])/g)].map(m=>m[1]),['A','B','C','D','E']);
  assert.doesNotMatch(cases,/arxiv|doi\.org|10\.\d{4,}|citations|20\d\d|https?:\/\//i);
});

test('early access routes only a generic non-confidential request to GitHub', () => {
  const url = new URL(betaRequest);
  assert.equal(url.origin + url.pathname, repository + '/issues/new');
  assert.match(url.searchParams.get('body'), /Subfield.*Number of papers/s);
  const page = read('index.html').replaceAll('&amp;', '&');
  assert.ok(page.includes('href="' + betaRequest + '"'));
  assert.match(page,/GitHub requests are public/);
  assert.doesNotMatch(page, /<form|type="file"|mailto:/);
});
