import { createRoutes } from "./routes.js";
import { createVoice } from "./voice.js";
import { createSpotify } from "./spotify.js";

const byId = (id) => document.getElementById(id);
const talk = byId("talk-button");
const locationButton = byId("use-location");
const message = byId("voice-message");
const mapsLink = byId("maps-link");
let commandRevision = 0;
const voiceLabels = {
  idle: ["Ready", "Talk to Glovebox"],
  connecting: ["Connecting", "Cancel connection"],
  listening: ["Listening", "End conversation"],
  speaking: ["Speaking", "End conversation"],
  error: ["Voice offline", "Try microphone again"],
};

function renderResult({ kind, source, title, detail, meta, mapsUrl }) {
  document.body.dataset.resultKind = kind || "";
  byId("result-source").textContent = source || "Glovebox";
  byId("result-title").textContent = title || "";
  byId("result-detail").textContent = detail || "";
  byId("result-meta").textContent = meta || "";
  if (kind === "music") {
    byId("music-title").textContent = title;
    byId("music-artist").textContent = detail;
    byId("music-mode").textContent = source === "Spotify" ? "Now playing" : source;
    byId("music-track").hidden = false;
  }
  mapsLink.hidden = !mapsUrl;
  if (mapsUrl) mapsLink.href = mapsUrl;
  else mapsLink.removeAttribute("href");
}

function currentReadout(signal) {
  const revision = ++commandRevision;
  return (result) => {
    if (revision === commandRevision && !signal?.aborted) renderResult(result);
  };
}

function updateVoice(state, info = "") {
  const previous = talk.dataset.state;
  if (state === "idle" || state === "error") commandRevision++;
  const [status, action] = voiceLabels[state] || voiceLabels.idle;
  talk.dataset.state = document.body.dataset.voiceState = state;
  byId("voice-state").textContent = status;
  byId("talk-label").textContent = action;
  talk.setAttribute("aria-label", action);
  talk.setAttribute("aria-pressed", String(["connecting", "listening", "speaking"].includes(state)));
  if (info || previous === "connecting" || state === "idle") message.textContent = info;
}

const routes = createRoutes();
const spotify = createSpotify();
const voice = createVoice({
  tools: {
    navigate_to: (params, { signal } = {}) => routes.navigate(params, currentReadout(signal), signal),
    next_direction: (_params, { signal } = {}) => routes.next(currentReadout(signal)),
    play_track: (params, { signal } = {}) => spotify.playTrack(params, currentReadout(signal), signal),
  },
  onState: updateVoice,
  onTranscript: (role, text) => {
    if (text) message.textContent = (role === "user" ? "You · " : "Glovebox · ") + text;
  },
  onRaceResult: (result) => currentReadout()(result),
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

window.addEventListener("pagehide", () => { void voice.stop(); });
