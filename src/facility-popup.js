function text(value) {
  return value == null ? '' : String(value).trim();
}

function element(documentRef, tag, className, value) {
  const node = documentRef.createElement(tag);
  if (className) node.className = className;
  if (value != null) node.textContent = String(value);
  return node;
}

function statusKey(value) {
  const normalized = text(value).toLowerCase();
  if (/open|available|operational/.test(normalized)) return 'available';
  if (/standby|limited|partial/.test(normalized)) return 'limited';
  if (/full|evacuat|closed|out of service|unavailable/.test(normalized)) return 'unavailable';
  return 'neutral';
}

function safePhoneHref(value) {
  const phone = text(value);
  const normalized = phone.replace(/[^\d+]/g, '');
  return normalized.length >= 7 && /^\+?\d+$/.test(normalized) ? `tel:${normalized}` : '';
}

function detail(documentRef, label, value) {
  if (!text(value)) return null;
  const row = element(documentRef, 'div', 'facility-popup__detail');
  row.append(element(documentRef, 'span', '', label));
  row.append(element(documentRef, 'strong', '', value));
  return row;
}

export function buildFacilityPopupContent(attributes = {}, documentRef = document) {
  const root = element(documentRef, 'div', 'facility-popup');
  root.dataset.facilityPopup = 'true';

  const hero = element(documentRef, 'section', 'facility-popup__hero');
  const heading = element(documentRef, 'div', 'facility-popup__heading');
  heading.append(element(documentRef, 'p', 'facility-popup__eyebrow', 'Operational facility'));
  heading.append(element(documentRef, 'h2', '', text(attributes.SiteName) || 'Unnamed facility'));
  if (text(attributes.FacilityType)) heading.append(element(documentRef, 'p', 'facility-popup__type', text(attributes.FacilityType)));
  hero.append(heading);

  const status = text(attributes.Status) || 'Status not reported';
  hero.append(element(documentRef, 'span', `facility-popup__status facility-popup__status--${statusKey(status)}`, status));
  root.append(hero);

  const metrics = element(documentRef, 'section', 'facility-popup__metrics');
  const capacity = element(documentRef, 'div', 'facility-popup__metric');
  capacity.append(element(documentRef, 'strong', '', text(attributes.Capacity) || '—'));
  capacity.append(element(documentRef, 'span', '', 'Published capacity'));
  metrics.append(capacity);
  const jurisdiction = element(documentRef, 'div', 'facility-popup__metric facility-popup__metric--wide');
  jurisdiction.append(element(documentRef, 'strong', '', text(attributes.Jurisdiction) || 'Not reported'));
  jurisdiction.append(element(documentRef, 'span', '', 'Jurisdiction'));
  metrics.append(jurisdiction);
  root.append(metrics);

  const contactName = text(attributes.Contact);
  const contactPhone = text(attributes.ContactPhone);
  if (contactName || contactPhone) {
    const contact = element(documentRef, 'section', 'facility-popup__section');
    contact.append(element(documentRef, 'h3', '', 'Facility contact'));
    const rows = element(documentRef, 'div', 'facility-popup__details');
    const nameRow = detail(documentRef, 'Contact', contactName);
    if (nameRow) rows.append(nameRow);
    if (contactPhone) {
      const phoneRow = element(documentRef, 'div', 'facility-popup__detail');
      phoneRow.append(element(documentRef, 'span', '', 'Phone'));
      const href = safePhoneHref(contactPhone);
      if (href) {
        const link = element(documentRef, 'a', 'facility-popup__phone', contactPhone);
        link.href = href;
        phoneRow.append(link);
      } else phoneRow.append(element(documentRef, 'strong', '', contactPhone));
      rows.append(phoneRow);
    }
    contact.append(rows);
    root.append(contact);
  }

  root.append(element(documentRef, 'p', 'facility-popup__caveat', 'Confirm current operating status, capacity, and resource acceptance directly with the facility before deployment.'));
  return root;
}

export function createFacilityPopupContent({ CustomContent, documentRef = document } = {}) {
  if (!CustomContent) throw new Error('CustomContent is required.');
  return new CustomContent({
    outFields: ['*'],
    creator: event => buildFacilityPopupContent(event?.graphic?.attributes || {}, documentRef)
  });
}
