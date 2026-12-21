import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

// Use the same Markdown parser as the full scan. Verbose dumps include URLs
// Lychee would silently skip (for example, localhost and placeholder domains).
function destinations(cwd) {
  const dump = execFileSync('lychee', [
    '--dump', '--verbose', '--exclude-all-private', '--glob-ignore-case',
    '--exclude-path', '(^|/)node_modules/', './**/*.md',
  ], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });

  const links = new Map();
  for (const line of dump.split('\n')) {
    if (!line || line.startsWith('file:')) continue;
    const [url] = line.split(' ');
    links.set(url, line.endsWith(' [excluded]'));
  }
  return links;
}

export function newLinks(base, head) {
  const existing = destinations(base);
  const added = [];

  for (const [raw, excluded] of destinations(head)) {
    if (existing.has(raw)) continue;
    const url = new URL(raw);
    if (excluded || url.protocol !== 'https:' || url.username || url.password) {
      throw new Error(`Expected a public HTTPS link without credentials: ${url.origin}`);
    }
    for (const key of url.searchParams.keys()) {
      if (/^(utm_|gclid$|fbclid$|msclkid$)/i.test(key)) {
        throw new Error(`Remove the tracking parameter "${key}" from ${url.origin}`);
      }
    }
    added.push(raw);
  }
  return added;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.argv[2];
  if (!base) throw new Error('Expected the directory containing the PR base Markdown');
  for (const url of newLinks(base, process.cwd())) console.log(`<${url}>`);
}
