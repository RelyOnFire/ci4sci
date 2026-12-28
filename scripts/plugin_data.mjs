// Derive the Claude plugin's smaller data file from the reviewed public export.
// It keeps every paper record but only the named papers' laws, and no graph. Anonymized laws have
// their details withheld, so they cannot be compared with anything.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const pluginFile = 'science/explorer/firewall_public.json';
export function pluginData(raw) {
  const data = JSON.parse(raw);
  const papers = data.papers.map(p => p.anonymized ? {...p, bricks: []} : p);
  return JSON.stringify({...data, papers, chains: [], contradictions: []}, null, 1) + '\n';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [source = 'public/firewall_public.json', out = pluginFile] = process.argv.slice(2);
  writeFileSync(out, pluginData(readFileSync(source, 'utf8')));
}
