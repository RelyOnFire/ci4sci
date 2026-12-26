import { bridgeName, graphene, lane, lanes, multiscale, network, verified,
  type Chain, type Index, type Vertex, type Wire } from './model.ts';
import { display, e, eventEl, get, icon, matches, plural, title } from './ui.ts';

const W = 238;
const H = 112;
const pitch = 136;
const margin = 40;
const presets = {
  verified: { title: 'Graphene under irradiation', accepts: verified },
  multiscale: { title: 'From fiber drawing to failure', accepts: multiscale },
  graphene: { title: 'Graphene mechanics cluster', accepts: graphene },
};
type Preset = keyof typeof presets;
const label = (v:Vertex) => title(v.step.output_qty);
const id = (v:Vertex) => v.step.law_id;

function diagram(index:Index, chains:Chain[]) {
  const {nodes,wires,height,depth} = network(chains);
  const gap = depth===2 ? 326 : 189;
  const width = W*depth + (depth-1)*gap + margin*2;
  const graphHeight = Math.max(288, height*pitch + 16);
  const x = (n:Vertex) => margin + n.column*(W+gap);
  const y = (n:Vertex) => (graphHeight - (height-1)*pitch)/2 + n.row*pitch;
  const cards = nodes.map(v => {
    const s = v.step;
    const source = index.papers.get(s.paper_key)!;
    const l = lane(s.lane);
    return `<button type="button" class="brick ${l.color}" data-brick="${id(v)}" style="left:${x(v)}px;top:${y(v)-H/2}px;width:${W}px;height:${H}px"
      aria-label="${e(display(source))} #${id(v)} ${e(label(v))} From ${e(title(s.input_qty))} · ${l.label} · Inspect law">
      <span class="brick-meta">${icon(l.icon,16)}<span>${e(display(source))}</span><small>#${id(v)}</small></span>
      <strong>${e(label(v))}</strong>
      <span class="brick-input">From ${e(title(s.input_qty))}</span>
    </button>`;
  }).join('');

  const overlay:string[] = [];
  const paths:string[] = [];
  const labels = new Set<string>();
  const gates = new Set<number>();
  const labelPositions = new Map<number,number[]>();
  // Keep the text above the connection and clear of gate icons and other labels.
  function labelY(column:number, wireY:number) {
    const used = labelPositions.get(column) ?? [];
    const shields = wires.filter(w=>w.stopped && w.from.column===column).map(w=>y(w.from));
    const clear = (pos:number) => pos>=19 && pos<graphHeight-19 &&
      [...used,...shields].every(other=>Math.abs(other-pos)>36);
    let pos = wireY-38;
    for (let delta=0; delta<graphHeight; delta+=4) {
      if (clear(pos-delta)) { pos-=delta; break; }
      if (clear(pos+delta)) { pos+=delta; break; }
    }
    labelPositions.set(column,[...used,pos]);
    return pos;
  }
  for (const [i, wire] of wires.entries()) {
    const {from,to,quantity,bridge,stopped} = wire;
    const left = x(from) + W, right = x(to);
    const a = y(from), b = y(to);
    const color = lane(from.step.lane).color;
    const klass = stopped ? 'intercepted' : 'passing';
    const caption = `${quantity}, law ${id(from)} to law ${id(to)}`;
    // Leave a straight lead before the fan-out so a single gate protects all outputs.
    const lead = left + 31;
    const d = `M${lead} ${a} C${lead+gap*.36} ${a},${right-gap*.41} ${b},${right-7} ${b}`;
    paths.push(`<g class="wire ${klass} ${color}" data-wire="${i}" tabindex="0" role="button" aria-label="Inspect wire ${e(caption)}">
      <title>${e(caption)}</title><path class="lead" d="M${left} ${a}H${lead}"/>
      <path class="cord" d="${d}"/><path class="tip" d="M${right-15} ${b-5}l8 5-8 5"/>
      <path class="touch" d="M${left} ${a}H${lead} ${d}"/>
    </g>`);
    if (stopped && !gates.has(id(from))) {
      gates.add(id(from));
      overlay.push(`<button class="wire-gate" data-wire="${i}" style="left:${lead}px;top:${a}px" aria-label="Inspect firewall at law ${id(from)}">${icon('shield',21)}</button>`);
    }
    const key = from.column+':'+quantity;
    if (!labels.has(key)) {
      labels.add(key);
      const bridgeText = bridgeName(from.step,to.step,bridge);
      const related = wires.filter(w=>w.from.column===from.column && w.quantity===quantity);
      const topWire = Math.min(...related.map(w=>(y(w.from)+y(w.to))/2));
      overlay.push(`<button class="wire-label ${klass} ${color}" style="left:${left+gap/2}px;top:${labelY(from.column,topWire)}px"
        data-wire="${i}" aria-label="Inspect ${e(caption)}">${e(quantity)}</button>`);
      if (bridge!=='exact' && chains.length===1) {
        overlay.push(`<button class="wire-label bridge-type" style="max-width:${gap-12}px;left:${left+gap/2}px;top:${topWire+54}px" data-wire="${i}">${e(bridgeText)}</button>`);
      }
    }
  }
  return {width, graphHeight, depth, stride:W+gap, wires, html:`<svg class="connections" width="${width}" height="${graphHeight}" aria-label="Typed connections">${paths.join('')}</svg>${cards}${overlay.join('')}`};
}

export function mountCanvas(index:Index, inspect:(selection:number|Wire)=>void) {
  const {chains} = index.data;
  const frame = get('canvas-frame');
  const viewport = get('graph-window');
  const space = get('graph-space');
  const stage = get('graph-stage');
  const toggle = get('firewall-switch');
  const picker = get<HTMLDialogElement>('chain-picker');
  const query = get<HTMLInputElement>('chain-query');
  const browse = get('browse-chains');
  let guarded = true;
  let mode = '';
  let selected:Chain[] = [];
  let graph:ReturnType<typeof diagram>;
  let zoom = 1;
  let scaleMode:'auto'|'fit'|'manual' = 'auto';

  get('x-legend').innerHTML = Object.values(lanes).map(l =>
    `<span class="${l.color}"><i></i>${l.label}</span>`).join('');

  const hopBar = get('hop-nav');
  const prev = get<HTMLButtonElement>('hop-prev');
  const next = get<HTMLButtonElement>('hop-next');
  const currentHop = () => Math.min(graph.depth-1,Math.max(0,
    Math.round(((viewport.scrollLeft + viewport.clientWidth/2)/zoom-margin-W/2)/graph.stride)));
  function updateHop() {
    if (!graph) return;
    hopBar.hidden = viewport.scrollWidth <= viewport.clientWidth+1;
    prev.disabled = viewport.scrollLeft<2 || currentHop()===0;
    next.disabled = viewport.scrollLeft + viewport.clientWidth >= viewport.scrollWidth-2 || currentHop()===graph.depth-1;
  }
  viewport.onscroll=updateHop;
  function panHop(dir:number) {
    const index=currentHop()+dir;
    viewport.scrollLeft=(margin + W/2 + index*graph.stride)*zoom - viewport.clientWidth/2;
  }
  prev.onclick=()=>panHop(-1);
  next.onclick=()=>panHop(1);
  function resize(value?:number) {
    if (!graph || !viewport.clientWidth) return;
    const target = Math.min(viewport.clientWidth/graph.width,viewport.clientHeight/graph.graphHeight);
    const initial = Math.min(1,Math.max(.91,viewport.clientWidth/graph.width),
      graph.graphHeight<=424 ? viewport.clientHeight/graph.graphHeight : 1);
    const old = zoom;
    zoom = scaleMode==='fit' ? Math.min(1,target) : scaleMode==='auto' ? initial :
      Math.max(Math.min(target,.4),Math.min(1.65,value ?? zoom));
    stage.style.transform = 'scale('+zoom+')';
    space.style.width = Math.ceil(graph.width*zoom)+'px';
    space.style.height = Math.ceil(graph.graphHeight*zoom)+'px';
    const reset = get('zoom-reset');
    reset.textContent = Math.round(zoom*100)+'%';
    reset.setAttribute('aria-label', reset.textContent+' · Reset zoom and position');
    if (value) {
      viewport.scrollLeft = (viewport.scrollLeft + viewport.clientWidth/2)*zoom/old - viewport.clientWidth/2;
      viewport.scrollTop = (viewport.scrollTop + viewport.clientHeight/2)*zoom/old - viewport.clientHeight/2;
    }
    updateHop();
  }
  new ResizeObserver(()=>resize()).observe(viewport);
  for (const dir of ['in','out']) get('zoom-'+dir).onclick = ()=>{
    scaleMode='manual'; resize(zoom*(dir==='in'?1.25:.8));
  };
  get('zoom-fit').onclick=()=>{scaleMode='fit';resize();};
  get('zoom-reset').onclick=()=>{scaleMode='auto';resize();viewport.scrollTo(0,0);};

  function updateFirewall() {
    frame.classList.toggle('bypass',!guarded);
    toggle.setAttribute('aria-checked',String(guarded));
    get('switch-state').textContent = guarded ? 'ON' : 'OFF';
    const stopped = selected.filter(c=>c.lane==='BLOCKED').length;
    const warning = selected.some(c=>c.lane==='ADMITTED_WITH_WARNINGS');
    const status = !guarded ? 'Simulation · All wires active' + (stopped?', including quarantined outputs':'') :
      stopped ? plural(stopped,'chain')+' blocked before composition' :
      warning ? 'Conditional path · Tier B caveats travel with the law' : 'Admitted path';
    get('graph-status').innerHTML = icon(guarded && stopped?'shield':guarded?'check':'arrow')+status;
  }
  toggle.onclick=()=>{guarded=!guarded;updateFirewall();};

  function render(key:string) {
    if (mode && (mode===key || key==='canvas')) { resize(); return; }
    const chain = /^chain-\d+$/.test(key) ? index.chains.get(Number(key.slice(6))) : undefined;
    const preset = Object.hasOwn(presets,key) ? key as Preset : 'verified';
    const group = presets[preset];
    mode = chain ? 'chain-'+chain.id : preset;
    selected = chain ? [chain] : chains.filter(group.accepts);
    document.querySelectorAll<HTMLElement>('[data-preset]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.preset===mode)));
    browse.querySelector('span')!.textContent = chain ? 'Chain #'+chain.id : 'All chains ('+chains.length+')';
    get('graph-title').textContent = chain ?
      title(chain.quantities[0])+' → '+title(chain.quantities.at(-1)!) : group.title;
    get('graph-desc').textContent = chain ?
      `Chain #${chain.id} · ${chain.hops} hops · ${chain.all_hops_pdf_verified?'All hops PDF-verified':chain.lane==='BLOCKED'?'Blocked':'Conditional'}` :
      preset==='verified' ? `${selected.length} three-hop chains · Every hop checked against the published PDF` :
      preset==='multiscale' ? 'Carbon nanotube fiber → Fiber bundle · Material subtype bridge' :
      `${selected.length} chains merged by law ID · Scroll or drag to explore the full cluster`;
    graph = diagram(index,selected);
    frame.classList.toggle('single-path',selected.length===1);
    stage.style.width = graph.width+'px';
    stage.style.height = graph.graphHeight+'px';
    stage.classList.remove('tracing');
    stage.innerHTML = graph.html;
    scaleMode = 'auto'; viewport.scrollTo(0,0); resize();
    updateFirewall();
  }

  // Native scrolling on touch devices. Mouse users can also drag empty canvas.
  let pan: {x:number,y:number}|undefined;
  viewport.onpointerdown = event=>{
    if (event.pointerType!=='mouse' || event.button!==0 || eventEl(event,'button,[data-wire]')) return;
    pan={x:viewport.scrollLeft+event.clientX,y:viewport.scrollTop+event.clientY};
    viewport.setPointerCapture(event.pointerId);
  };
  viewport.onpointermove = event=>{
    if (pan) viewport.scrollTo(pan.x-event.clientX,pan.y-event.clientY);
  };
  viewport.onlostpointercapture=()=>{pan=undefined;};
  // Trace both ends of a connection when several laws share a quantity.
  function trace(event?:Event) {
    const item = event && eventEl(event,'[data-brick],[data-wire]');
    const law = Number(item?.dataset.brick);
    const wire = Number(item?.dataset.wire);
    const endpoints = new Set<number>();
    const edges = new Set<number>();
    if (item) graph.wires.forEach(({from,to},i)=>{
      if (i===wire || id(from)===law || id(to)===law) {
        edges.add(i);
        endpoints.add(id(from));
        endpoints.add(id(to));
      }
    });
    stage.classList.toggle('tracing',edges.size>0);
    stage.querySelectorAll<HTMLElement>('[data-brick],[data-wire]').forEach(node=>{
      node.classList.toggle('traced',node.dataset.brick!==undefined
        ? endpoints.has(Number(node.dataset.brick)) : edges.has(Number(node.dataset.wire)));
    });
  }
  stage.onpointerover=event=>{if (event.pointerType==='mouse') trace(event);};
  stage.onpointerleave=()=>trace();
  stage.addEventListener('focusin',trace);
  stage.addEventListener('focusout',()=>trace());
  stage.onclick=event=>{
    const item = eventEl(event,'[data-brick],[data-wire]');
    if (!item) return;
    if (item.dataset.brick) inspect(Number(item.dataset.brick));
    else inspect(graph.wires[Number(item.dataset.wire)]);
  };
  stage.onkeydown=event=>{
    if ((event.key==='Enter'||event.key===' ') && eventEl(event,'g[data-wire]')) {
      event.preventDefault();
      inspect(graph.wires[Number(eventEl(event,'g[data-wire]')!.dataset.wire)]);
    }
  };
  const presetsBar = document.querySelector<HTMLElement>('.x-segments')!;
  presetsBar.onclick=event=>{
    const button = eventEl(event,'[data-preset]');
    if (button) location.hash=button.dataset.preset!;
  };
  function showOptions() {
    const results = chains.filter(c=>matches(
      ['#'+c.id, c.lane, c.hops+' hops', ...c.materials,...c.quantities,...c.steps.map(s=>s.paper_display+' '+s.law_id)].join(' '),query.value));
    const groups = new Map<string,string[]>();
    for (const c of [...results].sort((a,b)=>b.hops-a.hops||a.lane.localeCompare(b.lane)||a.id-b.id)) {
      const name = c.hops+' hops · '+title(c.lane.toLowerCase());
      if (!groups.has(name)) groups.set(name,[]);
      groups.get(name)!.push(`<button data-choice="${c.id}" aria-current="${mode==='chain-'+c.id}">
        <span>#${c.id}</span><span>${e(c.quantities.map(title).join(' → '))}
        <small>${e(c.steps.map(s=>display(index.papers.get(s.paper_key)!)+' #'+s.law_id).join('  ·  '))}</small></span>${icon('right',16)}</button>`);
    }
    get('chain-options').innerHTML = [...groups].map(([key,rows])=>
      `<h3>${e(key)} · ${rows.length}</h3>${rows.join('')}`).join('') || '<p class="empty">No chains match your search.</p>';
    get('chain-options').scrollTop=0;
  }
  browse.onclick=()=>{query.value='';showOptions();picker.showModal();query.focus();};
  query.oninput=showOptions;
  get('chain-options').onclick=event=>{
    const choice = eventEl(event,'[data-choice]');
    if (!choice) return;
    picker.close();
    location.hash='chain-'+choice.dataset.choice;
  };
  return render;
}
