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
- **NERIS Apparatus Report PDF:** enabled after apparatus discovery ranks at least one result. It snapshots the current incident/search context and ranked list without rerunning discovery. The high-resolution map includes every selected geodesic search ring, readable ring/route/station labels, deduplicated gold routes, numbered NERIS station icons, the incident marker, a CA Security Ops legend, dynamic rounded-mile scale bar, and basemap attribution. The report also includes the route key, result/station counts, and full details for every ranked unit. Map layers, basemap, popup, selection, and viewpoint are restored even if export fails.
- **Audit History CSV:** spreadsheet-ready selected-request metadata and Workflow Manager audit events.
- **Audit History PDF:** selected request, movement map, workflow history, comments, personas, page numbers, and generation details.
- **Help PDF:** complete branded Help & How-to guide with current interface illustrations and report samples.

PDFs use the configured agency name, subtitle, colors, and logo, with an EOC fallback mark. They download directly without a print dialog.

## Settings and Help

Use the cog beside Sign in or Sign out.

- **Preview logo** previews the entered HTTPS URL; a selected upload is previewed automatically.
- **Use default logo** clears the custom logo choice.
- **Save & reload** validates and stores browser-local overrides, then reloads.
- **Reset to defaults** removes browser-local overrides and restores deployment values.
- **Download help PDF** creates the branded, paginated operator guide.

Workflow identifiers are deployment-controlled and read-only.

## Authority and recovery

Workflow Manager is authoritative. Never edit `RequestStatus` to simulate completing a step. If a request has no `WFMJobId`, or its `IntegrationState` is `Failed` or `ReconcileRequired`, review `IntegrationError` and reconcile from the live job rather than fabricating a link.

Persona filters are convenience views, not authorization. ArcGIS group membership and Workflow Manager roles enforce access.

## Use the NERIS Department reference layer

- Open **Layers** and turn on **NERIS Fire Departments** when department boundaries or locations are needed. It starts off to keep the operational map uncluttered.
- Open the single **Search addresses and NERIS** tool in the map's top-right tool stack. Address/place search is active by default and behaves like the standard portal locator. Use the small source dropdown in the Search control to switch to **NERIS Fire Departments** or **NERIS Fire Stations**; there is no separate NERIS search control.
- Search Departments by department name, NERIS ID, city, state, or ZIP. Search Stations by station name, NERIS ID, street address, city, state, or ZIP. Both searches work even while reference/discovery layers are off.
- Choose a result to navigate to it and open its useful department or station popup. Department results use the department shield/flame icon; station results use the station building/garage icon.
- When the layer is on, clicking a department uses the authoritative saved layer popup and does not select or open a request for a local Resource beneath it. The separate **NERIS Station Search Results** discovery layer remains dedicated to apparatus discovery.
- Every NERIS department, station, discovery-result, and selected-unit popup reads contact details live from the authoritative NERIS Department record. An **Open official department website** link appears only when NERIS publishes a valid HTTP/HTTPS URL. Phone and email links appear only when the source record publishes safely valid values; the current NERIS schema does not publish those fields. These contact details do not verify operational availability.
- The reference layer is listed immediately above **USA Storm Reports** when that group is present. Use **Legend** after turning the layer on to read its item-managed symbols.

## Discover public apparatus with NERIS

1. Open the **NERIS** inventory tab.
2. Enter an incident address/ZIP and select **Locate address**, or select **My Location** and allow location when the browser prompts. The app never bypasses browser permission. If access is blocked, allow location for this site in browser site settings and retry, or use an address/ZIP. If My Location is disabled, open the app over HTTPS in a browser that supports geolocation, or use an address/ZIP.
3. In the open **Filters** section, type in **Search apparatus types** to narrow the native multi-select without regard to capitalization. The selected/matching count updates as you type. Select one or more apparatus types with **Ctrl** (Windows/Linux) or **Cmd** (macOS) for individual values, or **Shift** for a range. Filtering or clearing the search preserves types selected earlier, including types temporarily hidden by the search. Use the search field's clear affordance to show all types again. At least one type is required.
4. In the same **Filters** section, leave the 10-mile discovery ring selected by default or select 25, 50, 100, or 200 miles when the incident requires a broader search. Collapse Filters with its summary when more room is needed; the incident address/My Location controls and **Discover apparatus** remain available outside it.
5. Select **Discover apparatus**. Discovery uses the complete preserved type selection, including selected types hidden by the current search. The app joins units matching any selected type to unique stations, limits routing to the configured candidate cap, and ranks successful routes by driving time. Each candidate and saved request keeps that unit's actual apparatus type. Discovery displays the rings and station results but does not preselect a unit.
6. After results render, **Reports > NERIS Apparatus Report** becomes available. Select **PDF** to export exactly the current ranking and incident/search context. Station routes appear once even when several apparatus units share a station; every ranked unit still appears in report detail. The map fits every selected ring, route, station, and incident; rings remain below routes and stations. Use the embedded legend and dynamic miles scale to interpret the high-resolution map.
7. Select a candidate to draw its already-solved route above the rings, zoom to only the route/station/incident, open the station-anchored apparatus popup, and open the existing ICS 213RR form. Selecting another card replaces the route and popup. Select the active card again to clear the route and endpoints, close the popup, retain the search results, and return to the exact map view from before selection. Switching inventory tabs or clearing the request also clears this selection safely.

NERIS is discovery data, not an availability system. Every candidate and saved request states: **Availability unverified — contact the owning agency.** Operators must contact the owning agency before treating apparatus as committed. NERIS requests move through the same approval workflow, but deployment/return records never change the local Resources inventory.
