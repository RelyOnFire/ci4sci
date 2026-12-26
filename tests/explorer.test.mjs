import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blocked, graphene, indexData, lanes, multiscale, network, verified } from '../src/explorer/model.ts';
import { betaRequest } from '../src/lib/site.ts';
import { pilot } from '../src/lib/pilot.ts';
import { display, e, matches } from '../src/explorer/ui.ts';

const raw = readFileSync('public/firewall_public.json','utf8');
const data = JSON.parse(raw);
const { papers, chains, contradictions, summary:s } = data;
const index = indexData(data);
const html = readFileSync('dist/explorer.html','utf8').replaceAll('&amp;', '&');

test('only the approved public format powers the static Explorer and shared contact flow', () => {
  assert.equal(data.mode,'public');
  assert.equal(data.schema,'ci4sci_explorer_v2');
  assert.ok(readFileSync('dist/firewall_public.json','utf8') === raw);
  assert.ok(html.includes('href="'+betaRequest+'"'));
  assert.equal(new URL(betaRequest).searchParams.get('title'),'Closed beta access request');
  assert.match(html,/Never attach a manuscript/);
  assert.match(html,/role="switch" aria-label="Epistemic firewall" aria-checked="true"/);
  assert.ok(html.includes(s.filtered_false_positives_total+' filtered out'));
  assert.ok(html.includes(s.contradictions+' same-context discrepancies'));
  assert.ok(html.includes('All chains ('+chains.length+')'));
  assert.equal(e('x < y && a > b'), 'x &lt; y &amp;&amp; a &gt; b');
  assert.ok(matches('vacancy_density → youngs_modulus_2d',"Young's modulus"));
});

test('each paper and law agrees with the published display identity and lane totals', () => {
  assert.equal(papers.length,s.total_papers);
  assert.equal(index.papers.size,papers.length);
  assert.equal(index.bricks.size,s.v2_bricks);
  assert.equal(papers.reduce((sum,p)=>sum+p.bricks.length,0),s.total_bricks);
  for (const lane in lanes) {
    const group = papers.filter(p=>p.lane===lane);
    assert.equal(s.lane_papers[lane],group.length);
    assert.equal(s.lane_bricks[lane],group.reduce((sum,p)=>sum+p.n_bricks,0));
  }
  for (const p of papers) {
    assert.ok(Object.hasOwn(lanes,p.lane));
    assert.equal(p.n_bricks,p.bricks.length);
    if (p.anonymized) {
      assert.match(p.display_id,/^(Case Study [A-Z]|Queued M\d+|Preprint W\d+)$/);
      assert.equal(display(p),p.display_id);
      assert.ok(!p.doi && !p.arxiv_url && !p.erratum_doi);
    } else {
      assert.ok(p.lane==='clean_audited'||p.erratum_doi);
      if (p.arxiv_url) assert.match(p.arxiv_url,/^https:\/\/arxiv\.org\/abs\//);
    }
    for (const b of p.bricks) {
      assert.equal(b.paper_key,p.key);
      assert.equal(b.paper_display,p.display_id);
      assert.equal(b.lane,p.lane);
      assert.ok(b.formula_or_statement);
      for (const field of ['structural_scale','defect_topology','loading_mode','field_type','temperature_k','frequency_hz','validity_assumptions'])
        assert.ok(Object.hasOwn(b.dependent_context,field));
    }
  }
});

test('every selectable chain uses its recorded laws, quantities and upstream quarantine', () => {
  assert.equal(index.chains.size,chains.length);
  assert.equal(chains.length,pilot.chains);
  for (const [lane,total] of Object.entries({ADMITTED:s.clean_chains,ADMITTED_WITH_WARNINGS:s.warn_chains,BLOCKED:s.blocked_chains}))
    assert.equal(chains.filter(c=>c.lane===lane).length,total);
  for (const c of chains) {
    assert.equal(c.hops,c.steps.length);
    assert.equal(c.hops+1,c.quantities.length);
    assert.equal(c.steps.some(blocked),c.lane==='BLOCKED');
    const graph = network([c]);
    assert.equal(graph.depth,c.hops);
    assert.equal(graph.wires.length,c.hops-1);
    c.steps.forEach((step,i)=>{
      const b = index.bricks.get(step.law_id);
      for (const key of ['paper_key','paper_display','lane','material','formula_or_statement','dependent_context'])
        assert.deepEqual(b[key],step[key]);
      assert.equal(step.input_qty,c.quantities[i]);
      assert.equal(step.output_qty,c.quantities[i+1]);
      const wire = graph.wires[i];
      if (!wire) return;
      assert.equal(wire.stopped,c.steps.slice(0,i+1).some(blocked));
      assert.equal(wire.quantity,c.quantities[i+1]);
      assert.equal(wire.bridge,c.bridges[i]);
    });
  }
});

test('presets share identical laws and preserve the original chain membership on each wire', () => {
  const cascades = chains.filter(verified);
  assert.equal(cascades.length,s.pdf_verified_3hop_chains);
  const pdf = network(cascades);
  assert.deepEqual([pdf.nodes.length,pdf.wires.length,pdf.depth],[6,9,3]);
  assert.ok(pdf.wires.every(w=>w.stopped));
  const conditional = network(chains.filter(multiscale));
  assert.equal(conditional.wires.length,1);
  assert.equal(conditional.wires[0].stopped,false);
  assert.equal(conditional.wires[0].bridge,'subtype_to_gen');
  const cluster = chains.filter(graphene);
  const dag = network(cluster);
  assert.equal(dag.nodes.length,new Set(cluster.flatMap(c=>c.steps.map(s=>s.law_id))).size);
  for (const w of dag.wires) {
    assert.ok(w.to.column>w.from.column);
    const members = cluster.filter(c=>c.steps.some((step,i)=>
      step.law_id===w.from.step.law_id && c.steps[i+1]?.law_id===w.to.step.law_id));
    assert.deepEqual(w.chains,members.map(c=>c.id));
  }
});

test('gate counts, scale values and both comparison identities match the public export', () => {
  assert.equal(Object.values(s.filtered_false_positives).reduce((a,b)=>a+b),s.filtered_false_positives_total);
  assert.equal(contradictions.length,s.contradictions);
  assert.equal(new Set(contradictions.map(p=>p.id)).size,contradictions.length);
  for (const pair of contradictions) {
    assert.equal(pair.context_match,'v2_typed_match');
    for (const side of [pair.paper_a,pair.paper_b]) {
      const p=index.papers.get(side.key);
      assert.equal(side.display,p.display_id);
      assert.equal(side.lane,p.lane);
      assert.ok(Number.isFinite(side.val) && side.val>0);
    }
  }
});
