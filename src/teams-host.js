import { initializeTeams, signInToTeams } from './teams-auth.js';
import { teamsOAuth } from './teams-oauth.js';
import { createHostMessageHandler } from './teams-host-bridge.js';

const gate = document.getElementById('gate');
const frame = document.getElementById('app');
const button = document.getElementById('signIn');
const error = document.getElementById('error');
const base = new URL('../', import.meta.url);
const paths = ['index.html', 'approval.html', 'settings.html'].map(name => new URL(name, base).pathname);
let identityManager;
let expiryTimer;

function signOut(reason) {
  clearTimeout(expiryTimer);
  frame.hidden = true;
  frame.removeAttribute('src');
  identityManager.destroyCredentials();
  error.textContent = reason === 'expired' ? 'Your session expired. Please sign in again.' : '';
  gate.hidden = false;
  button.disabled = false;
}

function openApp(credential) {
  const checkExpiry = () => {
    const remaining = credential.expires - Date.now() - 30000;
    if (remaining <= 0) {
      signOut('expired');
      return false;
    }
    expiryTimer = setTimeout(checkExpiry, Math.min(remaining, 2147483647));
    return true;
  };
  if (!checkExpiry()) return;
  const url = new URL('index.html', base);
  url.searchParams.set('arcgis-auth-origin', location.origin);
  url.searchParams.set('arcgis-auth-portal', `${teamsOAuth.portalUrl}/sharing/rest`);
  frame.src = url.href;
  gate.hidden = true;
  frame.hidden = false;
}

async function initialize() {
  if (!await initializeTeams()) throw new Error('Open this test app in Microsoft Teams.');
  identityManager = await new Promise((resolve, reject) => {
    window.require(['esri/identity/IdentityManager'], resolve, reject);
  });
  window.addEventListener('message', createHostMessageHandler({
    frame,
    origin: location.origin,
    allowedPaths: paths,
    getCredential: () => identityManager.findCredential(`${teamsOAuth.portalUrl}/sharing`),
    signOut
  }));
  button.disabled = false;
}

button.addEventListener('click', async () => {
  button.disabled = true;
  error.textContent = '';
  try {
    const credential = await signInToTeams(identityManager);
    openApp(credential);
  } catch {
    error.textContent = 'Sign-in failed or was cancelled. Please try again.';
  } finally {
    button.disabled = false;
  }
});

initialize().catch(() => {
  error.textContent = 'Unable to initialize the Teams application. Open it in Teams and try again.';
});
