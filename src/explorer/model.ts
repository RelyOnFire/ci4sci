export type Corpus = typeof import('../../public/firewall_public.json');
export type Paper = Corpus['papers'][number];
export type Brick = Paper['bricks'][number];
export type Chain = Corpus['chains'][number];
export type Step = Chain['steps'][number];
export type Pair = Corpus['contradictions'][number];

export const lanes = {
  clean_audited: { label: 'Admitted', color: 'clean', icon: 'check' },
  admitted_with_warnings: { label: 'Tier-B warn', color: 'warn', icon: 'warning' },
  quarantined_hand_checked: { label: 'PDF-verified blocked', color: 'pdf', icon: 'lock' },
  quarantined_machine_verified: { label: 'Machine blocked', color: 'machine', icon: 'clock' },
} as const;
export const lane = (value:string) => lanes[value as keyof typeof lanes];
export const blocked = (s:Step) => s.lane.startsWith('quarantined_');
export const verified = (c:Chain) => c.hops === 3 && c.all_hops_pdf_verified;
export const graphene = (c:Chain) => c.materials.some(m => m.includes('graphene'));
export const multiscale = (c:Chain) => c.lane === 'ADMITTED_WITH_WARNINGS'
  && c.materials.includes('cnt_fiber') && c.materials.includes('fiber_bundle');
export const bridgeName = (from:Step,to:Step,kind:string) => {
  if (kind === 'exact') return from.material;
  if (kind === 'subtype_to_gen') return from.material+' <: '+to.material;
  if (kind === 'gen_to_subtype') return to.material+' <: '+from.material;
  return from.material+' ↔ '+to.material;
};

export interface Vertex {
  step: Step;
  column: number;
  row: number;
  chains: number[];
}
export interface Wire {
  from: Vertex;
  to: Vertex;
  quantity: string;
  bridge: string;
  chains: number[];
  stopped: boolean;
}

// Identity is the law ID, even when a shorter path begins halfway through another.
// Preserve membership on each edge. A walk through the union need not be a listed chain.
export function network(chains:Chain[]) {
  const vertices = new Map<number,Vertex>();
  const edges = new Map<string,Wire>();
  const incoming = new Map<Vertex,Vertex[]>();
  for (const chain of chains) {
    let upstream: Vertex | undefined;
    let stopped = false;
    for (const [i, step] of chain.steps.entries()) {
      const v: Vertex = vertices.get(step.law_id) ?? { step, column: 0, row: 0, chains: [] };
      vertices.set(step.law_id, v);
      v.chains.push(chain.id);
      if (upstream) {
        const key = upstream.step.law_id+'-'+step.law_id;
        let edge = edges.get(key);
        if (!edge) {
          edge = { from: upstream, to: v, quantity: chain.quantities[i], bridge: chain.bridges[i-1],
            chains: [], stopped: true };
          edges.set(key,edge);
          incoming.set(v,[...(incoming.get(v) ?? []),upstream]);
        }
        edge.chains.push(chain.id);
        // Keep a shared wire usable if an independent, permitted path reaches it.
        edge.stopped &&= stopped;
      }
      stopped ||= blocked(step);
      upstream = v;
    }
  }
  const nodes = [...vertices.values()];
  const wires = [...edges.values()];
  const done = new Set<Vertex>();
  const visiting = new Set<Vertex>();
  function rank(v:Vertex): number {
    if (done.has(v)) return v.column;
    if (visiting.has(v)) throw Error('Cycle in composition graph');
    visiting.add(v);
    v.column = Math.max(0,...(incoming.get(v) ?? []).map(u => 1 + rank(u)));
    visiting.delete(v);
    done.add(v);
    return v.column;
  }
  const depth = 1 + Math.max(...nodes.map(rank));
  const layers = Array.from({length:depth},(_,i) => nodes.filter(n => n.column===i));
  const height = Math.max(...layers.map(l=>l.length));
  // Arrange each layer by the centre of its parents, keeping like quantities together.
  for (const layer of layers) {
    const centre = (n:Vertex) => {
      const parents = incoming.get(n) ?? [];
      return parents.reduce((total,u)=>total+u.row,0) / (parents.length || 1);
    };
    layer.sort((a,b) => centre(a)-centre(b));
    layer.forEach((v,i)=>{v.row = i + (height - layer.length)/2;});
  }
  return {nodes: layers.flat(), wires, height, depth};
}

export function indexData(data:Corpus) {
  const papers = new Map(data.papers.map(p => [p.key,p]));
  const bricks = new Map(data.papers.flatMap(p => p.bricks.map(b => [b.id,b] as const)));
  const chains = new Map(data.chains.map(c => [c.id,c]));
  return {data,papers,bricks,chains};
}
export type Index = ReturnType<typeof indexData>;
// The public export rounds values taken from anonymized papers.
export const approx = (index:Index,pair:Pair) =>
  [pair.paper_a,pair.paper_b].some(s=>index.papers.get(s.key)!.anonymized) ? '≈ ' : '';
