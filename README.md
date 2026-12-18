# Aethos site code

Public JavaScript, CSS, structured data and browser regression fixtures for Aethos. This directory retains the original `spurwing-main/aethos` repository, branches and history.

- `loader.js` selects the pinned bundle or an explicitly requested local build.
- `src/index.js` starts the registry in `src/modules/index.js` after the head's DOMContentLoaded signal.
- `src/modules/` contains the Tiquo controllers, site helpers and independent components. The registry owns startup order. `site-api.js` exposes methods to Webflow embeds on the existing `window.aethos` object. Only successful required startup sets `aethosScriptsLoaded`. Optional background requests run independently.
- `src/utils/` holds shared utilities without startup hooks.
- `dist/bundle.js` is generated. Commit the build with its source and lockfile.
- `css/globalstyles/`: global styles, in their existing file order.
- `tripleseat.css`, `way.css`, `weglot.css`: integration styles.
- `json-ld/`: structured-data source.
- `tests/`: browser checks and fixtures.

In the full developer workspace, sibling `../private/` holds team documentation, agent guidance, skills and tools. Sibling `../local/` holds assets, captures, audit exports, environments and generated test evidence. Neither belongs in this public repository.

## Tiquo branch

Use Node 22.13+ on the 22.x line or Node 24+. Run `npm ci`, then `npx playwright install chromium` if needed. Set `AETHOS_CHROMIUM` to use an existing executable. Run `npm run verify` for unit tests, the build and local browser fixtures. Browser tests print results to stdout. Real provider behaviour requires separate staging verification.

Run `npm run dev` for the bundle on 127.0.0.1 port 5508. The static Live Server port remains separate. On the Tiquo staging site after the switch, `?env=local` requests this development server. `?env=live` selects the loader commit. The panel stores its choice for the tab. Reset overrides before checking the default.

The synchronous head loader runs only on aethoshotels-tiquo.webflow.io and loopback. The Webflow head must give the classic `aethos` binding and `window.aethos` the same object. Keep the SDK, consent bridge, Hotelchamp configuration, existing vendors and footer helpers. Remove the old script injector and global main call together. Do not load a separate profile or listings controller.

A release requires separate approval. After the release commit is on origin/tiquo and local remote references are current, `npm run tag` prints the pinned head tag. Verify both CDN files before changing Webflow. The tag command does not push or publish.
