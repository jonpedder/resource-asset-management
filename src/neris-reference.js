import { appendNerisContactContent } from './neris-contact.js?v=20261113-2';
import { appendNerisEquipmentContent } from './neris-equipment.js?v=20261214-1';
import { nerisDepartmentRenderer, nerisDepartmentSymbol, nerisStationSymbol } from './neris-symbols.js?v=20261113-2';

export const NERIS_DEPARTMENT_TITLE = 'NERIS Fire Departments';
export const NERIS_STATION_TITLE = 'NERIS Fire Stations';
export const NERIS_DEPARTMENT_SEARCH_FIELDS = Object.freeze(['name', 'neris_id', 'city', 'state', 'zip_code']);
export const NERIS_STATION_SEARCH_FIELDS = Object.freeze(['station_name', 'neris_id', 'address_line_1', 'city', 'state', 'zip_code']);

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

function stationPopupTemplate(contactContent, equipmentContent) {
  const popupTemplate = {
    title: 'NERIS Fire Station: {station_name}',
    content: [{
      type: 'fields',
      fieldInfos: [
        { fieldName: 'neris_id', label: 'NERIS station ID' },
        { fieldName: 'address_line_1', label: 'Address' },
        { fieldName: 'city', label: 'City' },
        { fieldName: 'state', label: 'State' },
        { fieldName: 'zip_code', label: 'ZIP code' }
      ]
    }]
  };
  appendNerisContactContent(popupTemplate, contactContent);
  return appendNerisEquipmentContent(popupTemplate, equipmentContent);
}

export function createNerisStationSearchLayer(FeatureLayer, config, contactContent, equipmentContent) {
  const root = config.serviceUrl.replace(/\/$/, '');
  return new FeatureLayer({
    url: `${root}/${config.stationLayerId ?? 1}`,
    title: NERIS_STATION_TITLE,
    outFields: ['*'],
    popupEnabled: true,
    popupTemplate: stationPopupTemplate(contactContent, equipmentContent)
  });
}

export function createCombinedMapSearch(Search, view, departmentLayer, stationLayer, { departmentSummaryContent, departmentContactContent, stationContactContent, stationEquipmentContent } = {}) {
  const departmentPopup = appendNerisContactContent({
    title: 'NERIS Fire Department: {name}',
    content: departmentSummaryContent ? [departmentSummaryContent] : [{
      type: 'fields',
      fieldInfos: [
        { fieldName: 'neris_id', label: 'NERIS department ID' },
        { fieldName: 'city', label: 'City' },
        { fieldName: 'state', label: 'State' },
        { fieldName: 'zip_code', label: 'ZIP code' }
      ]
    }]
  }, departmentContactContent);
  const search = new Search({
    view,
    includeDefaultSources: true,
    searchAllEnabled: false,
    activeSourceIndex: 0,
    popupEnabled: true
  });
  search.sources.push({
      layer: departmentLayer,
      name: NERIS_DEPARTMENT_TITLE,
      placeholder: 'Department name, NERIS ID, city, state, or ZIP',
      searchFields: [...NERIS_DEPARTMENT_SEARCH_FIELDS],
      displayField: 'name',
      outFields: ['*'],
      exactMatch: false,
      suggestionsEnabled: true,
      minSuggestCharacters: 2,
      zoomScale: 50000,
      resultSymbol: nerisDepartmentSymbol(28),
      popupTemplate: departmentPopup
    }, {
      layer: stationLayer,
      name: NERIS_STATION_TITLE,
      placeholder: 'Station name, NERIS ID, address, city, state, or ZIP',
      searchFields: [...NERIS_STATION_SEARCH_FIELDS],
      displayField: 'station_name',
      outFields: ['*'],
      exactMatch: false,
      suggestionsEnabled: true,
      minSuggestCharacters: 2,
      zoomScale: 24000,
      resultSymbol: nerisStationSymbol(28),
      popupTemplate: stationPopupTemplate(stationContactContent, stationEquipmentContent)
    });
  search.activeSourceIndex = 0;
  return search;
}
