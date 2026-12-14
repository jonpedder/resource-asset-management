import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  NERIS_DEPARTMENT_SEARCH_FIELDS,
  NERIS_DEPARTMENT_TITLE,
  NERIS_STATION_SEARCH_FIELDS,
  NERIS_STATION_TITLE,
  addNerisDepartmentLayer,
  createCombinedMapSearch,
  createNerisDepartmentLayer,
  createNerisStationSearchLayer,
  nerisDepartmentInsertIndex
} from '../src/neris-reference.js';

const appSource = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
const operatorGuide = await readFile(new URL('../docs/operator-guide.md', import.meta.url), 'utf8');
const settingsHelp = await readFile(new URL('../settings.html', import.meta.url), 'utf8');

class CaptureFeatureLayer {
  constructor(options) { Object.assign(this, options); this.options = options; }
}
class CaptureSearch {
  constructor(options) {
    Object.assign(this, options);
    this.options = options;
    this.sources = options.includeDefaultSources ? [{ name:'Portal address/place locator' }] : [];
  }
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

test('builds one 4.33 Search with portal locators first and compact NERIS source switching', () => {
  const departmentLayer = createNerisDepartmentLayer(CaptureFeatureLayer, { itemId:'0ac459746be44023a1b33ba00bb5f628', departmentLayerId:0 });
  const stationLayer = createNerisStationSearchLayer(CaptureFeatureLayer, { serviceUrl:'https://example.test/FeatureServer/', stationLayerId:1 });
  const search = createCombinedMapSearch(CaptureSearch, { id:'view' }, departmentLayer, stationLayer);
  assert.equal(search.includeDefaultSources, true);
  assert.equal(search.searchAllEnabled, false);
  assert.equal(search.activeSourceIndex, 0);
  assert.equal(search.popupEnabled, true);
  assert.equal(Object.hasOwn(search.options, 'locationEnabled'), false);
  assert.equal(Object.hasOwn(search.options, 'placeholder'), false);
  assert.equal(search.sources.length, 3);
  assert.equal(search.sources[0].name, 'Portal address/place locator');
  assert.equal(Object.hasOwn(search.options, 'sources'), false);

  const [, departments, stations] = search.sources;
  assert.equal(departments.name, NERIS_DEPARTMENT_TITLE);
  assert.equal(departments.layer, departmentLayer);
  assert.deepEqual(departments.searchFields, [...NERIS_DEPARTMENT_SEARCH_FIELDS]);
  assert.equal(departments.displayField, 'name');
  assert.equal(departments.zoomScale, 50000);
  assert.equal(departments.resultSymbol.type, 'picture-marker');
  assert.match(departments.resultSymbol.url, /neris-fire-department\.svg$/);
  assert.match(departments.popupTemplate.title, /\{name\}/);

  assert.equal(stations.name, NERIS_STATION_TITLE);
  assert.equal(stations.layer, stationLayer);
  assert.deepEqual(stations.searchFields, [...NERIS_STATION_SEARCH_FIELDS]);
  assert.equal(stations.displayField, 'station_name');
  assert.equal(stations.zoomScale, 24000);
  assert.equal(stations.resultSymbol.type, 'picture-marker');
  assert.match(stations.resultSymbol.url, /neris-fire-station\.svg$/);
  assert.match(stations.popupTemplate.title, /\{station_name\}/);
  assert.equal(stationLayer.url, 'https://example.test/FeatureServer/1');
  assert.equal(Object.hasOwn(stationLayer.options, 'definitionExpression'), false);
  assert.equal(departmentLayer.visible, false);
});

test('registers one combined Search Expand, reuses the raw station layer, and protects resource click selection', () => {
  assert.match(appSource, /window\.__esriLayers\[NERIS_DEPARTMENT_TITLE\]=nerisDepartmentLayer/);
  assert.match(appSource, /const nerisStations=createNerisStationSearchLayer\(FeatureLayer,cfg\.neris,stationContactContent,stationEquipmentContent\)/);
  assert.match(appSource, /const search=createCombinedMapSearch\(Search,view,nerisDepartmentLayer,nerisStations,\{departmentSummaryContent,departmentContactContent,stationContactContent,stationEquipmentContent\}\)/);
  assert.match(appSource, /searchExpand:new Expand\([^\n]*tooltip:'Search addresses and NERIS'/);
  assert.match(appSource, /view\.ui\.add\(\[widgets\.layers,widgets\.basemap,widgets\.bookmarks,widgets\.legend,widgets\.searchExpand\],'top-right'\)/);
  assert.match(appSource, /setupNeris\(\{[^\n]*stations:nerisStations,units:nerisUnitLayer,stationContactContent,stationEquipmentContent,apparatusPopupContent\}\)/);
  assert.match(appSource, /state\.view\.map\.addMany\(\[ringGraphics,stationLayer,selectionGraphics,hoverGraphics\]\)/);
  assert.match(appSource, /window\.__esriWidgets=widgets/);
  assert.match(appSource, /if\(state\.nerisDepartmentLayer\?\.visible\)[\s\S]*referenceHit[\s\S]*return;[\s\S]*include:\[resource\]/);
  assert.match(appSource, /title:'NERIS Station Search Results'/);
  assert.doesNotMatch(appSource, /nerisDepartmentSearch(?:Expand)?/);
  assert.equal((appSource.match(/new Expand\(\{view,content:search,/g) || []).length, 1);
});

test('operator help explains the default address source and the compact NERIS source dropdown', () => {
  for (const content of [operatorGuide, settingsHelp]) {
    assert.match(content, /address\/place/i);
    assert.match(content, /small source dropdown/);
    assert.match(content, /NERIS Fire Departments/);
    assert.match(content, /NERIS Fire Stations/);
  }
});
