import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import config from '../astro.config.mjs';
import { pilot } from '../src/lib/pilot.ts';
import { anonymize, findingClasses, round, statement, unreviewed, vocabulary as v } from '../scripts/anonymize_explorer.mjs';
import { pluginData, pluginFile } from '../scripts/plugin_data.mjs';
import { repository, routes, correctionRequest } from '../src/lib/site.ts';

const read = file => readFileSync(file, 'utf8');
const page = name => read('dist/'+name+'.html');
const raw = read('dist/firewall_public.json');
const { papers, schema } = JSON.parse(raw);
const text = s => s.replace(/<[^>]+>/g,'').replace(/\s+/g,' ');

test('the public marketplace resolves to the shipped plugin without a version override conflict', () => {
  const market = JSON.parse(read('.claude-plugin/marketplace.json'));
  const entry = market.plugins.find(p => p.name==='ci4sci');
  assert.equal(market.name, 'ci4sci');
  assert.equal(entry.source, './science');
  const plugin = JSON.parse(read(entry.source+'/.claude-plugin/plugin.json'));
  assert.equal(entry.name, plugin.name);
  assert.equal(plugin.repository,repository);
  assert.match(plugin.version,/^\d+\.\d+\.\d+$/);
  if (entry.version !== undefined) assert.equal(entry.version,plugin.version);
});

test('the plugin meets the checks of the Claude plugin directory', () => {
  const plugin = JSON.parse(read('science/.claude-plugin/plugin.json'));
  for (const key of ['displayName','description','version','license']) assert.ok(plugin[key],key);
  assert.ok(plugin.author.name);
  const guide = read('science/README.md');
  assert.ok(guide.replace(/```[^]*?```/g,'').split(/\s+/).length > 40);
  for (const fact of ['api.crossref.org','api.openalex.org','not** a security sandbox','https://ci4sci.org/privacy']) assert.ok(guide.includes(fact),fact);
  assert.ok(page('privacy').includes('Crossref') && page('index').includes('href="/privacy"'));
  for (const f of readdirSync('science',{recursive:true,withFileTypes:true}).filter(f=>!f.isDirectory())) {
    const file = f.parentPath+'/'+f.name;
    assert.ok(f.isFile() && (f.name==='icon.png' || statSync(file).size < 256*1024),file);
    // Isolated Python is not a sandbox. Only the disclaimers may use the word.
    if (/\.(md|json|py)$/.test(f.name)) assert.doesNotMatch(read(file).replace(/not\W+a security sandbox/g,''),/sandbox/i,file);
  }
});

test('the directory edition holds instructions only', () => {
  // Claude's directory accepts scripts and other program files only from Verified organizations.
  const files = readdirSync('directory',{recursive:true,withFileTypes:true}).filter(f=>!f.isDirectory()).map(f=>f.parentPath+'/'+f.name).sort();
  assert.deepEqual(files,['.claude-plugin/icon.png','.claude-plugin/plugin.json','LICENSE','README.md',
    ...['citation-firewall','physics-audit','typed-laws'].map(s=>'skills/ci4sci-'+s+'/SKILL.md')].map(f=>'directory/'+f).sort());
  assert.equal(read('directory/.claude-plugin/plugin.json'),read('science/.claude-plugin/plugin.json'));
  for (const f of files.filter(f=>!f.endsWith('.png'))) {
    const s = read(f);
    assert.ok(!s.startsWith('#!') && !s.includes('\0'),f);
    // The directory's word check refused 0.2.1 for an interpreter command and the word "installed".
    // No reference to a file the edition lacks, no install or download commands, no indented code.
    assert.doesNotMatch(s,/PLUGIN_ROOT|check_refs|render_report|\.py\b|git clone|\bpip|\bnpm|\bnpx|\buvx?\b|curl|wget|install|download|python3|\bvenv|site-packages|~\/|\bsudo\b|\bbash\b|\bshell\b|\bhooks?\b|credential|\$[{A-Z]|(^|\s)--?[a-z]|\.mcp|claude\.md|agents?\.md|&#|window\./i,f);
    // Once the plugin is live, a web address in a skill stops every update that changes its text.
    if (f.endsWith('SKILL.md')) assert.doesNotMatch(s,/https?:|\bwww\.|\b[a-z0-9-]+\.(org|com|net|io)\b|\]\(/i,f);
    if (!f.endsWith('.json')) assert.doesNotMatch(s,/^ {4,}\S/m,f);
    if (!f.endsWith('.json')) assert.doesNotMatch(s.replace(/not\W+a security sandbox/g,''),/sandbox/i,f);
  }
});

test('both exports match the reviewed frozen snapshot, including nested free text', () => {
  assert.ok(pluginData(raw)===read(pluginFile),'Plugin data is not derived from the public export. Run node scripts/plugin_data.mjs');
  // Change only after disclosure review. Never dump a mismatched corpus into a build log.
  assert.equal(createHash('sha256').update(raw.replaceAll('\r\n','\n')).digest('hex'),
    '224255cd3e13ea24febb3a7dce955b198272d9e9b88f2422f37e105bf7cdc6d1');
  for (const p of papers.filter(p=>p.anonymized)) {
    assert.ok(/^(case_study_[a-z]|(warn|queued)_\d+)$/.test(p.key));
    assert.ok(!/https?:|\b10\.\d{4,9}\/|\b\d{4}\.\d{4,5}\b/i.test(JSON.stringify(p)));
  }
});

const fields = (value,names,where) => assert.deepEqual(Object.keys(value).sort(),names.split(' ').sort(),where);
const typed = 'structural_scale defect_topology loading_mode field_type temperature_k frequency_hz validity_assumptions';
function checkContext(c,where) {
  fields(c,typed,where);
  for (const [field,values] of Object.entries(v.contexts))
    assert.ok([...values,...(field==='defect_topology'?['other_defect']:[])].includes(c[field]),where);
  assert.ok(c.temperature_k===null || v.temperatures.includes(c.temperature_k),where);
  assert.ok(c.frequency_hz===null,where);
  assert.ok(c.validity_assumptions.includes('details_withheld'),where);
  assert.ok(c.validity_assumptions.every(tag=>v.assumptions.includes(tag)),where);
}
// Allow listed vocabulary only. Naming a forbidden title or its hash here would identify the paper.
// Messages carry record names, never the rejected text.
function checkAnonymized(data) {
  const hidden = new Set(data.papers.filter(p=>p.anonymized).map(p=>p.key));
  for (const p of data.papers.filter(p=>p.anonymized)) {
    fields(p,'key display_id short_label title year citations doi arxiv_url erratum_doi erratum_label public_badge anonymized lane n_bricks materials errors bricks',p.key);
    assert.ok(p.year===null && p.citations===null,p.key+' has an exact year or citation count');
    assert.ok(/^Anonymized paper\. (Published PDF check(ed, author notification)? pending|Tier B caveat only)$/.test(p.title),p.key+' title');
    assert.ok(['Published-PDF Verified (Anonymized)','Tier-B Caveat Only','Machine-Verified (Queued for PDF Check)'].includes(p.public_badge),p.key);
    assert.ok(p.materials.every(m=>v.materials.has(m)),p.key+' material');
    for (const f of p.errors) {
      const where = p.key+' finding '+f.id;
      fields(f,'id severity tier verdict hand_checked outcome statement claimed corrected',where);
      assert.ok(findingClasses.includes(f.statement) && f.claimed==='' && f.corrected==='',where);
      assert.ok(['major','moderate'].includes(f.severity) && ['A','B'].includes(f.tier) && ['CONFIRMED','PARTLY'].includes(f.verdict),where);
      assert.ok(/^(none|hand_confirmed_tier_a|disclosed_in_published_tier_b)$/.test(f.outcome),where);
    }
    for (const b of p.bricks) {
      const where = p.key+' law '+b.id;
      fields(b,'id paper_key paper_label paper_display lane material input_qty input_unit output_qty output_unit relation_type trend_direction dependent_context formula_or_statement numeric_value numeric_low numeric_high canonical_unit location quote',where);
      assert.ok(v.materials.has(b.material) && v.quantities.has(b.input_qty) && v.quantities.has(b.output_qty),where);
      assert.ok([b.input_unit,b.output_unit,b.canonical_unit].every(u=>v.units.has(u)),where);
      assert.ok(/^(scalar_measurement|monotonic_trend|constitutive_equation|threshold|scaling_law)$/.test(b.relation_type),where);
      assert.ok(/^(none|increases|decreases|constant|non_monotonic)$/.test(b.trend_direction),where);
      assert.ok(b.formula_or_statement===statement(b) && !/[=±"“”]|\d(?!D )/.test(b.formula_or_statement),where);
      assert.ok([b.numeric_value,b.numeric_low,b.numeric_high].every(n=>n===null) && !b.location && !b.quote,where);
      checkContext(b.dependent_context,where);
    }
  }
  for (const c of data.chains) for (const s of c.steps.filter(s=>hidden.has(s.paper_key))) {
    const where = 'chain '+c.id;
    fields(s,'law_id paper_key paper_label paper_display lane material input_qty output_qty formula_or_statement dependent_context reason reason_tier reason_hand_checked',where);
    assert.ok(findingClasses.includes(s.reason) && s.formula_or_statement===
      statement(data.papers.find(p=>p.key===s.paper_key).bricks.find(b=>b.id===s.law_id)),where);
    checkContext(s.dependent_context,where);
    const i = c.steps.indexOf(s);
    assert.ok([s.input_qty,s.output_qty,c.quantities[i],c.quantities[i+1]].every(q=>v.quantities.has(q)),where);
  }
  for (const c of data.contradictions) for (const s of [c.paper_a,c.paper_b].filter(s=>hidden.has(s.key))) {
    const where = 'comparison '+c.id;
    fields(s,'key label display lane val ctx',where);
    assert.ok(s.val===round(s.val) && c.rel_diff_pct%10===0,where);
    checkContext(s.ctx,where);
  }
  // Record order must not reveal the citation ranking.
  const order = data.papers.map(p=>p.anonymized ? p.key : '');
  assert.deepEqual(order,order.toSorted(),'Anonymized records are out of order');
}

test('anonymized records contain only shared vocabulary, broad finding classes and rounded values', () => {
  const data = JSON.parse(raw);
  checkAnonymized(data);
  assert.deepEqual(unreviewed(data),[]);
});

test('title phrases, method names, exact values and new fields cannot enter anonymized records', () => {
  // Invented examples. Never add wording from an anonymized paper.
  const leaks = {
    title: d => {d.p.title='Imaginary Lattice Paper (1999)';},
    year: d => {d.p.year=1999;},
    citations: d => {d.p.citations=123;},
    'new field': d => {d.p.venue='Journal of Examples';},
    finding: d => {d.p.errors[0].statement='Example Lattice Method (ELM) fit is wrong';},
    claim: d => {d.p.errors[0].claimed='E = 123.4 GPa';},
    law: d => {d.b.formula_or_statement='Example Lattice Statistics gives 12.3 GPa.';},
    value: d => {d.b.numeric_value=123.4;},
    quote: d => {d.b.quote='As Example et al. report';},
    quantity: d => {d.b.output_qty='example_lattice_index';},
    material: d => {d.b.material='examplene';},
    assumption: d => {d.b.dependent_context.validity_assumptions.push('example_lattice_code');},
    temperature: d => {d.b.dependent_context.temperature_k=123.4;},
    'chain quantity': d => {d.q[d.i]='example_lattice_index';},
    'chain reason': d => {d.s.reason='Example Lattice Method (ELM) fit is wrong';},
    'compared value': d => {d.c.val=12.34;},
  };
  for (const [name,leak] of Object.entries(leaks)) {
    const data = JSON.parse(raw);
    const p = data.papers.find(p=>p.anonymized);
    const chain = data.chains.find(c=>c.steps.at(-1).paper_key.startsWith('case_study_'));
    const s = chain.steps.at(-1);
    const c = data.contradictions.map(c=>c.paper_a).find(s=>s.key.startsWith('case_study_'));
    leak({p,b:p.bricks[0],s,c,q:chain.quantities,i:chain.hops});
    assert.throws(()=>checkAnonymized(data),assert.AssertionError,name);
    assert.notDeepEqual(unreviewed(data),[],name);
    // The same leak in a new source export is removed, not copied.
    if (!['quantity','material'].includes(name)) assert.doesNotThrow(()=>checkAnonymized(anonymize(data)),name);
  }
  const data = JSON.parse(raw);
  data.papers.find(p=>p.anonymized).errors[0].id = 9999;
  assert.throws(()=>anonymize(data),/no reviewed class/);
});

// Prose about unnamed papers may use only listed numbers and proper nouns. A rejected
// term is not printed, and no term from an anonymized paper belongs in these lists.
const numbers = new Set(['14','7','5',pilot.reviewedFindings,pilot.handChecked,pilot.unpublishedFindings].map(String));
const nouns = new Set(`Reviewers DOIs PDF PDFs SymPy Tier A B I Poisson-ratio Poisson’s ADMITTED_WITH_WARNINGS`.split(/\s+/));
function checkProse(html,where) {
  const blocks = html.replaceAll(pilot.scope,'').replace(/CI4Sci(?:’s)?/g,'Reviewers').replace(/Case study [A-I](?= ·)/g,'').replace(/<nav\b.*?<\/nav>/gs,'')
    .replace(/<span class="math" aria-label="the integral[^>]*>.*?<\/span>/s,'')
    .split(/<\/?(?:p|h\d|li|ul|ol|div|section)\b[^>]*>/).map(text).map(s=>s.trim()).filter(Boolean);
  for (const [i,block] of blocks.entries()) {
    const at = where+' block '+i;
    assert.ok((block.match(/\d[\d.,]*\d|\d/g) ?? []).every(n=>numbers.has(n)),at+' has an unlisted number');
    // Ignore the first word of a sentence, or of a label after a middle dot.
    const inside = block.replace(/(^|[.?!·]\s+)[“‘]?\p{Lu}[\p{L}’'-]*/gu,'$1');
    assert.ok((inside.match(/(?<![\p{L}\p{N}])\p{Lu}[\p{L}\p{N}_’'-]*/gu) ?? []).every(w=>nouns.has(w)),at+' has an unlisted name');
    assert.ok(!/[=≈∝≠±<>%]|&lt;|\b(?:Eq|Fig|Table)\b/.test(block),at+' has a formula, percentage or locator');
  }
}
const section = (html,id) => {
  assert.ok(html.includes('id="'+id+'"'),'Missing section '+id);
  return '<section '+html.slice(html.indexOf('id="'+id+'"')).split('</section>')[0];
};

test('method and homepage prose about unnamed papers contains no exact values, methods or journals', () => {
  const method = page('method');
  for (const id of ['validation','adjudication','cases']) checkProse(section(method,id),'method '+id);
  checkProse(section(page('index'),'calibration'),'homepage calibration');
  // Invented examples of each kind of leak.
  const cases = section(method,'cases');
  for (const leak of ['The fit gives 123.4 units.','It drifts by 12%.','An Examplar–Placeholder model fails.',
    'The final <em>Journal of Examples</em> article changed it.','The ELM code fails.','See Eq. (7).','The exponent is θ<sup>9/8</sup>.'])
    assert.throws(()=>checkProse(cases+'<p>'+leak+'</p>','example'),assert.AssertionError,leak);
});

test('built pages, feed, JavaScript and data contain no restricted leads or private sources', () => {
  const restricted = /\b2612\.\d{4,5}|formalgen_firewall\.json|RelyOnFire\/(?:soc-audit|science)\b|(?:^|\/)\.env\b/i;
  for (const name of readdirSync('dist',{recursive:true})) {
    assert.ok(!restricted.test(name),'Restricted filename in output');
    if (/\.(html|xml|json|js|svg|txt|css|map)$/.test(name)) {
      const file = read('dist/'+name);
      // Only the approved uvx package argument in MCP code blocks is public.
      const checked = name==='method.html' ? file.replace(/<pre\b[^>]*>.*?<\/pre>/gs,
        snippet=>snippet.replace(/git\+https:\/\/github\.com\/RelyOnFire\/science(?= |&quot;|"|<)/g, '')) : file;
      assert.ok(!restricted.test(checked), 'Restricted content in '+name);
    }
  }
});

test('scope, dates, eligibility and finding-level status reconcile with the export', () => {
  const checked = papers.filter(p=>p.lane==='quarantined_hand_checked');
  assert.ok(checked.every(p=>p.errors.some(f=>f.tier==='A' && f.hand_checked)));
  const findings = checked.flatMap(p=>p.errors);
  const individual = findings.filter(f=>f.hand_checked).length;
  assert.equal(schema,'ci4sci_explorer_'+pilot.version);
  assert.equal(pilot.snapshot,'19 December 2026');
  assert.equal(pilot.named,papers.filter(p=>!p.anonymized).length);
  assert.equal(pilot.named + pilot.anonymous,papers.length);
  assert.equal(pilot.benchmarks+pilot.unpublishedFindings,checked.length);
  for (const name of ['index','explorer','method','ledger','firewall'])
    assert.ok(text(page(name)).includes(pilot.scope),name);
  const overview = text(page('index'));
  assert.ok(overview.includes(pilot.eliminated+' of '+pilot.candidates));
  assert.ok(overview.includes(pilot.blockedChains+' of '+pilot.chains));
  const explorer = text(page('explorer'));
  assert.ok(explorer.includes(individual+' of '+findings.length+' findings'));
  assert.ok(explorer.includes(pilot.named+' named · '+pilot.anonymous+' anonymized'));
  assert.match(explorer,/cannot measure recall/);
  assert.match(text(page('method')),/Simulation harnesses.*Manuscript editors.*human confirmation/);
});

test('a linked notice alone is unclassified and cannot establish an error', () => {
  const eligible = papers.filter(p=>!p.anonymized && p.lane!=='clean_audited');
  assert.equal(eligible.length,pilot.benchmarks);
  assert.ok(eligible.every(p=>p.erratum_doi));
  for (const name of ['index','explorer'])
    assert.ok(text(page(name)).includes(eligible.length+' named corrections can trigger an offline'));
  const method = text(page('method').split('id="notices"')[1].split('</section>')[0]);
  assert.match(method,/linked update alone establishes neither a scientific error nor a Tier A block/);
  assert.match(method,/Critical.*retraction or expression of concern.*Review.*erratum or corrigendum.*Informational.*affiliation.*unclassified/);
  assert.match(method,/no notice subtype/);
  assert.ok(page('explorer').includes('href="/method#notices"'));
});

test('every page offers a correction route distinct from the public beta request', () => {
  for (const [path] of routes) {
    const html = page(path==='/'?'index':path.slice(1));
    assert.ok(html.includes('href="/ledger#corrections"'),path);
  }
  const link = new URL(correctionRequest);
  assert.equal(link.origin+link.pathname,repository+'/issues/new');
  assert.match(link.searchParams.get('title'),/correction/);
  assert.match(link.searchParams.get('body'),/public.*Do not include names, paper identifiers, manuscripts.*synthetic example/s);
  assert.ok(page('ledger').replaceAll('&amp;','&').includes('href="'+correctionRequest+'"'));
});

test('copy buttons have distinct labels, a feedback region and canonical JSON targets', () => {
  for (const name of ['index','action','explorer','firewall','method']) {
    const html = page(name);
    const buttons = [...html.matchAll(/<button\b[^>]*data-copy[^>]*>.*?<\/button>/gs)];
    assert.equal(buttons.length, ['index','explorer'].includes(name) ? 4 : name==='method' ? 3 : 2);
    const labels = buttons.map(([button]) => {
      assert.match(button,/role="status"/);
      return button.match(/aria-label="(Copy [^"]+)"/)[1];
    });
    assert.equal(labels.length,new Set(labels).size);
  }
  for (const [name,path] of [['explorer','/firewall_public.json'],['firewall','/physical-law.schema.json']]) {
    const html = page(name);
    assert.ok(html.includes('href="'+path+'" download'));
    assert.ok(html.includes('value="'+new URL(path,config.site).href+'"'));
    JSON.parse(read('dist'+path));
  }
});
