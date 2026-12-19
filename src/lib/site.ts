export const repository = 'https://github.com/RelyOnFire/ci4sci';
export const subtitle = 'Continuous Integration for Science — Stage 0 Epistemic Firewall for AI-for-Science & Autoformalization';
export const routes = [
  ['/', 'Overview'],
  ['/method', 'Method'],
  ['/action', 'GitHub Action'],
  ['/firewall', 'Firewall'],
  ['/ledger', 'Audit Ledger'],
] as const;

// Public requests collect no manuscript material or personal contact details.
export const betaRequest = repository + '/issues/new?' + new URLSearchParams({
  title: 'Closed beta access request',
  body: 'Subfield (broad area only)\n\nNumber of papers (2–5)\n\n' +
    '<!-- Public issue. Do not include names, email, files, paper identifiers or findings. -->',
}).toString();
