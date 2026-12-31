import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

const srcDir = new URL('../src/', import.meta.url);
const importPattern = /import\s*\{([^}]*)\}\s*from\s*['"](\.\/[^'"]+)['"]/g;
const exportPattern = /export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/g;
const exportListPattern = /export\s*\{([^}]*)\}/g;

function exportedNames(source) {
  const names = new Set([...source.matchAll(exportPattern)].map(match => match[1]));
  for (const [, list] of source.matchAll(exportListPattern)) {
    for (const entry of list.split(',')) {
      const name = entry.trim().split(/\s+as\s+/).pop();
      if (name) names.add(name);
    }
  }
  return names;
}

test('every relative named import in src resolves to an export of the target module', async () => {
  const files = (await readdir(srcDir)).filter(name => name.endsWith('.js'));
  const missing = [];
  for (const file of files) {
    const source = await readFile(new URL(file, srcDir), 'utf8');
    for (const [, list, specifier] of source.matchAll(importPattern)) {
      const target = await readFile(new URL(specifier.split('?')[0], new URL(file, srcDir)), 'utf8');
      const exports = exportedNames(target);
      for (const entry of list.split(',')) {
        const name = entry.trim().split(/\s+as\s+/)[0];
        if (name && !exports.has(name)) missing.push(`${file} imports '${name}' from '${specifier}'`);
      }
    }
  }
  assert.deepEqual(missing, []);
});
