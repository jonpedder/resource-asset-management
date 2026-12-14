import { nerisApparatusSymbol } from './neris-apparatus-symbols.js?v=20261115-1';

function text(value) {
  return value == null ? '' : String(value).trim();
}

function number(value, places = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed.toFixed(places) : '—';
}

function element(documentRef, tag, className, value) {
  const node = documentRef.createElement(tag);
  if (className) node.className = className;
  if (value != null) node.textContent = String(value);
  return node;
}

function detail(documentRef, label, value) {
  if (!text(value)) return null;
  const row = element(documentRef, 'div', 'neris-apparatus-popup__detail');
  row.append(element(documentRef, 'span', '', label));
  row.append(element(documentRef, 'strong', '', value));
  return row;
}

function metric(documentRef, value, label) {
  const item = element(documentRef, 'div', 'neris-apparatus-popup__metric');
  item.append(element(documentRef, 'strong', '', value));
  item.append(element(documentRef, 'span', '', label));
  return item;
}

export function buildNerisApparatusPopupContent(attributes = {}, documentRef = document) {
  const root = element(documentRef, 'div', 'neris-apparatus-popup');
  root.dataset.nerisApparatusPopup = 'true';
  const symbol = nerisApparatusSymbol(attributes.ApparatusType);
  const typeLabel = symbol.label === 'Generic NERIS apparatus'
    ? text(attributes.ApparatusType).replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase())
    : symbol.label;

  const hero = element(documentRef, 'section', 'neris-apparatus-popup__hero');
  const icon = documentRef.createElement('img');
  icon.className = 'neris-apparatus-popup__icon';
  icon.src = symbol.url;
  icon.alt = '';
  icon.setAttribute?.('aria-hidden', 'true');
  hero.append(icon);
  const identity = element(documentRef, 'div', 'neris-apparatus-popup__identity');
  identity.append(element(documentRef, 'p', 'neris-apparatus-popup__eyebrow', 'NERIS reported apparatus'));
  identity.append(element(documentRef, 'h2', '', text(attributes.UnitDesignation) || 'Unnamed unit'));
  identity.append(element(documentRef, 'p', 'neris-apparatus-popup__type', typeLabel || 'Apparatus type not reported'));
  hero.append(identity);
  hero.append(element(documentRef, 'span', 'neris-apparatus-popup__availability', 'Unverified'));
  root.append(hero);

  const metrics = element(documentRef, 'section', 'neris-apparatus-popup__metrics');
  metrics.append(metric(documentRef, `${number(attributes.RouteMinutes)} min`, 'Drive time'));
  metrics.append(metric(documentRef, `${number(attributes.RouteMiles, 1)} mi`, 'Driving distance'));
  metrics.append(metric(documentRef, `${number(attributes.RingMiles)} mi`, 'Discovery ring'));
  root.append(metrics);

  const location = element(documentRef, 'section', 'neris-apparatus-popup__section');
  location.append(element(documentRef, 'h3', '', 'Station and ownership'));
  const rows = element(documentRef, 'div', 'neris-apparatus-popup__details');
  for (const row of [
    detail(documentRef, 'Station', attributes.StationName),
    detail(documentRef, 'Address', attributes.StationAddress),
    detail(documentRef, 'Department', attributes.DepartmentName),
    detail(documentRef, 'Published staffing', attributes.DedicatedStaffing == null ? '' : attributes.DedicatedStaffing)
  ].filter(Boolean)) rows.append(row);
  location.append(rows);
  root.append(location);

  const identifiers = element(documentRef, 'section', 'neris-apparatus-popup__identifiers');
  identifiers.append(element(documentRef, 'span', '', 'Unit ID'));
  identifiers.append(element(documentRef, 'code', '', text(attributes.UnitId) || 'Not reported'));
  if (text(attributes.StationId)) {
    identifiers.append(element(documentRef, 'span', '', 'Station ID'));
    identifiers.append(element(documentRef, 'code', '', attributes.StationId));
  }
  root.append(identifiers);

  root.append(element(documentRef, 'p', 'neris-apparatus-popup__caveat', 'Availability is unverified. Contact the owning department to confirm readiness, staffing, commitment, and dispatch authority.'));
  return root;
}

export function createNerisApparatusPopupContent({ CustomContent, documentRef = document } = {}) {
  if (!CustomContent) throw new Error('CustomContent is required.');
  return new CustomContent({
    outFields: ['*'],
    creator: event => buildNerisApparatusPopupContent(event?.graphic?.attributes || {}, documentRef)
  });
}
