async function request(action, payload, signal) {
  const init = payload === undefined ? {} : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  };
  let response;
  try {
    response = await fetch("/api/spotify/" + action, { ...init, signal, cache: "no-store" });
  } catch {
    throw new Error("The local Glovebox server is unreachable. Reopen Drive and try again.");
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || "Spotify is unavailable. Try again from Drive.");
  return result;
}

export function createSpotify({ onResult } = {}) {
  return {
    async playTrack({ title, artist } = {}, present = onResult, signal) {
      try {
        const track = await request("play", { title, artist, allowDemo: true }, signal);
        if (!track.ok) {
          present?.({ source: "Spotify", title: "Playback unconfirmed", detail: track.message, meta: "" });
          return track;
        }
        present?.({
          kind: "music", source: track.simulated ? "Demo playback" : "Spotify",
          title: track.title, detail: track.artist, meta: track.simulated ? "" : "Playing on " + track.device,
        });
        return track;
      } catch (error) {
        if (signal?.aborted) return { ok: false, message: "The voice session ended." };
        present?.({ source: "Spotify", title: "Playback unavailable", detail: error.message, meta: "" });
        return { ok: false, message: error.message };
      }
    },
  };
}
