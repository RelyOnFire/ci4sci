import { lane, type Paper } from './model.ts';

const icons = {
  check:'M4 12l5 5L20 6',
  warning:'M12 3 2 20h20ZM12 9v4m0 3v.2',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8.8 12h6.4',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  right:'M9 5l7 7-7 7',
  left:'M15 5l-7 7 7 7',
  down:'M5 9l7 7 7-7',
  close:'M5 5l14 14M19 5 5 19',
  sort:'M8 20V4m-4 4 4-4 4 4m4-4v16m-4-4 4 4 4-4',
  up:'M12 20V4m-6 6 6-6 6 6',
  external:'M5 19 19 5M6 5h13v13',
  fit:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
  plus:'M4 12h16M12 4v16',
  minus:'M4 12h16',
  chain:'M7 6H2v5h5ZM22 3h-5v5h5ZM22 16h-5v5h5ZM7 8.5h3c3 0 2-3 5-3h2M7 8.5h3c3 0 2 10 5 10h2',
  ledger:'M3 4h18v16H3zM3 10h18M3 15h18M10 10v10',
  filter:'M3 5h18l-7 8v6l-4 2v-8z',
  arrow:'M3 12h18m-6-6 6 6-6 6',
  back:'M3 12h18M9 6l-6 6 6 6',
  expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
};
export function icon(name:keyof typeof icons, size=18) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
}
// All dataset strings are plain text. Never interpret a formula as markup or code.
export const e = (v:unknown) => String(v ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
export function get<T extends HTMLElement = HTMLElement>(id:string) {
  const element = document.getElementById(id);
  if (!element) throw Error('Missing element '+id);
  return element as T;
}
export function eventEl(event:Event, selector:string) {
  return event.target instanceof Element ? event.target.closest<HTMLElement>(selector) : null;
}

const labels:Record<string,string> = {
  youngs_modulus_2d:'2D Young’s modulus', youngs_modulus:'Young’s modulus',
  cnt_fiber:'CNT fiber', swcnt_bundle:'SWCNT bundle', hbn:'h-BN', '2d_membrane':'2D membrane',
  weibull_modulus_strength:'Weibull strength modulus',
};
export const words = (value:string) => labels[value] ?? value.replaceAll('_',' ');
export const title = (value:string) => words(value).replace(/^./, c=>c.toUpperCase());
export const norm = (value:string) => value.toLowerCase().replace(/[_’'–-]/g,' ').replace(/\s+/g,' ').trim();
export const matches = (source:string,query:string) => norm(query).split(' ').every(term=>norm(source).includes(term));
export const display = (p:Paper) => p.anonymized ? p.display_id : p.erratum_doi ? p.display_id.split(',')[0]+' · '+p.year : p.short_label;
export function pill(value:string) {
  const item = lane(value);
  return `<span class="lane-tag ${item.color}">${icon(item.icon,15)}${item.label}</span>`;
}
export const plural = (n:number, noun:string) => `${n} ${noun}${n===1?'':'s'}`;
export const options = (values:string[]) => [...new Set(values)].sort().map(v =>
  `<option value="${e(v)}">${e(title(v).replaceAll(' vs ',' vs. '))}</option>`).join('');
