import { createRaceReplay } from "./race.js";

export const agentId = "agent_5501m8qn2kjyff5vxec7kbk6yxk2";
const driveContext = "Glovebox Drive connected. The browser can run play_track, navigate_to, and next_direction. For a Taylor Swift request without a title, choose Love Story and call play_track. Wait for the result and speak its message. A simulated music result is playing in the demo player. Race replay actions use cockpit_action.";
let sdk;

function loadSdk() {
  sdk ??= import("@elevenlabs/client").catch((error) => {
    sdk = null;
    throw error;
  });
  return sdk;
}

// The browser SDK installs its iOS audio-unlock listener before the first tap.
// Other platforms can defer the voice transport until the presenter opens the radio.
if (typeof window !== "undefined" && (/iPad|iPhone|iPod/i.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1))) {
  void loadSdk().catch(() => {});
}

function voiceError(error) {
  const text = String(error?.message ?? error ?? "");
  if (/notallowed|permission|denied/i.test(error?.name + " " + text)) {
    return "Allow microphone access in your browser’s site settings, then try again.";
  }
  if (/notfound|notreadable|no audio|no.*microphone|device.*not found/i.test(error?.name + " " + text)) {
    return "Connect a microphone or choose an available input, then try again.";
  }
  return "The ElevenLabs radio disconnected. Check your connection and try again.";
}

// Both a legacy cockpit_action and a structured tool can arrive for one turn.
// Only a user transcript starts a fresh turn that can run the same operation again.
export function createDriveTools(tools, raceAction, signal) {
  const calls = new Map();
  let transcript = "";
  let eventId;
  let hasRoute = false;

  function beginTurn(text, id) {
    if (id !== undefined && id === eventId) return;
    eventId = id;
    transcript = text.trim();
    calls.clear();
  }

  function provider(name, params) {
    if (calls.has(name)) return calls.get(name);
    const operation = (async () => {
      try {
        const result = await tools[name](params, { signal });
        if (name === "navigate_to") hasRoute = result?.ok === true;
        if (typeof result?.message !== "string") {
          return JSON.stringify({ ok: false, message: "The provider did not confirm the result. Please try again." });
        }
        return JSON.stringify(result);
      } catch {
        return JSON.stringify({ ok: false, message: "The provider could not complete that request. Please try again." });
      }
    })();
    calls.set(name, operation);
    return operation;
  }

  return {
    beginTurn,
    clientTools: {
      play_track: (params) => provider("play_track", params),
      navigate_to: (params) => provider("navigate_to", params),
      next_direction: () => provider("next_direction", {}),
      cockpit_action: ({ action }) => {
        // Older versions of the public agent described these as generic previews.
        const request = transcript.replace(/[.!?]+$/, "").trim();
        if (action === "music") {
          const track = request.match(/\b(?:play|put on)\s+(.+?)\s+by\s+(.+)$/i);
          if (track) return provider("play_track", { title: track[1].trim(), artist: track[2].trim() });
          if (/\b(?:play|put on)\s+(?:(?:a|some|any)\s+)?taylor swift(?:\s+(?:song|track|music))?$/i.test(request)) {
            return provider("play_track", { title: "Love Story", artist: "Taylor Swift" });
          }
        }
        if (action === "route" && !/\bpaddock\b/i.test(request)) {
          const place = request.match(/\b(?:take me to|navigate to|directions to|drive to)\s+(.+)$/i);
          if (place) return provider("navigate_to", { destination: place[1].trim() });
        }
        if (action === "next" && hasRoute && !/\b(corner|pace note|lap|circuit|replay)\b/i.test(request)) {
          return provider("next_direction", {});
        }
        return JSON.stringify(raceAction({ action }));
      },
    },
  };
}

export function createVoice({ tools, onState, onTranscript, onRaceResult, replay }, connect) {
  const raceAction = createRaceReplay(onRaceResult);
  let active = null;

  function release(attempt) {
    active = null;
    attempt.controller.abort();
  }

  async function start() {
    if (active) return;
    if (!globalThis.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      onState("error", "Open Glovebox on localhost or HTTPS to use the microphone.");
      return;
    }
    const attempt = { session: null, controller: new AbortController() };
    active = attempt;
    const handlers = replay
      ? { clientTools: { cockpit_action: replay.run } }
      : createDriveTools(tools, raceAction, attempt.controller.signal);
    const ended = JSON.stringify({ ok: false, message: "This radio session has ended." });
    const clientTools = Object.fromEntries(Object.entries(handlers.clientTools).map(([name, run]) => [
      name,
      async (params) => {
        if (active !== attempt) return ended;
        const result = await run(params);
        return active === attempt ? result : ended;
      },
    ]));
    onState("connecting", "Allow your microphone when the browser asks.");
    try {
      const startSession = connect ?? (await loadSdk()).Conversation.startSession;
      if (active !== attempt) return;
      const session = await startSession({
        agentId: replay?.agentId ?? agentId,
        connectionType: "websocket",
        stripAudioTags: true,
        clientTools,
        onConnect() {
          if (active === attempt) onState("listening");
        },
        onModeChange({ mode }) {
          if (active === attempt) onState(mode);
        },
        onMessage({ role, message, event_id }) {
          if (active !== attempt) return;
          if (role === "user") handlers.beginTurn?.(message, event_id);
          onTranscript?.(role, message);
        },
        onDisconnect(details) {
          if (active !== attempt) return;
          release(attempt);
          if (details.reason === "error") onState("error", voiceError(details.message));
          else onState("idle");
        },
        onError(message, context) {
          if (active !== attempt || context?.clientToolName) return;
          release(attempt);
          onState("error", voiceError(message));
          attempt.session?.endSession().catch(() => {});
        },
      });
      if (active !== attempt) {
        await session.endSession();
        return;
      }
      attempt.session = session;
      if (!replay) session.sendContextualUpdate(driveContext);
    } catch (error) {
      if (active !== attempt) return;
      release(attempt);
      onState("error", voiceError(error));
      await attempt.session?.endSession().catch(() => {});
    }
  }

  async function stop() {
    const previous = active;
    if (!previous) return;
    release(previous);
    onState("idle");
    await previous.session?.endSession().catch(() => {});
  }

  return { start, stop };
}
