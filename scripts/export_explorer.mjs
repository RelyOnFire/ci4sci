// Produce one file from the tested static build. Keep the online graph and its
// data intact. No private sources, database access or third-party assets.
import { readFileSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import config from '../astro.config.mjs';
import { unreviewed } from './anonymize_explorer.mjs';

const read = path => readFileSync('dist'+path, 'utf8');
assert.deepEqual(unreviewed(JSON.parse(read('/firewall_public.json'))),[],'Anonymized records need disclosure review');
const asset = path => readFileSync('dist'+path).toString('base64');
const pages = ['explorer','method','ledger'].map(name=>read('/'+name+'.html'));
const [explorer,method,ledger] = pages;
const styles = /<link rel="stylesheet" href="(\/_astro\/[^"]+\.css)">/g;
const sheets = new Set(pages.flatMap(p=>Array.from(p.matchAll(styles),m=>m[1])));
// Include the OFL notices with the embedded fonts.
const notices = ['ibm-plex-mono','inter','source-serif-4'].map(
  name=>'/*! '+read('/licenses/'+name+'-OFL.txt')+' */').join('\n');
const css = notices+'\n'+Array.from(sheets,read).join('\n').replace(/url\((\/_astro\/[^)]+\.woff2)\)/g,
  (_,path)=>'url(data:font/woff2;base64,'+asset(path)+')');
function article(page,ids) {
  const opening = page.match(/<article\b[^>]*>/)[0];
  const sections = ids.map(id=>{
    const start = page.indexOf('<section id="'+id+'"');
    const end = page.indexOf('</section>',start);
    assert.ok(start>=0 && end>start, 'Missing offline section '+id);
    return page.slice(start,end+10);
  });
  return '<div class="wrap section">'+opening+sections.join('\n')+'</article></div>';
}
const extras = article(ledger,['impact','policy','corrections'])+article(method,['sweep','mcp','notices']);
const origin = new URL(config.site).origin;
const local = /href="\/(?:ledger|method)#(impact|policy|corrections|sweep|mcp|notices)"/g;
const links = s => s.replaceAll('href="/explorer#programs"', 'href="#programs"')
  .replaceAll('href="/explorer"', 'href="#canvas"')
  .replaceAll('href="/method"', 'href="#sweep"')
  .replaceAll('href="/ledger"', 'href="#impact"')
  .replace(local,'href="#$1"').replaceAll('href="/','href="'+origin+'/');
const data = (id,path) => '<script type="application/json" id="'+id+'">'+
  JSON.stringify(JSON.parse(read(path))).replaceAll('<','\\u003c')+'</script>';
let html = explorer.replace('</main>',()=>extras+'</main>')
  .replace(styles,'').replace(/<link rel="preload"[^>]+>/g,'')
  .replace(/<link rel="icon"[^>]*href="([^"]+)"[^>]*>/, (_,path)=>
    '<link rel="icon" href="data:image/svg+xml;base64,'+asset(path)+'">')
  .replace('</head>',()=>'<style>'+css+'</style></head>')
  .replace(/<script( type="module")? src="([^"]+)"><\/script>/g, (_,kind,path)=>
    '<script'+(kind||'')+'>'+read(path).replace(/<\/script/gi,'<\\/script')+'</script>');
// Resolve external navigation while preserving local tabs and disclosure links.
html = links(html).replace('</body>',()=>data('firewall-data','/firewall_public.json')+
  data('program-data','/explorer/site_data.json')+
  '<script>for(const [id,file] of [["firewall-data","firewall_public.json"],["program-data","site_data.json"]]){'+
  'const a=document.querySelector("a[download][href$=\\"/"+file+"\\"]");'+
  'a.download=file;a.href=URL.createObjectURL(new Blob([document.getElementById(id).textContent],{type:"application/json"}))}</script></body>');
assert.ok(html.includes('id="firewall-data"') && html.includes('id="program-data"'));
assert.doesNotMatch(html,/<script[^>]*\bsrc=|<link rel="stylesheet"|url\(\/_astro/);
writeFileSync('explorer/index.html',html);
