async function request(action, payload) {
  const init = payload === undefined ? {} : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  };
  let response;
  try {
    response = await fetch("/api/spotify/" + action, { ...init, cache: "no-store" });
  } catch {
    throw new Error("The local Glovebox server is unreachable. Reopen Drive and try again.");
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || "Spotify is unavailable. Try again from Drive.");
  return result;
}

export function createSpotify({ onResult }) {
  return {
    status: () => request("status"),
    async connect() {
      const { url } = await request("connect", {});
      window.location.assign(url);
    },
    async playTrack({ title, artist } = {}) {
      try {
        const track = await request("play", { title, artist });
        if (!track.ok) {
          onResult({ source: "Spotify", title: "Playback unconfirmed", detail: track.message, meta: "" });
          return track;
        }
        onResult({ source: "Spotify", title: track.title, detail: track.artist, meta: "Playing on " + track.device });
        return track;
      } catch (error) {
        onResult({ source: "Spotify", title: "Playback unavailable", detail: error.message, meta: "" });
        return { ok: false, message: error.message };
      }
    },
  };
}
