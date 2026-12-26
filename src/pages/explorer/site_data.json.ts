import { programs } from '../../lib/programs';

// Only serialize the validated allowlist. Do not copy the registry or raw inputs.
export function GET() {
  return new Response(JSON.stringify(programs, null, 2) + '\n', {
    headers: {'Content-Type':'application/json; charset=utf-8'},
  });
}
