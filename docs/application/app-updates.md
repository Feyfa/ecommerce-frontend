# App Updates After a Deploy

This document explains how an open TokShop tab finds out that a new frontend
build was deployed, and how it recovers when an old page chunk no longer
exists. It was added in
[TOK-94](https://muhammadjidan-31088882.atlassian.net/browse/TOK-94).

## Why it exists

TokShop is a single-page app. A tab downloads `index.html` and the main bundle
once, then switches pages without loading a new document. After a deploy:

- the tab keeps running the old bundle until the user refreshes;
- the old page chunks (`assets/<View>-<hash>.js`) are replaced by new names, so
  opening a page that was not loaded yet fails. Production answers the missing
  chunk with 404. Without a handler, vue-router only logs the error, so the
  menu click seems to do nothing.

The nginx config in `docker/nginx/default.conf` already serves `index.html` and
other non-asset files with `no-cache, no-store`, and hashed assets with a
30-day cache. A full page load therefore always gets the newest build. The
problem is only that an open tab never makes one by itself.

## Build ID

`vite.config.js` creates one build ID per build (`new Date().toISOString()`):

- it is embedded in the bundle as `import.meta.env.APP_BUILD_ID`;
- the `tokshop-app-version` plugin writes the same ID to `dist/version.json`
  as `{"build":"<id>"}`.

A timestamp is used instead of the Git SHA because `.git` is excluded from the
Docker build context by `.dockerignore`. `version.json` is not hashed, so the
nginx `no-cache, no-store` rule applies to it.

## Version check

`src/utils/appVersion.js` polls `version.json` with `createVisibilityPoller`
(the same helper as the TOK-91 page polling):

- every 60 seconds (`APP_VERSION_CHECK_INTERVAL_MS`) while the tab is visible;
- no request while the tab is hidden, and one immediate check when it becomes
  visible again;
- no check right after the page loads, because the page was just loaded from
  the newest `index.html`;
- requests use `?t=<timestamp>` and `cache: 'no-store'`, so no browser or proxy
  cache can return an old ID;
- a network error, a non-200 response, broken JSON, or an empty `build` field
  is ignored, and the next round tries again.

When the server ID differs from the bundle ID, polling stops for that tab.

## What the user sees

`src/utils/appUpdate.js` reacts to a new version in two ways:

- A persistent notification, `Versi baru tersedia`, with a `Muat Ulang` button
  that reloads the page. It does not close on its own.
- A `beforeEach` guard: the next navigation inside the app becomes a full page
  load of the target URL (`window.location.assign`). The user lands on the page
  they clicked, already on the new build, without a separate refresh.

Typed form data is not affected until the user clicks a link or the button.

## Chunk load recovery

`router.onError` catches dynamic import failures. The messages recognized by
`isChunkLoadError` are:

| Browser | Message |
| --- | --- |
| Chrome, Edge | `Failed to fetch dynamically imported module` |
| Firefox | `error loading dynamically imported module` |
| Safari | `Importing a module script failed` |
| Vite CSS preload | `Unable to preload CSS` |

On the first failure for a target URL, the handler stores the URL in
`sessionStorage` (`tokshop.chunkReloadTarget`) and loads it with a full page
load. If the same URL fails again right after that reload, the key is removed
and an error notification asks the user to check the connection, so the tab
never reloads in a loop. A successful navigation removes the key in
`afterEach`.

Vite's `vite:preloadError` event is not used. Every dynamic import in the app
lives in `src/router/index.js`, and `router.onError` receives the same error
together with the target URL that must be reloaded.

## Where it is installed

`src/main.js` calls `installAppUpdates` before `app.use(router)`. It is enabled
only in production builds (`import.meta.env.PROD`). The Vite dev server has its
own HMR reload and does not generate `version.json`.

No service worker, new dependency, backend change, or deploy change is needed.

## Limitations

- Users who opened the site before the first deploy that contains TOK-94 run a
  bundle without this code, so they still need one manual refresh.
- A tab can show the old build for up to about 60 seconds after a deploy, or
  until it becomes visible again.
- The build ID lives in the main bundle, and page chunks import that bundle by
  its hashed name. Every build therefore renames all chunks, even unchanged
  ones, so browsers download the assets again after each deploy.
- Tabs on an old build talk to the current backend until they reload. API
  changes must stay backward compatible during a deploy, as before.
