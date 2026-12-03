import { getSecret } from "astro:env/server";
import { routesStatus } from "../../../../server/google-routes.js";

export const prerender = false;
export const GET = ({ request }) => routesStatus(request, getSecret("GOOGLE_ROUTES_API_KEY"));
