import { NERIS_AVAILABILITY, unitLabel } from './neris-discovery.js';

const value = input => input == null ? '' : String(input).trim();
const finite = input => Number.isFinite(Number(input)) ? Number(input) : null;

function stationKey(candidate = {}, index = 0) {
  return value(candidate.stationId) || `station-${index + 1}`;
}

function geometryJson(geometry) {
  return geometry?.toJSON?.() || geometry || null;
}

export function routeMidpoint(routeGeometry, fallbackGeometry = null) {
  const route = geometryJson(routeGeometry?.geometry || routeGeometry);
  const paths = route?.paths || [];
  const segments = [];
  let total = 0;
  for (const path of paths) for (let index = 1; index < path.length; index++) {
    const start = path[index - 1], end = path[index];
    const length = Math.hypot(Number(end[0]) - Number(start[0]), Number(end[1]) - Number(start[1]));
    if (!Number.isFinite(length) || length === 0) continue;
    segments.push({ start, end, length }); total += length;
  }
  let travelled = 0;
  for (const segment of segments) {
    if (travelled + segment.length >= total / 2) {
      const ratio = (total / 2 - travelled) / segment.length;
      return { type: 'point', x: Number(segment.start[0]) + (Number(segment.end[0]) - Number(segment.start[0])) * ratio, y: Number(segment.start[1]) + (Number(segment.end[1]) - Number(segment.start[1])) * ratio, spatialReference: route.spatialReference };
    }
    travelled += segment.length;
  }
  const fallback = geometryJson(fallbackGeometry);
  if (!fallback) return null;
  return { type: 'point', x: Number(fallback.longitude ?? fallback.x), y: Number(fallback.latitude ?? fallback.y), spatialReference: fallback.spatialReference };
}

export function buildNerisReportRows(candidates = []) {
  const stationNumbers = new Map();
  return candidates.map((candidate, index) => {
    const key = stationKey(candidate, index);
    if (!stationNumbers.has(key)) stationNumbers.set(key, stationNumbers.size + 1);
    const unit = candidate.unit || {};
    return {
      rank: index + 1,
      mapStationNumber: stationNumbers.get(key),
      unitDesignation: value(candidate.cadDesignation) || unitLabel(unit),
      nerisUnitId: value(candidate.unitId || unit.neris_id) || 'Not listed',
      apparatusType: value(candidate.apparatusType || unit.type) || 'Not listed',
      owningDepartment: value(candidate.departmentName || unit.department_name) || 'Owning agency not listed',
      stationName: value(candidate.stationName) || 'Unnamed station',
      stationAddress: value(candidate.stationAddress) || 'Address not listed',
      straightLineMiles: finite(candidate.distanceMiles),
      drivingMiles: finite(candidate.driveDistanceMiles),
      drivingMinutes: finite(candidate.driveTimeMinutes),
      ringMiles: finite(candidate.ringMiles),
      dedicatedStaffing: value(unit.dedicated_staffing),
      stationId: value(candidate.stationId) || 'Not listed',
      unitId: value(candidate.unitId || unit.neris_id) || 'Not listed',
      availabilityWarning: NERIS_AVAILABILITY
    };
  });
}

export function buildNerisRouteSpecs(candidates = []) {
  const specs = [];
  const seen = new Set();
  candidates.forEach((candidate, index) => {
    const key = stationKey(candidate, index);
    if (seen.has(key)) return;
    seen.add(key);
    const miles = finite(candidate.driveDistanceMiles), minutes = finite(candidate.driveTimeMinutes);
    const routeGeometry = geometryJson(candidate.routeGraphic?.geometry || candidate.routeGraphic);
    const stationGeometry = geometryJson(candidate.geometry);
    specs.push({
      stationKey: key,
      mapStationNumber: specs.length + 1,
      stationId: value(candidate.stationId) || 'Not listed',
      stationName: value(candidate.stationName) || 'Unnamed station',
      stationAddress: value(candidate.stationAddress) || 'Address not listed',
      routeGeometry,
      stationGeometry,
      labelPoint: routeMidpoint(routeGeometry, stationGeometry),
      drivingMiles: miles,
      drivingMinutes: minutes,
      distanceLabel: `${miles == null ? '—' : miles.toFixed(1)} mi / ${minutes == null ? '—' : Math.round(minutes)} min`
    });
  });
  return specs;
}

export function buildNerisApparatusReport(candidates = [], context = {}) {
  const rows = buildNerisReportRows(candidates);
  const routes = buildNerisRouteSpecs(candidates);
  return {
    title: 'NERIS Apparatus Report',
    incidentAddress: value(context.incidentAddress) || 'Incident address not recorded',
    incidentGeometry: geometryJson(context.incidentGeometry),
    selectedApparatusTypes: [...(context.selectedApparatusTypes || [])].map(value).filter(Boolean),
    selectedRingsMiles: [...(context.selectedRingsMiles || [])].map(Number).filter(Number.isFinite).sort((a, b) => a - b),
    resultCount: rows.length,
    uniqueStationCount: routes.length,
    generatedAt: context.generatedAt instanceof Date ? context.generatedAt : new Date(context.generatedAt || Date.now()),
    availabilityWarning: NERIS_AVAILABILITY,
    routes,
    rows
  };
}
