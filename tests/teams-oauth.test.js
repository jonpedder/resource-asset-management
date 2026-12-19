import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { authenticateTeamsOAuth, consumeTeamsOAuthResult, getTeamsAuthorizeUrl, prepareTeamsOAuthPopup, teamsOAuth } from '../src/teams-oauth.js';

function storage() {
  const entries = new Map();
  return {
    entries,
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: key => entries.delete(key)
  };
}

test('completes the handoff using separate parent and popup storage, without persisting secrets', async () => {
  const parent = storage();
  const popup = storage();
  const teams = { authentication: { async authenticate({ url }) {
    const state = prepareTeamsOAuthPopup(popup, new URL(url).hash);
    const authorization = new URL(getTeamsAuthorizeUrl(popup, state));
    assert.equal(authorization.searchParams.get('code_challenge_method'), 'S256');
    assert.equal(authorization.searchParams.get('redirect_uri'), teamsOAuth.redirectUri);
    assert.equal([...parent.entries.values()].some(value => value.includes('test-code')), false);
    return consumeTeamsOAuthResult(popup, `?state=${state}&code=test-code`);
  } } };
  const result = await authenticateTeamsOAuth({
    teams, storage: parent, crypto: webcrypto, origin: new URL(teamsOAuth.redirectUri).origin,
    fetcher: async (url, options) => {
      assert.equal(options.body.get('code'), 'test-code');
      assert.ok(options.body.get('code_verifier'));
      return { ok: true, json: async () => ({ access_token: 'test-token', expires_in: 3600 }) };
    }
  });
  assert.equal(result.accessToken, 'test-token');
  assert.equal(parent.entries.size, 0);
  assert.equal(popup.entries.size, 0);
});

test('rejects mismatched or replayed authorization responses and cleans up attempts', async () => {
  const parent = storage();
  let exchanged = false;
  await assert.rejects(authenticateTeamsOAuth({
    teams: { authentication: { async authenticate() {
      return JSON.stringify({ type: 'ARCGIS_OAUTH_CODE', version: 1, state: 'wrong', code: 'test-code' });
    } } },
    storage: parent, crypto: webcrypto, origin: new URL(teamsOAuth.redirectUri).origin,
    fetcher: async () => { exchanged = true; }
  }), /Unexpected Teams OAuth response/);
  assert.equal(exchanged, false);
  assert.equal(parent.entries.size, 0);
  const popup = storage();
  const state = 'A'.repeat(43);
  prepareTeamsOAuthPopup(popup, `#${state}.${'B'.repeat(43)}.${Date.now()}`);
  consumeTeamsOAuthResult(popup, `?state=${state}&code=test-code`);
  assert.throws(() => consumeTeamsOAuthResult(popup, `?state=${state}&code=test-code`), /missing or expired/);
});
