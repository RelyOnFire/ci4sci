import schema from '../lib/physical-law.schema.json?raw';
export function GET() {
  return new Response(schema, { headers: { 'Content-Type': 'application/schema+json' } });
}
