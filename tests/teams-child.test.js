import test from 'node:test';
import assert from 'node:assert/strict';

const origin = 'https://example.test';
const portal = 'https://publicsafety.maps.arcgis.com/sharing/rest';
const basePath = new URL('../', new URL('../src/teams-child.js', import.meta.url)).pathname;
const messages = [];
let click;
globalThis.location = new URL(`${origin}${basePath}index.html?arcgis-auth-origin=${encodeURIComponent(origin)}&arcgis-auth-portal=${encodeURIComponent(portal)}`);
globalThis.window = { parent: { postMessage: (...args) => messages.push(args) } };
globalThis.document = { addEventListener: (type, handler) => { if (type === 'click') click = handler; } };
const { appPageUrl, assertHostedConfig, isHostedPage, notifyHostSignOut } = await import('../src/teams-child.js');

test('appPageUrl keeps host authentication parameters for scripted navigation to app pages only', () => {
  const url = new URL(appPageUrl('./settings.html?tourFocus=1#help-tour'));
  assert.equal(url.pathname, `${basePath}settings.html`);
  assert.equal(url.searchParams.get('tourFocus'), '1');
  assert.equal(url.searchParams.get('arcgis-auth-origin'), origin);
  assert.equal(url.searchParams.get('arcgis-auth-portal'), portal);
  assert.equal(url.hash, '#help-tour');
  assert.equal(appPageUrl('https://elsewhere.test/index.html'), 'https://elsewhere.test/index.html');
});

test('preserves host authentication parameters and fragments on internal navigation only', () => {
  const anchor = { href: `${origin}${basePath}settings.html?view=help#help-example` };
  click({ target: { closest: () => anchor } });
  const url = new URL(anchor.href);
  assert.equal(url.searchParams.get('view'), 'help');
  assert.equal(url.searchParams.get('arcgis-auth-origin'), origin);
  assert.equal(url.searchParams.get('arcgis-auth-portal'), portal);
  assert.equal(url.hash, '#help-example');
  const external = { href: 'https://elsewhere.test/index.html' };
  click({ target: { closest: () => external } });
  assert.equal(external.href, 'https://elsewhere.test/index.html');
});

test('notifies the host on sign-out and rejects conflicting hosted settings', () => {
  assert.equal(isHostedPage(), true);
  assert.equal(notifyHostSignOut(), true);
  assert.deepEqual(messages[0], [{ type: 'resource-assets:sign-out' }, origin]);
  assert.doesNotThrow(() => assertHostedConfig({ portalUrl: 'https://publicsafety.maps.arcgis.com/', oauthClientId: '2eURPxapfMdaZiS7' }));
  assert.throws(() => assertHostedConfig({ portalUrl: 'https://other.example.test', oauthClientId: 'wrong' }), /production portal and OAuth client/);
});
