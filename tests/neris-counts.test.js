import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { NERIS_COUNT_UNAVAILABLE, formatNerisCount, updateNerisHeaderCounts } from '../src/neris-counts.js';

const root = new URL('../', import.meta.url);

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

test('formats NERIS counts with locale grouping and rejects misleading values', () => {
  assert.equal(formatNerisCount(1234567, 'en-US'), '1,234,567');
  assert.throws(() => formatNerisCount(-1, 'en-US'), /non-negative safe integer/);
});

test('queries both full layers concurrently and settles each display independently', async () => {
  const department = deferred();
  const station = deferred();
  const calls = [];
  const warnings = [];
  const departmentElement = { textContent:'0' };
  const stationElement = { textContent:'0' };
  const resultPromise = updateNerisHeaderCounts({
    departmentLayer:{ queryFeatureCount(){ calls.push('department'); return department.promise; } },
    stationLayer:{ queryFeatureCount(){ calls.push('station'); return station.promise; } },
    departmentElement,
    stationElement,
    locale:'en-US',
    warn:(...args) => warnings.push(args)
  });

  assert.equal(departmentElement.textContent, NERIS_COUNT_UNAVAILABLE);
  assert.equal(stationElement.textContent, NERIS_COUNT_UNAVAILABLE);
  await Promise.resolve();
  assert.deepEqual(calls, ['department','station']);

  department.resolve(12345);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(departmentElement.textContent, '12,345');
  assert.equal(stationElement.textContent, NERIS_COUNT_UNAVAILABLE);

  station.reject(new Error('station unavailable'));
  const results = await resultPromise;
  assert.deepEqual(results.map(result => result.status), ['fulfilled','rejected']);
  assert.equal(departmentElement.textContent, '12,345');
  assert.equal(stationElement.textContent, NERIS_COUNT_UNAVAILABLE);
  assert.match(warnings[0][0], /NERIS station count failed/);
});

test('wires header counts to the unscoped Department and raw Station layers', async () => {
  const [app, index, settings, guide] = await Promise.all([
    readFile(new URL('src/app.js', root), 'utf8'),
    readFile(new URL('index.html', root), 'utf8'),
    readFile(new URL('settings.html', root), 'utf8'),
    readFile(new URL('docs/operator-guide.md', root), 'utf8')
  ]);
  assert.match(index, /id="nerisDepartmentTotal">—<\/strong> NERIS departments/);
  assert.match(index, /id="nerisStationTotal">—<\/strong> NERIS stations/);
  assert.match(app, /updateNerisHeaderCounts\(\{departmentLayer:state\.nerisDepartmentLayer,stationLayer:stations,/);
  assert.doesNotMatch(app, /stationLayer:stationLayer,departmentElement:\$\('nerisDepartmentTotal'\)/);
  assert.match(app, /const countResults=updateNerisHeaderCounts[\s\S]*await countResults;/);
  assert.match(settings, /full-layer NERIS department and station totals/);
  assert.match(guide, /full-layer NERIS department and station totals/);
  assert.match(index, /styles\/app\.css\?v=20261109-3/);
  assert.match(index, /src\/app\.js\?v=20261111-1/);
});
