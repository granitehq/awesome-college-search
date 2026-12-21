import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { newLinks } from './new-links.mjs';

const original = '[Navigator](https://nces.ed.gov/collegenavigator/)';

function select(t, markdown) {
  const root = mkdtempSync(join(tmpdir(), 'link-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const base = join(root, 'base');
  const head = join(root, 'head');
  mkdirSync(base);
  mkdirSync(join(head, 'docs'), { recursive: true });
  writeFileSync(join(base, 'README.md'), original);
  writeFileSync(join(head, 'docs', 'guide.md'), markdown);
  return newLinks(base, head);
}

test('moved or removed links and local anchors need no network requests', t => {
  for (const content of [original + ' - New description.', '[Top](#top)']) {
    assert.deepEqual(select(t, content), []);
  }
});

test('selects changed and new URLs once, including sites excluded from maintenance', t => {
  const result = select(t, [
    original,
    '[Data][data]',
    '',
    '[data]: https://nces.ed.gov/new?year=2026',
    '',
    '<https://www.niche.com/new>',
    '[College](https://www.niche.com/new)',
  ].join('\n'));
  assert.deepEqual(result.sort(), [
    'https://nces.ed.gov/new?year=2026',
    'https://www.niche.com/new',
  ]);
});

test('fails on insecure, skipped, credentialed and tracked destinations', t => {
  for (const url of [
    'http://nces.ed.gov/',
    'https://127.0.0.1/',
    'https://broken.invalid/',
    'https://user:pass@nces.ed.gov/',
    'https://nces.ed.gov/?UTM_source=test',
  ]) {
    assert.throws(() => select(t, '[Link](' + url + ')'), /public HTTPS|tracking parameter/);
  }
});
