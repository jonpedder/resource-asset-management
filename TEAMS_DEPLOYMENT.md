# Resource Request System in Microsoft Teams

The production app accesses ArcGIS services and can modify request and workflow
records according to the signed-in user's permissions. Use an approved test
account and follow organizational procedures.

## Sign-in and session renewal

The Teams tab opens `teams-host.html`, which signs in once with the ArcGIS
authorization-code flow (PKCE) using the production OAuth client and passes the
credential in memory to Operations, Approval and Settings. Pages show
"Checking your ArcGIS session…" and the host shows "Restoring your ArcGIS
session…" while a saved session is restored; **Sign in with ArcGIS** appears
only when no session can be restored.

- ArcGIS access tokens last 30 minutes. The host asks for a refresh token
  limited to 12 hours (`refreshLifetimeMinutes = 720`, `expiration=720`), so
  users sign in about once a day.
- The host renews the access token 5 minutes before it expires. Because
  browsers can delay timers in background tabs, it also checks when the tab
  becomes visible, when Teams resumes the app and whenever a page asks for the
  credential, and renews an expired token before deciding to sign out. If
  ArcGIS cannot be reached it retries every minute.
- The SDK sign-in state and the refresh token are saved in browser storage
  (`resource-assets-teams-*` keys) so a reloaded or resumed tab restores
  without signing in. ArcGIS refusing the refresh token signs the user out
  once. Signing out removes the saved state and revokes the refresh token.
- The host registers the Teams suspend and resume handlers so Teams desktop can
  keep the app cached when switching tabs.

Storage risk: pages on `jonpedder.github.io` share one browser origin, so any
page there could read the saved refresh token. The 12-hour limit and
revocation on sign-out reduce, but do not remove, that risk.

## Before release

1. Review the code and manifest. The owner approved the production privacy and
   terms notices and developer details.
2. Verify the existing production OAuth registration and preserve its current
   redirects. The Teams handoff additionally needs the exact callback
   `https://jonpedder.github.io/resource-asset-management/teams-oauth-callback.html`.
   The standalone popup flow uses `oauth-callback.html`. The owner approved
   adding both callbacks and confirmed they are present. Obtain explicit approval
   before any further changes to a shared registration.
3. Confirm the production rollback commit and review the Pages workflow.
   Pushing `main` can automatically deploy the production site.
4. The manifest includes `supportsChannelFeatures: tier1`, approved by the owner.
   Private/shared channels and external-member access have not been tested.
   Verify tenant policies and service permissions before using those scopes.

## Install

1. After approval, create a ZIP (manifest version 1.1.0) containing only
   `teams-app/manifest.json`, `teams-app/color.png`, and `teams-app/outline.png` at the archive root.
2. In Teams, select **Apps**, **Manage your apps**, **Upload an app**, and
   **Upload a custom app**. Choose the production ZIP, review the name and
   permissions, and select **Add**. If upload is unavailable, contact the
   Teams administrator; do not bypass policy.
3. For an approved channel, select **+** at the top, choose **Resource Request**,
   and select **Save**. Every user needs their own ArcGIS access; channel
   membership does not grant service permissions.

## Validate

Test personal and standard-channel tabs in Teams desktop and browser, and test
standalone browser sign-in. Check Operations, Approval, Settings, sign-out,
refresh, tab switching, long idle (more than 30 minutes) and session renewal
without submitting production changes. Opening Approval can update a request
while verifying it, so use only a separately approved account and data. A
separate Teams tab can require its own sign-in, and Teams on the web and Teams
desktop keep separate storage. Private/shared channel support is not
guaranteed. Record only sanitized results.

If rollout fails, follow the approved rollback plan for the prior production
commit and Teams app package. Shared `jonpedder.github.io` paths are not a
security isolation boundary; ArcGIS service permissions remain authoritative.
