export const DEFAULT_NERIS_RINGS_MILES = Object.freeze([10, 25, 50, 100, 200]);
export const DEFAULT_SELECTED_NERIS_RINGS_MILES = Object.freeze([10]);
export const NERIS_AVAILABILITY = 'Availability unverified — contact the owning agency.';
export const NERIS_CREATE_EMAIL_ACTION_ID = 'neris-create-email';

const EMAIL_VALUE_LIMIT = 240;
const EMAIL_LIST_LIMIT = 20;
const value = input => input == null ? '' : String(input).trim();
const emailValue = (input, fallback = 'Not provided') => {
  const normalized = value(input).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!normalized) return fallback;
  return normalized.length > EMAIL_VALUE_LIMIT ? `${normalized.slice(0, EMAIL_VALUE_LIMIT - 1).trimEnd()}…` : normalized;
};
const emailNumber = (input, places = 0) => {
  const numeric = number(input);
  return Number.isFinite(numeric) ? numeric.toFixed(places) : 'Not available';
};
const emailList = (input, suffix = '') => {
  const items = [...new Set([...(input instanceof Set ? input : Array.isArray(input) ? input : input == null ? [] : [input])].map(item => emailValue(item, '')).filter(Boolean))];
  if (!items.length) return 'Not provided';
  const shown = items.slice(0, EMAIL_LIST_LIMIT).map(item => `${item}${suffix}`);
  if (items.length > EMAIL_LIST_LIMIT) shown.push(`… plus ${items.length - EMAIL_LIST_LIMIT} more`);
  return emailValue(shown.join(', '));
};
const number = input => input === '' || input == null ? NaN : Number(input);

export function normalizeRings(input = DEFAULT_NERIS_RINGS_MILES) {
  const rings = [...new Set((Array.isArray(input) ? input : []).map(Number).filter(item => Number.isFinite(item) && item > 0))].sort((a, b) => a - b);
  return rings.length ? rings : [...DEFAULT_NERIS_RINGS_MILES];
}

export function escapeSqlLiteral(input) { return value(input).replace(/'/g, "''"); }

export function sqlIn(field, values) {
  const distinct = [...new Set(values.map(value).filter(Boolean))];
  return distinct.length ? `${field} IN (${distinct.map(item => `'${escapeSqlLiteral(item)}'`).join(',')})` : '1=0';
}

export function haversineMiles(a, b) {
  const lon1 = number(a?.longitude ?? a?.x), lat1 = number(a?.latitude ?? a?.y);
  const lon2 = number(b?.longitude ?? b?.x), lat2 = number(b?.latitude ?? b?.y);
  if (![lon1, lat1, lon2, lat2].every(Number.isFinite)) return NaN;
  const radians = degrees => degrees * Math.PI / 180;
  const dLat = radians(lat2 - lat1), dLon = radians(lon2 - lon1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 3958.7613 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function discoveryRing(distanceMiles, rings = DEFAULT_NERIS_RINGS_MILES) {
  const distance = Number(distanceMiles);
  return normalizeRings(rings).find(ring => distance <= ring) ?? null;
}

export function unitLabel(attributes = {}) {
  return [attributes.cad_designation_1, attributes.cad_designation_2].map(value).filter(Boolean).join(' / ') || attributes.type || 'Apparatus';
}

export function stationAddress(attributes = {}) {
  return [attributes.address_line_1, attributes.city, attributes.state, attributes.zip_code].map(value).filter(Boolean).join(', ');
}

export function normalizeApparatusTypes(input = []) {
  const values = Array.isArray(input) ? input : [input];
  return [...new Set(values.map(value).filter(Boolean))];
}

export function buildNerisCandidates({ stations = [], units = [], origin, apparatusTypes = [], apparatusType, rings = DEFAULT_NERIS_RINGS_MILES } = {}) {
  const selectedTypes = normalizeApparatusTypes(apparatusTypes);
  const requestedTypes = new Set((selectedTypes.length ? selectedTypes : normalizeApparatusTypes(apparatusType)).map(type => type.toLowerCase()));
  const unitsByStation = new Map();
  for (const feature of units) {
    const attributes = feature.attributes || feature;
    if (requestedTypes.size && !requestedTypes.has(value(attributes.type).toLowerCase())) continue;
    const stationId = value(attributes.station_neris_id);
    if (!stationId) continue;
    const rows = unitsByStation.get(stationId) || [];
    rows.push(attributes);
    unitsByStation.set(stationId, rows);
  }
  const candidates = [];
  const seen = new Set();
  for (const feature of stations) {
    const attributes = feature.attributes || feature;
    const stationId = value(attributes.neris_id);
    if (!stationId || seen.has(stationId) || !unitsByStation.has(stationId)) continue;
    const distanceMiles = haversineMiles(origin, feature.geometry);
    const ringMiles = discoveryRing(distanceMiles, rings);
    if (!Number.isFinite(distanceMiles) || ringMiles == null) continue;
    seen.add(stationId);
    const matchingUnits = unitsByStation.get(stationId);
    const stationName = value(attributes.station_name) || value(matchingUnits[0]?.station_name) || 'Unnamed station';
    const address = stationAddress(attributes);
    for (const unit of matchingUnits) {
      candidates.push({
        stationId,
        stationName,
        stationAddress: address,
        departmentId: value(attributes.department_neris_id) || value(unit.department_neris_id),
        departmentName: value(unit.department_name) || value(attributes.department_name),
        apparatusType: value(unit.type),
        unit,
        unitId: value(unit.neris_id),
        cadDesignation: unitLabel(unit),
        geometry: feature.geometry,
        distanceMiles,
        ringMiles,
        availability: NERIS_AVAILABILITY
      });
    }
  }
  return candidates.sort((a, b) => a.distanceMiles - b.distanceMiles || a.stationName.localeCompare(b.stationName) || a.cadDesignation.localeCompare(b.cadDesignation));
}

export function uniqueNerisStations(candidates = [], limit = Infinity) {
  const stations = [];
  const seen = new Set();
  for (const candidate of candidates) {
    if (!candidate?.stationId || seen.has(candidate.stationId)) continue;
    seen.add(candidate.stationId);
    stations.push(candidate);
    if (stations.length >= limit) break;
  }
  return stations;
}

export function reuseNerisStationRoutes(candidates = [], routedStations = []) {
  const routes = new Map(routedStations.map(candidate => [candidate.stationId, candidate]));
  return candidates.filter(candidate => routes.has(candidate.stationId)).map(candidate => {
    const route = routes.get(candidate.stationId);
    return { ...candidate, driveTimeMinutes: route.driveTimeMinutes, driveDistanceMiles: route.driveDistanceMiles, routeGraphic: route.routeGraphic };
  });
}

export function rankByDrivingTime(candidates = []) {
  return [...candidates].sort((a, b) => {
    const time = (Number.isFinite(Number(a.driveTimeMinutes)) ? Number(a.driveTimeMinutes) : Infinity) - (Number.isFinite(Number(b.driveTimeMinutes)) ? Number(b.driveTimeMinutes) : Infinity);
    return time || a.distanceMiles - b.distanceMiles || a.stationName.localeCompare(b.stationName) || unitLabel(a.unit).localeCompare(unitLabel(b.unit));
  });
}

export function nerisCandidateKey(candidate = {}) {
  const unit = candidate.unit || {};
  return [value(candidate.stationId), value(candidate.unitId || unit.neris_id)].join('::');
}

export function sameNerisCandidate(left, right) {
  if (!left || !right) return false;
  const leftKey = nerisCandidateKey(left), rightKey = nerisCandidateKey(right);
  return leftKey !== '::' && leftKey === rightKey;
}

export function nerisSelectionPadding(viewHeight) {
  const numericHeight = Number(viewHeight);
  const height = Number.isFinite(numericHeight) && numericHeight > 0 ? numericHeight : 720;
  const edge = Math.max(24, Math.min(70, Math.round(height * 0.08)));
  const bottom = Math.max(edge, Math.min(470, Math.round(height * 0.58), Math.max(edge, height - 180)));
  return { top: edge, right: edge, bottom, left: edge };
}

export function buildNerisEmailSubject(candidate = {}) {
  const designation = emailValue(candidate.cadDesignation || candidate.unitDesignation || (candidate.unit && Object.keys(candidate.unit).length ? unitLabel(candidate.unit) : ''), 'Selected apparatus');
  const apparatusType = emailValue(candidate.apparatusType || candidate.unit?.type, 'Type not listed');
  const selected = designation.toLowerCase() === apparatusType.toLowerCase() ? designation : `${designation} — ${apparatusType}`;
  return emailValue(`NERIS apparatus request: ${selected}`, 'NERIS apparatus request');
}

export function buildNerisEmailBody({ candidate = {}, origin, incidentOrigin, searchOrigin, apparatusTypes = [], requestedApparatusTypes, rings = [], discoveryRings, candidateCount, rankedResultCount, rank, selectedRank, pageUrl, currentPageUrl } = {}) {
  const stationId = candidate.stationId || candidate.stationNerisId;
  const unitId = candidate.unitId || candidate.unit?.neris_id;
  const designation = candidate.cadDesignation || candidate.unitDesignation || (candidate.unit && Object.keys(candidate.unit).length ? unitLabel(candidate.unit) : '');
  const apparatusType = candidate.apparatusType || candidate.unit?.type;
  const lines = [
    'NERIS selected apparatus request',
    '',
    `Incident/search origin: ${emailValue(origin?.address || origin || incidentOrigin || searchOrigin)}`,
    `Requested apparatus types: ${emailList(requestedApparatusTypes ?? apparatusTypes)}`,
    `Discovery rings: ${emailList(discoveryRings ?? rings, ' miles')}`,
    `Ranked result count: ${emailNumber(rankedResultCount ?? candidateCount)}`,
    `Selected rank: ${emailNumber(selectedRank ?? rank)}`,
    '',
    `Selected unit designation: ${emailValue(designation)}`,
    `Unit ID: ${emailValue(unitId)}`,
    `Apparatus type: ${emailValue(apparatusType)}`,
    `Station name: ${emailValue(candidate.stationName)}`,
    `Station address: ${emailValue(candidate.stationAddress)}`,
    `Station NERIS ID: ${emailValue(stationId)}`,
    `Owning department name: ${emailValue(candidate.departmentName)}`,
    `Owning department ID: ${emailValue(candidate.departmentId)}`,
    `Route miles: ${emailNumber(candidate.driveDistanceMiles, 1)}`,
    `Route minutes: ${emailNumber(candidate.driveTimeMinutes, 0)}`,
    `Discovery ring: ${emailNumber(candidate.ringMiles, 0)}${Number.isFinite(number(candidate.ringMiles)) ? ' miles' : ''}`,
    `Availability: ${NERIS_AVAILABILITY}`,
    `Search page: ${emailValue(currentPageUrl || pageUrl)}`
  ];
  return lines.join('\r\n');
}

export function buildNerisMailtoUrl(input = {}, bodyInput) {
  const subject = typeof input === 'string' ? emailValue(input, 'NERIS apparatus request') : emailValue(input.subject || buildNerisEmailSubject(input.candidate || input), 'NERIS apparatus request');
  const body = typeof bodyInput === 'string' ? bodyInput : typeof input.body === 'string' ? input.body : buildNerisEmailBody(input);
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(String(body).replace(/\r?\n/g, '\r\n'))}`;
}

export function nerisPopupTemplateSpec(contactContent, apparatusContent, equipmentContent) {
  const popupTemplate = {
    title: apparatusContent ? 'NERIS apparatus details' : 'NERIS apparatus: {UnitDesignation}',
    outFields: ['*'],
    actions: [{ id: NERIS_CREATE_EMAIL_ACTION_ID, title: 'Create email', className: 'esri-icon-envelope' }],
    expressionInfos: [
      {
        name: 'route-summary',
        title: 'Driving route',
        expression: `var miles = Number($feature.RouteMiles);\nvar minutes = Number($feature.RouteMinutes);\nreturn Text(miles, '#,##0.0') + ' miles · ' + Text(minutes, '#,##0') + ' minutes';`
      },
      {
        name: 'station-summary',
        title: 'Station',
        expression: `var station = DefaultValue($feature.StationName, 'Unnamed station');\nvar address = DefaultValue($feature.StationAddress, 'Address not listed');\nreturn station + ' — ' + address;`
      },
      {
        name: 'availability-text',
        title: 'Availability',
        expression: `return '${NERIS_AVAILABILITY}';`
      }
    ],
    content: apparatusContent ? [apparatusContent] : [{
      type: 'fields',
      fieldInfos: [
        { fieldName: 'UnitDesignation', label: 'Unit designation' },
        { fieldName: 'UnitId', label: 'Unit ID' },
        { fieldName: 'ApparatusType', label: 'Apparatus type' },
        { fieldName: 'expression/station-summary', label: 'Station / address' },
        { fieldName: 'DepartmentName', label: 'Department' },
        { fieldName: 'expression/route-summary', label: 'Route' },
        { fieldName: 'RingMiles', label: 'Discovery ring (miles)', format: { places: 0, digitSeparator: true } },
        { fieldName: 'expression/availability-text', label: 'Availability' }
      ]
    }]
  };
  if (contactContent && typeof contactContent === 'object' && typeof contactContent.creator === 'function') popupTemplate.content.push(contactContent);
  if (equipmentContent && typeof equipmentContent === 'object' && typeof equipmentContent.creator === 'function') popupTemplate.content.push(equipmentContent);
  return popupTemplate;
}

export function isNerisRequest(requestOrAttributes) {
  const attributes = requestOrAttributes?.attributes || requestOrAttributes || {};
  return value(attributes.ResourceSource).toUpperCase() === 'NERIS';
}

export function nerisRequestAttributes(candidate, incident = {}) {
  const unit = candidate?.unit || {};
  const point = candidate?.geometry || {};
  const origin = incident.geometry || incident;
  return {
    ResourceSource: 'NERIS',
    ResourceGlobalID: '',
    NERISStationId: value(candidate?.stationId),
    NERISUnitId: value(unit.neris_id),
    NERISStationName: value(candidate?.stationName),
    NERISStationAddress: value(candidate?.stationAddress),
    NERISDepartmentName: value(candidate?.departmentName),
    NERISUnitType: value(candidate?.apparatusType),
    NERISCADDesignation: unitLabel(unit),
    NERISStationLongitude: number(point.longitude ?? point.x),
    NERISStationLatitude: number(point.latitude ?? point.y),
    IncidentAddress: value(incident.address),
    IncidentLongitude: number(origin.longitude ?? origin.x),
    IncidentLatitude: number(origin.latitude ?? origin.y),
    DiscoveryRingMiles: number(candidate?.ringMiles),
    StraightLineMiles: number(candidate?.distanceMiles),
    DriveDistanceMiles: number(candidate?.driveDistanceMiles),
    DriveTimeMinutes: number(candidate?.driveTimeMinutes),
    AvailabilityStatus: NERIS_AVAILABILITY
  };
}

export function nerisSyntheticResource(requestOrAttributes, { atIncident = false } = {}) {
  const a = requestOrAttributes?.attributes || requestOrAttributes || {};
  const x = number(atIncident ? a.IncidentLongitude : a.NERISStationLongitude);
  const y = number(atIncident ? a.IncidentLatitude : a.NERISStationLatitude);
  if (![x, y].every(Number.isFinite)) throw new Error(`The NERIS request is missing ${atIncident ? 'incident' : 'station'} coordinates.`);
  return {
    attributes: {
      GlobalID: '',
      ResourceSource: 'NERIS',
      ExternalResourceId: value(a.NERISUnitId || a.NERISStationId),
      SiteName: atIncident ? (value(a.IncidentAddress) || value(a.IncidentName) || 'Incident') : (value(a.NERISStationName) || 'NERIS station'),
      CurrentAddress: atIncident ? value(a.IncidentAddress) : value(a.NERISStationAddress),
      HomeSiteName: value(a.NERISStationName) || 'NERIS station',
      HomeAddress: value(a.NERISStationAddress),
      HomeX: number(a.NERISStationLongitude),
      HomeY: number(a.NERISStationLatitude),
      HomeWKID: 4326,
      LocationVersion: 0
    },
    geometry: { type: 'point', x, y, spatialReference: { wkid: 4326 } }
  };
}
