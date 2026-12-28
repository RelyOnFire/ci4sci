// Reduce anonymized records in the public export to shared vocabulary.
// Run without arguments to rewrite the public copy, or with --check to verify them.
// Everything kept for an anonymized paper must appear in a list below. Unknown terms are
// replaced and an unclassified finding stops the run, so new source text cannot pass through.
import { readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';

export const files = ['public/firewall_public.json']; // then run plugin_data.mjs for the plugin's copy

// Terms shared by at least three pilot papers, plus those the chains and comparisons need.
// Leave out a shared term that repeats wording from an anonymized title.
const quantities = new Set(`none other_quantity
  youngs_modulus youngs_modulus_2d shear_modulus tensile_strength critical_stress tensile_strain
  fracture_strain yield_strain equibiaxial_strain shear_strain poissons_ratio interfacial_shear_strength
  weibull_modulus_strength loss_tangent band_gap temperature strain_rate layer_number nanotube_diameter
  nanotube_count crack_gap defect_density vacancy_density electron_dose
  ion_dose sputtering_yield grain_size grain_boundary_angle twist_angle draw_ratio oxygen_to_carbon_ratio
  bond_length_alternation interatomic_bond_strength fracture_toughness
  effective_fracture_toughness`.split(/\s+/));
const materials = new Set(`other_material graphene defective_graphene bilayer_graphene multilayer_graphene
  graphene_oxide hbn borophene carbyne 2d_membrane swcnt_bundle mwcnt cnt_fiber fiber_bundle`.split(/\s+/));
const units = new Set(['none','withheld','dimensionless','GPa','MPa','TPa','N/m','eV','nm','nm^-2','cm^-2','K','deg','%','percent']);
const contexts = {
  structural_scale: ['single_sheet_or_tube','bundle_or_bilayer','atomic','macro_fiber','composite','continuum_generic'],
  defect_topology: ['pristine','grain_boundary','point_vacancy','oxygenated','unspecified'],
  loading_mode: ['indentation','bulge_pressure','uniaxial_general','uniaxial_zigzag','uniaxial_armchair','shear_or_pullout',
    'thermal_or_spectroscopy','irradiation','equibiaxial','gas_adsorption','dynamic_tensile','unspecified'],
  field_type: ['scalar','spatial_field'],
};
const temperatures = [0,300];
const assumptions = ['0K','300K','ambient_conditions','isotropic_2d','periodic_boundary','small_strain_linear_elastic',
  'dft_calculation','md_simulation'];
const withheld = 'details_withheld';
export const vocabulary = {quantities,materials,units,contexts,temperatures,assumptions:[...assumptions,withheld]};

// One broad class per reviewed finding. Add the ID of a new finding only after disclosure review.
const classes = [
  ['An equation has a missing factor or term, a wrong exponent or an invalid derivation', [27,31,40,41,50,58,69,83,87,91]],
  ['Units or a conversion factor are inconsistent', [53,54,89]],
  ['Text, tables, figures or equations contradict each other', [2,4,8,18,20,25,29,32,33,34,35,44,56,59,65,71,73,74,90,93]],
  ['A comparison mixes different quantities, definitions or conditions', [3,6,11,21,23,43,45,46,48,60,67,94]],
  ['A conclusion goes beyond the evidence shown', [5,10,15,26,28,30,37,38,47,49,62,64,66,84]],
  ['Method details are missing or do not suit the stated result', [1,14,16,22,24,42,61,63,72,78]],
  ['A cited result is misreported', [17,39]],
  ['A repeated calculation gives a different result', [68,79,86,92,95]],
  ['An interpretation conflicts with a definition, limit or symmetry', [7,12,13,19,36,55,70,80]],
  ['A reported fit statistic was not reproduced. Cause unknown', [85]],
];
export const findingClasses = classes.map(([statement])=>statement);
const classOf = new Map(classes.flatMap(([statement,ids])=>ids.map(id=>[id,statement])));

const titles = {
  quarantined_hand_checked: 'Anonymized paper. Published PDF checked, author notification pending',
  quarantined_machine_verified: 'Anonymized paper. Published PDF check pending',
  admitted_with_warnings: 'Anonymized paper. Tier B caveat only',
};
const allow = (set,value,fallback) => set.has(value) ? value : fallback;
const words = value => ({other_quantity:'another quantity',other_material:'another material',hbn:'h-BN',
  '2d_membrane':'a 2D membrane',youngs_modulus:'Young’s modulus',youngs_modulus_2d:'2D Young’s modulus',
  poissons_ratio:'Poisson’s ratio',weibull_modulus_strength:'Weibull strength modulus'})[value] ??
  value.replaceAll('_',' ').replace(/^(cnt|swcnt|mwcnt)\b/,s=>s.toUpperCase());
const capital = s => s[0].toUpperCase()+s.slice(1);

export function statement(b) {
  const output = words(b.output_qty), input = words(b.input_qty), where = ' in '+words(b.material);
  const kind = {scaling_law:'scaling law',constitutive_equation:'equation',threshold:'threshold'}[b.relation_type];
  const trend = {increases:'increases with ',decreases:'decreases with ',constant:'stays nearly constant with ',
    non_monotonic:'varies non-monotonically with '}[b.trend_direction];
  const body = b.input_qty==='none' ? capital(kind ?? 'value')+' for '+output+where :
    trend ? capital(output)+' '+trend+input+where+(kind ? ' ('+kind+')' : '') :
    capital(kind ?? 'relation')+' linking '+output+' to '+input+where;
  return body+'. Details withheld.';
}
function assumption(tag) {
  if (assumptions.includes(tag)) return tag;
  if (/^(DFT|ab_initio)/.test(tag)) return 'dft_calculation';
  if (/^(MD|MLFF_MD)_/.test(tag)) return 'md_simulation';
  return withheld;
}
function context(c) {
  const out = {};
  for (const [field,values] of Object.entries(contexts))
    out[field] = values.includes(c[field]) ? c[field] : field==='defect_topology' ? 'other_defect' : 'unspecified';
  return {...out,
    temperature_k: temperatures.includes(c.temperature_k) ? c.temperature_k : null,
    frequency_hz: null,
    // Source tags name instruments, codes and sample sizes. Mark every record as reduced.
    validity_assumptions: [...new Set([...c.validity_assumptions.map(assumption),withheld])].sort(),
  };
}
function finding(f) {
  const label = classOf.get(f.id);
  if (!label) throw Error('Finding '+f.id+' has no reviewed class');
  // A second model and a direct recomputation did not support the original Tier A reading.
  const caveat = f.id===85 ? {severity:'moderate',tier:'B',verdict:'PARTLY',hand_checked:false,outcome:'none'} : f;
  const {severity,tier,verdict,hand_checked,outcome} = caveat;
  return {id:f.id,severity,tier,verdict,hand_checked,outcome,statement:label,claimed:'',corrected:''};
}
function law(b,p) {
  const typed = {
    material: allow(materials,b.material,'other_material'),
    input_qty: allow(quantities,b.input_qty,'other_quantity'), input_unit: allow(units,b.input_unit,'withheld'),
    output_qty: allow(quantities,b.output_qty,'other_quantity'), output_unit: allow(units,b.output_unit,'withheld'),
    relation_type: b.relation_type, trend_direction: b.trend_direction,
  };
  return {id:b.id,paper_key:p.key,paper_label:p.short_label,paper_display:p.display_id,lane:p.lane,...typed,
    dependent_context: context(b.dependent_context), formula_or_statement: statement(typed),
    numeric_value: null, numeric_low: null, numeric_high: null,
    canonical_unit: allow(units,b.canonical_unit,'withheld'), location: '', quote: ''};
}
function identity(p,papers) {
  // Finding 85 no longer supports a quarantine. The paper keeps its laws and a Tier B caveat.
  if (!p.errors.some(f=>f.id===85) || !p.lane.startsWith('quarantined_')) return p;
  if (papers.some(q=>q.key==='warn_08')) throw Error('Label W08 is already in use');
  return {...p,key:'warn_08',display_id:'Preprint W08',short_label:'W08',lane:'admitted_with_warnings',
    public_badge:'Tier-B Caveat Only'};
}
function paper(p) {
  const bricks = p.bricks.map(b=>law(b,p));
  return {key:p.key,display_id:p.display_id,short_label:p.short_label,title:titles[p.lane],year:null,citations:null,
    doi:'',arxiv_url:'',erratum_doi:'',erratum_label:'',public_badge:p.public_badge,anonymized:true,lane:p.lane,
    n_bricks:bricks.length,materials:[...new Set(bricks.map(b=>b.material))].sort(),errors:p.errors.map(finding),bricks};
}
// Coarse steps keep a gap visible without repeating a published value.
const steps = [1,1.5,2,3,4,5,6,8,10];
export function round(n) {
  const scale = 10**Math.floor(Math.log10(n)), digit = n/scale;
  const near = steps.reduce((a,b)=>Math.abs(b-digit)<Math.abs(a-digit) ? b : a);
  return Number((near*scale).toPrecision(2));
}

export function anonymize(data) {
  const moved = new Map();
  const reviewed = data.papers.map(p=>{
    if (!p.anonymized) return p;
    const next = identity(p,data.papers);
    if (next.key!==p.key) moved.set(p.key,next.key);
    return paper(next);
  });
  // The source order follows citation counts, which would bracket the omitted values.
  const papers = [...reviewed.filter(p=>!p.anonymized),
    ...reviewed.filter(p=>p.anonymized).sort((a,b)=>a.key<b.key?-1:1)];
  const byKey = new Map(papers.map(p=>[p.key,p]));
  const laws = new Map(papers.flatMap(p=>p.bricks.map(b=>[b.id,b])));
  if (data.chains.some(c=>c.steps.some(s=>moved.has(s.paper_key))) ||
    data.contradictions.some(c=>[c.paper_a,c.paper_b].some(s=>moved.has(s.key))))
    throw Error('A reclassified paper is used in a chain or comparison');
  const step = s => {
    const p = byKey.get(s.paper_key), b = laws.get(s.law_id);
    if (!p.anonymized) return s;
    const lead = p.errors.find(f=>f.tier==='A') ?? p.errors[0];
    return {law_id:s.law_id,paper_key:p.key,paper_label:p.short_label,paper_display:p.display_id,lane:p.lane,
      material:b.material,input_qty:b.input_qty,output_qty:b.output_qty,formula_or_statement:b.formula_or_statement,
      dependent_context:b.dependent_context,reason:lead?.statement ?? '',reason_tier:lead?.tier ?? '',
      reason_hand_checked:lead?.hand_checked ?? false};
  };
  const chains = data.chains.map(c=>{
    const steps = c.steps.map(step), quantities = [...c.quantities], last = steps.at(-1);
    // The first input and the last output join no other law, so a general term can replace them.
    if (byKey.get(steps[0].paper_key).anonymized) quantities[0] = steps[0].input_qty;
    if (byKey.get(last.paper_key).anonymized) quantities[steps.length] = last.output_qty;
    if (steps.some((s,i)=>s.material!==c.materials[i] || s.input_qty!==quantities[i] || s.output_qty!==quantities[i+1]))
      throw Error('Chain '+c.id+' needs a term outside the shared vocabulary');
    return {...c,steps,quantities};
  });
  const contradictions = data.contradictions.map(c=>{
    const side = s => byKey.get(s.key).anonymized ?
      {key:s.key,label:s.label,display:s.display,lane:s.lane,val:round(s.val),ctx:context(s.ctx)} : s;
    const masked = [c.paper_a,c.paper_b].some(s=>byKey.get(s.key).anonymized);
    // An exact difference would recover a rounded value from the other side.
    return masked ? {...c,rel_diff_pct:Math.round(c.rel_diff_pct/10)*10,paper_a:side(c.paper_a),paper_b:side(c.paper_b)} : c;
  });
  const total = (lane,value) => papers.filter(p=>p.lane===lane).reduce((sum,p)=>sum+value(p),0);
  const recount = (group,value) => Object.fromEntries(Object.keys(group).map(lane=>[lane,total(lane,value)]));
  const summary = {...data.summary,lane_papers:recount(data.summary.lane_papers,()=>1),
    lane_bricks:recount(data.summary.lane_bricks,p=>p.n_bricks)};
  return {...data,summary,papers,chains,contradictions};
}

// Report record names only. A build log must never repeat unreviewed text.
export function unreviewed(data) {
  const clean = anonymize(data), failed = [];
  if (!isDeepStrictEqual(data.papers.map(p=>p.key),clean.papers.map(p=>p.key))) failed.push('paper order');
  const cleaned = new Map(clean.papers.map(p=>[p.key,p]));
  for (const p of data.papers) if (!isDeepStrictEqual(p,cleaned.get(p.key))) failed.push(p.key);
  for (const group of ['chains','contradictions'])
    data[group].forEach((item,i)=>{if (!isDeepStrictEqual(item,clean[group][i])) failed.push(group+' '+item.id);});
  if (!isDeepStrictEqual(data.summary,clean.summary)) failed.push('summary');
  return failed;
}

if (import.meta.url===pathToFileURL(process.argv[1] ?? '').href) {
  const load = path => JSON.parse(readFileSync(path,'utf8'));
  if (process.argv.includes('--check')) {
    for (const path of files) {
      const failed = unreviewed(load(path));
      if (failed.length) {
        console.error(path+' has '+failed.length+' unreviewed anonymized items: '+failed.slice(0,8).join(', '));
        process.exitCode = 1;
      }
    }
  } else {
    const output = JSON.stringify(anonymize(load(files[0])),null,2);
    for (const path of files) writeFileSync(path,output);
  }
}
