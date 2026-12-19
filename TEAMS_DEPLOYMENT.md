# Resource Request System in Microsoft Teams

The production app accesses ArcGIS services and can modify request and workflow
records according to the signed-in user's permissions. Use an approved test
account and follow organizational procedures.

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

1. After approval, create a ZIP containing only `teams-app/manifest.json`,
   `teams-app/color.png`, and `teams-app/outline.png` at the archive root.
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
refresh, and session expiry without submitting production changes. Opening
Approval can update a request while verifying it, so use only a separately
approved account and data. A separate Teams tab can require its own sign-in.
Refresh or expiry can also require sign-in; persistence and private/shared
channel support are not guaranteed. Record only sanitized results.

If rollout fails, follow the approved rollback plan for the prior production
commit and Teams app package. Shared `jonpedder.github.io` paths are not a
security isolation boundary; ArcGIS service permissions remain authoritative.
