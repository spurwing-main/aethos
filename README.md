# Aethos site code

Public JavaScript, CSS, structured data and browser regression fixtures for Aethos. This directory retains the original `spurwing-main/aethos` repository, branches and history.

- [Tiquo demo embeds](embeds/tiquo/README.md) contain the copyable navigation, account pages, listings and recovery templates.
- `loader.js` selects the pinned bundle or an explicitly requested local build.
- `src/index.js` starts the registry in `src/modules/index.js` after the head's DOMContentLoaded signal.
- `src/modules/` contains the Tiquo controllers, site helpers and independent components. The registry owns startup order. `site-api.js` exposes methods to Webflow embeds on the existing `window.aethos` object. Only successful required startup sets `aethosScriptsLoaded`. Optional background requests run independently.
- `src/utils/` holds shared utilities without startup hooks.
- `src/css/index.css` imports the Tiquo styles for authentication, profiles, listings, event detail and destination experiences.
- `dist/bundle.js` and `dist/styles.css` are generated. Commit the build with its source and lockfile.
- `css/globalstyles/`: global styles, in their existing file order.
- `tripleseat.css`, `way.css`, `weglot.css`: integration styles.
- `json-ld/`: structured-data source.
- `tests/`: browser checks and fixtures.

In the full developer workspace, sibling `../private/` holds team documentation, agent guidance, skills and tools. Sibling `../local/` holds assets, captures, audit exports, environments and generated test evidence. Neither belongs in this public repository.

## Tiquo branch

Use Node 22.13+ on the 22.x line or Node 24+. Run `npm ci`, then `npx playwright install chromium` if needed. Set `AETHOS_CHROMIUM` to use an existing executable. Run `npm run verify` for unit tests, the build and local browser fixtures. Browser tests print results to stdout. Real provider behaviour requires separate staging verification.

Run `npm run dev` for `/bundle.js` and `/styles.css` on 127.0.0.1 port 5508. Each request rebuilds its asset. Run `npm run build` for both release files or `npm run build:css` for just the stylesheet. The static Live Server port remains separate.

On the Tiquo clone, `?env=local` selects the development server and `?env=live` selects the pinned build. The loader remembers either choice in the current tab across page changes and login redirects. The panel's **Reset overrides** clears the choice.

The Master Booking Modal temporarily defaults on for general Book now links on the Tiquo clone where the shared markup and catalogue are valid. Use `?mbm-demo=0` for direct HotelChamp or `?mbm-demo=1` for MBM on one page. Explicit offers bypass MBM.

In the clone's existing SevenRooms consent script, use these lines in place of the two-line `optIn` check, before the consent listener. Change `true` to `false` to restore opt-in across the clone. Keep the consent checks and the rest of the script unchanged.

```js
window.aethosMbmDefault = true;
const optIn = new URLSearchParams(location.search).getAll('mbm-demo');
if (optIn.length ? optIn.length !== 1 || optIn[0] !== '1' : !window.aethosMbmDefault) return;
```

The synchronous head loader runs only on aethoshotels-tiquo.webflow.io and loopback. The Webflow head must give the classic `aethos` binding and `window.aethos` the same object. Keep the SDK, consent bridge, Hotelchamp configuration, existing vendors and footer helpers. Remove the old script injector and global main call together. Do not load a separate profile or listings controller.

A release requires separate approval. After the release commit is on origin/tiquo and local remote references are current, `npm run tag` prints the pinned head tag. Run `npm run tag:css` to print the corresponding stylesheet link. Verify the loader, bundle and CSS at that commit on the CDN before changing Webflow. Neither command pushes or publishes.

### Tiquo stylesheet

Include the stylesheet once in the test clone head so the auth visibility rules apply from the start. A local-only Code Embed can use the following link while developing.

```html
<link rel="stylesheet" data-aethos-tiquo-css href="http://127.0.0.1:5508/styles.css">
```

A local-only link requires the server to be running. Once the CDN link is available, replace the local link with the output of `npm run tag:css`. Keep the marker attribute. The local JS bundle previews the stylesheet on its own port, leaving the pin enabled if the preview fails. The CDN JS uses the pin unchanged. Remove duplicated inline Tiquo CSS once the shared CSS is available. Preserve the SDK, consent script and unrelated site styles.
