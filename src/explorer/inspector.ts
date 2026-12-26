import type { Brick, Index, Pair, Paper, Wire } from './model.ts';
import { approx, bridgeName } from './model.ts';
import { e, eventEl, get, icon, pill, plural, title } from './ui.ts';

type Selection = { paper:Paper } | { brick:Brick } | { wire:Wire } | { pair:Pair };
const link = (url:string,label:string) =>
  `<a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(label)} ${icon('external',15)}</a>`;

function identity(p:Paper) {
  const links = p.anonymized ?
    '<a href="/ledger#policy">Responsible disclosure · Identity withheld</a>' :
    [p.arxiv_url && link(p.arxiv_url,'arXiv'),p.doi && link('https://doi.org/'+p.doi,'DOI'),
      p.erratum_doi && link('https://doi.org/'+p.erratum_doi,p.erratum_label || 'Linked update')].join('');
  return `<div class="paper-id">${pill(p.lane)}<h2>${e(p.display_id)}</h2>
    ${!p.anonymized?`<p>${e(p.title)}</p>`:''}
    <div class="paper-links">${links}</div></div>`;
}
function context(c:Brick['dependent_context'],p:Paper) {
  const missing = p.anonymized?'Unspecified or withheld':'Unspecified';
  const specs = [
    ['Structural scale',title(c.structural_scale)], ['Defect topology',title(c.defect_topology)],
    ['Loading mode',title(c.loading_mode)], ['Temperature',c.temperature_k===null?missing:c.temperature_k+' K'],
    ['Field type',title(c.field_type)],['Frequency',c.frequency_hz===null?missing:c.frequency_hz+' Hz'],
  ];
  return `<dl class="specs">${specs.map(([k,v])=>`<div><dt>${k}</dt><dd>${e(v)}</dd></div>`).join('')}
    <div><dt>Validity assumptions</dt><dd>${e(c.validity_assumptions.map(title).join(' · ') || 'Unspecified')}</dd></div></dl>`;
}
function receipts(p:Paper,reason?:string|null) {
  const queued = p.lane==='quarantined_machine_verified';
  const findings = p.errors.slice().sort((a,b)=>Number(b.statement===reason)-Number(a.statement===reason));
  return `<section class="receipts"><h3>Stage 2 · Paper review</h3>
    ${findings.length ? `<p>${queued?'Model findings await a human check of the published PDF.':p.erratum_doi?'Read the journal notice alongside this reconstruction. An update alone does not establish a scientific error.':'The decision applies to the source paper. A finding can concern a different equation in the same paper.'}</p>` :
    '<p>Stage 2 clean. No findings recorded in the public dataset.</p>'}
    ${p.anonymized&&findings.length?'<p>Each finding shows its broad class. The paper’s claims, our calculations and source details stay withheld.</p>':''}
    ${findings.map((f,i)=>`<details ${i===0?'open':''}><summary>Tier ${e(f.tier)} · ${e(f.statement)}</summary>
      <p>${e(title(f.severity))} · ${f.verdict==='PARTLY'?'Partly supported':!f.hand_checked && f.verdict==='CONFIRMED'?'Model agreement':e(title(f.verdict.toLowerCase()))} · ${f.hand_checked?'Hand-checked':queued?'PDF check pending':'Model review'}</p>
      ${p.anonymized?'':`<div class="receipt-grid">
        <div><b>Paper claimed</b><div>${e(f.claimed || 'Not reported')}</div></div>
        <div><b>${queued?'Proposed correction':f.tier==='B'?'Review caveat':f.hand_checked?'Verified / corrected':'Model assessment'}</b><div>${e(f.corrected || 'Not reported')}</div></div>
      </div>`}</details>`).join('')}</section>`;
}
function brickButton(b:Brick,p?:Paper) {
  return `<button class="inspect-link" data-law="${b.id}">
    <span><small>${p?e(p.display_id)+' · ':''}Law #${b.id} · ${e(title(b.material))}</small>
    ${e(b.input_qty==='none' ? title(b.output_qty) : title(b.input_qty)+' → '+title(b.output_qty))}</span>${icon('right')}</button>`;
}
function paperBody(p:Paper) {
  return `${identity(p)}
    <p>${p.lane==='quarantined_machine_verified'?'Model flag · PDF check pending':e(p.public_badge)} · ${p.citations===null?'Year and citation count withheld':p.citations.toLocaleString('en-US')+' citations in the pilot'}</p>
    <h3>Physical laws (${p.n_bricks})</h3>
    <div class="brick-index">${p.bricks.map(b=>brickButton(b)).join('')}</div>
    ${receipts(p)}`;
}
function brickBody(index:Index,b:Brick) {
  const p = index.papers.get(b.paper_key)!;
  const step = index.data.chains.flatMap(c=>c.steps).find(s=>s.law_id===b.id);
  return `${identity(p)}
    <h3>${e(title(b.output_qty))} · ${e(title(b.material))}</h3>
    <div class="statement">${e(b.formula_or_statement)}</div>
    <div class="ports"><span>${e(b.input_qty)} · ${e(b.input_unit)}</span>${icon('arrow')}<span>${e(b.output_qty)} · ${e(b.output_unit)}</span></div>
    <h3>Dependent types</h3>${context(b.dependent_context,p)}
    <button class="inspect-link" data-source="${e(p.key)}">All ${plural(p.n_bricks,'law')} from this source ${icon('right')}</button>
    ${receipts(p,step?.reason)}`;
}
function wireBody(index:Index,w:Wire) {
  const a = w.from.step, b = w.to.step;
  const source = index.papers.get(a.paper_key)!;
  const dest = index.papers.get(b.paper_key)!;
  const outgoing = index.bricks.get(a.law_id)!;
  const incoming = index.bricks.get(b.law_id)!;
  const bypass = get('firewall-switch').getAttribute('aria-checked')==='false';
  const text = bypass ? 'Firewall off · Simulated transfer. Audit decisions still apply.' :
    w.stopped ? 'Intercepted · A quarantined law blocks this output.' :
    b.lane.startsWith('quarantined_') ? 'The input can arrive, but the receiving law is quarantined.' :
    'The connection can transmit its output with any source caveats.';
  return `<h2>${e(title(w.quantity))}</h2><p>${text}</p>
    <dl class="specs">
      <div><dt>Output unit</dt><dd>${e(outgoing.output_unit)}</dd></div>
      <div><dt>Input unit</dt><dd>${e(incoming.input_unit)}</dd></div>
      <div><dt>Canonical quantity · ${e(w.bridge)}</dt><dd><code>${e(w.quantity)}</code><br/>${e(bridgeName(a,b,w.bridge))}</dd></div>
    </dl>
    <p class="inspector-note">A typed connection describes a candidate transfer. Check unit conversions and physical assumptions before using either law.</p>
    <h3>Upstream output</h3>${brickButton(outgoing,source)}
    <h3>Downstream input</h3>${brickButton(incoming,dest)}
    <h3>Chains using this wire</h3><div class="chain-links">${w.chains.map(id=>`<a href="#chain-${id}">#${id}</a>`).join('')}</div>
    <h3>Upstream evidence</h3>${brickBody(index,outgoing)}
    <h3>Downstream evidence</h3>${brickBody(index,incoming)}`;
}
function pairBody(index:Index,pair:Pair) {
  return `<h2>${e(title(pair.qty))}</h2>
    <p>${e(title(pair.material))} · ${e(pair.context_match)} · ${approx(index,pair)}${pair.rel_diff_pct}% relative difference</p>
    ${[pair.paper_a,pair.paper_b].map((side,i)=>{
      const p=index.papers.get(side.key)!;
      return `<h3>Paper ${i?'B':'A'} · ${p.anonymized?'≈ ':''}${side.val} ${e(pair.unit)}</h3>
        <button data-source="${e(p.key)}" class="inspect-link">${e(side.display)} ${icon('right')}</button>
        ${pill(side.lane)}${context(side.ctx,p)}`;
    }).join('')}`;
}

export function mountInspector(index:Index) {
  const dialog = get<HTMLDialogElement>('inspector');
  const body = get('inspect-body');
  const back = get('inspect-back');
  const stack: {selection:Selection;scroll:number}[] = [];
  function render(selection:Selection) {
    back.hidden=stack.length<2;
    get('inspect-kind').textContent = 'paper' in selection?'Paper record':'brick' in selection?
      'Physical law #'+selection.brick.id:'wire' in selection?'Typed wire':'Comparison #'+selection.pair.id;
    const content='paper' in selection?paperBody(selection.paper):'brick' in selection?
      brickBody(index,selection.brick):'wire' in selection?wireBody(index,selection.wire):pairBody(index,selection.pair);
    body.innerHTML=content+'<p class="inspector-note"><a href="/ledger#corrections">Dispute a flag or request a correction</a></p>';
    if (!dialog.open) dialog.showModal();
    body.focus({preventScroll:true});
    body.scrollTop=stack.at(-1)!.scroll;
  }
  function show(selection:Selection) {
    if (stack.length) stack.at(-1)!.scroll=body.scrollTop;
    stack.push({selection,scroll:0});
    render(selection);
  }
  back.onclick=()=>{stack.pop();render(stack.at(-1)!.selection);};
  dialog.onclose=()=>{stack.length=0;};
  body.onclick=event=>{
    const button=eventEl(event,'[data-law],[data-source],.chain-links a');
    if (!button) return;
    if (button.dataset.law) show({brick:index.bricks.get(Number(button.dataset.law))!});
    else if (button.dataset.source) show({paper:index.papers.get(button.dataset.source)!});
    else dialog.close();
  };
  return show;
}
