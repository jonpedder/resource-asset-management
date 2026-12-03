# Architecture

Workflow Manager is authoritative for lifecycle state. The ResourceRequests table is a synchronized application read model.

Correlation keys:

- `ResourceRequests.WFMJobId` → Workflow Manager job ID
- `resource_request.globalid` → ResourceRequests GlobalID

Request creation and workflow transitions require read-back verification. See `REBUILD_PROMPT.md` for the complete specification.

## NERIS discovery

The NERIS tab reads public Stations (layer 1) and Units (table 3), filters Units with an escaped SQL `IN` for all operator-selected `type` values, and joins `Unit.station_neris_id` to `Station.neris_id`. Browser My Location or the portal geocoder supplies the incident origin. Stations inside the configured 10/25/50/100/200-mile rings are de-duplicated, capped by straight-line proximity, and only that cap is routed with the signed-in portal's route helper service. Results are ranked by driving time.

Discovery renders rings/results without an implicit selection. The selected unit is keyed by station and unit ID, while rings and selection graphics use separate layers so the cased route stays above the search context. The first selection snapshots the MapView viewpoint; replacement selections reuse that snapshot, and toggle-off/tab/request clearing closes the popup, clears selection graphics, and restores the snapshot. The ArcGIS Maps SDK 4.33 `PopupTemplate` is attached to the selected station graphic and uses Arcade expressionInfos for route, station, and availability summaries.

NERIS candidates are external references, not local Resources. Requests persist `ResourceSource=NERIS`, source identifiers, station and incident coordinates, ring/distance/time values, and the exact unverified-availability warning. Their movement saga writes ResourceRequests and ResourceMovements only; it never queries or edits the local Resources layer. Deploy movements run station-to-incident and return movements run incident-to-station.
