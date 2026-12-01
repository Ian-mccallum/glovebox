import { agentId, createVoice } from "../drive/voice.js";
import { raceNotes, raceDebrief } from "../drive/race.js";
const el = (id) => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const path = el("track"),
  length = path.getTotalLength();
const point = (f) => path.getPointAtLength(f * length);
function svg(parent, tag, attrs) {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs))
    node.setAttribute(key, value);
  parent.append(node);
  return node;
}
function segment(from, to) {
  return Array.from({ length: 180 }, (_, i) => {
    const p = point(from + ((to - from) * i) / 179);
    return (i ? "L" : "M") + p.x.toFixed(2) + " " + p.y.toFixed(2);
  }).join(" ");
}
el("trace").setAttribute("d", segment(0, 0.31));
el("sector-two").setAttribute("d", segment(0.31, 0.73));
el("sector-three").setAttribute("d", segment(0.73, 1));
for (const [name, f, dx, dy] of [
  ["T1", 0.16, -19, -8],
  ["T2", 0.36, 11, 11],
  ["T4", 0.55, 6, -12],
  ["T6", 0.87, -25, -7],
]) {
  const p = point(f);
  const node = svg(el("pins"), "text", {
    x: p.x + dx,
    y: p.y + dy,
    fill: name === "T4" ? "#ffbd85" : "#b0beb3",
    "font-size": 13,
    "font-family": "monospace",
  });
  node.textContent = name;
}
for (let row = 0; row < 39; row++) {
  const points = [];
  for (let x = -12; x < 743; x += 8) {
    const y =
      row * 11 -
      18 +
      17 * Math.sin(x / 85 + row * 0.12) +
      12 * Math.cos(x / 53 - row * 0.08) +
      9 * Math.sin(x / 115 + row * 0.19);
    points.push(x + "," + y.toFixed(1));
  }
  svg(el("contours"), "polyline", { points: points.join(" ") });
}
const bars = Array.from({ length: 24 }, () =>
  el("rpm-bars").appendChild(document.createElement("b")),
);
const splits = [
  { turn: "T1", reference: 9.8, run: 9.68 },
  { turn: "T4", reference: 12.4, run: 13.2, exit: 74, referenceExit: 83 },
  { turn: "T6", reference: 8.6, run: 8.56 },
];
const total = splits.reduce((s, x) => s + x.run, 0),
  reference = splits.reduce((s, x) => s + x.reference, 0);
const loss = splits.reduce((a, b) =>
  a.run - a.reference > b.run - b.reference ? a : b,
);
const debrief = raceDebrief;
const lines = {
  lap: "Green flag. Timing is live.",
  turn1: raceNotes[0][1],
  turn2: raceNotes[1][1],
  turn4: raceNotes[2][1],
  turn6: raceNotes[3][1],
  finish: "Checkered flag. Lap time, thirty-one point four four.",
  route: "Paddock route loaded. Two point four kilometers to the gate.",
  health:
    "Coolant is ninety-one degrees Celsius. Charging voltage is thirteen point nine. No stored fault codes in this sample.",
  debrief,
};
const callKeys = ["turn1", "turn2", "turn4", "turn6"];
const markers = raceNotes.map(([fraction], index) => [
  fraction,
  callKeys[index],
]);
const samples = [
  [0, 56],
  [0.11, 117],
  [0.18, 83],
  [0.29, 129],
  [0.38, 76],
  [0.49, 112],
  [0.55, 74],
  [0.68, 130],
  [0.78, 103],
  [0.87, 78],
  [1, 142],
];
const views = {
  sport: [
    "GLOVEBOX SPORT",
    "Pit wall",
    "CIRCUIT MONITOR",
    "CLOSED COURSE",
    "LAP CLOCK",
  ],
  road: [
    "GLOVEBOX DRIVE",
    "Road cockpit",
    "ROUTE PREVIEW",
    "PHONE COMPANION",
    "ROUTE DISTANCE",
  ],
  garage: [
    "GLOVEBOX LINK",
    "Garage",
    "DIAGNOSTICS",
    "RETROFIT MODULE",
    "DATA SOURCE",
  ],
};
const chips = {
  sport: [
    ["route", "Take me to the paddock"],
    ["health", "How’s the engine?"],
    ["next", "What’s the next corner?"],
    ["debrief", "Where did I lose time?"],
  ],
  road: [
    ["route", "Take me to the paddock"],
    ["music", "Play my race playlist"],
    ["text", "Text my crew"],
    ["call", "Call my crew"],
    ["lap", "Start my lap"],
  ],
  garage: [
    ["health", "Read engine health"],
    ["route", "Take me to the paddock"],
    ["lap", "Start my lap"],
  ],
};
let mode = "sport",
  phase = "ready",
  elapsed = 0,
  anchor = 0,
  frame = 0,
  nextMarker = 0,
  focused = false;
const bundledKeys = ["lap", "turn1", "turn2", "turn4", "turn6", "finish"];
let sound = true,
  audio = null,
  pack = Object.fromEntries(
    bundledKeys.map((k) => [k, "/assets/race-replay/" + k + ".mp3"]),
  ),
  selectedAgent = "",
  recorder = null,
  liveVoice = null;
let lastLine = "Radio check. Ready for your lap.";
const settings = el("settings");
function stored(name) {
  try {
    return localStorage.getItem(name) || "";
  } catch {
    return "";
  }
}
function remember(name, value) {
  try {
    localStorage.setItem(name, value);
    return true;
  } catch {
    return false;
  }
}
function voiceCaption() {
  el("voice-status").textContent = Object.keys(pack).length
    ? "ElevenLabs clips · lap radio"
    : "speechSynthesis" in window
      ? "Browser voice · rehearsal"
      : "Captions · rehearsal";
  el("talk-label").textContent = selectedAgent
    ? "Talk to race engineer"
    : "Talk to Glovebox";
}
function stopAudio() {
  if (audio) {
    audio.pause();
    audio = null;
  }
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}
function browserSpeak(text) {
  if (!sound || !("speechSynthesis" in window)) return;
  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = "en-US";
  speech.rate = 1.08;
  window.speechSynthesis.speak(speech);
}
function radio(channel, text, key = "", speak = true) {
  el("channel").textContent = channel;
  el("radio-text").textContent = text;
  lastLine = text;
  if (!speak || !sound) return;
  stopAudio();
  if (pack[key]) {
    el("voice-status").textContent = "ElevenLabs recording · lap radio";
    const clip = new Audio(pack[key]);
    audio = clip;
    clip.play().catch(() => {
      if (audio === clip) {
        el("voice-status").textContent = "Clip playback unavailable · captions";
      }
    });
  } else {
    el("voice-status").textContent = "Browser voice · rehearsal";
    browserSpeak(text);
  }
}
function lapTime(s) {
  const cs = Math.round(s * 100);
  return (
    String(Math.floor(cs / 6000)).padStart(2, "0") +
    ":" +
    String(Math.floor(cs / 100) % 60).padStart(2, "0") +
    "." +
    String(cs % 100).padStart(2, "0")
  );
}
function velocity(f) {
  const i = Math.max(
      1,
      samples.findIndex((x) => x[0] >= f),
    ),
    a = samples[i - 1],
    b = samples[i];
  return Math.round(a[1] + ((b[1] - a[1]) * (f - a[0])) / (b[0] - a[0]));
}
function render() {
  const f = Math.min(1, elapsed / total),
    p = point(f);
  el("car").setAttribute("transform", "translate(" + p.x + " " + p.y + ")");
  const highlight = point(0.55);
  el("focus-ring").setAttribute("cx", highlight.x);
  el("focus-ring").setAttribute("cy", highlight.y);
  el("focus-ring").setAttribute("visibility", focused ? "visible" : "hidden");
  el("loss").hidden = !focused;
  el("loss").textContent =
    "T4  +" +
    (loss.run - loss.reference).toFixed(2) +
    " s  /  EXIT " +
    loss.exit +
    " vs " +
    loss.referenceExit +
    " km/h";
  const inLap = mode === "sport" && phase !== "ready",
    speed = inLap ? velocity(f) : 0;
  const gear = speed > 124 ? 5 : speed > 99 ? 4 : speed > 73 ? 3 : 2;
  const rpm = inLap
    ? Math.round((2100 + (speed * 50) / Math.sqrt(gear)) / 50) * 50
    : 850;
  el("speed").textContent = speed;
  el("gear").textContent = inLap ? gear : "N";
  el("rpm").textContent = rpm.toLocaleString() + " RPM";
  bars.forEach(
    (b, i) =>
      (b.className =
        i < Math.round((rpm / 7500) * 24) ? (i > 18 ? "high" : "lit") : ""),
  );
  el("state-tag").textContent =
    mode === "garage"
      ? "SAMPLE"
      : mode === "road"
        ? "PREVIEW"
        : {
            ready: "STANDBY",
            running: "REPLAY",
            paused: "PAUSED",
            finished: "FINISHED",
          }[phase];
  el("clock").textContent =
    mode === "sport" ? lapTime(elapsed) : mode === "road" ? "2.4 km" : "OBD-II";
  el("reset").hidden = mode !== "sport";
  const labels = {
    ready: "▶  Start lap",
    running: "Ⅱ  Pause lap",
    paused: "▶  Resume lap",
    finished: "↻  Replay lap",
  };
  el("play").textContent =
    mode === "sport"
      ? labels[phase]
      : mode === "road"
        ? "Load route"
        : "Read health";
}
function selectMode(view) {
  if (mode === "sport" && view !== "sport" && phase === "running") pause();
  mode = view;
  const [edition, title, label, kicker, timing] = views[mode];
  el("edition").textContent = edition;
  el("title").replaceChildren(
    document.createTextNode(title),
    Object.assign(document.createElement("span"), { textContent: "." }),
  );
  el("display-label").textContent = label;
  el("display-kicker").textContent = kicker;
  el("transport-label").textContent = timing;
  document
    .querySelector(".display")
    .setAttribute(
      "aria-labelledby",
      view === "sport" ? "display-name" : "display-label",
    );
  document.querySelectorAll("[data-mode]").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === mode);
    b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
  });
  for (const key of Object.keys(views))
    el(key + "-scene").hidden = key !== mode;
  el("chips").replaceChildren(
    ...chips[mode].map(([key, text]) => {
      const b = document.createElement("button");
      b.textContent = text;
      b.onclick = () => act(key);
      return b;
    }),
  );
  render();
}
function tick(now) {
  if (phase !== "running") return;
  elapsed = Math.min(total, (now - anchor) / 1000);
  while (
    nextMarker < markers.length &&
    elapsed / total >= markers[nextMarker][0]
  ) {
    const key = markers[nextMarker++][1];
    radio("Pace notes", lines[key], key);
  }
  if (elapsed >= total) {
    phase = "finished";
    radio("Race engineer", lines.finish, "finish");
  }
  render();
  if (phase === "running") frame = requestAnimationFrame(tick);
}
function start(restart = false, speak = true) {
  selectMode("sport");
  if (phase === "running" && !restart) return "Lap already in progress.";
  if (restart || phase !== "paused") {
    elapsed = 0;
    nextMarker = 0;
    focused = false;
  }
  cancelAnimationFrame(frame);
  phase = "running";
  anchor = performance.now() - elapsed * 1000;
  radio(
    "Race engineer",
    elapsed ? "Lap resumed." : lines.lap,
    elapsed ? "" : "lap",
    speak,
  );
  render();
  frame = requestAnimationFrame(tick);
  return "The simulated lap is running.";
}
function pause() {
  if (phase !== "running") return;
  elapsed = Math.min(total, (performance.now() - anchor) / 1000);
  phase = "paused";
  cancelAnimationFrame(frame);
  stopAudio();
  render();
}
function reset() {
  cancelAnimationFrame(frame);
  stopAudio();
  phase = "ready";
  elapsed = 0;
  nextMarker = 0;
  focused = false;
  radio("Race engineer", "Radio check. Ready for your lap.", "", false);
  render();
}
function act(action, fromAgent = false) {
  const speak = !fromAgent;
  if (action === "lap") return start(false, speak);
  if (action === "pause") {
    pause();
    return "Replay " + phase + ".";
  }
  if (action === "status")
    return JSON.stringify({
      mode,
      phase,
      clock: lapTime(elapsed),
      sample: true,
      lastRadio: lastLine,
    });
  let text,
    key = action,
    channel;
  if (action === "health") {
    selectMode("garage");
    channel = "Garage engineer";
    text = lines.health;
  } else if (action === "route") {
    selectMode("road");
    channel = "Navigator";
    text = lines.route;
    el("road-detail").textContent = "Route loaded · Paddock gate · 4 min";
  } else if (["music", "text", "call"].includes(action)) {
    selectMode("road");
    channel = "Road assistant";
    text = {
      music: "Playlist preview: Race day mix.",
      text: "Message preview for Crew: I’m at the paddock.",
      call: "Call preview: Crew chief.",
    }[action];
    el("road-detail").textContent = text;
  } else if (action === "debrief") {
    if (phase === "running") pause();
    selectMode("sport");
    focused = true;
    render();
    channel =
      phase === "finished" ? "Lap debrief" : "Reference replay · lap debrief";
    text = debrief;
  } else if (action === "next") {
    selectMode("sport");
    const upcoming = markers.find((m) => m[0] > elapsed / total);
    channel = "Pace notes";
    key = upcoming ? upcoming[1] : "finish";
    text = lines[key];
  } else {
    return "Available actions: lap, pause, next, debrief, health, route, music, text, call, status.";
  }
  radio(channel, text, key, speak);
  return text;
}
document.querySelectorAll("[data-mode]").forEach(
  (b) =>
    (b.onclick = () => {
      stopAudio();
      selectMode(b.dataset.mode);
      const msg = {
        sport: "Circuit monitor ready.",
        road: "Where are we headed?",
        garage: "Diagnostic snapshot loaded.",
      };
      radio(
        {
          sport: "Race engineer",
          road: "Navigator",
          garage: "Garage engineer",
        }[mode],
        msg[mode],
        "",
        false,
      );
    }),
);
el("play").onclick = () => {
  if (mode === "sport" && phase === "running") pause();
  else act(mode === "sport" ? "lap" : mode === "road" ? "route" : "health");
};
el("reset").onclick = reset;
el("sound").onclick = () => {
  sound = !sound;
  if (!sound) stopAudio();
  el("sound").textContent = sound ? "Sound on" : "Sound off";
  el("sound").setAttribute("aria-pressed", String(sound));
};
function rehearsalMic() {
  if (recorder) {
    recorder.stop();
    return;
  }
  const Recognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    settings.showModal();
    el("settings-message").textContent =
      "Use the command buttons to rehearse, or connect an agent for voice.";
    return;
  }
  if (phase === "running") pause();
  stopAudio();
  const r = new Recognition();
  recorder = r;
  r.lang = "en-US";
  r.interimResults = false;
  r.onstart = () => {
    el("talk-label").textContent = "Listening…";
    el("voice-status").textContent = "Browser microphone · rehearsal";
  };
  r.onend = () => {
    recorder = null;
    voiceCaption();
  };
  r.onerror = () =>
    radio(
      "Radio",
      "Microphone unavailable. Tap a radio command to continue.",
      "",
      false,
    );
  r.onresult = (e) => {
    const input = e.results[0][0].transcript.toLowerCase();
    const intents = [
      ["debrief", /lose|lost|slower|debrief|cost|time loss/],
      ["health", /engine|health|coolant|diagnostic|battery/],
      ["route", /paddock|route|navigate|take me/],
      ["next", /next|corner|turn/],
      ["pause", /pause|stop/],
      ["lap", /lap|start|resume|race mode/],
      ["music", /music|playlist|song/],
      ["text", /text|message/],
      ["call", /call/],
    ];
    const hit = intents.find(([, pattern]) => pattern.test(input));
    if (hit) act(hit[0]);
    else
      radio(
        "Radio",
        "Try “start my lap” or “where did I lose time?”",
        "",
        false,
      );
  };
  try {
    r.start();
  } catch {
    recorder = null;
    voiceCaption();
    radio("Radio", "Microphone unavailable. Tap a radio command.", "", false);
  }
}
function openLive() {
  if (liveVoice) {
    void liveVoice.stop();
    return;
  }
  if (phase === "running") pause();
  stopAudio();
  const voice = createVoice({
    replay: { agentId: selectedAgent, run: ({ action }) => act(action, true) },
    onState(state, message) {
      if (state === "idle" || state === "error") {
        liveVoice = null;
        voiceCaption();
        if (message) radio("Radio", message, "", false);
        return;
      }
      el("talk-label").textContent = "End live radio";
      el("voice-status").textContent = {
        connecting: "Connecting to ElevenLabs…",
        listening: "Live radio · Listening",
        speaking: "Live radio · Speaking",
      }[state];
    },
    onTranscript(role, text) {
      if (role === "agent") radio("Race engineer", text, "", false);
    },
  });
  liveVoice = voice;
  void voice.start();
}
window.addEventListener("pagehide", () => {
  void liveVoice?.stop();
});
el("talk").onclick = () => (selectedAgent ? openLive() : rehearsalMic());
el("setup").onclick = () => {
  el("agent").value = selectedAgent;
  el("settings-message").textContent = "";
  settings.showModal();
};
function updateAgent(value) {
  if (
    !/^(agent_[a-zA-Z0-9_-]{8,100}|[a-zA-Z0-9]{20})$/.test(value) &&
    value !== ""
  )
    return false;
  if (liveVoice) void liveVoice.stop();
  selectedAgent = value;
  voiceCaption();
  return true;
}
el("save-agent").onclick = () => {
  const value = el("agent").value.trim();
  if (!updateAgent(value)) {
    el("settings-message").textContent =
      "Enter the public agent ID from ElevenLabs.";
    return;
  }
  remember("glovebox-agent", value);
  el("settings-message").textContent = value
    ? "Agent saved. Close setup and select Talk to race engineer."
    : "Browser rehearsal enabled.";
};
function acceptPack(data) {
  const clips = data.clips || {};
  if (
    data.format !== "glovebox-radio-v1" ||
    !bundledKeys.every((key) => key in clips) ||
    !Object.values(clips).every(
      (src) =>
        typeof src === "string" &&
        /^data:audio\/mpeg;base64,[a-zA-Z0-9+/=]+$/.test(src),
    )
  )
    throw Error("Incomplete radio pack.");
  pack = clips;
  el("pack-state").textContent = "ElevenLabs radio pack loaded";
  voiceCaption();
}
el("pack").onchange = async (e) => {
  try {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 6000000) throw Error();
    const s = await file.text();
    acceptPack(JSON.parse(s));
    remember("glovebox-pack", s);
    el("settings-message").textContent = "Radio clips ready.";
  } catch {
    el("settings-message").textContent =
      "Choose a valid Glovebox radio pack JSON file.";
  }
};
updateAgent(stored("glovebox-agent") || agentId);
try {
  if (stored("glovebox-pack")) acceptPack(JSON.parse(stored("glovebox-pack")));
} catch {}
selectMode("sport");
voiceCaption();
