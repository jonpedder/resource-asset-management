import { loadConfig } from './config.js';
import { configureGate, showSignedIn, showSignedOut } from './auth-gate.js?v=20261229-1';
import { assertHostedConfig, isHostedPage } from './teams-child.js?v=20261230-2';

async function initialize() {
  const config = await loadConfig();
  assertHostedConfig(config);
  const [identityManager, OAuthInfo] = await new Promise((resolve, reject) => {
    window.require(['esri/identity/IdentityManager', 'esri/identity/OAuthInfo'], (...modules) => resolve(modules), reject);
  });
  identityManager.registerOAuthInfos([new OAuthInfo({
    appId: config.oauthClientId,
    portalUrl: config.portalUrl,
    popup: true,
    flowType: 'implicit',
    authNamespace: isHostedPage() ? 'resource-assets-teams' : '/',
    popupCallbackUrl: `${location.origin}${location.pathname.replace(/[^/]*$/, '')}oauth-callback.html`
  })]);
  const resource = `${config.portalUrl}/sharing`;
  configureGate(async () => {
    await identityManager.getCredential(resource);
    showSignedIn();
  });
  try {
    await identityManager.checkSignInStatus(resource);
    showSignedIn();
  } catch {
    showSignedOut('Sign in to open Settings & Help.');
  }
}

initialize().catch(error => {
  showSignedOut(error.message || 'Unable to initialize ArcGIS sign-in. Reload the page or contact the app owner.');
});
