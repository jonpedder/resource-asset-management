import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  REPORT_MAP_CAPTURE,
  REPORT_MAP_CAPTURE_HEIGHT,
  REPORT_MAP_CAPTURE_WIDTH,
  REPORT_MAP_JPEG_QUALITY,
  reportMapScreenshotOptions,
  screenshotDataUrlToImage
} from '../src/report-map-quality.js';
import {
  NERIS_REPORT_MAP_HEIGHT,
  NERIS_REPORT_MAP_WIDTH,
  NERIS_REPORT_JPEG_QUALITY
} from '../src/neris-report-map.js';

const root = new URL('../', import.meta.url);
const [appSource, approvalSource, qualitySource, nerisSource, pdfSource, help, guide, indexHtml, approvalHtml] = await Promise.all([
  readFile(new URL('src/app.js', root), 'utf8'),
  readFile(new URL('src/approval.js', root), 'utf8'),
  readFile(new URL('src/report-map-quality.js', root), 'utf8'),
  readFile(new URL('src/neris-report-map.js', root), 'utf8'),
  readFile(new URL('src/audit-pdf.js', root), 'utf8'),
  readFile(new URL('settings.html', root), 'utf8'),
  readFile(new URL('docs/operator-guide.md', root), 'utf8'),
  readFile(new URL('index.html', root), 'utf8'),
  readFile(new URL('approval.html', root), 'utf8')
]);

test('shared report map constants are frozen and produce exact generic and NERIS options', () => {
  assert.equal(REPORT_MAP_CAPTURE_WIDTH, 2400);
  assert.equal(REPORT_MAP_CAPTURE_HEIGHT, 980);
  assert.equal(REPORT_MAP_JPEG_QUALITY, 0.98);
  assert.ok(Object.isFrozen(REPORT_MAP_CAPTURE));
  assert.deepEqual(REPORT_MAP_CAPTURE, { width: 2400, height: 980, jpegQuality: 0.98 });
  assert.deepEqual(reportMapScreenshotOptions('jpg'), { width: 2400, height: 980, format: 'jpg', quality: 0.98 });
  assert.deepEqual(reportMapScreenshotOptions('png'), { width: 2400, height: 980, format: 'png' });
});

test('NERIS compatibility aliases derive from shared source dimensions and JPEG quality', () => {
  assert.equal(NERIS_REPORT_MAP_WIDTH, REPORT_MAP_CAPTURE_WIDTH);
  assert.equal(NERIS_REPORT_MAP_HEIGHT, REPORT_MAP_CAPTURE_HEIGHT);
  assert.equal(NERIS_REPORT_JPEG_QUALITY, REPORT_MAP_JPEG_QUALITY);
  assert.match(nerisSource, /NERIS_REPORT_MAP_WIDTH = REPORT_MAP_CAPTURE_WIDTH/);
  assert.match(nerisSource, /NERIS_REPORT_MAP_HEIGHT = REPORT_MAP_CAPTURE_HEIGHT/);
  assert.match(nerisSource, /NERIS_REPORT_JPEG_QUALITY = REPORT_MAP_JPEG_QUALITY/);
});

test('generic Operations and approval audit captures share exact JPEG capture settings', () => {
  for (const source of [appSource, approvalSource]) {
    assert.match(source, /takeScreenshot\(reportMapScreenshotOptions\('jpg'\)\)/);
    assert.match(source, /screenshotDataUrlToImage\(shot\)/);
  }
  assert.doesNotMatch(appSource + approvalSource + qualitySource + nerisSource, /width\s*:\s*1200\s*,\s*height\s*:\s*490/);
  assert.doesNotMatch(appSource + approvalSource + qualitySource + nerisSource, /quality\s*:\s*\.9(?:\D|$)/);
});

test('JPEG extraction stays compatible with the PDF DCTDecode image encoder', async () => {
  const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const image = await screenshotDataUrlToImage(
    { dataUrl: 'data:image/jpeg;base64,/9j/2Q==', data: { width: 2400, height: 980 } },
    async () => ({ ok: true, arrayBuffer: async () => bytes.buffer })
  );
  assert.deepEqual(image, { bytes, width: 2400, height: 980 });
  await assert.rejects(
    screenshotDataUrlToImage(
      { dataUrl: 'data:image/png;base64,AA==', data: { width: 2400, height: 980 } },
      async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) })
    ),
    /require JPEG/
  );
  assert.match(pdfSource, /\/DCTDecode/);
});

test('every map-bearing PDF path is wired to a shared generic, approval, or NERIS capture', () => {
  assert.match(appSource, /buildResourceReportPdf[\s\S]*captureReportMap/);
  assert.match(appSource, /report:\{build:buildResourceReportPdf/);
  assert.match(appSource, /summary:\{build:buildResourceSummaryPdf/);
  assert.match(appSource, /location:\{build:buildResourceLocationSummaryPdf/);
  assert.match(appSource, /kind==='facility'[\s\S]*captureReportMap[\s\S]*buildFacilityReportPdf/);
  assert.match(appSource, /kind==='requests'[\s\S]*captureReportMap[\s\S]*buildRequestQueueReportPdf/);
  assert.match(appSource, /kind==='neris-apparatus'[\s\S]*captureNerisReportMap[\s\S]*buildNerisApparatusReportPdf/);
  assert.match(approvalSource, /branding\.mapImage=await auditMapImage\(\)[\s\S]*buildAuditPdf/);
});

test('generic sources are JPEG while NERIS retains PNG source and annotated JPEG output', () => {
  assert.match(appSource, /reportMapScreenshotOptions\('jpg'\)/);
  assert.match(approvalSource, /reportMapScreenshotOptions\('jpg'\)/);
  assert.match(appSource, /reportMapScreenshotOptions\('png'\)/);
  assert.match(nerisSource, /requires a lossless PNG screenshot/);
  assert.match(nerisSource, /canvas\.toBlob\([\s\S]*'image\/jpeg',[\s\S]*NERIS_REPORT_JPEG_QUALITY/);
  assert.match(nerisSource, /NERIS_REPORT_FINAL_WIDTH = 2430/);
  assert.match(nerisSource, /NERIS_REPORT_FINAL_HEIGHT = 990/);
});

test('Help and operator guide document high-resolution coverage and cache-busted entry points', () => {
  for (const text of [help, guide]) {
    for (const name of ['Resource Report', 'Resource Summary', 'Resource Summary by Location', 'Facility Report', 'Request Queue Report', 'Audit History', 'NERIS']) assert.ok(text.includes(name), `missing ${name}`);
    assert.match(text, /2400×980/);
    assert.match(text, /2430×990/);
  }
  assert.match(indexHtml, /src\/app\.js\?v=20261118-1/);
  assert.match(approvalHtml, /src\/approval\.js\?v=20261118-1/);
});
