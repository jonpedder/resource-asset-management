# Resource Request video-aligned guided tour

## Source review

- **Video:** `Resource Request (Part2).mp4`
- **Authorized source:** authenticated Esri Microsoft 365 / SharePoint Stream page supplied for this work
- **Duration:** 14:59 (player duration 899.8 seconds)
- **Reviewed:** current implementation session
- **Captions/transcript:** unavailable. The SharePoint player explicitly reported that the video does not contain closed captions; no transcript was available.
- **Review method:** visual review only. The video was sampled first with a coarse 75-second contact sheet, then with focused contact sheets at roughly 20–45-second intervals around inventory selection, request preparation, map tools, approval review, workflow actions, movement maps, Workflow Manager diagrams, Settings, and Help. The temporary in-browser contact-sheet overlay was removed after review.
- **Limits:** wording below is not a quotation or transcription. It maps visible screen activity to the current production app. Small text and pointer-level details that could not be read reliably were interpreted from the visible workflow and verified against the current repository. The current app has evolved beyond some recorded screens, so the tour targets present-day controls and explains differences rather than reproducing obsolete behavior.

## Tour design

The tour contains **24 concise steps** across Operations Map, Request Approval, and Settings & Help. It can be launched from either the existing Demo Video tab or the prominent Interactive guided tour banner at the top of Help & How-to; the video remains only in its separate tab. It stores the active step index and the exact launcher id while crossing app pages. Exit and Finish return to Settings & Help, reveal the launcher's tab, restore focus to the launcher actually used, and clear the temporary state.

Spoken narration is optional and defaults to **off**. It uses only the browser Web Speech API. Mark is preferred in this order: same-language Natural/Neural/Enhanced/Premium Mark, ordinary same-language Mark, then another same-language or browser-default voice. A deliberate voice selection wins. Users can turn narration on or off, choose a voice, Preview it, and Replay the current step. Speech uses rate `0.95`, cancels on every step change, page navigation, Exit, Finish, narration-off, and unload, and degrades to complete visible text when unsupported.

## Timestamp-to-step map

| Step | Video | Current-app target | Guided intent | Automatic behavior and safety |
|---:|:---:|---|---|---|
| 1 | 00:15 | Brand | Welcome and production safety boundary | Highlights only. |
| 2 | 00:25 | Command strip | Read operational state and counts | Highlights only. |
| 3 | 00:50 | Resource inventory | Understand resource cards and map linkage | Highlights only. |
| 4 | 01:40 | Search and Filters | Find resources by operational attributes | Reveals Resources tab only; does not change filters. |
| 5 | 02:10 | Operations map | Understand map context and manual tools | Highlights only; no search, geocode, pan, route, or layer change. |
| 6 | 02:40 | First visible resource card | Select an existing resource | May select the first existing visible record; no edit or submit. |
| 7 | 02:55 | Request form | Review the prefilled ICS 213RR-style request | Reuses the safe selection from step 6. |
| 8 | 03:10 | Request fields | Explain required operational details | Does not type in fields. |
| 9 | 03:25 | Submit Asset Request | Explain linked request/job transaction | Never clicks Submit. |
| 10 | 03:40 | Map tools / map fallback | Relate recorded Layers activity to current tools | Highlights only. |
| 11 | 04:45 | Request Approval link | Explain handoff to workflow-authoritative queue | Page navigation occurs only when Next is selected. |
| 12 | 05:00 | Queue toolbar | Explain queue filters and sort | Does not refresh or change filters. |
| 13 | 05:20 | First visible queue record | Review an existing request | May select the first existing record; read-only verification requests may run. |
| 14 | 05:45 | Workflow progress | Read completed and pending stages | Highlights only. |
| 15 | 06:15 | Information pane | Review incident and audit information | Reveals Information tab only. |
| 16 | 07:00 | Workflow Actions | Explain verified action gating | Never chooses or completes an action and never enters a note. |
| 17 | 08:45 | Movement location / action fallback | Explain facility and coordinate requirements | Never selects a facility, edits location, or invokes Locate address. |
| 18 | 09:15 | Resource movement map tab | Open existing movement context | Opens a read-only tab and queries existing movement data; no routing. |
| 19 | 10:00 | Movement map | Interpret source, destination, arrows, and movement type | No edits or service analysis. |
| 20 | 11:30 | Audit export controls | Explain CSV/PDF outputs | Returns to Information; never generates or downloads. |
| 21 | 12:15 | Workflow progress | Map the recorded Workflow Manager diagram to current lifecycle | Highlights the current in-app representation. |
| 22 | 13:45 | Configuration | Review connections and protected workflow identifiers | Reveals Configuration only; never saves, resets, or reconnects. |
| 23 | 14:30 | Help & How-to | Find operating guidance and safeguards | Reveals Help only; never exports a PDF. |
| 24 | 14:55 | Demo Video, with Help launcher fallback | Finish, revisit, or open the reference video manually | External video opening remains manual; focus returns to the launcher actually used. |

## Safety contract

The tour can open app-owned pages, tabs, and panels and select an already-present resource or request for review. It intentionally contains no calls to submit, create, add/update/delete features, complete or finish Workflow Manager steps, save/reset settings, open a file picker, upload, geocode, reverse geocode, solve routes, enrich, analyze, publish, share, generate reports, download files, request device location, or invoke billable services.

Some selected-record screens naturally perform authenticated **read** operations to retrieve current request, job, audit, or movement state. Those reads are required to explain the production UI and do not mutate data.

## Interaction and accessibility

- CSS selectors, selector fallback arrays, and function-valued targets are supported.
- Target wait is bounded at 10 seconds and capped at 12 seconds.
- Missing targets show a plain-language unavailable message and do not block progress.
- Progress, chapter, step count, and video timestamp remain visible.
- Back, Next, Finish, Exit, Escape, Alt+Left, and Alt+Right are supported.
- The tour is nonmodal (`aria-modal="false"`) and restores focus when possible.
- Narrow layouts keep the card inside the viewport, including responsive Teams panes.
- Reduced-motion preferences disable smooth tour movement and transitions.
- Visible text is complete; narration is never the only instruction channel.
