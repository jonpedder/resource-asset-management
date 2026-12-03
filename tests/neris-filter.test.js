import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { filterNerisApparatusTypes, reconcileNerisApparatusSelection } from '../src/neris-filter.js';

const [html,app,css]=await Promise.all([
  readFile(new URL('../index.html',import.meta.url),'utf8'),
  readFile(new URL('../src/app.js',import.meta.url),'utf8'),
  readFile(new URL('../styles/app.css',import.meta.url),'utf8')
]);

test('apparatus filtering matches type text case-insensitively',()=>{
  const types=['Aerial apparatus','Engine','Wildland Engine'];
  assert.deepEqual(filterNerisApparatusTypes(types,'ENGINE'),['Engine','Wildland Engine']);
  assert.deepEqual(filterNerisApparatusTypes(types,'  aerial '),['Aerial apparatus']);
  assert.deepEqual(filterNerisApparatusTypes(types,''),types);
});

test('selection reconciliation changes visible options and preserves hidden selections',()=>{
  const preserved=new Set(['Aerial apparatus','Engine']);
  const next=reconcileNerisApparatusSelection(preserved,['Engine','Wildland Engine'],['Wildland Engine']);
  assert.deepEqual([...next].sort(),['Aerial apparatus','Wildland Engine']);
  assert.deepEqual([...preserved].sort(),['Aerial apparatus','Engine']);
});

test('NERIS filter markup is accessible, open by default, and keeps actions outside',()=>{
  assert.match(html,/id="nerisApparatusSearch" type="search"/);
  assert.match(html,/<details class="inventory-filters neris-filters" open>/);
  assert.match(html,/id="nerisApparatusCounts" aria-live="polite"/);
  const detailsStart=html.indexOf('<details class="inventory-filters neris-filters" open>');
  const detailsEnd=html.indexOf('</details>',detailsStart);
  assert.ok(detailsStart>html.indexOf('id="nerisMyLocation"'));
  assert.ok(detailsEnd<html.indexOf('id="nerisDiscover"'));
  assert.ok(detailsEnd<html.indexOf('id="nerisStatus"'));
});

test('discovery reads the preserved full selection and filter listeners retain native select behavior',()=>{
  assert.match(app,/apparatusTypes=\[\.\.\.state\.selectedNerisApparatusTypes\]/);
  assert.match(app,/nerisApparatusSearch'\)\.addEventListener\('input',renderNerisApparatusOptions\)/);
  assert.match(app,/nerisApparatusType'\)\.addEventListener\('change',preserveNerisApparatusSelection\)/);
  assert.doesNotMatch(app,/nerisApparatusType'\)\.selectedOptions\].*apparatusTypes/);
});

test('resource and NERIS filter summaries retain plus and true-minus indicators',()=>{
  assert.match(css,/\.inventory-filters>summary:after\{content:"\+"/);
  assert.match(css,/\.inventory-filters\[open\]>summary:after\{content:"−"\}/);
  assert.match(css,/\.filter-group summary:after\{content:"\+"\}/);
  assert.match(css,/\.filter-group\[open\] summary:after\{content:"−"\}/);
});
