import { createHash, randomBytes } from "node:crypto";

export const spotifyCallback = "http://127.0.0.1:4321/callback";
export const spotifyCookie = "glovebox_spotify";
const scopes = "user-read-playback-state user-modify-playback-state";
const signInWindow = 10 * 60_000;
const sessionLifetime = 12 * 60 * 60_000;
const randomToken = () => randomBytes(32).toString("base64url");

export class SpotifyError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Keep access tokens, refresh tokens, and PKCE verifiers in this local server process.
export function createSpotifySessions({ request = fetch, now = Date.now } = {}) {
  const sessions = new Map();

  function get(id) {
    const entry = sessions.get(id);
    if (entry && entry.until > now()) return entry;
    sessions.delete(id);
    return null;
  }

  async function exchange(params) {
    let response;
    try {
      response = await request("https://accounts.spotify.com/api/token", {
        method: "POST",
        body: new URLSearchParams(params),
        signal: AbortSignal.timeout(6000),
      });
    } catch {
      throw new SpotifyError(502, "Spotify sign-in is unreachable. Check the connection and try again.");
    }
    if (!response.ok) {
      throw new SpotifyError(response.status >= 500 ? 502 : 401, "Reconnect Spotify from Drive to authorize playback.");
    }
    const token = await response.json();
    if (!token.access_token || !(token.expires_in > 0)) throw new SpotifyError(502, "Spotify returned an incomplete authorization.");
    return token;
  }

  function save(entry, token) {
    entry.access = token.access_token;
    entry.refresh = token.refresh_token || entry.refresh;
    entry.expires = now() + token.expires_in * 1000 - 15_000;
    entry.until = now() + sessionLifetime;
  }

  return {
    get,
    begin(clientId, previous) {
      for (const id of sessions.keys()) get(id);
      if (!clientId) throw new SpotifyError(503, "Set the Spotify Client ID on the presenter’s computer, then restart Glovebox.");
      if (sessions.size >= 64) throw new SpotifyError(429, "Too many Spotify connection attempts. Try again in a few minutes.");
      sessions.delete(previous);
      const id = randomToken();
      const state = randomToken();
      const verifier = randomToken();
      const challenge = createHash("sha256").update(verifier).digest("base64url");
      sessions.set(id, { clientId, state, verifier, until: now() + signInWindow });
      const url = new URL("https://accounts.spotify.com/authorize");
      url.search = new URLSearchParams({
        client_id: clientId, response_type: "code", redirect_uri: spotifyCallback,
        scope: scopes, state, code_challenge_method: "S256", code_challenge: challenge,
      }).toString();
      return { id, url: url.href };
    },
    async complete(id, params) {
      const entry = get(id);
      if (!entry?.state || params.get("state") !== entry.state) return "expired";
      const verifier = entry.verifier;
      delete entry.verifier;
      delete entry.state;
      if (params.has("error") || !params.get("code")) {
        sessions.delete(id);
        return "denied";
      }
      try {
        const token = await exchange({
          grant_type: "authorization_code", client_id: entry.clientId, redirect_uri: spotifyCallback,
          code: params.get("code"), code_verifier: verifier,
        });
        save(entry, token);
        return "connected";
      } catch {
        sessions.delete(id);
        return "failed";
      }
    },
    async access(id, rejectedToken) {
      const entry = get(id);
      if (!entry?.access) throw new SpotifyError(401, "Select Connect Spotify in Drive and authorize the presenter’s Premium account.");
      if (entry.expires > now() && entry.access !== rejectedToken) return entry.access;
      if (!entry.refresh) {
        sessions.delete(id);
        throw new SpotifyError(401, "Reconnect Spotify in Drive to renew playback access.");
      }
      if (!entry.refreshing) {
        entry.refreshing = exchange({
          grant_type: "refresh_token", client_id: entry.clientId, refresh_token: entry.refresh,
        }).then(token => save(entry, token)).catch(error => {
          if (error.status === 401) sessions.delete(id);
          throw error;
        }).finally(() => { delete entry.refreshing; });
      }
      await entry.refreshing;
      return entry.access;
    },
  };
}

export const spotifySessions = createSpotifySessions();
