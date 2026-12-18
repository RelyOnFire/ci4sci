// Orthographic plot of a synthetic function. Both the mesh and the floor
// contours use the same height field. No measurements or audit data are used.
import { writeFileSync } from 'node:fs';
const blue = '#144cde';
const ink = '#274988';
const project = (x,y,z=0) => [310 + 158*x - 116*y, 310 + 44*x + 65*y - z];
const fixed = v => +v.toFixed(1);
const point = p => p.map(fixed).join(',');
const line = (points, attr='') => `<path d="M${points.map(point).join(' ')}" ${attr}/>`;
const range = n => Array.from({length:n+1},(_,i) => 2*i/n-1);
const height = (x,y) => {
  const peak = (a,b,w,d) => Math.exp(-(((x-a)/w)**2 + ((y-b)/d)**2));
  return 109 + 151*peak(.23,-.32,.44,.52) + 99*peak(-.58,.26,.4,.46)
     - 53*peak(.18,.56,.52,.45) + 46*peak(.97,.28,.32,.5)
     - 25*peak(-.8,-.72,.4,.48) + 14*Math.cos(x*3-y*2.7);
};
const surface = (x,y) => project(x,y,height(x,y));
const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="620" height="456" viewBox="0 0 620 456" fill="none">
<defs>
 <pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r=".82" fill="#b3c5e7"/></pattern>
 <marker id="arrow" orient="auto" markerWidth="7" markerHeight="7" refX="6" refY="3"><path d="M0 0 6 3 0 6" stroke="${ink}"/></marker>
</defs>
<path d="M24 24H600V424H24Z" fill="url(#dots)" opacity=".72"/>
<path d="M19 24h10m-5-5v10M595 24h10m-5-5v10M19 424h10m-5-5v10M595 424h10m-5-5v10" stroke="#7993c9"/>
<g stroke="#91acd9" stroke-width=".65">`];
for (const t of range(14)) {
  svg.push(line([project(-1,t),project(1,t)]), line([project(t,-1),project(t,1)]));
}
svg.push('</g><g stroke="#668ee8" stroke-width=".85">');
// Marching squares in the base plane, linearly interpolated along each edge.
const n=68;
for(const level of [48,64,80,96,112,128,144,160,176,192,208,224,240,256]){
  let d='';
  for (let i=0;i<n;i++) for(let j=0;j<n;j++){
    const corners = [[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>{
      const x=2*(i+u)/n-1,y=2*(j+v)/n-1;
      return [x,y,height(x,y)-level];
    });
    let count=0;
    corners.forEach(([x,y,a],k)=>{
      const [u,v,b] = corners[(k+1)%4];
      if ((a<0)===(b<0)) return;
      const t=a/(a-b);
      d+=(count++%2?' ':'M') + point(project(x+(u-x)*t,y+(v-y)*t));
    });
  }
  svg.push(`<path d="${d}"/>`);
}
svg.push(`</g><g stroke="${ink}" stroke-width="1.1" marker-end="url(#arrow)">`,
  line([project(-1,1),project(1.17,1)]),line([project(1,1),project(1,-1.15)]),
  line([project(-1,1),project(-1,1,234)]),
  `</g><g stroke="${ink}" stroke-width=".8">`);
for(const t of range(10)){
  svg.push(line([project(t,1),project(t,1.04)]), line([project(1,t),project(1.032,t)]));
}
for(let t=0;t<230;t+=20)svg.push(line([project(-1,1,t),project(-1,1.042,t)]));
svg.push(`</g><g font-family="Georgia,serif" font-style="italic" font-size="21" fill="#1e396f">
<text x="392" y="440">x</text><text x="604" y="282">y</text><text x="28" y="82">z</text>
</g><g stroke="#7796cf" stroke-dasharray="4 5" stroke-width="1">`);
for (const x of [-1,1]) for(const y of [-1,1]) svg.push(line([project(x,y),surface(x,y)]));
svg.push(`</g><g fill="#ecf3ff" stroke="${blue}" stroke-linejoin="round" stroke-width="1.02">`);
// Paint strips back to front for hidden-line removal.
const grid=range(50);
let previous;
for(const y of grid){
  const row=grid.map(x=>surface(x,y));
  if (previous) {
    svg.push(line([...previous,...row.slice().reverse()],'stroke="none"'));
    let d='';
    row.forEach((p,i)=>{ d+='M'+point(previous[i])+' '+point(p); });
    svg.push(`<path d="${d}" fill="none"/>`);
  }
  svg.push(line(row,'fill="none"'));
  previous=row;
}
svg.push('</g>');
for(const [x,y] of [[-.56,.20],[.20,-.28],[.28,.56],[.88,.08]]){
  const [a,b]=surface(x,y).map(fixed);
  const [c,d]=project(x,y).map(fixed);
  svg.push(`<path d="M${a} ${b}V${d}" stroke="${ink}" stroke-width="1.2" stroke-dasharray="4 4"/>
  <ellipse cx="${c}" cy="${d}" rx="4" ry="2.6" fill="${ink}"/>
  <circle cx="${a}" cy="${b}" r="6" fill="${blue}" stroke="white" stroke-width="2.4"/>`);
}
svg.push('</svg>');
writeFileSync(new URL('../src/surface.svg',import.meta.url),svg.join('\n'));
