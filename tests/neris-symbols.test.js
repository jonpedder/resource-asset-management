import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  NERIS_DEPARTMENT_ICON_URL,
  NERIS_STATION_ICON_URL,
  nerisDepartmentRenderer,
  nerisDepartmentSymbol,
  nerisStationRenderer,
  nerisStationSymbol
} from '../src/neris-symbols.js';

const appSource = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
const sharedSource = await readFile(new URL('../src/shared-symbology.js', import.meta.url), 'utf8');

test('exports distinct same-origin SVG assets and fresh picture-marker specs', async () => {
  const department = nerisDepartmentSymbol();
  const station = nerisStationSymbol();
  assert.notEqual(NERIS_DEPARTMENT_ICON_URL, NERIS_STATION_ICON_URL);
  assert.equal(new URL(NERIS_DEPARTMENT_ICON_URL).origin, new URL(import.meta.url).origin);
  assert.equal(new URL(NERIS_STATION_ICON_URL).origin, new URL(import.meta.url).origin);
  assert.equal(department.type, 'picture-marker');
  assert.equal(station.type, 'picture-marker');
  assert.notStrictEqual(nerisDepartmentSymbol(), department);
  assert.notStrictEqual(nerisStationSymbol(), station);
  for (const url of [NERIS_DEPARTMENT_ICON_URL, NERIS_STATION_ICON_URL]) {
    const svg = await readFile(new URL(url), 'utf8');
    assert.match(svg, /^<svg[\s\S]*<title/);
    for (const color of ['#003B5C', '#071824', '#F2A900', '#D9364F', '#F4F7F9']) assert.match(svg, new RegExp(color, 'i'));
    assert.doesNotMatch(svg, /<image|(?:href|src)=["']https?:\/\//i);
  }
});

test('department renderer is scale-aware and station renderer has a clear legend label', () => {
  const renderer = nerisDepartmentRenderer();
  assert.equal(renderer.symbol.type, 'picture-marker');
  assert.equal(renderer.visualVariables[0].type, 'size');
  assert.equal(renderer.visualVariables[0].valueExpression, '$view.scale');
  assert.ok(renderer.visualVariables[0].stops.length >= 4);
  assert.ok(renderer.visualVariables[0].stops[0].size < renderer.visualVariables[0].stops.at(-1).size);
  assert.match(renderer.label, /department/i);
  assert.equal(nerisStationRenderer().symbol.type, 'picture-marker');
  assert.match(nerisStationRenderer().label, /station/i);
});

test('NERIS station icon is used for discovery, selection, and reports without replacing other symbols', () => {
  assert.match(appSource, /renderer:nerisStationRenderer\(\)/);
  assert.match(appSource, /symbol:nerisStationSymbol\(28\),attributes,popupTemplate/);
  assert.match(appSource, /symbol:nerisStationSymbol\(48\)/);
  assert.match(appSource, /text:String\(route\.mapStationNumber\)[\s\S]*yoffset:44/);
  assert.match(appSource, /style:'diamond',color:'#d9364f'/);
  assert.match(appSource, /type:'simple-line',color:'#f2a900'/);
  assert.match(sharedSource, /SHARED_RESOURCE_SYMBOLS/);
  assert.match(sharedSource, /SHARED_FACILITY_SYMBOL_URL/);
  assert.doesNotMatch(sharedSource, /neris-(?:fire-department|fire-station)/);
});
