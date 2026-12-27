import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { decisions, mismatches, partial, pilot } from '../src/lib/pilot.ts';
import { betaRequest, repository } from '../src/lib/site.ts';

const read = file => readFileSync('dist/' + file, 'utf8');
const text = html => html.replace(/<[^>]+>/g, '').replace(/\s+/g,' ');

test('the 50-paper audit reconciles three lanes and two levels of blocked evidence', () => {
  const overview = read('index.html');
  assert.deepEqual(decisions.map(d => [d.lane,d.papers,d.bricks]), [
    ['ADMITTED',10,77], ['ADMITTED_WITH_WARNINGS',10,72], ['BLOCKED',14,106], ['BLOCKED',16,121],
  ]);
  assert.deepEqual([pilot.papers,pilot.bricks,pilot.humanChecked,pilot.awaitingReview], [50,376,14,16]);
  assert.deepEqual([pilot.benchmarks,pilot.unpublishedFindings], [2,12]);
  const rows = [...overview.matchAll(/<td[^>]*>(\d+)<\/td>/g)].map(m=>Number(m[1]));
  assert.deepEqual(rows,[10,77,10,72,14,106,16,121,50,376]);
  assert.match(text(overview),/12 remain unnamed/);
  assert.equal(partial,3);
  assert.match(text(overview),/including partial confirmations for 3 of the 16 papers/);
  assert.match(text(read('firewall.html')),/cross-model findings awaiting PDF checks, including partial confirmations/);
  assert.equal(pilot.crossChecked,47);
  assert.match(text(overview),/checked the 47 papers with moderate or major flags.*The other 3 had only minor ones/);
  assert.match(text(overview),/18 had been checked only by the model that audited them/);
  assert.match(text(overview),/25 discrepancies/);
  assert.doesNotMatch(text(overview),/1,988|244 bricks|114 papers|Two-hop chains blocked/);
});

test('context comparisons and multi-paper paths reflect the expanded corpus', () => {
  assert.deepEqual(mismatches.map(m=>m.count),[47,47,14,3,1]);
  assert.deepEqual([pilot.eliminated,pilot.discrepancies,pilot.admittedVsBlocked,pilot.warnVsWarn],[112,25,2,2]);
  assert.deepEqual([pilot.blockedChains,pilot.verifiedCascades,pilot.conditionalChains],[74,6,2]);
  assert.equal(pilot.candidates,137);
  const graph = read('firewall.html');
  const copy = text(graph);
  assert.match(copy,/74 of 76 candidate chains/);
  assert.match(copy,/2 pairs.*admitted_vs_blocked.*2 pairs.*warn_vs_warn/);
  assert.match(copy,/6 blocked three-hop chains.*2 conditionally admissible chains/);
  const paths = [...graph.matchAll(/<figure class="path"[^>]*>(.*?)<\/ol>/gs)]
    .map(([,html]) => [...html.matchAll(/<code[^>]*>(\w+)<\/code>/g)].map(m=>m[1]));
  const shared = ['electron_dose','vacancy_density','youngs_modulus_2d'];
  assert.deepEqual(paths, [
    [...shared,'fracture_toughness'], [...shared,'other_quantity'],
    ['draw_ratio','weibull_modulus_strength','critical_stress'],
  ]);
  assert.ok(!readdirSync('dist',{recursive:true}).some(file=>file.endsWith('formalgen_firewall.json')));
});

test('method separates preprint corrections, overturned flags and published examples', () => {
  const method = read('method.html');
  const copy = text(method);
  assert.match(copy,/7 preprint errors across 5 papers/);
  assert.match(copy,/four times too large.*withdrew the flag/);
  assert.match(copy,/direct simulation.*case I.*disclosed the approximation.*ADMITTED_WITH_WARNINGS/);
  const cases = method.split('id="cases"')[1].split('</section>')[0];
  assert.deepEqual([...cases.matchAll(/Case study ([A-Z])/g)].map(m=>m[1]), [...'ABCDEFGHI']);
  assert.doesNotMatch(cases,/arxiv|doi\.org|10\.\d{4,}|citations|20\d\d|https?:\/\/|et al\.|editors’ suggestion/i);
  for (const fragment of ['roughly a fifth','factor of a million','factor of π','more than a third','more than twice','weaker one'])
    assert.ok(text(cases).includes(fragment),fragment);
});

test('only two historic calibrations appear in the ledger and feed', () => {
  const ledger = read('ledger.html');
  const rss = read('rss.xml');
  assert.deepEqual([...rss.matchAll(/<guid[^>]*>[^#]+#([^<]+)<\/guid>/g)].map(m=>m[1]).sort(),
    ['liu-2013','meyer-2012']);
  for (const id of ['10.1103/PhysRevLett.110.239902','10.1021/acsnano.7b02463'])
    assert.ok(ledger.includes('https://doi.org/'+id));
  assert.match(text(ledger),/14 papers.*12 remain unnamed.*16 machine-flagged.*at least 30 days/);
  assert.doesNotMatch(rss,/Case study|Adjudicated entry/);
});

test('public GitHub requests warn against submitting confidential material', () => {
  const url = new URL(betaRequest);
  assert.equal(url.origin + url.pathname, repository + '/issues/new');
  assert.match(url.searchParams.get('body'), /Subfield.*Number of papers.*1 draft or 2–5 papers.*Never attach a manuscript/s);
  const page = read('index.html').replaceAll('&amp;', '&');
  assert.ok(page.includes('href="' + betaRequest + '"'));
  assert.match(page,/GitHub requests are public/);
  assert.doesNotMatch(page, /<form|type="file"|mailto:/);
});
