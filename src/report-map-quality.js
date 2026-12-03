export const REPORT_MAP_CAPTURE_WIDTH = 2400;
export const REPORT_MAP_CAPTURE_HEIGHT = 980;
export const REPORT_MAP_JPEG_QUALITY = 0.98;

export const REPORT_MAP_CAPTURE = Object.freeze({
  width: REPORT_MAP_CAPTURE_WIDTH,
  height: REPORT_MAP_CAPTURE_HEIGHT,
  jpegQuality: REPORT_MAP_JPEG_QUALITY
});

export function reportMapScreenshotOptions(format = 'jpg') {
  const normalized = String(format).toLowerCase();
  if (normalized === 'png') {
    return { width: REPORT_MAP_CAPTURE_WIDTH, height: REPORT_MAP_CAPTURE_HEIGHT, format: 'png' };
  }
  if (normalized !== 'jpg' && normalized !== 'jpeg') throw new Error(`Unsupported report map screenshot format: ${format}`);
  return { width: REPORT_MAP_CAPTURE_WIDTH, height: REPORT_MAP_CAPTURE_HEIGHT, format: 'jpg', quality: REPORT_MAP_JPEG_QUALITY };
}

export async function screenshotDataUrlToImage(screenshot, fetchImpl = fetch) {
  if (!screenshot?.dataUrl || !screenshot?.data) throw new Error('A completed ArcGIS screenshot is required.');
  if (!screenshot.dataUrl.startsWith('data:image/jpeg')) throw new Error('Generic PDF report maps require JPEG screenshot data.');
  const response = await fetchImpl(screenshot.dataUrl);
  if (!response.ok) throw new Error('The report map screenshot could not be decoded.');
  return {
    bytes: new Uint8Array(await response.arrayBuffer()),
    width: screenshot.data.width,
    height: screenshot.data.height
  };
}
