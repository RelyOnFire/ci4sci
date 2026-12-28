export const repository = 'https://github.com/RelyOnFire/ci4sci';
export const subtitle = 'Continuous Integration for Science — Pre-submission checks for manuscripts and a Stage 0 epistemic firewall for AI-for-Science';
export const routes = [
  ['/', 'Overview'],
  ['/method', 'Method'],
  ['/action', 'GitHub Action'],
  ['/firewall', 'Firewall'],
  ['/explorer', 'Explorer'],
  ['/ledger', 'Audit Ledger'],
] as const;

// The public issue template requests a broad subfield and count only.
export const betaRequest = repository + '/issues/new?' + new URLSearchParams({
  title: 'Closed beta access request',
  body: 'Subfield (broad area only)\n\nNumber of papers (1 draft or 2–5 papers)\n\n' +
    '<!-- Public issue. Share only your broad subfield and count. Never attach a manuscript or include links, names, email, paper identifiers or findings. -->',
}).toString();

// The public listing in Anthropic's plugin directory.
export const directoryListing = 'https://claude.ai/customize/plugins/id/2904f90b-899a-4916-ad4a-0f79e27148b5%40anthropic-plugin-directory?via=directory';

export const installCommands = [
  'claude plugin marketplace add RelyOnFire/ci4sci',
  'claude plugin install ci4sci@ci4sci',
].join('\n');

export const correctionRequest = repository + '/issues/new?' + new URLSearchParams({
  title: 'Review a CI4Sci flag or correction',
  body: 'This issue is public. Do not include names, paper identifiers, manuscripts, attachments or private findings.\n\n' +
    'Public case label, law number or page section\n\n' +
    'What should we recheck? Use a non-identifying calculation or a synthetic example.\n\n' +
    'Expected result or proposed correction\n',
}).toString();
