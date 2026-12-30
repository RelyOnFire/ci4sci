import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const read = f=>readFileSync(f,'utf8');
const data = JSON.parse(read('dist/explorer/site_data.json'));
const plain = html=>html.replace(/<[^>]+>/g,'').replaceAll('&amp;','&')
  .replaceAll('&quot;','"').replaceAll('&#39;',"'");
const method = read('dist/method.html');
const ledger = read('dist/ledger.html');
const aggregate = data.verticals;

test('new field counts use the same validated export in both views',()=>{
  assert.deepEqual(data,JSON.parse(read('explorer/site_data.json')));
  if(data.source==='reported_snapshot') {
    const reported = JSON.parse(read('data/december-2026.json'));
    assert.equal(data.as_of,reported.as_of);
    assert.deepEqual(aggregate,reported.verticals);
  }
  for(const name of ['index','explorer']){
    const html = read('dist/'+name+'.html').split('id="programs"')[1].split('</section>')[0];
    assert.ok(html.includes(data.source==='sqlite'?'SQLite export':'Team-reported snapshot'));
    assert.ok(html.includes(Object.values(aggregate).reduce((a,b)=>a+b.tier_a_findings,0)+' Tier A findings'));
    for(const [id,row] of Object.entries(aggregate)){
      const entry = html.split('data-field="'+id+'"')[1].split('</summary>')[0];
      const numbers = plain(entry).match(/\d+/g).map(Number);
      assert.deepEqual(numbers,[row.audited,row.rechecked,row.papers_with_tier_a,row.tier_a_findings]);
    }
    for (const link of ['/explorer/site_data.json','/ledger#impact','/method#sweep','/method#mcp'])
      assert.ok(html.includes('href="'+link+'"'));
  }
  for(const name of ['index','explorer']){
    const note = plain(read('dist/'+name+'.html').split('id="source-correction"')[1].split('</p>')[0]);
    assert.match(note,/from 39 to 36 Tier A findings, still in 18 papers.*from 49 to 48/s);
    assert.doesNotMatch(note,/et al|\b\d{4}\.\d{4,5}\b/);
  }
  assert.match(plain(method),/CONFIRMED or PARTLY.*major or moderate severity contributes one row\. Minor findings do not count/);
});

test('release status gates every new public case, without identifying a paper',()=>{
  const impact = ledger.split('id="impact"')[1].split('</section>')[0];
  assert.equal(impact.match(/data-disclosure-status=/g)?.length??0,data.dossiers.length);
  for(const item of data.dossiers){
    assert.ok(impact.includes('data-disclosure-status="'+item.disclosure_status+'"'));
    assert.deepEqual(Object.keys(item).sort(),['case','disclosure_status']);
    if(item.disclosure_status==='confirmed_anonymous')
      assert.match(plain(impact),/0\.8.*confirmed the labeling mistake/s);
    else assert.match(plain(impact),/ARXIV_PREDATES_JOURNAL.*excluded.*no claim of an error/s);
  }
  // Anonymous means no names, citations, identifiers or outbound links in the log.
  assert.doesNotMatch(plain(impact),/et al|\bDr\b|\b(19|20)\d\d\b|\b\d{4}\.\d{4,5}\b|10\.\d{4,}\//);
  assert.doesNotMatch(impact,/href=/);
  assert.doesNotMatch(JSON.stringify(data.dossiers),/\d/);
  assert.doesNotMatch(JSON.stringify(data),/@|private_notified_embargoed|pending_print_check|title|author|email|source_path/);
  assert.match(plain(ledger),/Silence establishes nothing.*never triggers automatic release/s);
});

test('MCP v0.2 instructions copy exact stdio, Desktop and CLI configuration',()=>{
  const mcp = method.split('id="mcp"')[1].split('</section>')[0];
  const blocks = [...mcp.matchAll(/<pre\b[^>]*>.*?<\/pre>/gs)].map(m=>plain(m[0]));
  const args = ['ci4sci-mcp'];
  assert.equal(blocks.length,3);
  assert.equal(blocks[0],['uvx',...args].join(' '));
  assert.deepEqual(JSON.parse(blocks[1]),{mcpServers:{ci4sci:{command:'uvx',args}}});
  assert.equal(blocks[2],'claude mcp add --transport stdio ci4sci -- '+blocks[0]);
  for (const sh of [blocks[0],blocks[2]]) assert.equal(spawnSync('sh',['-n'],{input:sh}).status,0);
  for(const token of ['fetch_arxiv_paper','screen_paper_deterministic','run_sympy_verification',
    'vet_publication_status','get_audit_protocol','fetch_oa_pdf_text','check_printed_numbers','domain=auto','anomalies',
    'audit_surfaces','audit_arxiv_paper','--http','v0.3.0','2.4.0']) assert.ok(mcp.includes(token));
  assert.match(plain(method),/09:00 CET.*Persistent=true.*MinerU.*DINOv2.*OpenCV.*1,780/s);
});
