# Glovebox

Glovebox is a voice-first automotive prototype. The Astro app demonstrates a fuel-stop conversation, a vehicle health report, and audio playback using simulated data and prerecorded responses.

## Run locally

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Open the local URL printed by Astro. Select **Experience Glovebox**, then **Add fuel stop** to check that the sample route updates.

## JavaScript entry points

| File | Purpose |
| --- | --- |
| [`src/main.js`](src/main.js) | Demo state, controls, and screen updates |
| [`src/scenarios.js`](src/scenarios.js) | Simulated vehicle readings and conversation states |
| [`src/playback.js`](src/playback.js) | Prerecorded audio and waveform levels |
| [`src/route-map.js`](src/route-map.js) | WebGL route and fuel-stop rendering |

Run `npm test` and `npm run build` before opening a pull request. `make verify` runs both.
