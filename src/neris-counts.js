export const NERIS_COUNT_UNAVAILABLE = '—';

export function formatNerisCount(count, locale) {
  if (!Number.isSafeInteger(count) || count < 0) throw new TypeError('NERIS count must be a non-negative safe integer.');
  return count.toLocaleString(locale);
}

function queryAndDisplayCount(layer, element, label, locale, warn) {
  element.textContent = NERIS_COUNT_UNAVAILABLE;
  return Promise.resolve()
    .then(() => layer.queryFeatureCount())
    .then(count => {
      element.textContent = formatNerisCount(count, locale);
      return count;
    })
    .catch(error => {
      element.textContent = NERIS_COUNT_UNAVAILABLE;
      warn(`NERIS ${label} count failed`, error);
      throw error;
    });
}

export function updateNerisHeaderCounts({ departmentLayer, stationLayer, departmentElement, stationElement, locale, warn = console.warn }) {
  const departmentCount = queryAndDisplayCount(departmentLayer, departmentElement, 'department', locale, warn);
  const stationCount = queryAndDisplayCount(stationLayer, stationElement, 'station', locale, warn);
  return Promise.allSettled([departmentCount, stationCount]);
}
