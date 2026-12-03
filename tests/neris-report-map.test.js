import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  NERIS_REPORT_ASPECT,
  NERIS_REPORT_FINAL_HEIGHT,
  NERIS_REPORT_FINAL_WIDTH,
  NERIS_REPORT_JPEG_QUALITY,
  NERIS_REPORT_LEGEND_ENTRIES,
  NERIS_REPORT_MAP_HEIGHT,
  NERIS_REPORT_MAP_WIDTH,
  calculateScaleBar,
  composeNerisReportMap,
  niceRoundedMiles
} from '../src/neris-report-map.js';
import { NERIS_STATION_ICON_URL } from '../src/neris-symbols.js';

const appSource = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
const moduleSource = await readFile(new URL('../src/neris-report-map.js', import.meta.url), 'utf8');

test('uses a lossless 2400x980 intermediate and high-quality aspect-compatible JPEG', () => {
  assert.equal(NERIS_REPORT_MAP_WIDTH, 2400);
  assert.equal(NERIS_REPORT_MAP_HEIGHT, 980);
  assert.equal(NERIS_REPORT_FINAL_WIDTH / NERIS_REPORT_FINAL_HEIGHT, NERIS_REPORT_ASPECT.width / NERIS_REPORT_ASPECT.height);
  assert.equal(NERIS_REPORT_JPEG_QUALITY, 0.98);
  assert.match(appSource, /takeScreenshot\(\{width:NERIS_REPORT_MAP_WIDTH,height:NERIS_REPORT_MAP_HEIGHT,format:'png'\}\)/);
  assert.match(moduleSource, /canvas\.toBlob\([\s\S]*'image\/jpeg',\s*NERIS_REPORT_JPEG_QUALITY/);
  assert.match(moduleSource, /requires a lossless PNG screenshot/);
});

test('builds a dynamic rounded-mile scale from the final extent center', () => {
  let measured;
  const view = { extent: { xmin: 0, xmax: 100, center: { y: 45 }, spatialReference: { wkid: 4326 } } };
  const scale = calculateScaleBar(view, { geodesicLength(line, unit) { measured = { line, unit }; return 37; } });
  assert.deepEqual(measured.line.paths, [[[0, 45], [100, 45]]]);
  assert.equal(measured.unit, 'miles');
  assert.equal(scale.miles, 5);
  assert.equal(scale.label, '5 mi');
  assert.ok(scale.pixels > 300 && scale.pixels < 400);
  assert.equal(niceRoundedMiles(0.08), 0.05);
  assert.equal(niceRoundedMiles(19), 10);
});

test('report graphics include selected geodesic rings and labels before routes and in goTo targets', () => {
  const ring = appSource.indexOf('geometryEngine.geodesicBuffer(incidentGeometry');
  const route = appSource.indexOf('for(const route of report.routes)');
  assert.ok(ring >= 0 && ring < route);
  assert.match(appSource, /report\.selectedRingsMiles/);
  assert.match(appSource, /short-dot.*short-dash/);
  assert.match(appSource, /mi search ring/);
  assert.match(appSource, /targets\.push\(polygon\)/);
  assert.match(appSource, /nerisStationSymbol\(48\)/);
  assert.match(appSource, /width:16[\s\S]*width:9/);
  assert.match(appSource, /style:'diamond',color:'#d9364f',size:30/);
});

test('canvas legend uses every required entry and the actual same-origin station icon', () => {
  assert.deepEqual(NERIS_REPORT_LEGEND_ENTRIES, ['Incident', 'NERIS fire station', 'Selected route', 'Search ring']);
  assert.match(moduleSource, /stationIconUrl = NERIS_STATION_ICON_URL/);
  assert.match(moduleSource, /ctx\.drawImage\(stationIcon/);
  assert.match(NERIS_STATION_ICON_URL, /neris-fire-station\.svg$/);
  assert.match(moduleSource, /rgba\(7, 24, 36, 0\.94\)/);
  assert.match(moduleSource, /#f2a900/);
});

test('browser-only composition fails with a targeted error outside a browser', async () => {
  await assert.rejects(composeNerisReportMap({ pngDataUrl: 'data:image/png;base64,AA==', scale: { pixels: 100, label: '5 mi' } }), /requires a browser canvas and image decoder/);
});

test('capture restores temporary layer, visibility, basemap, viewpoint, popup, and selection context in finally', () => {
  assert.match(appSource, /finally\{[\s\S]*if\(layerAdded\)map\.remove\(reportLayer\)/);
  assert.match(appSource, /entry\.layer\.visible=entry\.visible/);
  assert.match(appSource, /map\.basemap=basemap/);
  assert.match(appSource, /view\.goTo\(viewpoint,\{duration:0\}\)/);
  assert.match(appSource, /view\.openPopup\(\{features:popup\.features,location:popup\.location\}\)/);
  assert.match(appSource, /selectedFeature=popup\.selectedFeature/);
  assert.doesNotMatch(appSource, /map\.addMany\(\[reportLayer/);
});
