# Glovebox

Drive is a voice cockpit for a CarPlay-equipped car, demonstrated in a laptop or phone browser. Pedro’s ElevenLabs race engineer speaks live Google driving directions and shows requested songs in the local demo player. An authorized Spotify session can play tracks on the presenter’s device. **Classic** introduces a retrofit concept for older cars. **Rally Sport** introduces a carbon-fiber co-driver module and the Cinder Ridge race replay.

## Run Ian’s local demo

Use Node.js 22.12 or later. From the directory where you keep projects, run:

```sh
git clone --branch feature/race-cockpit https://github.com/Ian-mccallum/glovebox.git
cd glovebox
npm ci
```

For an existing checkout, use `git fetch origin`, then `git switch feature/race-cockpit` and `npm ci`.

On Windows, the setup helper opens the provider dashboards and saves the values for your Windows account. Press Enter at either prompt to skip that provider. Run these in the same PowerShell window:

```powershell
.\scripts\setup-providers.ps1 -Open
npm run dev
```

On macOS or Linux, copy `.env.example` to `.env.local`, enter the provider values you have, then run `npm run dev`. Restart the server after changing credentials. Open [Glovebox on the presenter laptop](http://127.0.0.1:4321/). Allow microphone access when you select **Talk to Glovebox**.

### Google Maps

1. A personal Google account can request a free Maps Demo Key for this prototype. It supports the Compute Routes endpoint. An existing Routes API key from a billing-enabled project also works. [Get a Maps Demo Key](https://console.cloud.google.com/google/maps-hosted/tos) · [Supported APIs and eligibility](https://developers.google.com/maps/demo-key)
2. Set **GOOGLE_ROUTES_API_KEY** on the local server. For a standard Cloud key, enable the Routes API and restrict the key to that API. [Google Routes setup](https://developers.google.com/maps/documentation/routes/get-api-key)
3. Say **“Take me to Memorial Stadium.”** Allow location access to route from your device, or select **Use my location** before the rehearsal. If the device cannot provide a position in time, Drive uses the presenter’s stated starting point, **Siebel Center for Design (SCD), 1208 S 4th St, Champaign**. The cockpit identifies the origin and keeps Google’s returned steps for follow-up questions. [SCD visitor address](https://designcenter.illinois.edu/aboutscd/GettingHere)

### Music for the recording

Select **Talk to Glovebox** and say **“Play Love Story by Taylor Swift.”** Drive lights the music panel and displays the title, artist, and **Demo playback**. ElevenLabs speaks the confirmation. The local simulation works without Spotify credentials and produces voice audio only. Asking for a Taylor Swift song without naming one selects *Love Story*.

### Optional live Spotify playback

1. Sign in to the developer dashboard with a Premium account. Open an existing app or create **Glovebox** and select **Web API**. For a different presenter account, add that Premium account under the app’s **Users Management**. [Spotify developer dashboard](https://developer.spotify.com/dashboard)
2. Register the redirect URI **`http://127.0.0.1:4321/callback`** exactly, including the port. Copy the public **Client ID** into **PUBLIC_SPOTIFY_CLIENT_ID**. Glovebox uses Authorization Code with PKCE. [Spotify redirect URI requirements](https://developer.spotify.com/documentation/web-api/concepts/redirect_uri)
3. Start any song in the presenter’s Spotify desktop or phone app to activate its playback device. A custom interface can use the local `/api/spotify/connect` endpoint below to authorize that browser. Drive uses the authorized device for requests from the same browser. [Spotify playback requirements](https://developer.spotify.com/documentation/web-api/reference/start-a-users-playback)

Drive searches by title and artist, requests the matching track, then checks which track Spotify reports as playing. The local server holds the OAuth tokens in memory. Reconnect after restarting Glovebox.

## 30-second rehearsal

| Time | Say or do | Listen and look for |
| --- | --- | --- |
| 0–5 s | Open Drive, click **Talk to Glovebox**, and allow the microphone. | The cockpit shows **Listening** or **Speaking**. |
| 5–15 s | Say **“Take me to Memorial Stadium.”** Allow location access if prompted. | The engineer speaks Google’s first maneuver. Drive shows the stadium in Champaign, the origin, and the current step. |
| 15–20 s | Ask **“What’s next?”** | The engineer speaks the following maneuver and the step counter advances. |
| 20–30 s | Say **“Play Love Story by Taylor Swift.”** | The cockpit shows **Love Story** and **Taylor Swift** and the engineer confirms demo playback. |

Select **End conversation** when finished. Each provider can be rehearsed independently.

## Voice and race replay

The browser uses the official `@elevenlabs/client` SDK with public agent `agent_5501m8qn2kjyff5vxec7kbk6yxk2`. Its Drive tools are `navigate_to({ destination })`, `next_direction()`, and `play_track({ title, artist })`. Each returns a provider result to the agent before it speaks the outcome. The existing `cockpit_action` handles the simulated race. A public agent connection uses the presenter’s microphone and streams its audio to ElevenLabs.

The original Chicago drive is available at `/practice#experience`. It uses bundled audio, simulated readings, and the existing WebGL route. The three product photographs are original generated concept images.

## Connecting a different cockpit interface

The client entry point is `src/drive/app.js`. The voice SDK passes structured tool arguments to the same provider controllers that update the cockpit.

| Local endpoint | Contract |
| --- | --- |
| `POST /api/drive/routes` | Send `{destination, origin}`. A granted device position is `{latitude, longitude}`. With a null origin the server uses the labeled SCD start. Returns the ordered Google maneuvers, origin label, destination and Google Maps link. |
| `GET /api/drive/routes/status` | Returns whether a server key is configured. |
| `POST /api/spotify/connect` | Send `{}` and navigate to the returned authorization URL. Spotify comes back to `/callback`. |
| `GET /api/spotify/status` | Reports app configuration and presenter authorization. For a connected session it checks the active playback device. |
| `POST /api/spotify/play` | Send `{title, artist}` for verified Spotify playback. Drive includes `allowDemo: true` to receive a labeled `simulated: true` result when the browser has no authorized Spotify session. An accepted live request awaiting confirmation returns `accepted: true, ok: false`. |

Make POSTs from the local app origin with `Content-Type: application/json`. The browser carries the Spotify session cookie. The Google key and Spotify access tokens stay in the Node process.

## Verification and preview

```sh
npm test
npm run build
npm run preview
```

`make verify` runs the tests and build together. Astro prerenders the product pages and uses its Node adapter for the local provider endpoints. For a Spotify rehearsal with the built app, stop the dev server and run `npm run preview -- --host 127.0.0.1 --port 4321` with provider variables exported in that terminal.

For a phone rehearsal on Android, connect the device over USB and forward device port **4321** to **127.0.0.1:4321** on the presenter computer. Open the same loopback URL on the phone. This keeps the microphone in a trusted local context and preserves the registered Spotify callback. [Chrome USB port forwarding](https://developer.chrome.com/docs/devtools/remote-debugging/local-server)
