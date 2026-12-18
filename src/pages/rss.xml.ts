import type {APIRoute} from 'astro';
import {publishedEntries} from '../lib/ledger';

const escape = (s: string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export const GET: APIRoute = async ({site}) => {
  const page = new URL('/ledger', site).href;
  const items = (await publishedEntries()).map(({data, id}) => {
    const link = escape(page + '#' + encodeURIComponent(id));
    const label = data.status === 'calibration' ? 'Historical calibration' : 'Adjudicated entry';
    return `<item>
      <title>${label} — ${escape(data.paper_id)}</title>
      <link>${link}</link><guid isPermaLink="true">${link}</guid>
      <pubDate>${new Date(data.verified_date + 'T00:00:00Z').toUTCString()}</pubDate>
      <description>${escape(data.summary)}</description>
    </item>`;
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
  <title>CI4Sci Audit Ledger</title>
  <link>${page}</link>
  <atom:link href="${new URL('/rss.xml',site)}" rel="self" type="application/rss+xml"/>
  <language>en</language>
  <description>Public calibration benchmarks and human-adjudicated records. Open-source preview.</description>
  ${items.join('\n')}
</channel></rss>`, {headers:{'Content-Type':'application/rss+xml; charset=utf-8'}});
};
