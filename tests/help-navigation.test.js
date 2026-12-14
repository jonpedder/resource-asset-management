import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [settings, html] = await Promise.all([
  readFile(new URL('../src/settings.js', import.meta.url), 'utf8'),
  readFile(new URL('../settings.html', import.meta.url), 'utf8')
]);

test('Help topic hashes remain on the Help tab and reveal the requested section', () => {
  assert.match(settings, /hash==='#help'\|\|hash\.startsWith\('#help-'\)\?'help'/);
  assert.match(settings, /function applyHashNavigation\(\)\{const tab=tabForHash\(\);setTab\(tab\);if\(tab==='help'\)revealHelpTarget\(location\.hash\);\}/);
  assert.match(settings, /window\.addEventListener\('hashchange',applyHashNavigation\)/);
  assert.match(settings, /card\.open=true/);
  assert.match(settings, /card\.scrollIntoView\(\{behavior:'smooth',block:'start'\}\)/);
});

test('every guide link targets an existing Help details section', () => {
  const links = [...html.matchAll(/class="help-nav"[\s\S]*?<\/nav>/g)][0]?.[0].match(/href="#help-[^"]+"/g) || [];
  assert.equal(links.length, 9);
  for (const entry of links) {
    const id = entry.slice('href="#'.length, -1);
    assert.match(html, new RegExp(`<details id="${id}" class="help-card"`));
  }
});
