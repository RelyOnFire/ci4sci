import { approx, lane, lanes, type Index, type Pair, type Paper } from './model.ts';
import { e, eventEl, get, icon, matches, options, pill, title, words } from './ui.ts';

function pager(id:string, total:number, page:number, size:number, change:(n:number)=>void) {
  const box=get(id);
  const pages=Math.ceil(total/size);
  box.innerHTML=`<span aria-live="polite">${total?page*size+1:0}–${Math.min(total,(page+1)*size)} of ${total}</span>
    <div><button data-page="${page-1}" ${page===0?'disabled':''}>${icon('left',15)} Previous</button>
    <button data-page="${page+1}" ${page+1>=pages?'disabled':''}>Next ${icon('right',15)}</button></div>`;
  box.onclick=event=>{
    const button=eventEl(event,'[data-page]');
    if (!button) return;
    change(Number(button.dataset.page));
    const top=box.parentElement!.querySelector('.x-tools')!;
    const first = box.parentElement!.querySelector<HTMLButtonElement>('[data-paper] button, [data-pair]');
    first?.focus({preventScroll:true});
    if (top.getBoundingClientRect().top<0) top.scrollIntoView({block:'start'});
  };
}
const audit = (p:Paper) => p.erratum_doi ? 'Linked notice' :
  p.lane==='clean_audited' ? 'Stage 2 clean' :
  p.lane==='admitted_with_warnings' ? 'Tier B caveat' :
  p.lane==='quarantined_hand_checked' ? 'PDF checked' : 'PDF check pending';
const columns = ['Paper / case study','Lane','Citations','Bricks','Materials','Audit status'];
const values = (p:Paper) => [p.display_id,lane(p.lane).label,p.citations,p.n_bricks,p.materials.map(words).join(', '),audit(p)];
const collator = new Intl.Collator('en',{numeric:true,sensitivity:'base'});

export function mountLedger(index:Index, show:(p:Paper)=>void) {
  const filters=get('lane-filters');
  const search=get<HTMLInputElement>('paper-search');
  const table=get('paper-table');
  const size=10;
  let filter='',page=0,sortBy=2,direction=-1;
  filters.innerHTML='<button data-lane="">All</button>'+Object.entries(lanes)
    .map(([k,l])=>`<button data-lane="${k}">${l.label}</button>`).join('');
  function render() {
    filters.querySelectorAll<HTMLElement>('[data-lane]').forEach(b=>b.setAttribute('aria-pressed',String(filter===b.dataset.lane)));
    const papers=index.data.papers.filter(p=>(!filter||p.lane===filter) &&
      matches([p.display_id,p.short_label,p.anonymized?'':p.title,p.doi,p.arxiv_url,...p.materials,...p.bricks.map(b=>b.output_qty)].join(' '),search.value));
    papers.sort((a,b)=>{
      const [x,y] = [values(a)[sortBy],values(b)[sortBy]];
      // Keep withheld counts last in either direction.
      if (x===null||y===null) return Number(x===null)-Number(y===null);
      return direction*collator.compare(String(x),String(y));
    });
    table.innerHTML=`<table aria-label="Audited papers"><thead><tr>${columns.map((name,i)=>
      `<th scope="col" aria-sort="${sortBy!==i?'none':direction===1?'ascending':'descending'}">
        <button data-sort="${i}">${name}${icon(i===sortBy?'up':'sort',15)}</button></th>`).join('')}</tr></thead>
      <tbody>${papers.slice(page*size,(page+1)*size).map(p=>`<tr data-paper="${e(p.key)}">
        <td><button>${e(p.display_id)}</button></td><td>${pill(p.lane)}</td>
        <td data-field="Citations">${p.citations===null?'Withheld':p.citations.toLocaleString('en-US')}</td><td data-field="Bricks">${p.n_bricks}</td>
        <td data-field="Materials">${e(p.materials.map(title).join(', '))}</td>
        <td data-field="Audit status">${audit(p)}</td></tr>`).join('')}</tbody></table>
      ${papers.length?'':'<p class="empty">No matching papers. Try another lane or search term.</p>'}`;
    pager('paper-pager',papers.length,page,size,n=>{page=n;render();});
  }
  filters.onclick=ev=>{
    const b=eventEl(ev,'[data-lane]');
    if (b) {filter=b.dataset.lane!;page=0;render();}
  };
  search.oninput=()=>{page=0;render();};
  table.onclick=ev=>{
    const b=eventEl(ev,'[data-sort],[data-paper]');
    if (b?.dataset.paper) show(index.papers.get(b.dataset.paper)!);
    else if (b?.dataset.sort) {
      const col=Number(b.dataset.sort);
      direction = col===sortBy ? -direction : 1;
      sortBy=col;page=0;render();
      table.querySelector<HTMLButtonElement>('[data-sort="'+col+'"]')?.focus({preventScroll:true});
    }
  };
  render();
}

export function mountGate(index:Index,show:(pair:Pair)=>void) {
  const pairs=index.data.contradictions;
  const list=get('pair-list');
  const category=get<HTMLSelectElement>('category');
  const material=get<HTMLSelectElement>('material');
  category.insertAdjacentHTML('beforeend',options(pairs.map(p=>p.pair_category)));
  material.insertAdjacentHTML('beforeend',options(pairs.map(p=>p.material)));
  let page=0;
  const size=4;
  function render() {
    const filtered=pairs.filter(p=>(!category.value||p.pair_category===category.value)&&(!material.value||p.material===material.value));
    list.innerHTML=filtered.slice(page*size,(page+1)*size).map(p=>{
      const max=Math.max(p.paper_a.val,p.paper_b.val);
      return `<button class="pair-card" data-pair="${p.id}">
        <span class="pair-heading"><strong>${e(title(p.qty))}</strong><b>Δ ${approx(index,p)}${p.rel_diff_pct}%</b></span>
        <span class="pair-meta">${e(title(p.material))} · ${e(words(p.pair_category).replaceAll(' vs ',' vs. '))}</span>
        ${[p.paper_a,p.paper_b].map((s,i)=>`<span class="comparison">
          <span><span>${i?'B':'A'} · ${e(s.display)}</span><b>${index.papers.get(s.key)!.anonymized?'≈ ':''}${s.val} ${p.unit==='dimensionless'?'':e(p.unit)}</b></span>
          <span class="compare-track"><i style="width:${100*s.val/max}%"></i></span>
        </span>`).join('')}
        <span class="pair-more">Compare contexts ${icon('arrow',16)}</span></button>`;
    }).join('') || '<p class="empty">No matching pairs. Change a filter to broaden the comparison.</p>';
    pager('pair-pager',filtered.length,page,size,n=>{page=n;render();});
  }
  category.onchange=material.onchange=()=>{page=0;render();};
  list.onclick=event=>{
    const b=eventEl(event,'[data-pair]');
    if (b) show(pairs.find(p=>p.id===Number(b.dataset.pair))!);
  };
  render();
}
