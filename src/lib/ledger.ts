import {getCollection} from 'astro:content';

// Shared, fail-closed publication boundary for HTML and RSS. Private review
// files must stay OUT of this repository, including unmerged branches.
const approved = new Map<string, {status: 'calibration' | 'verified'; doi: string | null}>([
  ['meyer-2012', {status: 'calibration', doi: '10.1103/PhysRevLett.110.239902'}],
  ['liu-2013', {status: 'calibration', doi: '10.1021/acsnano.7b02463'}],
]);

export async function publishedEntries() {
  const entries = await getCollection('ledger');
  for (const {id, data} of entries) {
    const permit = approved.get(id);
    if (!permit || permit.status !== data.status || permit.doi !== data.erratum_doi)
      throw new Error('Ledger entry lacks matching publication approval: ' + id);
  }
  if (entries.length !== approved.size) throw new Error('Missing approved ledger entry');
  return entries.sort((a,b) => b.data.verified_date.localeCompare(a.data.verified_date));
}
