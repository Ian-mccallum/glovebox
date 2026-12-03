import { setTimeout as wait } from "node:timers/promises";
import { SpotifyError, spotifySessions } from "./spotify-auth.js";

const noDevice = "Play any song in Spotify on your laptop or phone, then ask Glovebox again.";
const normalize = (text) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

function cleanInput(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 180) {
    throw new SpotifyError(400, "Tell me both the song title and the artist.");
  }
  return value.trim();
}

function demoPlayback(input, artist) {
  const swift = normalize(artist) === "taylor swift";
  const supplied = cleanInput(input.title || (swift ? "Love Story" : ""));
  const requested = normalize(supplied);
  const generic = /^(?:(?:a|any|some|one) )?(?:taylor swift )?(?:song|track|music)$/.test(requested);
  const pickLoveStory = swift && (generic || ["something", "taylor swift", "love story"].includes(requested));
  const title = pickLoveStory ? "Love Story" : supplied;
  const name = swift ? "Taylor Swift" : artist;
  return { ok: true, simulated: true, title, artist: name, message: `Now playing ${title} by ${name} in the demo player.` };
}

export function findTrack(tracks, title, artist) {
  return tracks?.find(track => track && track.is_playable !== false
    && /^spotify:track:[A-Za-z0-9]+$/.test(track.uri)
    && normalize(track.name || "") === normalize(title)
    && track.artists?.some(person => normalize(person.name || "") === normalize(artist)));
}

export function createSpotifyPlayer({ sessions = spotifySessions, request = fetch, delay = wait } = {}) {
  async function api(id, path, options = {}) {
    let token = await sessions.access(id);
    async function send() {
      try {
        const timeout = AbortSignal.timeout(4500);
        return await request("https://api.spotify.com/v1/" + path, {
          ...options, signal: options.signal ? AbortSignal.any([timeout, options.signal]) : timeout,
          headers: { Authorization: "Bearer " + token, ...options.headers },
        });
      } catch {
        if (options.signal?.aborted) throw new SpotifyError(408, "The voice session ended.");
        throw new SpotifyError(502, "Spotify did not respond in time. Check the playback device before trying again.");
      }
    }
    let response = await send();
    if (response.status === 401) {
      token = await sessions.access(id, token);
      response = await send();
    }
    if (!response.ok) {
      const messages = {
        401: "Reconnect Spotify in Drive to renew playback access.",
        403: "Use a Spotify Premium account with access to this developer app.",
        404: noDevice,
        429: "Spotify is rate limiting requests. Wait a moment and try again.",
      };
      throw new SpotifyError(response.status, messages[response.status] || "Spotify could not complete the request. Try again.");
    }
    if (response.status === 204) return null;
    const body = await response.text();
    return body ? JSON.parse(body) : null;
  }

  async function device(id, signal) {
    const data = await api(id, "me/player/devices", { signal });
    return data?.devices?.find(item => item.is_active && !item.is_restricted && item.id);
  }

  return {
    async status(id) {
      if (!sessions.get(id)?.access) return { connected: false };
      try {
        const active = await device(id);
        return { connected: true, ready: Boolean(active), message: active ? "Spotify ready on " + active.name + "." : noDevice };
      } catch (error) {
        return { connected: error.status !== 401, ready: false, message: error.message };
      }
    },
    async play(id, input, signal) {
      const artist = cleanInput(input?.artist);
      const entry = sessions.get(id);
      if (!entry?.access && input?.allowDemo === true) return demoPlayback(input, artist);
      const title = cleanInput(input?.title);
      if (!entry?.access) throw new SpotifyError(401, "Select Connect Spotify in Drive and authorize the presenter’s Premium account.");
      if (entry.playing) throw new SpotifyError(409, "A Spotify request is already in progress.");
      entry.playing = true;
      try {
        const active = await device(id, signal);
        if (!active) throw new SpotifyError(409, noDevice);
        const query = "track:" + title.replace(/[":]/g, " ") + " artist:" + artist.replace(/[":]/g, " ");
        const params = new URLSearchParams({ q: query, type: "track", limit: "10" });
        const search = await api(id, "search?" + params, { signal });
        const track = findTrack(search?.tracks?.items, title, artist);
        if (!track) throw new SpotifyError(404, "Spotify could not match that song title and artist. Try the exact track name.");
        await api(id, "me/player/play?device_id=" + encodeURIComponent(active.id), {
          method: "PUT", signal, headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ uris: [track.uri] }),
        });
        // Spotify Connect may report the previous song briefly after accepting the command.
        for (const pause of [0, 350, 700, 1100, 1400]) {
          if (signal?.aborted) break;
          if (pause) await delay(pause);
          let playback;
          try {
            playback = await api(id, "me/player", { signal });
          } catch {
            break;
          }
          if (playback?.is_playing && (playback.item?.uri === track.uri || playback.item?.linked_from?.uri === track.uri)) {
            const names = playback.item.artists.map(person => person.name).join(", ");
            return {
              ok: true, title: playback.item.name, artist: names, device: playback.device?.name || active.name,
              message: "Spotify is playing " + playback.item.name + " by " + names + ".",
            };
          }
        }
        return { ok: false, accepted: true, message: "Spotify accepted the request. Playback on " + active.name + " is still unconfirmed." };
      } finally {
        delete entry.playing;
      }
    },
  };
}
