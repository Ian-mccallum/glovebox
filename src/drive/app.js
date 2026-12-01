import { createRoutes } from "./routes.js";
import { createVoice } from "./voice.js";
import { createSpotify } from "./spotify.js";

const byId = (id) => document.getElementById(id);
const talk = byId("talk-button");
const spotifyButton = byId("spotify-connect");
const locationButton = byId("use-location");
const message = byId("voice-message");
const mapsLink = byId("maps-link");
const voiceLabels = {
  idle: ["Ready", "Talk to Glovebox"],
  connecting: ["Connecting", "Cancel connection"],
  listening: ["Listening", "End conversation"],
  speaking: ["Speaking", "End conversation"],
  error: ["Voice offline", "Try microphone again"],
};

function renderResult({ source, title, detail, meta, mapsUrl }) {
  document.body.dataset.resultKind = source === "Google Maps" ? "route" : source === "Spotify" ? "music" : "race";
  byId("result-source").textContent = source || "Glovebox";
  byId("result-title").textContent = title || "";
  byId("result-detail").textContent = detail || "";
  byId("result-meta").textContent = meta || "";
  mapsLink.hidden = !mapsUrl;
  if (mapsUrl) mapsLink.href = mapsUrl;
  else mapsLink.removeAttribute("href");
}

function updateVoice(state, info = "") {
  const previous = talk.dataset.state;
  const [status, action] = voiceLabels[state] || voiceLabels.idle;
  talk.dataset.state = document.body.dataset.voiceState = state;
  byId("voice-state").textContent = status;
  byId("talk-label").textContent = action;
  talk.setAttribute("aria-label", action);
  talk.setAttribute("aria-pressed", String(["connecting", "listening", "speaking"].includes(state)));
  if (info || previous === "connecting" || state === "idle") message.textContent = info;
}

const routes = createRoutes({ onResult: renderResult });
const spotify = createSpotify({ onResult: renderResult });
const voice = createVoice({
  tools: {
    navigate_to: (params) => routes.navigate(params),
    next_direction: () => routes.next(),
    play_track: (params) => spotify.playTrack(params),
  },
  onState: updateVoice,
  onTranscript: (role, text) => {
    if (text) message.textContent = (role === "user" ? "You · " : "Glovebox · ") + text;
  },
  onRaceResult: renderResult,
});

talk.addEventListener("click", async () => {
  const active = ["connecting", "listening", "speaking"].includes(talk.dataset.state);
  try {
    if (active) await voice.stop();
    else await voice.start();
  } catch (error) {
    updateVoice("error", error.message || "Check microphone access and try again.");
  }
});

const locationStatus = byId("location-status") || message;
locationButton.addEventListener("click", async () => {
  locationButton.disabled = true;
  locationStatus.textContent = "Finding your starting point…";
  try {
    const result = await routes.requestLocation();
    locationStatus.textContent = result.message;
  } finally {
    locationButton.disabled = false;
  }
});

const spotifyStatus = byId("spotify-status") || message;
async function checkSpotify() {
  const status = await spotify.status();
  const label = status.connected ? "Check Spotify" : "Connect Spotify";
  const buttonText = spotifyButton.lastChild;
  if (buttonText?.nodeType === Node.TEXT_NODE) buttonText.textContent = label;
  else spotifyButton.textContent = label;
  if (status.message) spotifyStatus.textContent = status.message;
  else if (!status.configured) spotifyStatus.textContent = "Presenter setup required.";
  else if (!query.has("spotify")) spotifyStatus.textContent = "Connect your Premium playback device.";
  return status;
}

spotifyButton.addEventListener("click", async () => {
  spotifyButton.disabled = true;
  try {
    const status = await checkSpotify();
    if (!status.connected) await spotify.connect();
  } catch (error) {
    spotifyStatus.textContent = error.message;
  } finally {
    spotifyButton.disabled = false;
  }
});

const query = new URLSearchParams(location.search);
if (query.has("spotify")) {
  const outcome = query.get("spotify");
  const feedback = {
    connected: "Spotify connected.",
    denied: "Spotify authorization canceled. Select Connect Spotify to try again.",
    expired: "The Spotify connection expired. Select Connect Spotify to start again.",
    failed: "Spotify could not complete the connection. Check the app setup and try again.",
  };
  spotifyStatus.textContent = feedback[outcome] || "";
  query.delete("spotify");
  const remaining = query.toString();
  history.replaceState(null, "", location.pathname + (remaining ? "?" + remaining : "") + location.hash);
}
void checkSpotify().catch(() => {});
window.addEventListener("pagehide", () => { void voice.stop(); });
