import { nerisDepartmentRenderer, nerisDepartmentSymbol } from './neris-symbols.js?v=20261110-1';

export const NERIS_DEPARTMENT_TITLE = 'NERIS Fire Departments';
export const NERIS_DEPARTMENT_SEARCH_FIELDS = Object.freeze(['name', 'neris_id', 'city', 'state', 'zip_code']);

function topLevelLayers(map) {
  return map?.layers?.toArray ? map.layers.toArray() : Array.from(map?.layers || []);
}

export function createNerisDepartmentLayer(FeatureLayer, config) {
  return new FeatureLayer({
    portalItem: { id: config.itemId },
    layerId: Number(config.departmentLayerId),
    title: NERIS_DEPARTMENT_TITLE,
    visible: false,
    listMode: 'show',
    legendEnabled: true,
    popupEnabled: true,
    renderer: nerisDepartmentRenderer()
  });
}

export function nerisDepartmentInsertIndex(map, localOperationalTitles = ['Resources', 'Facilities']) {
  const layers = topLevelLayers(map);
  let stormIndex = layers.findIndex(layer => layer?.title === 'USA Storm Reports');
  if (stormIndex < 0) stormIndex = layers.findIndex(layer => /storm reports/i.test(layer?.title || ''));
  if (stormIndex >= 0) return stormIndex + 1;

  const localTitles = new Set(localOperationalTitles);
  const localIndexes = layers
    .map((layer, index) => localTitles.has(layer?.title) && layer?.listMode !== 'hide' ? index : -1)
    .filter(index => index >= 0);
  if (localIndexes.length) return Math.min(...localIndexes);
  const firstHiddenGraphics = layers.findIndex(layer => layer?.listMode === 'hide' && layer?.type === 'graphics');
  return firstHiddenGraphics >= 0 ? firstHiddenGraphics : layers.length;
}

export function addNerisDepartmentLayer(map, layer) {
  const index = nerisDepartmentInsertIndex(map);
  map.add(layer, index);
  return index;
}

export function createNerisDepartmentSearch(Search, view, layer) {
  return new Search({
    view,
    includeDefaultSources: false,
    locationEnabled: false,
    popupEnabled: true,
    sources: [{
      layer,
      name: NERIS_DEPARTMENT_TITLE,
      placeholder: 'Department name, NERIS ID, city, state, or ZIP',
      searchFields: [...NERIS_DEPARTMENT_SEARCH_FIELDS],
      displayField: 'name',
      outFields: ['*'],
      exactMatch: false,
      suggestionsEnabled: true,
      minSuggestCharacters: 2,
      zoomScale: 50000,
      resultSymbol: nerisDepartmentSymbol(28)
    }]
  });
}
