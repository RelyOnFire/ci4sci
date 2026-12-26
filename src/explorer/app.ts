import { indexData, type Corpus } from './model.ts';
import { mountCanvas } from './canvas.ts';
import { mountInspector } from './inspector.ts';
import { mountGate, mountLedger } from './tables.ts';
import { get, eventEl } from './ui.ts';

async function start() {
  // Only the offline HTML build embeds a copy. The deployed page fetches it.
  const embedded = document.getElementById('firewall-data');
  const response = embedded ? new Response(embedded.textContent) : await fetch('/firewall_public.json');
  if (!response.ok) throw Error('Dataset unavailable');
  const data:Corpus = await response.json();
  if (data.mode !== 'public' || data.schema !== 'ci4sci_explorer_v2') throw Error('Unexpected public schema');
  const index=indexData(data);
  const inspect=mountInspector(index);
  const canvas=mountCanvas(index, selection=>inspect(typeof selection==='number' ?
    {brick:index.bricks.get(selection)!}:{wire:selection}));
  mountLedger(index,paper=>inspect({paper}));
  mountGate(index,pair=>inspect({pair}));
  const tabs=document.querySelectorAll<HTMLAnchorElement>('.x-tabs a');
  const panels=document.querySelectorAll<HTMLElement>('[data-panel]');
  const dialogs=document.querySelectorAll<HTMLDialogElement>('.explorer dialog');
  dialogs.forEach(dialog=>dialog.addEventListener('click',ev=>{
    if (eventEl(ev,'[data-dismiss]')) dialog.close();
    if (ev.target===dialog) {
      const r=dialog.getBoundingClientRect();
      if (ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom) dialog.close();
    }
  }));
  function navigate() {
    dialogs.forEach(d=>{if(d.open)d.close();});
    const key=location.hash.slice(1);
    if (['programs','skills','policy','impact','corrections','sweep','mcp','notices'].includes(key)
        && document.querySelector('[data-panel]:not([hidden])')) return;
    const view=key==='ledger'||key==='gate'?key:'canvas';
    for (const tab of tabs) {
      if (tab.dataset.view===view) tab.setAttribute('aria-current','page');
      else tab.removeAttribute('aria-current');
    }
    panels.forEach(panel=>{panel.hidden=panel.dataset.panel!==view;});
    if (view==='canvas') canvas(key);
  }
  get('load-status').hidden=true;
  window.addEventListener('hashchange',navigate);
  navigate();
  // The graph adds height above the callout once the public export arrives.
  if (['#skills','#programs'].includes(location.hash)) get(location.hash.slice(1)).scrollIntoView();
}

start().catch(()=>{
  const status=get('load-status');
  status.hidden=false;
  status.innerHTML='<p>The public graph could not load. <button class="text-link">Try again</button> or <a href="/firewall">read the analysis</a>.</p>';
  status.querySelector('button')!.onclick=()=>location.reload();
});
