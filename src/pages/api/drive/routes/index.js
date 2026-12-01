import { getSecret } from "astro:env/server";
import { computeRoute } from "../../../../server/google-routes.js";

export const prerender = false;
export const POST = ({ request }) => computeRoute(request, getSecret("GOOGLE_ROUTES_API_KEY"));
