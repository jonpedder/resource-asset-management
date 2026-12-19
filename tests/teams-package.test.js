import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');

test('Teams manifest and channel configuration both open the persistent host', async () => {
  const manifest = JSON.parse(await read('teams-app/manifest.json'));
  const config = await read('teams-config.html');
  const base = 'https://jonpedder.github.io/resource-asset-management/';
  assert.equal(manifest.staticTabs[0].contentUrl, `${base}teams-host.html`);
  assert.equal(manifest.configurableTabs[0].configurationUrl, `${base}teams-config.html`);
  assert.ok(config.includes(`contentUrl: '${base}teams-host.html'`));
  assert.ok(manifest.staticTabs[0].scopes.includes('personal'));
  assert.ok(manifest.configurableTabs[0].scopes.includes('team'));
  assert.equal(manifest.supportsChannelFeatures, 'tier1');
  for (const [file, size] of [['color.png', 192], ['outline.png', 32]]) {
    const png = await readFile(new URL(`teams-app/${file}`, root));
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
});

test('each application page starts with its gate visible and content inert', async () => {
  for (const page of ['index.html', 'approval.html', 'settings.html']) {
    const html = await read(page);
    assert.match(html, /id="authGate"/);
    assert.match(html, /id="appContent"\s+inert/);
    assert.match(html, /id="authGateButton"[^>]*disabled/);
    assert.ok(html.indexOf('id="authGate"') < html.indexOf('id="appContent"'));
  }
});
