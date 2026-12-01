import { isLocalRequest } from "../server/local-request.js";
import { spotifyCookie, spotifySessions } from "../server/spotify-auth.js";

export const prerender = false;

export async function GET({ request, url, cookies }) {
  if (!isLocalRequest(request)) return new Response("Open Glovebox on the presenter computer.", { status: 403 });
  const result = await spotifySessions.complete(cookies.get(spotifyCookie)?.value, url.searchParams);
  return new Response(null, { status: 303, headers: {
    Location: "/?spotify=" + result, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
  } });
}
