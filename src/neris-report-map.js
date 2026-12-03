import { NERIS_STATION_ICON_URL } from './neris-symbols.js?v=20261112-1';
import { REPORT_MAP_CAPTURE_HEIGHT, REPORT_MAP_CAPTURE_WIDTH, REPORT_MAP_JPEG_QUALITY } from './report-map-quality.js?v=20261118-1';

export const NERIS_REPORT_MAP_WIDTH = REPORT_MAP_CAPTURE_WIDTH;
export const NERIS_REPORT_MAP_HEIGHT = REPORT_MAP_CAPTURE_HEIGHT;
export const NERIS_REPORT_FINAL_WIDTH = 2430;
export const NERIS_REPORT_FINAL_HEIGHT = 990;
export const NERIS_REPORT_JPEG_QUALITY = REPORT_MAP_JPEG_QUALITY;
export const NERIS_REPORT_ASPECT = Object.freeze({ width: 540, height: 220 });
export const NERIS_REPORT_LEGEND_ENTRIES = Object.freeze([
  'Incident',
  'NERIS fire station',
  'Selected route',
  'Search ring'
]);

export function niceRoundedMiles(maxMiles) {
  const value = Number(maxMiles);
  if (!(value > 0)) return 0;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  const step = normalized >= 5 ? 5 : normalized >= 2 ? 2 : 1;
  return step * magnitude;
}

export function calculateScaleBar(view, geometryEngine, outputWidth = NERIS_REPORT_MAP_WIDTH) {
  const extent = view?.extent;
  if (!extent?.spatialReference || !extent.center || typeof geometryEngine?.geodesicLength !== 'function') {
    throw new Error('The NERIS report map scale could not be calculated from the final map extent.');
  }
  const line = {
    type: 'polyline',
    paths: [[[extent.xmin, extent.center.y], [extent.xmax, extent.center.y]]],
    spatialReference: extent.spatialReference
  };
  const spanMiles = Math.abs(Number(geometryEngine.geodesicLength(line, 'miles')));
  if (!(spanMiles > 0)) throw new Error('The NERIS report map scale could not be calculated from the final map extent.');
  const miles = niceRoundedMiles(spanMiles * 0.2);
  return { miles, spanMiles, pixels: Math.max(1, outputWidth * miles / spanMiles), label: `${miles} mi` };
}

function browserCanvas() {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new Error('NERIS report map composition requires a browser canvas and image decoder.');
  }
  const canvas = document.createElement('canvas');
  if (!canvas?.getContext || typeof canvas.toBlob !== 'function') {
    throw new Error('NERIS report map composition requires browser canvas JPEG support.');
  }
  return canvas;
}

function loadImage(url, label) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`The ${label} could not be loaded for the NERIS report map.`));
    image.src = url;
  });
}

function roundedPanel(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
  ctx.stroke();
}

function drawIncident(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#d9364f';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.fillRect(-18, -18, 36, 36);
  ctx.strokeRect(-18, -18, 36, 36);
  ctx.restore();
}

function drawLegend(ctx, stationIcon) {
  const x = 42, y = 42, width = 650, height = 430;
  ctx.fillStyle = 'rgba(7, 24, 36, 0.94)';
  ctx.strokeStyle = '#f2a900';
  ctx.lineWidth = 4;
  roundedPanel(ctx, x, y, width, height, 20);
  ctx.fillStyle = '#f2a900';
  ctx.font = '700 40px "Avenir Next", Arial, sans-serif';
  ctx.fillText('MAP LEGEND', x + 34, y + 62);
  ctx.strokeStyle = 'rgba(242, 169, 0, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + 34, y + 84); ctx.lineTo(x + width - 34, y + 84); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 38px "Avenir Next", Arial, sans-serif';
  const rows = [y + 142, y + 228, y + 314, y + 400];
  drawIncident(ctx, x + 66, rows[0] - 13);
  ctx.drawImage(stationIcon, x + 38, rows[1] - 50, 58, 58);
  ctx.strokeStyle = '#f2a900'; ctx.lineWidth = 13; ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(x + 34, rows[2] - 13); ctx.lineTo(x + 98, rows[2] - 13); ctx.stroke();
  ctx.fillStyle = 'rgba(242, 169, 0, 0.14)'; ctx.strokeStyle = '#f2a900'; ctx.lineWidth = 6; ctx.setLineDash([14, 10]);
  ctx.fillRect(x + 36, rows[3] - 47, 60, 38); ctx.strokeRect(x + 36, rows[3] - 47, 60, 38); ctx.setLineDash([]);
  ctx.fillStyle = '#ffffff';
  NERIS_REPORT_LEGEND_ENTRIES.forEach((entry, index) => ctx.fillText(entry, x + 130, rows[index]));
}

function drawScaleBar(ctx, scale, width, height, attribution) {
  const barWidth = Math.min(scale.pixels, 560);
  const panelWidth = Math.max(400, barWidth + 100);
  const x = width - panelWidth - 38, y = height - 174;
  ctx.fillStyle = 'rgba(7, 24, 36, 0.88)';
  ctx.strokeStyle = 'rgba(242, 169, 0, 0.75)';
  ctx.lineWidth = 3;
  roundedPanel(ctx, x, y, panelWidth, 130, 16);
  const left = x + 50, top = y + 60;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8; ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left + barWidth, top); ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(left, top - 16); ctx.lineTo(left, top + 16); ctx.moveTo(left + barWidth, top - 16); ctx.lineTo(left + barWidth, top + 16); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = '700 34px "Avenir Next", Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText(scale.label, left + barWidth / 2, y + 113);
  ctx.textAlign = 'right'; ctx.font = '500 21px "Avenir Next", Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillText(attribution, width - 42, height - 14);
  ctx.textAlign = 'left';
}

export async function composeNerisReportMap({ pngDataUrl, scale, stationIconUrl = NERIS_STATION_ICON_URL, attribution = 'Basemap © Esri and contributors' }) {
  if (!pngDataUrl?.startsWith('data:image/png')) throw new Error('NERIS report map composition requires a lossless PNG screenshot.');
  const canvas = browserCanvas();
  canvas.width = NERIS_REPORT_FINAL_WIDTH;
  canvas.height = NERIS_REPORT_FINAL_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('NERIS report map composition could not start a 2D canvas.');
  const [mapImage, stationIcon] = await Promise.all([
    loadImage(pngDataUrl, 'lossless map screenshot'),
    loadImage(stationIconUrl, 'NERIS station icon asset')
  ]);
  const fit = Math.min(canvas.width / mapImage.width, canvas.height / mapImage.height);
  const mapWidth = mapImage.width * fit, mapHeight = mapImage.height * fit;
  const mapX = (canvas.width - mapWidth) / 2, mapY = (canvas.height - mapHeight) / 2;
  ctx.fillStyle = '#071824'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(mapImage, mapX, mapY, mapWidth, mapHeight);
  drawLegend(ctx, stationIcon);
  drawScaleBar(ctx, { ...scale, pixels: scale.pixels * mapWidth / NERIS_REPORT_MAP_WIDTH }, canvas.width, canvas.height, attribution);
  const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('The NERIS report map could not be encoded as JPEG.')), 'image/jpeg', NERIS_REPORT_JPEG_QUALITY));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height };
}
