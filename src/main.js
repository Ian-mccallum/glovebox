import { connectHeroField } from "./hero-field.js";
import { connectPlayback } from "./playback.js";
import { connectRouteMap } from "./route-map.js";
import { getScenario } from "./scenarios.js";

const find = (id) => document.getElementById(id);
const tabs = Array.from(document.querySelectorAll("[role='tab']"));
const panel = find("scenario");
const instrument = find("instrument");
const playButton = find("response-play");
const actionButton = find("scenario-action");
const status = find("demo-status");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
const routeMap = connectRouteMap(find("route-visual"), find("map-fuel"));
connectHeroField(document.querySelector(".hero"), find("hero-field"), find("motion-control"));
const completed = new Set();
let mode = "navigation";
let playing = null;
let activeBars = [];
let replyAnimation;

function makeWave(element, count) {
  const bars = document.createDocumentFragment();
  for (let i = 0; i < count; i += 1) {
    const bar = document.createElement("i");
    const position = i / (count - 1);
    const envelope = Math.sin(position * Math.PI) ** .58;
    const pattern = .34 + .66 * Math.abs(Math.sin(i * 1.49 + Math.cos(i * .51)));
    bar.style.setProperty("--wave-rest", (.08 + envelope * pattern * .63).toFixed(2));
    bar.style.setProperty("--wave-peak", (.13 + envelope * (.5 + .34 * (1 - pattern))).toFixed(2));
    bar.style.setProperty("--wave-ink", (.38 + envelope * .62).toFixed(2));
    bar.style.setProperty("--wave-delay", `-${(i * 89) % 710}ms`);
    bar.style.setProperty("--wave-speed", `${520 + (i * 79) % 480}ms`);
    bars.append(bar);
  }
  element.append(bars);
  return [...element.children];
}

const heroWave = document.querySelector(".hero-wave");
const heroBars = makeWave(heroWave, 37);
const replyBars = makeWave(document.querySelector(".reply-wave"), 28);
const musicBars = makeWave(document.querySelector(".audio-wave"), 57);
new IntersectionObserver(([entry]) => {
  heroWave.toggleAttribute("data-animate", entry.isIntersecting);
}).observe(heroWave);

const playback = connectPlayback((samples) => {
  if (reduced.matches && samples) return;
  for (const bars of activeBars) {
    const wave = bars[0].parentElement;
    wave.toggleAttribute("data-metered", Boolean(samples));
    if (!samples) continue;

    for (const [index, bar] of bars.entries()) {
      const center = 1 - Math.abs(index * 2 / (bars.length - 1) - 1);
      const bin = Math.floor(2 + (1 - center) ** 1.35 * (playing === "music" ? 105 : 72));
      const strength = (samples[bin] / 255) ** 1.6;
      bar.style.setProperty("--wave-level", (.08 + strength * (.25 + center * .67)).toFixed(2));
    }
  }
});

function setButton(button, label, icon) {
  button.querySelector("span").textContent = label;
  button.querySelector("use").setAttribute("href", `#${icon}`);
}

function setStat(index, { value, unit, label }) {
  const number = find(`stat-${index}`);
  number.textContent = value;
  if (unit) {
    const suffix = document.createElement("small");
    suffix.textContent = unit;
    number.append(" ", suffix);
  }
  find(`stat-${index}-label`).textContent = label;
}

function render({ animate = false } = {}) {
  const done = completed.has(mode);
  const scenario = getScenario(mode, done);
  const music = playing === "music";

  panel.setAttribute("aria-labelledby", `tab-${mode}`);
  find("scenario-prompt").textContent = `“${scenario.prompt}”`;
  find("scenario-reply").textContent = scenario.reply;
  find("instrument-label").textContent = scenario.label;
  find("instrument-title").textContent = scenario.title;
  find("instrument-signal").textContent = music ? "Now playing" : scenario.signal;
  instrument.dataset.mode = mode;
  instrument.dataset.action = String(mode === "audio" && music);
  setStat("one", scenario.stats[0]);
  setStat("two", scenario.stats[1]);

  setButton(playButton, playing === "voice" ? "Stop response" : "Play response", playing === "voice" ? "stop" : "play");
  setButton(actionButton, music ? "Stop music sample" : scenario.action, music ? "stop" : done ? "check" : "arrow-right");
  actionButton.disabled = done;
  routeMap.update(mode === "navigation", mode === "navigation" && done);

  replyAnimation?.cancel();
  if (animate && !reduced.matches && !panel.matches(":focus-within")) {
    replyAnimation = find("scenario-reply").animate(
      [{ opacity: .35, translate: "0 5px" }, { opacity: 1, translate: "0 0" }],
      { duration: 310, easing: "cubic-bezier(.23, 1, .32, 1)" },
    );
  }
}

function stopPlayback() {
  playback.stop();
  playing = null;
  activeBars = [];
  document.body.removeAttribute("data-speaking");
}

function play(kind) {
  stopPlayback();
  playing = kind;
  activeBars = kind === "music" ? [musicBars] : [heroBars, replyBars];
  status.textContent = "";
  render();

  const scenario = getScenario(mode, completed.has(mode));
  playback.play(kind === "music" ? "midnight-drive" : scenario.clip, {
    start() {
      if (kind === "voice") document.body.setAttribute("data-speaking", "");
      status.textContent = kind === "music" ? "Playing the Midnight Drive sample." : scenario.status ?? "";
    },
    end() {
      stopPlayback();
      status.textContent = kind === "music" ? "Music sample ended." : scenario.status ?? "";
      render();
    },
    fail() {
      stopPlayback();
      status.textContent = kind === "music" ? "The music sample couldn’t play. Select Play music sample to retry." : "The audio couldn’t play. The response is displayed above.";
      render();
    },
  });
}

function selectTab(tab, animate = false) {
  if (tab.dataset.mode === mode) return;
  stopPlayback();
  mode = tab.dataset.mode;

  for (const button of tabs) {
    const selected = button === tab;
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
  }

  status.textContent = "";
  render({ animate });
}

for (const [index, tab] of tabs.entries()) {
  tab.addEventListener("click", (event) => selectTab(tab, event.detail > 0));
  tab.addEventListener("keydown", (event) => {
    const nextIndex = {
      ArrowLeft: (index - 1 + tabs.length) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (nextIndex === undefined) return;
    event.preventDefault();
    tabs[nextIndex].focus();
    selectTab(tabs[nextIndex]);
  });
}

for (const link of document.querySelectorAll("[data-scenario-link]")) {
  link.addEventListener("click", () => selectTab(find(`tab-${link.dataset.scenarioLink}`)));
}

playButton.addEventListener("click", () => {
  if (playing === "voice") {
    stopPlayback();
    render();
  } else {
    play("voice");
  }
});

actionButton.addEventListener("click", () => {
  if (mode === "audio") {
    if (playing === "music") {
      stopPlayback();
      status.textContent = "Music sample stopped.";
      render();
    } else {
      play("music");
    }
    return;
  }
  completed.add(mode);
  play("voice");
  playButton.focus({ preventScroll: true });
});

window.addEventListener("pagehide", () => {
  stopPlayback();
  render();
});

if (!reduced.matches && "IntersectionObserver" in window) {
  const reveal = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      reveal.unobserve(entry.target);
      entry.target.classList.add("is-revealed");
      entry.target.animate(
        [{ opacity: .25, translate: "0 19px" }, { opacity: 1, translate: "0 0" }],
        { duration: 730, easing: "cubic-bezier(.23, 1, .32, 1)" },
      );
    }
  }, { threshold: .1 });
  document.querySelectorAll("[data-reveal]").forEach(element => reveal.observe(element));
}

render();
