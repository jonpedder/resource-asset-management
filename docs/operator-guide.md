# Operator guide

## Operations workspace

Sign in, then use **Resources** and **Facilities** in the inventory pane.

- **Resource Report** downloads a mapped PDF with staging-hub, resource-kind, and NIMS typing totals.
- **Request Approval** opens the workflow-authoritative workspace; its badge shows the current non-closed request count loaded by Operations and refreshes after request loads, submissions, the 30-second poll, and visibility refreshes.
- Search and filter Resources by status, NIMS category, kind, or type. **Clear filters** removes checked filters.
- Search Facilities by name, type, or location and filter by Open, Standby, Limited Operations, Full, Evacuating, Closed, Out of Service, or an additional status found in the data.
- Selecting an item highlights and zooms to it. Selecting a Resource also opens the request form.
- Home restores extent; Layers changes visibility; Basemap changes context; Bookmarks opens saved extents; Legend explains resources, facilities, and movement paths.
- The command strip shows full-layer NERIS department and station totals after NERIS initializes. These totals are independent of map extent, layer visibility, apparatus filters, and ranked discovery results. An em dash means a total is still loading or its count query was unavailable.

## Submit a resource request

Select a Resource, review the prefilled asset information, and enter the title, incident, priority, quantity, date needed, and notes.

- **Cancel** or the request-pane **X** clears the selection and form.
- **Submit Asset Request** validates the form, creates the request, creates or reuses one Workflow Manager job, verifies `resource_request.globalid`, saves `WFMJobId`, and reads the link back.
- A request is workflow-ready only when `IntegrationState=Linked` and `WFMJobId` is populated.

## Request Approval workspace

- **Refresh queue** reloads requests and live workflow state.
- Search and filter by request status, dates, equipment, next step, or authorized persona. The arrow beside Authorized Persona toggles newest-first and oldest-first sorting.
- Select a request to verify its link and load its timeline.
- **Incident information & audit history** shows fields and events. **Resource movement map** shows the resource, facilities, and curved movement paths.
- **Export CSV** downloads request metadata and audit events. **Export PDF** downloads the branded audit report and movement map.
- For movement steps, choose a facility or enter a location. **Locate address** geocodes an address or reverse-geocodes coordinates. **Use home/staging location** restores the resource's recorded home location.
- Select an action, enter the required note, then select **Complete selected action**.
- **Contact requestor** opens a prepared email with request details and the signed-in user's signature.

Workflow actions are enabled only when the linked job exists, its request GlobalID matches, and the current live step is supported.

## Workflow lifecycle

### Approved branch

1. Request Submitted — Logistics
2. Logistics Review — Logistics
3. Approve Request? — Approving Authority
4. Source / Commit Resource — Logistics
5. Notify Ready to Deploy — Logistics
6. Mobilize / Dispatch — Logistics
7. Deploy / In Use — Operations
8. Ready to Return? — Operations; Remain Deployed loops to Deploy / In Use
9. Demobilize — Operations
10. Return & Restock — Logistics
11. Notify Resource Returned — Logistics
12. Request Closed — Workflow Administrator

### Denied branch

1. Record Denial — Approving Authority
2. Notify Request Denied — Approving Authority
3. Resubmit Request? — Requestor; Resubmit returns to Logistics Review and Close proceeds to Request Closed

## Reports and exports

- **Resource Report PDF:** current map, regional staging-hub totals, resource-kind totals, and NIMS category/kind/type totals.
- **High-resolution report maps:** Resource Report, Resource Summary, Resource Summary by Location, Facility Report, Request Queue Report, and Request Approval Audit History PDF maps use an exact 2400×980 JPEG source capture. NERIS Apparatus Report uses an exact 2400×980 lossless PNG source capture, then adds its legend, scale, and attribution in the existing 2430×990 annotated final JPEG composition.
- **NERIS Apparatus Report PDF:** enabled after apparatus discovery ranks at least one result. It snapshots the current incident/search context and ranked list without rerunning discovery. The high-resolution map includes every selected geodesic search ring, readable ring/route/station labels, deduplicated gold routes, numbered NERIS station icons, the incident marker, a CA Security Ops legend, dynamic rounded-mile scale bar, and basemap attribution. The report also includes the route key, result/station counts, and full details for every ranked unit. Map layers, basemap, popup, selection, and viewpoint are restored even if export fails.
- **Audit History CSV:** spreadsheet-ready selected-request metadata and Workflow Manager audit events.
- **Audit History PDF:** selected request, movement map, workflow history, comments, personas, page numbers, and generation details.
- **Complete Help PDF:** **Download complete guide PDF** exports every Help & How-to topic, current interface illustrations, all three annotated NERIS workflow screenshots, and report samples as `resource-request-system-operator-guide.pdf`.
- **Per-section Help PDF:** open a Help & How-to topic and select its quiet **Download this section PDF** control. The export contains only that topic's title, content, illustration captions, and illustrations. The nine filenames are:
  1. `resource-request-system-help-about-resource-request-system.pdf`
  2. `resource-request-system-help-use-the-operations-workspace.pdf`
  3. `resource-request-system-help-use-neris-reference-data-and-apparatus-workflows.pdf`
  4. `resource-request-system-help-submit-an-inventory-request.pdf`
  5. `resource-request-system-help-use-the-request-approval-workspace.pdf`
  6. `resource-request-system-help-follow-the-workflow-manager-lifecycle.pdf`
  7. `resource-request-system-help-reports-exports-and-samples.pdf`
  8. `resource-request-system-help-configure-settings-and-help.pdf`
  9. `resource-request-system-help-troubleshooting.pdf`

Both Help export modes are branded and paginated. PDFs use the configured agency name, subtitle, colors, and logo, with an EOC fallback mark. They download directly without a print dialog.

## Settings and Help

Use the cog beside Sign in or Sign out.

- **Preview logo** previews the entered HTTPS URL; a selected upload is previewed automatically.
- **Use default logo** clears the custom logo choice.
- **Save & reload** validates and stores browser-local overrides, then reloads.
- **Reset to defaults** removes browser-local overrides and restores deployment values.
- **Download complete guide PDF** creates the branded, paginated all-topics operator guide as `resource-request-system-operator-guide.pdf`.
- Open any Help & How-to topic and select **Download this section PDF** to create a branded, paginated PDF containing only that topic and its illustrations. The filename follows `resource-request-system-help-<section-title>.pdf`. Each section has an independent progress message, so exporting one section does not disable another section or the complete-guide control.

Workflow identifiers are deployment-controlled and read-only.

## Authority and recovery

Workflow Manager is authoritative. Never edit `RequestStatus` to simulate completing a step. If a request has no `WFMJobId`, or its `IntegrationState` is `Failed` or `ReconcileRequired`, review `IntegrationError` and reconcile from the live job rather than fabricating a link.

Persona filters are convenience views, not authorization. ArcGIS group membership and Workflow Manager roles enforce access.

## NERIS authoritative source

NERIS reference and apparatus workflows use the authoritative [NERIS Public Fire Departments FeatureServer root](https://services5.arcgis.com/lPbcyJOcoLyZmvo6/arcgis/rest/services/NERIS%20Public%20Fire%20Departments/FeatureServer) and its [ArcGIS Online portal item](https://www.arcgis.com/home/item.html?id=0ac459746be44023a1b33ba00bb5f628).

- Sublayer **0 Departments** supplies department reference features and owning-agency contact fields.
- Sublayer **1 Stations** supplies station locations used by station search and apparatus discovery.
- **Operational caveat:** Availability is unverified — contact the owning agency. These public records and all map, route, search, contact, and other reference data support discovery and planning only; they do not verify availability, commitment, or dispatch status and must not be treated as dispatch instructions.

## Use the NERIS Department reference layer

1. Open the single **Search addresses and NERIS** control. Standard address/place search is the default source.
2. Open the Search source dropdown and choose **NERIS Fire Departments** or **NERIS Fire Stations**. Search Departments by name, NERIS ID, city, state, or ZIP; search Stations by station name, NERIS ID, street address, city, state, or ZIP.
3. Choose a result to navigate to the feature and open its popup. Department results use the shield/flame icon; station results use the building/garage icon.
4. Open **Layers** and toggle **NERIS Fire Departments** for map display. Open **Legend** to interpret the scale-aware Department / HQ and Fire Station symbology. Search works even when the reference/discovery layers are off.
5. Review the popup contact block, which is resolved live from the owning Department record. **Open official department website** appears only for a safely valid HTTP/HTTPS URL. Phone and email links appear only when safely valid values are published.

Additional reference behavior:

- Open **Layers** and turn on **NERIS Fire Departments** when department boundaries or locations are needed. It starts off to keep the operational map uncluttered.
- Open the single **Search addresses and NERIS** tool in the map's top-right tool stack. Address/place search is active by default and behaves like the standard portal locator. Use the small source dropdown in the Search control to switch to **NERIS Fire Departments** or **NERIS Fire Stations**; there is no separate NERIS search control.
- Search Departments by department name, NERIS ID, city, state, or ZIP. Search Stations by station name, NERIS ID, street address, city, state, or ZIP. Both searches work even while reference/discovery layers are off.
- Choose a result to navigate to it and open its useful department or station popup. Department results use the department shield/flame icon; station results use the station building/garage icon.
- When the layer is on, clicking a department uses the authoritative saved layer popup and does not select or open a request for a local Resource beneath it. The separate **NERIS Station Search Results** discovery layer remains dedicated to apparatus discovery.
- Every NERIS department, station, discovery-result, and selected-unit popup reads contact details live from the authoritative NERIS Department record. An **Open official department website** link appears only when NERIS publishes a valid HTTP/HTTPS URL. Phone and email links appear only when the source record publishes safely valid values; the current NERIS schema does not publish those fields. Every station popup also includes **Department equipment available**: all NERIS Unit records for the owning department, grouped by related station, with the selected station highlighted and each apparatus badge, CAD designation, type, and published dedicated staffing shown. The query retrieves object IDs first and reads units in bounded chunks so departments with more than 1,000 Unit records are not truncated. Contact and equipment records do not verify operational availability, current readiness, staffing, or dispatch authority.
- The reference layer is listed immediately above **USA Storm Reports** when that group is present. Use **Legend** after turning the layer on to read its item-managed symbols.

## Discover public apparatus with NERIS

1. Open the **NERIS** inventory tab.
2. Enter an incident address/ZIP and select **Locate address**, or select **My Location** and allow location when the browser prompts. The app never bypasses browser permission. If access is blocked, allow location for this site in browser site settings and retry, or use an address/ZIP. If My Location is disabled, open the app over HTTPS in a browser that supports geolocation, or use an address/ZIP.
3. In the open **Filters** section, type in **Search apparatus types** to narrow the native multi-select without regard to capitalization. The selected/matching count updates as you type. Select one or more apparatus types with **Ctrl** (Windows/Linux) or **Cmd** (macOS) for individual values, or **Shift** for a range. Filtering or clearing the search preserves types selected earlier, including types temporarily hidden by the search. Use the search field's clear affordance to show all types again. At least one type is required.
4. In the same **Filters** section, leave the 10-mile discovery ring selected by default or select 25, 50, 100, or 200 miles when the incident requires a broader search. Collapse Filters with its summary when more room is needed; the incident address/My Location controls and **Discover apparatus** remain available outside it.
5. Select **Discover apparatus**. Discovery uses the complete preserved type selection, including selected types hidden by the current search. The app joins units matching any selected type to unique stations, limits routing to the configured candidate cap, and ranks successful routes by driving time. Each candidate and saved request keeps that unit's actual apparatus type. All **49 authoritative NERIS Unit apparatus types** have dedicated navy/gold/red badges with family pictograms and unique type codes; each badge appears to the left of its ranked result title while the full type remains in card metadata. Discovery displays the rings and station results but does not preselect a unit.
6. After results render, **Reports > NERIS Apparatus Report** becomes available. Select **PDF** to export exactly the current ranking and incident/search context. Station routes appear once even when several apparatus units share a station; every ranked unit still appears in report detail. The map fits every selected ring, route, station, and incident; rings remain below routes and stations. Use the embedded legend and dynamic miles scale to interpret the high-resolution map.
7. Select a candidate to draw its already-solved route above the rings, zoom to only the route/station/incident, open the station-anchored apparatus popup, and open the existing ICS 213RR form. Selecting another card replaces the route and popup. Select the active card again to clear the route and endpoints, close the popup, retain the search results, and return to the exact map view from before selection. Switching inventory tabs or clearing the request also clears this selection safely.
8. In the selected-apparatus popup only, choose **Create email** to open a plain-text draft in the operating system's default mail application. The subject names the selected unit designation/type. The populated body fields are **Incident/search origin**, **Requested apparatus types**, **Discovery rings**, **Ranked result count**, **Selected rank**, **Selected unit designation**, **Unit ID**, **Apparatus type**, **Station name**, **Station address**, **Station NERIS ID**, **Owning department name**, **Owning department ID**, **Route miles**, **Route minutes**, **Discovery ring**, **Availability**, and **Search page**. Missing source values appear as `Not provided` or `Not available`. The recipient is intentionally blank; identify and verify the owning agency recipient before sending. If no default mail app is configured, the browser or operating system may prompt for an app or may do nothing; create a message manually and copy the popup details instead.

NERIS is discovery data, not an availability system. Every candidate and saved request states: **Availability unverified — contact the owning agency.** Operators must contact the owning agency before treating apparatus as committed.

## Submit and approve a NERIS ICS 213RR request

1. Select a ranked unit to display its route and station-anchored popup.
2. Open the **ICS 213RR request**, review the apparatus, station, owning department, incident, route, and warning, then complete required request and justification fields.
3. Submit and wait for the request/Workflow Manager link to verify. The request is workflow-ready only when `IntegrationState=Linked` and `WFMJobId` is populated.
4. In Request Approval, complete Logistics review and the approving-authority decision before sourcing or commitment. Continue through mobilization, deployment, demobilization, return, and closeout as applicable.
5. Contact the owning agency outside the app to verify availability. NERIS requests use the same Workflow Manager approval lifecycle, but deployment/return records never change local Resources inventory.

## Produce the NERIS Apparatus Report

1. Run discovery and retain at least one ranked result.
2. Open **Reports**, select **NERIS Apparatus Report**, choose **PDF**, and build the report. The option is disabled without current ranked results.
3. Confirm the report header captures the incident address, selected apparatus types, selected 10/25/50/100/200-mile rings, generation time, and exact current ranking without requerying.
4. Read the high-resolution map: selected geodesic rings are below deduplicated routes, numbered station icons, and the incident marker. Use the CA Security Ops legend, route key, basemap attribution, and dynamic rounded-mile scale bar.
5. Review every apparatus detail row for rank, type, station, owning department, driving time/distance, contact context, and **Availability unverified — contact the owning agency.** Several units at one station share one mapped route but remain separate detail rows.

The report generator temporarily isolates report graphics and then restores operational layers, basemap, viewpoint, selected card, and popup even when export fails. The Help PDF automatically includes the three NERIS reference-search, discovery, and report screenshots shown in Help & How-to.

## Clear and restore NERIS state

- Select the active ranked card again to clear its route, endpoints, and popup while retaining discovery results.
- Select another card to replace the selected route and popup.
- Cancel or close the request, clear the request selection, or switch inventory tabs to clear NERIS selection safely.
- Use Home to restore the configured map extent. Use Layers to restore expected visibility if it was manually changed.
- Report export restores the prior map state automatically; do not manually rebuild a report map in the operational view.

## Troubleshoot NERIS workflows

### Department or station lookup returns no result

Confirm the Search source dropdown is set to Departments or Stations, then broaden spelling, ID, city, state, or ZIP. Layer visibility does not control search. Confirm access to the FeatureServer root, sublayer 0 Departments, and sublayer 1 Stations. A missing official link, phone, or email means the source did not publish a safely usable value.

### Apparatus discovery or routing returns too few results

Confirm an incident has been located, at least one apparatus type is selected, and at least one ring is active. Broaden types or select a larger 25/50/100/200-mile ring. Only successful routes are ranked. Unique-station deduplication means route count can be lower than unit count, and the configured routing cap can limit candidates.

### Locate address or My Location fails

For Locate address, add city, state, or ZIP and select the intended suggestion. For My Location, use HTTPS, allow browser geolocation for the site, and retry. If permission remains blocked or unsupported, use an address or ZIP instead.

### Selected route or popup appears stale

Select the active card again to clear it, then reselect the desired unit. Switching inventory tabs or clearing the request also resets selection. Run Discover again after changing the incident, apparatus types, or rings.

### Create email does not open a draft

Confirm a ranked NERIS apparatus is still selected and choose **Create email** from that selected-apparatus popup. Configure a default email application or operating-system `mailto` handler, then retry. The app never invents or exposes a recipient; if the handler remains unavailable, create a message manually, add a verified recipient, and copy the selected popup details.

### NERIS Apparatus Report is disabled or fails

Run discovery first and retain a nonempty ranked list. Wait for map rendering to complete, allow browser downloads, and retry. The report uses the current snapshot and does not call discovery again. If generation fails, the app still restores operational layers, basemap, viewpoint, selection, and popup.
