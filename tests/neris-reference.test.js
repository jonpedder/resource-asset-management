import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  NERIS_DEPARTMENT_SEARCH_FIELDS,
  NERIS_DEPARTMENT_TITLE,
  addNerisDepartmentLayer,
  createNerisDepartmentLayer,
  createNerisDepartmentSearch,
  nerisDepartmentInsertIndex
} from '../src/neris-reference.js';

const appSource = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');

class CaptureFeatureLayer {
  constructor(options) { Object.assign(this, options); this.options = options; }
}
class CaptureSearch {
  constructor(options) { Object.assign(this, options); this.options = options; }
}
function mapWith(layers) {
  return {
    layers: { toArray: () => layers },
    add(layer, index) { layers.splice(index, 0, layer); this.added = { layer, index }; }
  };
}

test('constructs the full Department layer from the portal item while overriding only its renderer', () => {
  const layer = createNerisDepartmentLayer(CaptureFeatureLayer, {
    itemId: '0ac459746be44023a1b33ba00bb5f628', departmentLayerId: 0
  });
  assert.deepEqual(layer.portalItem, { id: '0ac459746be44023a1b33ba00bb5f628' });
  assert.equal(layer.layerId, 0);
  assert.equal(layer.title, NERIS_DEPARTMENT_TITLE);
  assert.equal(layer.visible, false);
  assert.equal(layer.listMode, 'show');
  assert.equal(layer.legendEnabled, true);
  assert.equal(layer.popupEnabled, true);
  assert.equal(layer.renderer.type, 'simple');
  assert.equal(layer.renderer.symbol.type, 'picture-marker');
  assert.equal(layer.renderer.visualVariables[0].type, 'size');
  assert.equal(Object.hasOwn(layer.options, 'popupTemplate'), false);
  assert.equal(Object.hasOwn(layer.options, 'outFields'), false);
  assert.equal(Object.hasOwn(layer.options, 'url'), false);
});

test('inserts immediately above exact or bounded storm-report top-level layer', () => {
  const exact = mapWith([{ title:'Resources' }, { title:'USA Storm Reports' }, { title:'Other' }]);
  const layer = { title:NERIS_DEPARTMENT_TITLE };
  assert.equal(addNerisDepartmentLayer(exact, layer), 2);
  assert.deepEqual(exact.layers.toArray().map(item => item.title), ['Resources','USA Storm Reports',NERIS_DEPARTMENT_TITLE,'Other']);

  const fallback = mapWith([{ title:'Resources' }, { title:'Regional STORM REPORTS archive' }]);
  assert.equal(nerisDepartmentInsertIndex(fallback), 2);
});

test('uses deterministic fallback below local operational layers and outside hidden graphics', () => {
  const map = mapWith([
    { title:'Basemap reference' },
    { title:'Resources', listMode:'show' },
    { title:'Facilities', listMode:'show' },
    { title:'Hidden sketch', listMode:'hide', type:'graphics' }
  ]);
  assert.equal(nerisDepartmentInsertIndex(map), 1);
  assert.equal(nerisDepartmentInsertIndex(mapWith([{ title:'Hidden sketch', listMode:'hide', type:'graphics' }])), 0);
});

test('builds dedicated department Search source with the Department result symbol while layer is initially off', () => {
  const layer = createNerisDepartmentLayer(CaptureFeatureLayer, { itemId:'0ac459746be44023a1b33ba00bb5f628', departmentLayerId:0 });
  const search = createNerisDepartmentSearch(CaptureSearch, { id:'view' }, layer);
  assert.equal(search.includeDefaultSources, false);
  assert.equal(search.popupEnabled, true);
  assert.equal(search.sources[0].layer, layer);
  assert.deepEqual(search.sources[0].searchFields, [...NERIS_DEPARTMENT_SEARCH_FIELDS]);
  assert.equal(search.sources[0].displayField, 'name');
  assert.deepEqual(search.sources[0].outFields, ['*']);
  assert.equal(search.sources[0].zoomScale, 50000);
  assert.equal(search.sources[0].resultSymbol.type, 'picture-marker');
  assert.match(search.sources[0].resultSymbol.url, /neris-fire-department\.svg$/);
  assert.equal(layer.visible, false);
});

test('registers the distinct Department layer and Search widgets and protects resource click selection', () => {
  assert.match(appSource, /window\.__esriLayers\[NERIS_DEPARTMENT_TITLE\]=nerisDepartmentLayer/);
  assert.match(appSource, /nerisDepartmentSearchExpand:new Expand/);
  assert.match(appSource, /window\.__esriWidgets=widgets/);
  assert.match(appSource, /if\(state\.nerisDepartmentLayer\?\.visible\)[\s\S]*referenceHit[\s\S]*return;[\s\S]*include:\[resource\]/);
  assert.match(appSource, /title:'NERIS Station Search Results'/);
  assert.match(appSource, /createNerisDepartmentLayer\(FeatureLayer,cfg\.neris\)/);
  assert.doesNotMatch(appSource, /NERIS Fire Departments[^\n]*popupTemplate/);
});
