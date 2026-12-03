import { getSecret } from "astro:env/server";
import { isLocalRequest, json } from "../../../server/local-request.js";
import { spotifyCallback, spotifyCookie, spotifySessions } from "../../../server/spotify-auth.js";
import { createSpotifyPlayer } from "../../../server/spotify-player.js";

export const prerender = false;
const player = createSpotifyPlayer();
const denied = () => json({ message: "Open Drive on the local presenter computer." }, 403);

export async function GET({ request, params, cookies }) {
  if (!isLocalRequest(request)) return denied();
  if (params.action !== "status") return json({ message: "Unknown Spotify action." }, 404);
  const status = await player.status(cookies.get(spotifyCookie)?.value);
  return json({ ...status, configured: Boolean(getSecret("PUBLIC_SPOTIFY_CLIENT_ID")) });
}

export async function POST({ request, url, params, cookies }) {
  if (!isLocalRequest(request)) return denied();
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ message: "Use a JSON request." }, 415);
  const id = cookies.get(spotifyCookie)?.value;
  try {
    if (params.action === "connect") {
      if (url.origin !== new URL(spotifyCallback).origin) {
        return json({ message: "Open Glovebox at http://127.0.0.1:4321 to connect Spotify." }, 400);
      }
      const auth = spotifySessions.begin(getSecret("PUBLIC_SPOTIFY_CLIENT_ID"), id);
      cookies.set(spotifyCookie, auth.id, { path: "/", httpOnly: true, sameSite: "lax", secure: false, maxAge: 12 * 60 * 60 });
      return json({ url: auth.url });
    }
    if (params.action === "play") {
      const input = await request.json().catch(() => null);
      return json(await player.play(id, input, request.signal));
    }
    return json({ message: "Unknown Spotify action." }, 404);
  } catch (error) {
    return json({ message: error.status ? error.message : "Spotify could not complete the request." }, error.status || 502);
  }
}
