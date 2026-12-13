# TOK-94 App Update After Deploy QA

[TOK-94](https://muhammadjidan-31088882.atlassian.net/browse/TOK-94) lets an
open tab notice a new frontend build, show a `Versi baru tersedia`
notification, turn the next navigation into a full page load, and recover from
a missing page chunk. Local verification uses frontend branch
`task/jd-tok-94`, based on `34889b4`. The backend is unchanged. Behavior is
described in [App Updates After a Deploy](../application/app-updates.md).

## Automated checks

| Spec | Covers | Evidence |
| --- | --- | --- |
| `AppVersion.spec.js` | Request URL with `?t=` and `no-store`; `null` for network error, 404, broken JSON, missing or empty `build`; no notification for the same build; one notification and a stop for a new build; failures keep polling; no requests while hidden and one check when visible; `start()` after detection does nothing. | 11/11 passed with `npm run test:unit`. |
| `AppUpdate.spec.js` | Chunk error messages for Chrome, Firefox, Safari, and Vite CSS preload; the new-version guard; one reload per target, then an error notification on a repeat; key cleanup only after success; the notification button calls reload; no install in dev or without a build ID; router integration for a chunk failure and for navigation after a new version. | 17/17 passed with `npm run test:unit`. |

## Local scenarios

Checked locally on 13 December 2026 in Chrome. The production build was served
by `vite preview` on `http://127.0.0.1:4173`, then rebuilt while the tab stayed
open to simulate a deploy. Build A was `2026-12-13T04:27:22.659Z`, build B was
`2026-12-13T04:37:36.121Z`.

| ID | Action | Expected result | Local result | Evidence |
| --- | --- | --- | --- | --- |
| TOK-94-FE-01 | Open `/login` on build A and keep the tab visible. | No `version.json` request at load; later a `version.json?t=…` request with `200` and the bundle's build ID. | Passed. | Screenshots: no request at load; `version.json?t=1797136621229` returned `200`, `Cache-Control: no-cache`, body `{"build":"2026-12-13T04:27:22.659Z"}`. |
| TOK-94-FE-02 | Rebuild (build B) while the tab is open, then wait or bring the tab back. | The next check returns build B and shows `Versi baru tersedia` with a `Muat Ulang` button. | Passed. | Screenshot: `version.json?t=1797136832361` returned build B and the notification appeared with its text and button. |
| TOK-94-FE-03 | Keep the tab open after the notification. | The notification stays; no more `version.json` requests. | Passed. | Screenshots at 11:40:35 and 11:46:06: notification still shown and still only two `version.json` requests. |
| TOK-94-FE-04 | Click `Register` on the old tab. | A full document load of `/register` on build B; the notification disappears. | Passed. | Screenshot: `register` request of type `document`, then `index-CPBxYfha.js` and `RegisterView-CTGDCtOm.js` from build B; no request for the build A Register chunk. |
| TOK-94-FE-05 | Rebuild while the tab is on build B with `version.json` blocked, then click `Login`. | The missing chunk fails, the router reloads `/login` once, and the session key is removed. | Not checked in the browser. Stopped by the user to save time; covered by `AppUpdate.spec.js`. | None. |

## Local notes and limitations

- Gaps between checks were longer than 60 seconds (about 90 and 211 seconds)
  because Chrome on macOS hides a fully covered window, which pauses polling
  until the tab is visible again. The exact 60-second interval is covered by
  `AppVersion.spec.js` with fake timers.
- `vite preview` answers a missing chunk with `index.html` and `200`, while
  production nginx answers `404`. The chunk recovery path therefore needs a
  deployed check to be proven against the real response.
- The give-up path after a second chunk failure was not checked in the browser.
- The dev server (`app.ecommerce.dev`) does not run the version check by
  design.
